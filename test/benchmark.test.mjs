import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { score } from '../scripts/benchmark.mjs';

const suite_revision = 'bfd842ee6caa9653eec5e8acce4c297e9d3710d5b3fdea0dfe7c1c9cc589d0b8';

function reports() {
  return [
    { version: 1, fixtureRevision: '657bc44b99792b924b1d34fcfbe2c44cd0f3aac3d52cd7164752dab45a02838d', measurements: [] },
    { version: 1, fixture_revision: 'keyboard-fixtures-v1', cases: [] },
    { version: 1, kind: 'scripted-controls', suite_revision, cases: [] }
  ];
}

test('missing cases leave every expected defect in recall and no measured negatives', () => {
  const result = score(...reports());
  assert.deepEqual(result.precision, [0, 0]);
  assert.deepEqual(result.recall, [0, 10]);
  assert.deepEqual(result.falsePositiveRate, [0, 0]);
  assert.deepEqual(result.coverage, [0, 30]);
  assert.equal(result.gaps.length, 30);
});

test('CLI returns only sanitized metrics or a fixed error', t => {
  const dir = mkdtempSync(join(tmpdir(), 'benchmark-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const paths = reports().map((report, i) => {
    const path = join(dir, `${i}.json`);
    writeFileSync(path, JSON.stringify({ ...report, text: 'private-token' }));
    return path;
  });
  const run = () => spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/benchmark.mjs'), ...paths], { encoding: 'utf8' });
  const result = run();
  assert.equal(result.status, 0);
  assert.deepEqual(JSON.parse(result.stdout), score(...reports()));
  writeFileSync(paths[0], 'private-token');
  const invalid = run();
  assert.equal(invalid.status, 1);
  assert.equal(invalid.stdout, '');
  assert.equal(invalid.stderr, 'Benchmark check failed.\n');
});

const viewport = { width: 390, height: 720 };

function layoutCase(condition, overflow, shifts) {
  const before = { viewport, overflow: 0, target: { x: 0, y: 0, width: 390, height: 100 } };
  return { condition, before, after: { ...before, overflow }, shifts, findings: [] };
}

test('measured thresholds override findings and labels, unsupported shifts stay unknown', () => {
  const data = reports();
  data[0].measurements.push(
    layoutCase('clean', 2, { status: 'unsupported' }),
    layoutCase('delayed-content', 1, { status: 'supported', count: 1, score: 0.02, entries: [{ value: 0.02, hadRecentInput: false }] })
  );
  const result = score(...data);
  assert.deepEqual(result.precision, [1, 2]);
  assert.deepEqual(result.falsePositiveRate, [1, 1]);
  assert.deepEqual(result.coverage, [3, 30]);
  assert.deepEqual(result.unexpected, ['layout/390x720/clean/horizontal-overflow']);
  assert.deepEqual(result.misses, ['layout/390x720/delayed-content/horizontal-overflow']);
  data[0].measurements.push(data[0].measurements[0]);
  assert.throws(() => score(...data));
});

test('rejects stale or malformed reports', () => {
  for (const [i, key] of ['fixtureRevision', 'fixture_revision', 'suite_revision'].entries()) {
    const data = reports();
    data[i][key] = 'stale';
    assert.throws(() => score(...data));
  }
  const data = reports();
  data[0].measurements.push(layoutCase('clean', '0', { status: 'unsupported' }));
  assert.throws(() => score(...data));
});

test('keyboard requires observed names and a complete barrier trace', () => {
  const data = reports();
  const names = [
    { rule_id: 'control-name', control: 'quantity', observation: 'name-empty', outcome: 'violation' },
    { rule_id: 'control-name', control: 'target', observation: 'not-requested', outcome: 'unavailable' }
  ];
  const focus_order = Array.from({ length: 8 }, (_, i) => ({ key: i < 4 ? 'Tab' : 'Shift+Tab', focus: 'entry' }));
  const keyboard = { rule_id: 'keyboard-target', control: 'target', observation: 'focus-barrier', outcome: 'violation', focus_order };
  data[1].cases.push({ variant: 'clean', viewport, names, keyboard });
  assert.deepEqual(score(...data).falsePositiveRate, [2, 2]);
  focus_order.pop();
  assert.throws(() => score(...data));
  keyboard.outcome = 'inconclusive';
  keyboard.observation = 'observation-failed';
  assert.deepEqual(score(...data).coverage, [1, 30]);
  names[0].control = 'target';
  assert.throws(() => score(...data));
});

function shopCase(variant, scenario_id, actions, states, checks) {
  const run_id = 'synthetic';
  const evidence = {};
  const observations = states.map((state, i) => {
    const id = `step-${i + 1}`;
    const evidence_ref = `${run_id}-${id}`;
    evidence[evidence_ref] = { state };
    return { id, run_id, evidence_ref, action: actions[i] };
  });
  const findings = checks.map((check_id, i) => ({ check_id, verdict: 'pass', observation_id: actions.length === 4 && !i ? 'step-2' : observations.at(-1).id }));
  const result = {
    version: 1, run_id, scenario_id, suite_revision, observations, findings, outcome: 'pass',
    persona_id: 'synthetic-customer', model: 'scripted', repetition: 1, duration_ms: 10
  };
  return { variant, result, evidence, gaps: [] };
}

test('both order states matter even when all findings claim pass', () => {
  const data = reports();
  const wrong = { target: 'pending', other: 'cancelled' };
  const row = shopCase('wrong-order', 'cancel-order', ['inspect', 'cancel-target', 'reload'],
    [{ target: 'pending', other: 'pending' }, wrong, wrong], ['target-order-canceled', 'other-order-unchanged']);
  data[2].cases.push(row);
  assert.deepEqual(score(...data).recall, [2, 10]);
  wrong.other = 'pending';
  assert.deepEqual(score(...data).recall, [1, 10]);
  row.result.observations[2].evidence_ref = 'synthetic-step-1';
  assert.throws(() => score(...data));
});

test('quantity recovery requires visible states through reload', () => {
  const data = reports();
  const saved = 'cart navy-2 quantity draft submit draft-2';
  const row = shopCase('quantity-clean', 'recover-cart-quantity', ['inspect', 'submit', 'correct', 'reload'], [
    'cart navy-1 sand-1 quantity draft submit draft-0',
    'cart navy-1 sand-1 quantity range-error submit draft-0', saved, saved
  ].map(state => state.split(' ')), ['invalid-quantity-rejected', 'corrected-quantity-saved', 'other-line-unchanged']);
  data[2].cases.push(row);
  assert.deepEqual(score(...data).falsePositiveRate, [1, 3]);
  row.evidence['synthetic-step-4'].state = ['unknown'];
  assert.deepEqual(score(...data).coverage, [1, 30]);
  row.evidence['synthetic-step-4'].state = [saved];
  assert.throws(() => score(...data));
  row.evidence['synthetic-step-4'].state = saved.split(' ');
  row.result.suite_revision = 'stale';
  assert.throws(() => score(...data));
});
