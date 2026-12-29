import { spawn } from 'node:child_process';
import { accessSync, closeSync, constants, fstatSync, lstatSync, mkdtempSync, openSync, readdirSync, readSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, dirname, isAbsolute, join, resolve, sep } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { startServer as startBookFinder } from '../examples/book-finder/server.mjs';
import { startServer as startReadingList } from '../examples/reading-list/server.mjs';
import { startServer as startSaveFlow } from '../examples/save-flow/server.mjs';

const suite = realpathSync(join(import.meta.dirname, '..'));
const smoke = 'order-cancellation-smoke';
const bookJourney = join(suite, 'examples', 'book-finder', 'journey.json');
const saveConfig = join(suite, 'examples', 'save-flow', 'explore.json');
const artifactLimit = 1024 * 1024;
const outputLimit = 1024 * 1024;
const novice = 'novice-shopper';
const experienced = 'experienced-shopper';
const comparison = ['baseline', 'comparison'];
const experiments = [
  ['order-cancellation', [novice, experienced, 'exploratory-shopper'], comparison, 2, 20, 180],
  [smoke, [novice], ['baseline'], 1, 10, 90],
  ['order-cancellation-persona-comparison', [novice, experienced], ['baseline'], 2, 20, 180],
  ['order-cancellation-model-comparison', [novice], comparison, 2, 20, 180],
];

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function json(text, label) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`${label}: expected valid JSON.`);
  }
}

async function verifyPlans(run) {
  const validation = json(await run(['validate', suite]), 'validate');
  check(validation?.valid === true, 'validate: expected valid to be true.');
  const revisions = new Set();
  let smokePlan;
  for (const [id, personas, models, repetitions, steps, seconds] of experiments) {
    const label = `plan ${id}`;
    const plan = json(await run(['plan', suite, id], { label }), label);
    check(plan?.version === 1 && plan.experiment_id === id &&
      typeof plan.suite_revision === 'string' && /^[a-f0-9]{64}$/.test(plan.suite_revision),
    `${label}: invalid plan identity.`);
    const revision = plan.suite_revision;
    check(!revisions.has(revision), `${label}: expected a distinct plan revision.`);
    revisions.add(revision);
    const expected = personas.flatMap(persona => models.flatMap(model =>
      Array.from({ length: repetitions }, (_, i) => [persona, model, i + 1])));
    check(Array.isArray(plan.runs) && plan.runs.length === expected.length,
      `${label}: expected ${expected.length} planned attempts.`);
    for (const [i, [persona, model, repetition]] of expected.entries()) {
      const row = plan.runs[i];
      check(row?.run_id === `${revision}-${i + 1}` && row.scenario_id === 'cancel-order' &&
        row.persona_id === persona && row.model === model && row.repetition === repetition,
      `${label}: attempt ${i + 1} identity does not match.`);
      check(row.budget?.max_steps === steps && row.budget.timeout_seconds === seconds,
        `${label}: attempt ${i + 1} budget does not match.`);
    }
    if (id === smoke) smokePlan = plan;
  }
  return smokePlan;
}

function inspectArtifact(path, label, inspect) {
  try {
    return inspect(path);
  } catch {
    throw new Error(`${label}: could not access artifact.`);
  }
}

function directory(path, label) {
  check(inspectArtifact(path, label, lstatSync).isDirectory(), `${label}: expected a directory.`);
  return path;
}

function artifact(path, label) {
  check(inspectArtifact(path, label, lstatSync).isFile(), `${label}: expected a regular file.`);
  const fd = inspectArtifact(path, label, file => openSync(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK));
  let content;
  try {
    const stat = inspectArtifact(fd, label, fstatSync);
    check(stat.isFile(), `${label}: expected a regular file.`);
    check(stat.size <= artifactLimit, `${label}: artifact exceeds ${artifactLimit} bytes.`);
    const bytes = Buffer.alloc(stat.size + 1);
    let length = 0;
    while (length < bytes.length) {
      const count = inspectArtifact(fd, label, file => readSync(file, bytes, length, bytes.length - length, null));
      if (count === 0) break;
      length += count;
    }
    check(length === stat.size, `${label}: artifact size changed while reading.`);
    content = bytes.toString('utf8', 0, length);
  } finally {
    closeSync(fd);
  }
  check(content.trim(), `${label}: artifact is empty.`);
  return content;
}

