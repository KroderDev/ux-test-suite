import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { copyFileSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const checkout = realpathSync(join(import.meta.dirname, '..'));
const skillPath = 'skills/author-ux-scenarios';
const examplePath = 'examples/reading-list';
const draftFiles = [
  'assertions/file-saved-article.yaml',
  'experiments/reading-list-smoke.yaml',
  'personas/occasional-reader.md',
  'scenarios/file-saved-article.md',
];
const packageFiles = new Set([
  'SKILL.md',
  'references/suite-format.md',
  'references/persona-design.md',
  'references/controlled-experiment.md',
  'references/suite-review.md',
  ...['README.md', ...draftFiles].map((file) => join(examplePath, file)),
]);
const engineCommit = '06d0e0fa2825a7c104b0540aa0ad215d00b34d90';
const scenario = 'file-saved-article';
const persona = 'occasional-reader';
const experiment = 'reading-list-smoke';
const frequent = 'frequent-reader';
const comparison = 'reading-list-personas';

function verifyPackage(root) {
  assert.ok(lstatSync(root).isDirectory(), `${root}: expected a directory, not a link`);
  const found = new Set();
  for (const entry of readdirSync(root, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    const file = relative(root, path);
    if (entry.isDirectory()) {
      assert.ok([...packageFiles].some((item) => item.startsWith(`${file}${sep}`)), `Unexpected directory: ${file}`);
      continue;
    }
    assert.ok(entry.isFile() && packageFiles.has(file), `Unexpected package entry: ${file}`);
    assert.equal(lstatSync(path).mode & 0o111, 0, `Executable package file: ${file}`);
    const text = new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(path));
    assert.ok(text.trim() && !text.includes('\0'), `Expected nonempty text: ${file}`);
    if (file.endsWith('.md')) verifyLinks(root, path, text);
    found.add(file);
  }
  assert.deepEqual(found, packageFiles);
}

function verifyLinks(root, path, text) {
  for (const [, link] of text.matchAll(/\]\(([^)]+)\)/g)) {
    const [target] = link.split('#');
    if (!target) continue;
    assert.ok(!isAbsolute(target) && packageFiles.has(relative(root, resolve(dirname(path), target))),
      `${path}: link must resolve inside the package: ${link}`);
  }
}

function installDraft(project) {
  const source = join(checkout, skillPath);
  const installed = join(project, '.agents', skillPath);
  verifyPackage(source);
  cpSync(source, installed, { recursive: true });
  verifyPackage(installed);

  for (const file of draftFiles) {
    const target = join(project, file);
    mkdirSync(dirname(target));
    copyFileSync(join(installed, examplePath, file), target);
  }
  return installed;
}

function examples(installed, reference) {
  const text = readFileSync(join(installed, 'references', `${reference}.md`), 'utf8');
  return [...text.matchAll(/^```\w+\r?\n([\s\S]*?)^```$/gm)].map(([, body]) => body.trimEnd());
}

function runCli(engine, project, ...args) {
  const result = spawnSync(process.execPath, [join(engine, 'dist/cli.js'), ...args], {
    cwd: project,
    encoding: 'utf8',
    env: {},
    timeout: 15_000,
  });
  if (result.error) throw result.error;
  return result;
}

function verifyValidation(engine, project) {
  const validation = runCli(engine, project, 'validate', '.');
  assert.equal(validation.status, 0, validation.stderr);
}

function verifyPlan(engine, project, id, members) {
  const planned = runCli(engine, project, 'plan', '.', id);
  assert.equal(planned.status, 0, planned.stderr);
  const plan = JSON.parse(planned.stdout);
  assert.match(plan.suite_revision, /^[a-f0-9]{64}$/);
  assert.deepEqual(plan, {
    version: 1,
    experiment_id: id,
    suite_revision: plan.suite_revision,
    runs: members.map(([persona_id, model, repetition], index) => ({
      run_id: `${plan.suite_revision}-${index + 1}`,
      scenario_id: scenario,
      persona_id,
      model,
      repetition,
      budget: { max_steps: 10, timeout_seconds: 90 },
    })),
  });
  return plan.runs;
}

function verifyPersonas(engine, project, installed, loadSuite) {
  const [accepted, duplicateBehavior] = examples(installed, 'persona-design');
  const path = join(project, 'personas', `${frequent}.md`);
  writeFileSync(path, `${accepted}\n`);
  verifyValidation(engine, project);
  const suite = loadSuite(project);
  const first = suite.brief(scenario, persona);
  const second = suite.brief(scenario, frequent);
  assert.equal(second.objective, first.objective);
  assert.equal(second.startingPoint, first.startingPoint);
  assert.notEqual(second.persona.behavior, first.persona.behavior);

  writeFileSync(path, `${accepted.replace(second.persona.behavior, duplicateBehavior)}\n`);
  verifyValidation(engine, project);
  const rejected = loadSuite(project).brief(scenario, frequent);
  assert.deepEqual(rejected, { ...second, persona: { ...second.persona, behavior: first.persona.behavior } });
  writeFileSync(path, `${accepted}\n`);
  console.log('Persona: same goal and starting point; distinct behavior accepted, duplicate behavior rejected in review.');
}

function verifyBudget(runs, steps, seconds) {
  assert.equal(runs.reduce((total, run) => total + run.budget.max_steps, 0), steps);
  assert.equal(runs.reduce((total, run) => total + run.budget.timeout_seconds, 0), seconds);
}

