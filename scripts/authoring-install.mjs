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
  ...['README.md', ...draftFiles].map((file) => join(examplePath, file)),
]);
const engineCommit = '06d0e0fa2825a7c104b0540aa0ad215d00b34d90';
const scenario = 'file-saved-article';
const persona = 'occasional-reader';
const experiment = 'reading-list-smoke';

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

function verifyDraft(engine, project) {
  const validation = runCli(engine, project, 'validate', '.');
  assert.equal(validation.status, 0, validation.stderr);
  const planned = runCli(engine, project, 'plan', '.', experiment);
  assert.equal(planned.status, 0, planned.stderr);
  const plan = JSON.parse(planned.stdout);
  assert.match(plan.suite_revision, /^[a-f0-9]{64}$/);
  assert.deepEqual(plan, {
    version: 1,
    experiment_id: experiment,
    suite_revision: plan.suite_revision,
    runs: [{
      run_id: `${plan.suite_revision}-1`,
      scenario_id: scenario,
      persona_id: persona,
      model: 'baseline',
      repetition: 1,
      budget: { max_steps: 10, timeout_seconds: 90 },
    }],
  });
}

function verifyIsolation(project, loadSuite) {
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
}

function verifyRejection(engine, project) {
  const experimentFile = join(project, 'experiments', `${experiment}.yaml`);
  const original = readFileSync(experimentFile, 'utf8');
  const changed = original.replace(`  - ${scenario}\n`, '  - missing-article\n');
  assert.notEqual(changed, original, 'The broken scenario reference mutation did not apply');
  writeFileSync(experimentFile, changed);
  const rejected = runCli(engine, project, 'validate', '.');
  assert.equal(rejected.status, 1, rejected.stderr);
  assert.ok(rejected.stderr.includes(`experiments/${experiment}.yaml: unknown scenario missing-article`), rejected.stderr);
}

async function verifyWithEngine(engine, project) {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: engine, encoding: 'utf8', timeout: 5_000 }).trim();
  assert.equal(revision, engineCommit, 'Unexpected agentic-ux source commit');
  const { version } = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8'));
  assert.equal(version, '0.4.0', 'Unexpected agentic-ux version');
  verifyDraft(engine, project);
  const { loadSuite } = await import(pathToFileURL(join(engine, 'dist/suite.js')));
  verifyIsolation(project, loadSuite);
  verifyRejection(engine, project);
  console.log('agentic-ux v0.4.0 validated and planned one run, withheld mutated assertions from the tester brief, and rejected the broken scenario reference.');
}

try {
  const [engineDir, ...extra] = process.argv.slice(2);
  if (extra.length) throw new Error('Usage: node scripts/authoring-install.mjs [engine-dir]');
  const temp = realpathSync(tmpdir());
  assert.ok(temp !== checkout && !temp.startsWith(`${checkout}${sep}`), 'The temporary directory must be outside the checkout');
  const project = mkdtempSync(join(temp, 'authoring-install-'));
  try {
    installDraft(project);
    console.log(`Installed ${packageFiles.size} text files and prepared the worked example in a fresh project.`);
    if (engineDir) await verifyWithEngine(resolve(engineDir), project);
  } finally {
    rmSync(project, { recursive: true, force: true });
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