function verifySmokeReport(report, plan) {
  const [planned] = plan.runs;
  const revision = plan.suite_revision;
  check(report?.version === 1 && report.provider === 'mock' &&
    report.experiment_id === smoke && report.suite_revision === revision,
  'Smoke report: identity does not match the plan.');
  check(Array.isArray(report.slots) && report.slots.length === 1, 'Smoke report: expected one attempt.');
  const [slot] = report.slots;
  for (const key of ['run_id', 'scenario_id', 'persona_id', 'model', 'repetition']) {
    check(slot?.[key] === planned[key], 'Smoke report: attempt identity does not match the plan.');
  }
  check(slot.suite_revision === revision && typeof slot.attempt_id === 'string' &&
    /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(slot.attempt_id),
  'Smoke report: invalid attempt identity.');
  const totals = { success: 1, infrastructure_failures: 0, missing_observations: 0 };
  for (const [key, numerator] of Object.entries(totals)) {
    const count = report.overall?.[key];
    check(count?.numerator === numerator && count.denominator === 1,
      `Smoke report: unexpected ${key} count; expected one verified pass.`);
  }
  check(slot.outcome === 'pass' && slot.stop === 'finish' && slot.step_count === 2 &&
    Number.isFinite(slot.duration_ms) && slot.duration_ms >= 0,
  'Smoke report: expected a verified two-step finish.');
  const refs = ['initial', 'step-1', 'step-2'].map(part => `${planned.run_id}-${part}`);
  check(isDeepStrictEqual(slot.evidence_refs, refs), 'Smoke report: evidence references do not match the attempt.');
  return slot;
}

function verifyBatch(batch, plan, slot) {
  let runs;
  try {
    runs = readdirSync(batch, { withFileTypes: true }).filter(entry => entry.name.startsWith('run-'));
  } catch {
    throw new Error('Smoke batch: could not read batch directory.');
  }
  check(runs.length === 1 && runs[0].isDirectory(), 'Smoke batch: expected one run directory.');
  const label = 'Smoke batch';
  const run = json(artifact(join(batch, runs[0].name, 'run.json'), label), label);
  check(run?.attempt_id === slot.attempt_id && run.experiment_id === smoke && run.position === 1 &&
    run.model_revision === 'mock-v1' && run.configuration === 'mock-v1' && run.temperature === null &&
    run.duration_ms === slot.duration_ms &&
    run.suite_revision === plan.suite_revision && isDeepStrictEqual(run.planned, plan.runs[0]),
  'Smoke batch: attempt does not match the plan and report.');
  const state = { target: 'cancelled', other: 'pending' };
  check(run.report?.stop === 'finish' &&
    isDeepStrictEqual(run.report.initial, { target: 'pending', other: 'pending' }) &&
    isDeepStrictEqual(run.report.steps, [{ action: 'cancel-target', state }, { action: 'reload', state }]),
  'Smoke batch: missing or incorrect observations before cancellation or after cancellation and reload.');
}

async function verifySmoke(run, cwd, plan) {
  const output = join(cwd, 'smoke');
  await run(['run', suite, smoke, 'mock', output], { timeout: 100_000 });
  directory(cwd, 'Quickstart workspace');
  const destination = directory(output, 'Smoke output');
  const label = 'Smoke report';
  const reportDir = directory(join(destination, 'report'), label);
  const report = json(artifact(join(reportDir, 'report.json'), label), label);
  const slot = verifySmokeReport(report, plan);
  const batch = directory(join(destination, 'batch'), 'Smoke batch');
  verifyBatch(batch, plan, slot);
  const markdown = artifact(join(reportDir, 'report.md'), 'Smoke report.md').split(/\r?\n/);
  check(markdown.includes(`Experiment: \`${smoke}\``) &&
    markdown.includes(`Suite revision: \`${plan.suite_revision}\``), 'Smoke report.md: identity does not match the plan.');
  const html = artifact(join(reportDir, 'report.html'), 'Smoke report.html');
  check(html.includes(`<p>Plan: <strong>${smoke}</strong></p>`) &&
    html.includes(`<p>Suite revision: <code>${plan.suite_revision}</code></p>`), 'Smoke report.html: identity does not match the plan.');
  return batch;
}

