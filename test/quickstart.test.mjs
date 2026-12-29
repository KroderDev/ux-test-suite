import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = fileURLToPath(new URL('../scripts/quickstart.mjs', import.meta.url));

function quickstart(args, env = process.env) {
  const result = spawnSync(process.execPath, [script, ...args], {
    encoding: 'utf8', env, timeout: 10_000, killSignal: 'SIGKILL',
  });
  assert.ifError(result.error);
  return result;
}

test('requires exactly one absolute executable path', () => {
  for (const args of [[], ['node_modules/.bin/agentic-ux'], ['/absolute/bin', '--extra']]) {
    const { status, stderr } = quickstart(args);
    assert.equal(status, 1);
    assert.match(stderr, /Usage:.*<absolute path to installed agentic-ux binary>/);
  }
});

function fixture(t, source) {
  const root = mkdtempSync(join(tmpdir(), 'ux-quickstart-test-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const tmp = join(root, 'tmp');
  mkdirSync(tmp);
  mkdirSync(join(root, 'project'));
  const binary = join(root, 'project', 'agentic-ux');
  writeFileSync(binary, `#!/usr/bin/env node\n${source}\n`, { mode: 0o700 });
  return { binary, tmp, env: { ...process.env, TMPDIR: tmp } };
}

test('rejects a different version before validation and removes its private working directory', (t) => {
  const { binary, tmp, env } = fixture(t, `
    const { statSync } = require('node:fs');
    const { dirname } = require('node:path');
    if (process.argv[2] !== '--version' || dirname(process.cwd()) !== dirname(dirname(__filename)) + '/tmp' ||
        (statSync(process.cwd()).mode & 0o777) !== 0o700) process.exit(2);
    console.log('0.8.0');
  `);
  const { status, stderr } = quickstart([binary], env);
  assert.equal(status, 1);
  assert.match(stderr, /expected agentic-ux version 0\.9\.0/i);
  assert.deepEqual(readdirSync(tmp), []);
});

test('rejects a plan with an incorrect budget without printing child output', (t) => {
  const suite = fileURLToPath(new URL('..', import.meta.url));
  const { binary, tmp, env } = fixture(t, `
    const { realpathSync } = require('node:fs');
    const [command, suite, experiment] = process.argv.slice(2);
    if (command === '--version') console.log('0.9.0');
    else if (suite !== realpathSync(${JSON.stringify(suite)}) || process.env.QUICKSTART_TEST_SECRET) process.exit(2);
    else if (command === 'validate') console.log('{"valid":true}');
    else if (command === 'plan') {
      const revision = 'a'.repeat(64);
      const runs = ['novice-shopper', 'experienced-shopper', 'exploratory-shopper'].flatMap(persona_id =>
        ['baseline', 'comparison'].flatMap(model => [1, 2].map(repetition => ({
          scenario_id: 'cancel-order', persona_id, model, repetition,
          budget: { max_steps: 19, timeout_seconds: 180 }
        }))));
      runs.forEach((run, i) => run.run_id = revision + '-' + (i + 1));
      console.error('private-evidence');
      console.log(JSON.stringify({ version: 1, experiment_id: experiment, suite_revision: revision, runs }));
    } else process.exit(3);
  `);
  const { status, stderr, stdout } = quickstart([binary], { ...env, QUICKSTART_TEST_SECRET: 'private-secret' });
  assert.equal(status, 1);
  assert.match(stderr, /plan order-cancellation:.*budget/);
  assert.doesNotMatch(stdout + stderr, /private-evidence|private-secret/);
  assert.deepEqual(readdirSync(tmp), []);
});

function replayFixture(t, behavior) {
  return fixture(t, `
    const { appendFileSync, existsSync, mkdirSync, renameSync, symlinkSync, truncateSync, unlinkSync, writeFileSync } = require('node:fs');
    const { execFileSync } = require('node:child_process');
    const { dirname, isAbsolute, join } = require('node:path');
    const [command, suite, experiment, provider, destination] = process.argv.slice(2);
    const behavior = ${JSON.stringify(behavior) ?? 'undefined'};
    const bookJourney = ${JSON.stringify(fileURLToPath(new URL('../examples/book-finder/journey.json', import.meta.url)))};
    const saveConfig = ${JSON.stringify(fileURLToPath(new URL('../examples/save-flow/explore.json', import.meta.url)))};
    const smoke = 'order-cancellation-smoke';
    const verifiedOutput = join(process.cwd(), 'durable-smoke');
    const verifiedBatch = join(verifiedOutput, 'batch');
    const novice = 'novice-shopper';
    const experienced = 'experienced-shopper';
    const plans = {
      'order-cancellation': [[novice, experienced, 'exploratory-shopper'], ['baseline', 'comparison'], [1, 2]],
      [smoke]: [[novice], ['baseline'], [1]],
      'order-cancellation-persona-comparison': [[novice, experienced], ['baseline'], [1, 2]],
      'order-cancellation-model-comparison': [[novice], ['baseline', 'comparison'], [1, 2]],
    };
    const revision = 'abcd'[Object.keys(plans).indexOf(experiment)]?.repeat(64);
    const plan = id => {
      const [personas, models, repetitions] = plans[id];
      return personas.flatMap(persona_id => models.flatMap(model => repetitions.map(repetition => ({
        scenario_id: 'cancel-order', persona_id, model, repetition,
        budget: id === smoke ? { max_steps: 10, timeout_seconds: 90 } : { max_steps: 20, timeout_seconds: 180 },
      })))).map((row, i) => ({ ...row, run_id: revision + '-' + (i + 1) }));
    };
    const print = result => console.log(JSON.stringify(result));
    const write = (path, data) => writeFileSync(path, JSON.stringify(data));
    async function bookVariant(origin) {
      const { hostname, port } = new URL(origin);
      if (hostname !== '127.0.0.1' || !port) throw Error();
      const index = await fetch(origin);
      if (!index.ok || !(await index.text()).includes('<h1 id="catalog-heading">Book finder</h1>')) throw Error();
      const details = await fetch(origin + '/details');
      if (!details.ok) throw Error();
      const html = await details.text();
      if (html.includes('<h1>Book details unavailable</h1>')) return 'broken';
      if (!html.includes('<h1>Maps for a Paper Moon</h1>')) throw Error();
      return html.includes('background: #67406e') ? 'restyled' : 'working';
    }
    const record = (name, info) => appendFileSync(join(dirname(__filename), name), JSON.stringify(info) + '\\n');
    async function saveExplore(origin, config) {
      if (process.argv.length !== 5 || config !== saveConfig || new URL(origin).hostname !== '127.0.0.1') throw Error();
      const response = await fetch(origin);
      const html = await response.text();
      if (!response.ok || !html.includes('Reading desk')) throw Error();
      let variant, outcome, completed_steps, reloaded, status;
      if (html.includes('<h2>Paper Moon saved</h2>') && !html.includes('<script>')) {
        [variant, outcome, completed_steps, reloaded, status] = ['preexisting', 'unverified', 0, false, 3];
      } else if (html.includes('<button id="show-books"')) {
        const shelf = await fetch(new URL('/shelf', origin));
        if (!shelf.ok || !(await shelf.text()).includes('Bookshelf')) throw Error();
        [variant, outcome, completed_steps, reloaded, status] = ['branch', 'pass', 3, true, 0];
      } else if (html.includes('const savedKey = "paper-moon-saved";')) {
        [variant, outcome, completed_steps, reloaded, status] = ['working', 'pass', 2, true, 0];
      } else if (html.includes('const savedKey = null;')) {
        [variant, outcome, completed_steps, reloaded, status] = ['transient', 'failure', 2, true, 1];
      } else if (html.includes('const savedKey = "sand-atlas-saved";')) {
        [variant, outcome, completed_steps, reloaded, status] = ['wrong-item', 'failure', 2, false, 1];
      } else throw Error();
      record('explore-calls', { variant, origin });
      const result = { version: 1, outcome, evidence: { completed_steps, reloaded } };
      if (variant === 'transient' && behavior === 'explore false pass') result.outcome = 'pass';
      if (variant === 'preexisting' && behavior === 'explore exit') status = 0;
      if (variant === 'wrong-item' && behavior === 'explore reload') result.evidence.reloaded = true;
      if (variant === 'working' && behavior === 'explore extra field') result.evidence.private_data = 'private-evidence';
      console.error('Paper Moon saved');
      print(result);
      process.exitCode = status;
    }
    async function bookApp(origin) {
      if (process.argv.length !== 5) throw Error();
      const variant = await bookVariant(origin);
      record('journey-calls', { variant, origin });
      const broken = variant === 'broken';
      const unverified = broken && behavior === 'journey unverified';
      const result = {
        version: 2, outcome: unverified ? 'unverified' : broken ? 'failure' : 'pass',
        evidence: { before: true, completed_steps: behavior === 'journey incomplete' ? 4 : 5,
          afterChecked: !unverified, after: !broken },
      };
      if (behavior === 'journey extra field') result.evidence.private_data = 'private-evidence';
      print(result);
      process.exitCode = Number(broken);
    }
    async function bookVisual(baseline, candidate, journey) {
      if (process.argv.length !== 6 || journey !== bookJourney || baseline === candidate ||
          await bookVariant(baseline) !== 'working') throw Error();
      const variant = await bookVariant(candidate);
      record('visual-calls', { variant, baseline, candidate });
      const status = variant === 'broken' ? 'unavailable' : variant === 'restyled' ? 'changed' : 'identical';
      const unavailable = status === 'unavailable';
      const result = { version: 1, views: [
        { width: 390, height: 720, status, changed_pixels: unavailable ? null : status === 'changed' ? 42 : 0 },
        { width: 1280, height: 720, status: unavailable ? 'unavailable' : 'identical', changed_pixels: unavailable ? null : 0 },
      ] };
      if (variant === 'restyled') {
        switch (behavior) {
          case 'visual order': result.views.reverse(); break;
          case 'visual overflow': result.views[0].changed_pixels = 280801; break;
          case 'visual fractional': result.views[0].changed_pixels = 1.5; break;
          case 'visual zero change': result.views[0].changed_pixels = 0; break;
          case 'visual wide change': result.views[1].status = 'changed'; result.views[1].changed_pixels = 42; break;
          case 'visual extra field': result.views[0].private_data = 'private-evidence'; break;
          case 'visual extra output': print({ private_data: 'private-evidence' }); break;
        }
      }
      if (unavailable && behavior === 'visual unavailable pixels') result.views[1].changed_pixels = 0;
      print(result);
      process.exitCode = variant === 'broken' ? (behavior === 'visual exit' ? 1 : 3) : Number(variant === 'restyled');
    }
    if (command === '--version') console.log('0.9.0');
    else if (command === 'validate') print({ valid: ${behavior !== 'invalid suite'} });
    else if (command === 'plan') print({ version: 1, experiment_id: experiment, suite_revision: revision, runs: plan(experiment) });
    else if (command === 'run') {
      if (!isAbsolute(suite) || experiment !== smoke || provider !== 'mock' ||
          dirname(destination) !== process.cwd() || existsSync(destination)) process.exit(2);
      const { budget, ...identity } = plan(smoke)[0];
      const attempt_id = '12345678-abcd-4321-abcd-123456789012';
      const batch = join(destination, 'batch', 'run-1');
      const report = join(destination, 'report');
      mkdirSync(batch, { recursive: true });
      mkdirSync(report);
      const state = { target: 'cancelled', other: 'pending' };
      write(join(batch, 'run.json'), { attempt_id, experiment_id: smoke, position: 1, suite_revision: revision,
        model_revision: 'mock-v1', configuration: 'mock-v1', temperature: null, duration_ms: 1,
        planned: plan(smoke)[0], report: { stop: 'finish', initial: { target: 'pending', other: 'pending' },
          steps: [{ action: 'cancel-target', state }, { action: 'reload', state: ${behavior === 'missing state' ? 'null' : 'state'} }] } });
      write(join(report, 'report.json'), { version: 1, provider, experiment_id: smoke, suite_revision: revision,
        overall: { success: { numerator: 1, denominator: 1 }, infrastructure_failures: { numerator: 0, denominator: 1 },
          missing_observations: { numerator: 0, denominator: 1 } },
        slots: [{ ...identity, attempt_id, suite_revision: revision, duration_ms: 1, step_count: 2, outcome: 'pass',
          stop: 'finish', evidence_refs: ${behavior === 'missing evidence' ? '[]' : "['-initial', '-step-1', '-step-2'].map(suffix => identity.run_id + suffix)"} }],
      });
      const markdown = 'Experiment: \`' + smoke + '\`\\nSuite revision: \`' +
        (${behavior === 'wrong Markdown'} ? 'e'.repeat(64) : revision) + '\`';
      const html = '<p>Plan: <strong>' + smoke + '</strong></p><p>Suite revision: <code>' + revision + '</code></p>';
      writeFileSync(join(report, 'report.md'), markdown);
      writeFileSync(join(report, 'report.html'), ${behavior === 'wrong HTML'} ? '<h1>Unrelated report</h1>' : html);
      const artifact = join(report, 'report.md');
      switch (${JSON.stringify(behavior) ?? 'undefined'}) {
        case 'FIFO':
          unlinkSync(artifact);
          execFileSync('mkfifo', [artifact]);
          break;
        case 'oversized':
          truncateSync(artifact, 32 * 1024 * 1024);
          break;
        case 'symbolic link':
          renameSync(artifact, join(report, 'other.md'));
          symlinkSync('other.md', artifact);
          break;
        case 'symbolic directory':
          renameSync(report, join(destination, 'other'));
          symlinkSync('other', report);
          break;
      }
    } else if (command === 'verify') {
      if (process.argv.length !== 7 || !isAbsolute(suite) || experiment !== smoke || provider !== 'mock' ||
          destination !== verifiedOutput || existsSync(destination)) process.exit(2);
      mkdirSync(verifiedBatch, { recursive: true });
      if (behavior === 'verify output') console.log('private-evidence');
      if (behavior === 'verify exit') process.exitCode = 1;
    } else if (command === 'diagnose') {
      const durable = provider === verifiedBatch;
      if (process.argv.length !== 6 || !isAbsolute(suite) || experiment !== smoke ||
          (!durable && provider !== join(process.cwd(), 'smoke', 'batch'))) process.exit(2);
      if (!existsSync(durable ? verifiedBatch : join(provider, 'run-1', 'run.json'))) process.exit(2);
      const diagnosis = {
        version: durable ? 2 : 1, experiment_id: smoke, suite_revision: revision,
        summary: { planned: 1, pass: 1, pass_after_reload: 1, absent: 0, failure: 0 },
        slots: [{ stop: 'finish', outcome: 'pass', initial: 'neither', steps: [
          { action: 'cancel-target', state: 'target-only' }, { action: 'reload', state: 'target-only' },
        ] }],
      };
      if (durable) {
        diagnosis.slots[0].confirmation = { source: 'tester', state: 'target-only' };
        if (behavior === 'durable confirmation') diagnosis.slots[0].confirmation.source = 'coordinator';
        if (behavior === 'durable version') diagnosis.version = 1;
      }
      switch (${JSON.stringify(behavior) ?? 'undefined'}) {
        case 'diagnosis identity': diagnosis.suite_revision = 'a'.repeat(64); break;
        case 'diagnosis count': diagnosis.summary.failure = 1; break;
        case 'diagnosis reload': diagnosis.slots[0].steps.reverse(); break;
        case 'diagnosis fields': diagnosis.private_id = 'private-diagnosis-id'; break;
        case 'diagnosis extra output': console.log('private-diagnosis-id'); break;
      }
      print(diagnosis);
    } else if (command === 'findings') {
      if (process.argv.length !== 6 || !isAbsolute(suite) || experiment !== smoke ||
          provider !== verifiedBatch || !existsSync(verifiedBatch)) process.exit(2);
      print({ version: 1, experiment_id: smoke, suite_revision: behavior === 'findings revision' ? 'a'.repeat(64) : revision,
        planned: 1, findings: behavior === 'findings present' ? [{ detail: 'private-evidence' }] : [] });
      if (behavior === 'findings exit') process.exitCode = 1;
    } else if (command === 'explore') {
      saveExplore(suite, experiment).catch(() => { process.exitCode = 2; });
    } else if (command === 'app' && experiment === bookJourney) {
      bookApp(suite).catch(() => { process.exitCode = 2; });
    } else if (command === 'visual') {
      bookVisual(suite, experiment, provider).catch(() => { process.exitCode = 2; });
    } else if (command === 'app') {
      const origin = new URL(suite);
      if (origin.hostname !== '127.0.0.1' || !origin.port || !isAbsolute(experiment)) process.exit(2);
      const { path } = require(experiment);
      const broken = path === '/broken';
      const unverified = broken && ${behavior === 'unverified' };
      const outcome = unverified ? 'unverified' : broken ? 'failure' : 'pass';
      appendFileSync(join(dirname(__filename), 'app-calls'), path + '\\n');
      print({ version: 1, outcome, evidence: { before: true, activated: true, afterChecked: !unverified, after: !broken } });
      process.exitCode = Number(broken);
    } else process.exit(3);
  `);
}

test('rejects a validation payload with valid set to false even on exit zero', (t) => {
  const { binary, tmp, env } = replayFixture(t, 'invalid suite');
  const { status, stderr } = quickstart([binary], env);
  assert.equal(status, 1);
  assert.match(stderr, /validate: expected valid to be true/);
  assert.deepEqual(readdirSync(tmp), []);
});

for (const [behavior, extension] of [['wrong Markdown', 'md'], ['wrong HTML', 'html']]) {
  test(`rejects a nonempty ${extension} report with missing or incorrect smoke identity`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.ok(stderr.includes(`Smoke report.${extension}: identity does not match the plan.`), stderr);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

for (const [behavior, diagnostic] of [
  ['FIFO', /Smoke report\.md: expected a regular file/],
  ['oversized', /Smoke report\.md: artifact exceeds/],
  ['symbolic link', /Smoke report\.md: expected a regular file/],
  ['symbolic directory', /Smoke report: expected a directory/],
]) {
  test(`rejects an artifact of type ${behavior} without blocking on it`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, diagnostic);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

test('rejects a passing smoke report without evidence references and removes its artifacts', (t) => {
  const { binary, tmp, env } = replayFixture(t, 'missing evidence');
  const { status, stderr } = quickstart([binary], env);
  assert.equal(status, 1);
  assert.match(stderr, /Smoke report: evidence references/);
  assert.deepEqual(readdirSync(tmp), []);
});

for (const [mode, diagnostic] of [
  ['failure', /--version: expected exit 0, got 2/],
  ['signal', /Quickstart interrupted/],
  ['timeout', /--version: timed out/],
]) {
  test(`stops a live grandchild and removes the workspace after ${mode}`, { timeout: 40_000 }, async (t) => {
    const server = createServer();
    const connected = once(server, 'connection', { signal: AbortSignal.timeout(5_000) });
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    let socket;
    t.after(() => {
      socket?.destroy();
      server.close();
    });
    const descendant = `
      const socket = require('node:net').connect(${server.address().port}, '127.0.0.1');
      process.on('SIGTERM', () => {});
      socket.on('connect', () => process.send('ready'));
      socket.on('end', () => process.exit());
    `;
    const { binary, tmp, env } = fixture(t, `
      process.on('SIGTERM', () => {});
      const child = require('node:child_process').spawn(process.execPath, ['-e', ${JSON.stringify(descendant)}], {
        stdio: ['ignore', ${mode === 'failure' ? "'ignore'" : "'inherit'"}, 'ignore', 'ipc'],
      });
      child.on('message', () => {
        if (${mode === 'failure'}) process.exit(2);
      });
      child.on('exit', () => process.exit(2));
    `);
    const verifier = spawn(process.execPath, [script, binary], { env, stdio: ['ignore', 'ignore', 'pipe'] });
    t.after(() => verifier.kill('SIGKILL'));
    const deadline = AbortSignal.timeout(mode === 'timeout' ? 38_000 : 5_000);
    const finished = once(verifier, 'close', { signal: AbortSignal.any([t.signal, deadline]) });
    let stderr = '';
    verifier.stderr.setEncoding('utf8').on('data', chunk => { stderr += chunk; });
    [socket] = await connected;
    assert.equal(readdirSync(tmp).length, 1);
    if (mode === 'signal') verifier.kill('SIGTERM');
    const [code, signal] = await finished;
    assert.equal(signal, null);
    assert.equal(code, 1, stderr);
    assert.match(stderr, diagnostic);
    if (!socket.destroyed) await once(socket, 'close', { signal: AbortSignal.timeout(1_000) });
    assert.deepEqual(readdirSync(tmp), []);
  });
}

test('rejects a claimed pass without recorded post-reload state', (t) => {
  const { binary, tmp, env } = replayFixture(t, 'missing state');
  const { status, stderr } = quickstart([binary], env);
  assert.equal(status, 1);
  assert.match(stderr, /Smoke batch:.*observations/);
  assert.deepEqual(readdirSync(tmp), []);
});

test('rejects an unverified app result even when the broken check exits 1', (t) => {
  const { binary, tmp, env } = replayFixture(t, 'unverified');
  const { status, stderr } = quickstart([binary], env);
  assert.equal(status, 1);
  assert.match(stderr, /App broken: expected an observed failure/);
  assert.deepEqual(readdirSync(tmp), []);
});

for (const [behavior, diagnostic] of [
  ['diagnosis identity', /Diagnosis:.*identity/],
  ['diagnosis count', /Diagnosis:.*summary/],
  ['diagnosis reload', /Diagnosis:.*two-step/],
  ['diagnosis fields', /Stop review prepare: expected exit 0, got 1/],
  ['diagnosis extra output', /Diagnosis: expected valid JSON/],
]) {
  test(`rejects invalid ${behavior} without exposing private evidence`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr, stdout } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, diagnostic);
    assert.doesNotMatch(stdout + stderr, /private-diagnosis-id|Review failed\./);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

for (const [behavior, variant] of [
  ['journey incomplete', 'working'], ['journey unverified', 'broken'], ['journey extra field', 'working'],
]) {
  test(`rejects a ${behavior} result despite the expected exit`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr, stdout } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, new RegExp(`Book finder ${variant}:.*complete evidence`));
    assert.doesNotMatch(stdout + stderr, /private-evidence/);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

for (const [behavior, diagnostic] of [
  ['verify output', /Verify smoke: expected quiet stdout/],
  ['verify exit', /Verify smoke: expected exit 0, got 1/],
  ['durable confirmation', /Durable diagnosis:.*tester confirmation/],
  ['durable version', /Durable diagnosis:.*identity/],
  ['findings revision', /Findings:.*clean durable smoke/],
  ['findings present', /Findings:.*clean durable smoke/],
  ['findings exit', /Findings: expected exit 0, got 1/],
]) {
  test(`rejects invalid ${behavior} without exposing smoke evidence`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr, stdout } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, diagnostic);
    assert.equal(stdout, '');
    assert.doesNotMatch(stderr, /private-evidence/);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

function recordedCalls(binary, name) {
  return readFileSync(join(dirname(binary), name), 'utf8').trim().split('\n').map(line => JSON.parse(line));
}

async function assertClosed(origin) {
  const { hostname, port } = new URL(origin);
  const socket = connect(Number(port), hostname);
  try {
    await assert.rejects(once(socket, 'connect', { signal: AbortSignal.timeout(1_000) }), { code: 'ECONNREFUSED' });
  } finally {
    socket.destroy();
  }
}

for (const [behavior, diagnostic] of [
  ['explore false pass', /Save flow transient:.*evidence/],
  ['explore exit', /Save flow preexisting: expected exit 3, got 0/],
  ['explore reload', /Save flow wrong-item:.*evidence/],
  ['explore extra field', /Save flow working:.*evidence/],
]) {
  test(`rejects ${behavior} and closes the fixture`, async (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr, stdout } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, diagnostic);
    assert.equal(stdout, '');
    assert.doesNotMatch(stderr, /private-evidence|Paper Moon saved|127\.0\.0\.1/);
    assert.deepEqual(readdirSync(tmp), []);
    await Promise.all(recordedCalls(binary, 'explore-calls').map(({ origin }) => assertClosed(origin)));
  });
}

for (const [behavior, diagnostic] of [
  ['visual order', /Visual working vs restyled:.*views/],
  ['visual overflow', /Visual working vs restyled:.*changed_pixels/],
  ['visual fractional', /Visual working vs restyled:.*changed_pixels/],
  ['visual zero change', /Visual working vs restyled:.*changed_pixels/],
  ['visual wide change', /Visual working vs restyled:.*views/],
  ['visual extra field', /Visual working vs restyled:.*views/],
  ['visual extra output', /Visual working vs restyled: expected valid JSON/],
  ['visual unavailable pixels', /Visual working vs broken:.*views/],
  ['visual exit', /Visual working vs broken: expected exit 3, got 1/],
]) {
  test(`rejects an invalid ${behavior} result and removes its workspace`, (t) => {
    const { binary, tmp, env } = replayFixture(t, behavior);
    const { status, stderr, stdout } = quickstart([binary], env);
    assert.equal(status, 1);
    assert.match(stderr, diagnostic);
    assert.doesNotMatch(stdout + stderr, /private-evidence|127\.0\.0\.1/);
    assert.deepEqual(readdirSync(tmp), []);
  });
}

test('accepts a verified replay and exercises the functional and visual controls', async (t) => {
  const { binary, tmp, env } = replayFixture(t);
  const { status, stderr, stdout } = quickstart([binary], env);
  assert.equal(status, 0, stderr);
  assert.match(stdout, /Stop review: one stripped window, zero pairs, agreement unknown/);
  assert.match(stdout, /Persistence review: zero pairs, engine agreement unknown/);
  assert.match(stdout, /Findings: none/);
  assert.doesNotMatch(stdout + stderr, /[a-f0-9]{64}|[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}/);
  assert.match(stdout, /pass \/ observed failure \/ pass/);
  assert.equal(readFileSync(join(dirname(binary), 'app-calls'), 'utf8'), '/\n/broken\n/\n');
  assert.match(stdout, /Book finder: pass \/ observed failure \/ pass/);
  const journeys = recordedCalls(binary, 'journey-calls');
  assert.deepEqual(journeys.map(({ variant }) => variant), ['working', 'broken', 'working']);
  assert.equal(new Set(journeys.map(({ origin }) => origin)).size, 3);
  assert.match(stdout, /Book finder visual: identical \/ narrow-only change \/ unavailable/);
  const visuals = recordedCalls(binary, 'visual-calls');
  assert.deepEqual(visuals.map(({ variant }) => variant), ['working', 'restyled', 'broken']);
  assert.ok(visuals.every(({ baseline, candidate }) => baseline !== candidate));
  assert.match(stdout, /Save flow: two passes, two observed failures, one unverified/);
  assert.doesNotMatch(stdout + stderr, /Paper Moon saved|127\.0\.0\.1/);
  const explorations = recordedCalls(binary, 'explore-calls');
  assert.deepEqual(explorations.map(({ variant }) => variant), ['working', 'branch', 'transient', 'preexisting', 'wrong-item']);
  await Promise.all(explorations.map(({ origin }) => assertClosed(origin)));
  assert.deepEqual(readdirSync(tmp), []);
});