function verifyComparison(engine, project, installed) {
  const [accepted, twoModels] = examples(installed, 'controlled-experiment');
  const path = join(project, 'experiments', `${comparison}.yaml`);
  writeFileSync(path, `${accepted}\n`);
  verifyValidation(engine, project);
  const runs = verifyPlan(engine, project, comparison, [
    [persona, 'baseline', 1], [persona, 'baseline', 2],
    [frequent, 'baseline', 1], [frequent, 'baseline', 2],
  ]);
  verifyBudget(runs, 40, 360);

  writeFileSync(path, `${accepted.replace('models:\n  - baseline', twoModels)}\n`);
  verifyValidation(engine, project);
  const twoFactorRuns = verifyPlan(engine, project, comparison, [
    [persona, 'baseline', 1], [persona, 'baseline', 2], [persona, 'comparison', 1], [persona, 'comparison', 2],
    [frequent, 'baseline', 1], [frequent, 'baseline', 2], [frequent, 'comparison', 1], [frequent, 'comparison', 2],
  ]);
  verifyBudget(twoFactorRuns, 80, 720);
  writeFileSync(path, `${accepted}\n`);
  console.log('Experiment: 4 runs (40 steps, 360 run-seconds); 8-run two-factor plan rejected in review.');
}

function verifyBriefReview(engine, project, installed, loadSuite) {
  const baseline = loadSuite(project);
  const brief = baseline.brief(scenario, persona);
  assert.deepEqual(Object.keys(brief).sort(), ['objective', 'persona', 'startingPoint']);
  assert.deepEqual(Object.keys(brief.persona).sort(), ['behavior', 'expectations', 'experience']);

  const assertionFile = join(project, 'assertions', `${scenario}.yaml`);
  const original = readFileSync(assertionFile, 'utf8');
  const canary = randomUUID();
  const changed = original.replaceAll(/^(    expected: |  - (?!id: ))/gm, `$1${canary} `);
  assert.notEqual(changed, original, 'The evaluator assertion mutation did not apply');
  writeFileSync(assertionFile, changed);
  const marked = loadSuite(project);
  assert.notEqual(marked.assertionDigest(scenario), baseline.assertionDigest(scenario));
  const markedBrief = marked.brief(scenario, persona);
  assert.ok(!JSON.stringify(markedBrief).includes(canary), 'Evaluator canary reached the tester brief');
  assert.deepEqual(markedBrief, brief, 'Changing evaluator assertions changed the tester brief');
  writeFileSync(assertionFile, original);

  const [leak] = examples(installed, 'suite-review');
  assert.ok(original.includes(`  - ${leak}\n`), 'Leak example must come from the evaluator checklist');
  assert.ok(!JSON.stringify(brief).includes(leak));
  const scenarioFile = join(project, 'scenarios', `${scenario}.md`);
  const clean = readFileSync(scenarioFile, 'utf8');
  writeFileSync(scenarioFile, clean.replace('\n\n## Preconditions', `\n\n${leak}\n\n## Preconditions`));
  verifyValidation(engine, project);
  assert.ok(loadSuite(project).brief(scenario, persona).startingPoint.includes(leak));
  writeFileSync(scenarioFile, clean);
}

function verifyStaleReference(engine, project) {
  const experimentFile = join(project, 'experiments', `${comparison}.yaml`);
  const original = readFileSync(experimentFile, 'utf8');
  const changed = original.replace(`  - ${scenario}\n`, '  - missing-article\n');
  assert.notEqual(changed, original, 'The broken scenario reference mutation did not apply');
  writeFileSync(experimentFile, changed);
  const rejected = runCli(engine, project, 'validate', '.');
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.ok(rejected.stderr.includes(`experiments/${comparison}.yaml: unknown scenario missing-article`), rejected.stderr);
  writeFileSync(experimentFile, original);
}

async function verifyWithEngine(engine, project, installed) {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: engine, encoding: 'utf8', timeout: 5_000 }).trim();
  assert.equal(revision, engineCommit, 'Unexpected agentic-ux source commit');
  const { version } = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8'));
  assert.equal(version, '0.4.0', 'Unexpected agentic-ux version');
  verifyValidation(engine, project);
  verifyPlan(engine, project, experiment, [[persona, 'baseline', 1]]);
  const { loadSuite } = await import(pathToFileURL(join(engine, 'dist/suite.js')));
  verifyPersonas(engine, project, installed, loadSuite);
  verifyComparison(engine, project, installed);
  verifyBriefReview(engine, project, installed, loadSuite);
  verifyStaleReference(engine, project);
  console.log('Suite review: isolated brief accepted; stale reference rejected by validation and leaked evidence rejected in review.');
}

try {
  const [engineDir, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error('Usage: node scripts/authoring-install.mjs [engine-dir]');
  const temp = realpathSync(tmpdir());
  assert.ok(temp !== checkout && !temp.startsWith(`${checkout}${sep}`), 'The temporary directory must be outside the checkout');
  const project = mkdtempSync(join(temp, 'authoring-install-'));
  try {
    const installed = installDraft(project);
    console.log(`Installed ${packageFiles.size} text files and prepared the worked example in a fresh project.`);
    if (engineDir) await verifyWithEngine(resolve(engineDir), project, installed);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