async function verifyDiagnosis(run, cwd, plan, batch, version) {
  const durable = version === 2;
  const label = durable ? 'Durable diagnosis' : 'Diagnosis';
  const text = await run(['diagnose', suite, smoke, batch], { label });
  const diagnosis = json(text, label);
  check(diagnosis?.version === version && diagnosis.experiment_id === smoke &&
    diagnosis.suite_revision === plan.suite_revision, `${label}: identity does not match the plan.`);
  const { summary, slots } = diagnosis;
  const { planned, pass, pass_after_reload, ...otherCounts } = summary ?? {};
  check(planned === 1 && pass === 1 && pass_after_reload === 1 &&
    Object.values(otherCounts).every(count => count === 0), `${label}: unexpected smoke summary.`);
  const window = { initial: 'neither', steps: [
    { action: 'cancel-target', state: 'target-only' }, { action: 'reload', state: 'target-only' },
  ] };
  const expected = { stop: 'finish', outcome: 'pass', ...window };
  if (durable) expected.confirmation = { source: 'tester', state: 'target-only' };
  check(isDeepStrictEqual(slots, [expected]),
    `${label}: expected one passing two-step finish${durable ? ' with tester confirmation' : ''}.`);

  const path = join(directory(cwd, 'Quickstart workspace'), durable ? 'durable-diagnosis.json' : 'diagnosis.json');
  inspectArtifact(path, label, file => writeFileSync(file, text, { flag: 'wx', mode: 0o600 }));
  return { path, window };
}

async function verifyDurableSmoke(run, runNode, cwd, plan) {
  const output = join(cwd, 'durable-smoke');
  const text = await run(['verify', suite, smoke, 'mock', output], { label: 'Verify smoke', timeout: 100_000 });
  check(text === '', 'Verify smoke: expected quiet stdout.');
  directory(cwd, 'Quickstart workspace');
  const destination = directory(output, 'Verify smoke output');
  const batch = directory(join(destination, 'batch'), 'Verify smoke batch');
  const { path } = await verifyDiagnosis(run, cwd, plan, batch, 2);
  await verifyPersistenceReview(runNode, cwd, path);
  await verifyFindings(run, plan, batch);
}

async function verifyFindings(run, plan, batch) {
  const label = 'Findings';
  const report = json(await run(['findings', suite, smoke, batch], { label }), label);
  check(report?.version === 1 && report.experiment_id === smoke &&
    report.suite_revision === plan.suite_revision && report.planned === 1 &&
    isDeepStrictEqual(report.findings, []), 'Findings: expected a clean durable smoke report.');
}

async function verifyPersistenceReview(runNode, cwd, diagnosis) {
  const script = join(suite, 'scripts', 'persistence-review.mjs');
  const review = join(cwd, 'persistence-review');
  await runNode([script, 'prepare', diagnosis, review], { label: 'Persistence review prepare' });
  directory(review, 'Persistence review');
  const ballots = ['left', 'right'].map(side => join(review, `${side}.json`));
  for (const ballot of ballots) {
    const label = 'Persistence review ballot';
    const response = json(artifact(ballot, label), label);
    const [entry] = Array.isArray(response?.[1]) ? response[1] : [];
    check(Array.isArray(response) && response.length === 2 && response[1]?.length === 1 &&
      Array.isArray(entry) && entry.length === 2 && typeof entry[0] === 'string' && entry[1] === null,
    'Persistence review: expected a blank ballot.');
  }
  const output = join(cwd, 'persistence-review-summary.json');
  await runNode([script, 'join', diagnosis, review, ...ballots, output], { label: 'Persistence review join' });
  const label = 'Persistence review summary';
  const summary = json(artifact(output, label), label);
  check(isDeepStrictEqual(summary?.paired_coverage, { numerator: 0, denominator: 1 }) &&
    isDeepStrictEqual(summary?.engine_agreement, { numerator: null, denominator: 0 }),
  'Persistence review: expected zero pairs and unknown engine agreement.');
}

async function verifyStopReview(runNode, cwd, diagnosis, window) {
  const script = join(suite, 'scripts', 'stop-review.mjs');
  const review = join(cwd, 'stop-review');
  await runNode([script, 'prepare', diagnosis, review], { label: 'Stop review prepare' });
  const read = (path, label) => json(artifact(path, label), label);
  const packet = read(join(directory(review, 'Stop review'), 'packet.json'), 'Stop review packet');
  const id = packet?.[0]?.id;
  check(typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(id) &&
    isDeepStrictEqual(packet, [{ id, window }]), 'Stop review: expected one stripped packet window.');
  const ballots = ['left', 'right'].map(side => join(review, `${side}.json`));
  for (const ballot of ballots) {
    const response = read(ballot, 'Stop review ballot');
    check(Array.isArray(response) && response.length === 2 && isDeepStrictEqual(response[1], [[id, null]]),
      'Stop review: expected a blank ballot.');
  }
  const output = join(cwd, 'stop-review-summary.json');
  await runNode([script, 'join', diagnosis, review, ...ballots, output], { label: 'Stop review join' });
  const summary = read(output, 'Stop review summary');
  check(summary?.planned === 1 && summary.observed === 1 && summary.paired === 0 &&
    summary.decisive === 0 && summary.agreements === null, 'Stop review: expected zero pairs and unknown agreement.');
}

