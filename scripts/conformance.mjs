import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const suite = fileURLToPath(new URL('../', import.meta.url));
const experiment = 'order-cancellation';
const engineVersion = '0.1.0';
const invalidCases = [
  ['bad Markdown section', 'scenarios/cancel-order.md', '## Objective', '## Summary'],
  ['malformed ID', 'personas/novice-shopper.md', 'id: novice-shopper', 'id: Novice_Shopper'],
  ['invalid budget', 'experiments/order-cancellation.yaml', 'max_steps: 20', 'max_steps: 0'],
  ['broken reference', 'experiments/order-cancellation.yaml', '- cancel-order', '- missing-scenario'],
];

const schemaChecksums = {
  'assertions.schema.json': 'cfde74c4dcfe42759a9b9a57336826b0d6f609bbb1f7bb42fcc540f534dfaeb3',
  'experiment.schema.json': 'd8e4885525bbb2a26822ee3f2aceae08a2cfebcf25485ceffb074ed31c166907',
  'persona.schema.json': 'a525afdeb8b8e9cb37f8a113dcd78054f6df6ed348064a9a6d9d770497996f5a',
  'result.schema.json': 'bafbae89817a9a063568f66ba26925765e13b36e7bf199fbc0bfb0525bc94e7c',
  'scenario.schema.json': '993bd1ce8409ce2eae0a311c2e5fecc3d10b85b842a01587119ad8ff5a78bfa0',
};

function verifyPin(engine) {
  const { version } = JSON.parse(readFileSync(join(engine, 'package.json'), 'utf8'));
  if (version !== engineVersion) {
    throw new Error(`package.json: expected engine version ${engineVersion}, got ${version}`);
  }
  const schemaDir = join(engine, 'schemas', 'v1');
  const entries = readdirSync(schemaDir, { withFileTypes: true })
    .filter((entry) => entry.name !== 'SHA256SUMS');
  const missing = Object.keys(schemaChecksums).filter((name) => !entries.some((entry) => entry.name === name));
  const unexpected = entries.filter((entry) => !entry.isFile() || !Object.hasOwn(schemaChecksums, entry.name));
  const problems = [...missing.map((name) => `missing ${name}`), ...unexpected.map(({ name }) => `unexpected ${name}`)];
  if (problems.length) throw new Error(`schemas/v1: ${problems.join('; ')}`);
  for (const [name, expected] of Object.entries(schemaChecksums)) {
    const actual = createHash('sha256').update(readFileSync(join(schemaDir, name))).digest('hex');
    if (actual !== expected) {
      throw new Error(`schemas/v1/${name}: SHA-256 mismatch (expected ${expected}, got ${actual})`);
    }
  }
}

function runCli(engine, ...args) {
  const result = spawnSync(process.execPath, [join(engine, 'dist', 'cli.js'), ...args], {
    encoding: 'utf8',
    timeout: 15_000,
  });
  if (result.error) throw result.error;
  return result;
}

function verifyPlan(plan) {
  assert.equal(plan.version, 1, 'plan version');
  assert.equal(plan.experiment_id, experiment, 'planned experiment');
  assert.ok(typeof plan.suite_revision === 'string' && plan.suite_revision.trim(), 'plan needs a suite revision');
  assert.ok(Array.isArray(plan.runs), 'plan runs must be an array');
  assert.equal(plan.runs.length, 12, 'order-cancellation must have 12 runs');

  const runIds = new Set();
  const combinations = [];
  for (const run of plan.runs) {
    assert.ok(typeof run.run_id === 'string' && run.run_id.trim(), 'each run needs an ID');
    assert.ok(!runIds.has(run.run_id), `duplicate run ID: ${run.run_id}`);
    runIds.add(run.run_id);
    assert.deepEqual(run.budget, { max_steps: 20, timeout_seconds: 180 }, `budget for ${run.run_id}`);
    combinations.push(JSON.stringify([run.scenario_id, run.persona_id, run.model, run.repetition]));
  }

  const expected = [];
  for (const persona of ['novice-shopper', 'experienced-shopper', 'exploratory-shopper']) {
    for (const model of ['baseline', 'comparison']) {
      for (const repetition of [1, 2]) {
        expected.push(JSON.stringify(['cancel-order', persona, model, repetition]));
      }
    }
  }
  assert.deepEqual(combinations.sort(), expected.sort(), 'planned scenario, persona, model and repetition matrix');
}

function verifyRejection(engine, [label, relativePath, before, after]) {
  const fixture = mkdtempSync(join(tmpdir(), 'ux-conformance-'));
  try {
    for (const dir of ['scenarios', 'personas', 'assertions', 'experiments']) {
      cpSync(join(suite, dir), join(fixture, dir), { recursive: true });
    }
    const target = join(fixture, relativePath);
    const original = readFileSync(target, 'utf8');
    const changed = original.replace(before, after);
    assert.notEqual(changed, original, `${label}: fixture edit did not apply`);
    writeFileSync(target, changed);

    const { status, stderr } = runCli(engine, 'validate', fixture);
    assert.equal(status, 1, `${label}: expected exit 1, got ${status}\n${stderr}`);
    const diagnosticPath = new RegExp(`(?<![\\w./\\\\-])(?:\\./)?${RegExp.escape(relativePath)}(?![\\w./\\\\-])`);
    assert.match(stderr, diagnosticPath, `${label}: expected ${relativePath} on stderr\n${stderr}`);
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
}

function verifyConformance(engine) {
  const validation = runCli(engine, 'validate', suite);
  assert.equal(validation.status, 0, `validate: expected exit 0, got ${validation.status}\n${validation.stderr}`);

  const plan = runCli(engine, 'plan', suite, experiment);
  assert.equal(plan.status, 0, `plan: expected exit 0, got ${plan.status}\n${plan.stderr}`);
  verifyPlan(JSON.parse(plan.stdout));

  for (const invalidCase of invalidCases) verifyRejection(engine, invalidCase);
}

try {
  const [engineDir, mode, ...extra] = process.argv.slice(2);
  if (!engineDir || (mode !== undefined && mode !== '--verify-pin') || extra.length) {
    throw new Error('Usage: node scripts/conformance.mjs <engine-dir> [--verify-pin]');
  }
  const engine = resolve(engineDir);
  verifyPin(engine);
  console.log('Engine version and v1 schema pins verified.');
  if (mode !== '--verify-pin') {
    verifyConformance(engine);
    console.log('Engine validation, order-cancellation plan and invalid-suite diagnostics verified.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