async function verifyReadingList(run) {
  const { origin, close } = await startReadingList();
  try {
    for (const variant of ['working', 'broken', 'working']) {
      const working = variant === 'working';
      const label = `App ${variant}`;
      const config = join(suite, 'examples', 'reading-list', `${variant}.json`);
      const result = json(await run(['app', origin, config], { label, status: working ? 0 : 1 }), label);
      const evidence = result?.evidence;
      check(result?.version === 1 && result.outcome === (working ? 'pass' : 'failure') &&
        evidence?.before === true && evidence.activated === true && evidence.afterChecked === true &&
        evidence.after === working,
      `${label}: expected ${working ? 'an observed pass' : 'an observed failure'} with complete evidence.`);
    }
  } finally {
    await close();
  }
}

async function withBookFinder(variant, verify) {
  const { origin, close } = await startBookFinder(variant);
  try {
    await verify(origin);
  } finally {
    await close();
  }
}

async function verifyBookJourney(run) {
  for (const variant of ['working', 'broken', 'working']) {
    const working = variant === 'working';
    const label = `Book finder ${variant}`;
    await withBookFinder(variant, async origin => {
      const result = json(await run(['app', origin, bookJourney], { label, status: working ? 0 : 1 }), label);
      const expected = {
        version: 2, outcome: working ? 'pass' : 'failure',
        evidence: { before: true, completed_steps: 5, afterChecked: true, after: working },
      };
      check(isDeepStrictEqual(result, expected),
        `${label}: expected ${working ? 'an observed pass' : 'an observed failure'} with complete evidence.`);
    });
  }
}

function verifyVisualViews(result, statuses, label) {
  const views = [390, 1280].map((width, i) => ({
    width, height: 720, status: statuses[i],
    changed_pixels: statuses[i] === 'changed' ? result?.views?.[i]?.changed_pixels : statuses[i] === 'unavailable' ? null : 0,
  }));
  check(isDeepStrictEqual(result, { version: 1, views }), `${label}: unexpected visual views.`);
  for (const { width, height, status, changed_pixels } of views) {
    if (status === 'changed') {
      check(Number.isInteger(changed_pixels) && changed_pixels >= 1 && changed_pixels <= width * height,
        `${label}: expected changed_pixels within the frame area.`);
    }
  }
}

async function verifyBookVisual(run) {
  const controls = [
    ['working', 0, ['identical', 'identical']],
    ['restyled', 1, ['changed', 'identical']],
    ['broken', 3, ['unavailable', 'unavailable']],
  ];
  for (const [variant, status, views] of controls) {
    const label = `Visual working vs ${variant}`;
    await withBookFinder('working', baseline => withBookFinder(variant, async candidate => {
      const text = await run(['visual', baseline, candidate, bookJourney], { label, status, timeout: 150_000 });
      verifyVisualViews(json(text, label), views, label);
    }));
  }
}

async function verifySaveFlow(run) {
  const controls = [
    ['working', 'pass', 2, true, 0],
    ['branch', 'pass', 3, true, 0],
    ['transient', 'failure', 2, true, 1],
    ['preexisting', 'unverified', 0, false, 3],
    ['wrong-item', 'failure', 2, false, 1],
  ];
  for (const [variant, outcome, completed_steps, reloaded, status] of controls) {
    const label = `Save flow ${variant}`;
    const { origin, close } = await startSaveFlow(variant);
    try {
      const result = json(await run(['explore', origin, saveConfig], { label, status }), label);
      const expected = { version: 1, outcome, evidence: { completed_steps, reloaded } };
      check(isDeepStrictEqual(result, expected), `${label}: unexpected outcome or evidence.`);
    } finally {
      await close();
    }
  }
}

function installedRoot(binary) {
  const modules = binary.indexOf(`${sep}node_modules${sep}`);
  return modules < 0 ? dirname(binary) : binary.slice(0, modules) || sep;
}

function runCommand(binary, args, options, { label, status, timeout, signal }) {
  const interrupted = 'Quickstart interrupted.';
  check(!signal.aborted, interrupted);
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { ...options, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    const stdout = [];
    let failure;
    let groupSignaled = false;
    const stopGroup = () => {
      if (!child.pid || groupSignaled) return;
      groupSignaled = true;
      try {
        process.kill(-child.pid, 'SIGKILL');
      } catch (error) {
        if (error.code !== 'ESRCH') failure = `${label}: could not stop the CLI process group.`;
      }
    };
    const stop = message => {
      failure ??= message;
      stopGroup();
      child.stdout.destroy();
      child.stderr.destroy();
    };
    const readOutput = (stream, chunks) => {
      let size = 0;
      stream.on('data', chunk => {
        size += chunk.length;
        if (size > outputLimit) stop(`${label}: CLI output exceeds ${outputLimit} bytes.`);
        else chunks?.push(chunk);
      });
      stream.on('error', () => stop(`${label}: could not read CLI output.`));
    };
    readOutput(child.stdout, stdout);
    readOutput(child.stderr);
    const abort = () => stop(interrupted);
    const timer = setTimeout(() => stop(`${label}: timed out after ${timeout} ms.`), timeout);
    signal.addEventListener('abort', abort, { once: true });
    child.once('error', () => stop(`${label}: could not start the CLI.`));
    child.once('exit', stopGroup);
    child.once('close', (code, exitSignal) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', abort);
      if (!failure && code !== status) failure = `${label}: expected exit ${status}, got ${exitSignal ?? code}`;
      if (failure) reject(new Error(failure));
      else resolve(Buffer.concat(stdout).toString('utf8'));
    });
  });
}

function cli(binary, cwd, signal) {
  const env = { TMPDIR: cwd };
  for (const name of ['HOME', 'LANG', 'PATH', 'PLAYWRIGHT_BROWSERS_PATH', 'XDG_CACHE_HOME']) {
    if (process.env[name] !== undefined) env[name] = process.env[name];
  }
  env.PATH = [dirname(process.execPath), env.PATH].filter(Boolean).join(delimiter);
  return (args, { label = args[0], status = 0, timeout = 30_000 } = {}) =>
    runCommand(binary, args, { cwd, env }, { label, status, timeout, signal });
}

async function quickstart(args) {
  const [binary] = args;
  check(args.length === 1 && isAbsolute(binary), 'Usage: node scripts/quickstart.mjs <absolute path to installed agentic-ux binary>');
  check(process.platform !== 'win32' && process.versions.node.split('.')[0] === '24', 'Quickstart requires POSIX and Node 24.');
  let executable;
  try {
    executable = realpathSync(binary);
    accessSync(binary, constants.X_OK);
    check(statSync(binary).isFile(), 'Not a file.');
  } catch {
    throw new Error('The installed agentic-ux path must point to an executable file.');
  }
  const parent = realpathSync(tmpdir());
  for (const root of [suite, installedRoot(resolve(binary)), installedRoot(executable)]) {
    check(parent !== root && !parent.startsWith(join(root, sep)), 'Use a TMPDIR outside the suite and consumer install directories.');
  }

  const cwd = mkdtempSync(join(parent, 'ux-quickstart-'));
  const controller = new AbortController();
  const abort = () => controller.abort();
  process.on('SIGINT', abort);
  process.on('SIGTERM', abort);
  try {
    const run = cli(binary, cwd, controller.signal);
    const runNode = cli(process.execPath, cwd, controller.signal);
    check((await run(['--version'])).trim() === '0.9.0', 'Expected agentic-ux version 0.9.0.');
    const plan = await verifyPlans(run);
    const batch = await verifySmoke(run, cwd, plan);
    const { path, window } = await verifyDiagnosis(run, cwd, plan, batch, 1);
    await verifyStopReview(runNode, cwd, path, window);
    await verifyDurableSmoke(run, runNode, cwd, plan);
    await verifyReadingList(run);
    await verifyBookJourney(run);
    await verifyBookVisual(run);
    await verifySaveFlow(run);
    check(!controller.signal.aborted, 'Quickstart interrupted.');
  } finally {
    process.removeListener('SIGINT', abort);
    process.removeListener('SIGTERM', abort);
    rmSync(cwd, { recursive: true, force: true });
  }
  console.log('agentic-ux 0.9.0: suite validation and four plans passed.');
  console.log('Mock smoke: one verified pass with batch and JSON, Markdown, and HTML reports.');
  console.log('Stop review: one stripped window, zero pairs, agreement unknown (synthetic blank ballots).');
  console.log('Durable smoke: one passing cancellation with tester reload confirmation.');
  console.log('Persistence review: zero pairs, engine agreement unknown (synthetic blank ballots).');
  console.log('Findings: none for the verified smoke.');
  console.log('Reading list: pass / observed failure / pass.');
  console.log('Book finder: pass / observed failure / pass.');
  console.log('Book finder visual: identical / narrow-only change / unavailable.');
  console.log('Save flow: two passes, two observed failures, one unverified.');
}

try {
  await quickstart(process.argv.slice(2));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
