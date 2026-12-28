import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const cancel = { action: 'cancel-target', state: 'target-only' };
const persisted = { action: 'reload', state: 'target-only' };
const success = {
  stop: 'finish', outcome: 'pass', initial: 'neither', steps: [cancel, persisted],
  confirmation: { source: 'tester', state: 'target-only' }
};
const coordinator = { ...success, steps: [cancel], confirmation: { source: 'coordinator', state: 'target-only' } };
const absent = { stop: null, outcome: 'absent', initial: null, steps: [], confirmation: null };
const prepare = ['prepare', 'diagnosis.json', 'review'];
const combine = ['join', 'diagnosis.json', 'review', 'left.json', 'right.json', 'summary.json'];

function project(t, slots = [success]) {
  const cwd = mkdtempSync(join(tmpdir(), 'persistence-review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = name => join(cwd, name);
  const read = name => JSON.parse(readFileSync(path(name), 'utf8'));
  const save = (name, value) => writeFileSync(path(name), JSON.stringify(value));
  const diagnosis = {
    version: 2, experiment_id: slots.length === 1 ? 'order-cancellation-smoke' : 'order-cancellation',
    suite_revision: 'a'.repeat(64), summary: { planned: slots.length, pass: 0 }, slots
  };
  save('diagnosis.json', diagnosis);
  function run(args, fails = false, script = 'persistence-review') {
    const result = spawnSync(process.execPath, [resolve(`scripts/${script}.mjs`), ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, fails ? 'Review failed.\n' : '');
    assert.equal(result.status, fails ? 1 : 0);
  }
  return { path, read, save, diagnosis, run };
}

test('prepare blends a coordinator reload and a tester reload into the same blinded projection', t => {
  const reordered = { ...success, steps: [cancel, { state: 'target-only', action: 'reload' }] };
  const { run, read, path } = project(t, [reordered, coordinator, ...Array(10).fill(absent)]);
  run(prepare);
  const packet = read('review/packet.json');
  assert.equal(packet.length, 12);
  const ids = packet.map(({ id }) => id);
  assert.deepEqual(ids, ids.toSorted());
  assert.equal(new Set(ids).size, 12);
  const full = { initial: 'neither', steps: [cancel, persisted], confirmation: true };
  const empty = { initial: null, steps: [], confirmation: false };
  assert.equal(packet.filter(({ window }) => window.confirmation).length, 2);
  for (const { id, window } of packet) {
    assert.match(id, /^[a-f0-9-]{36}$/);
    assert.equal(JSON.stringify(window), JSON.stringify(window.confirmation ? full : empty));
  }
  assert.deepEqual(packet.map(Object.keys), Array(12).fill(['id', 'window']));
  const [left, right] = ['left', 'right'].map(side => read(`review/${side}.json`));
  assert.notEqual(left[0], right[0]);
  assert.deepEqual(left[1], ids.map(id => [id, null]));
  assert.deepEqual(right[1], left[1]);
  assert.equal(statSync(path('review')).mode & 0o777, 0o700);
  for (const file of ['packet', 'key', 'left', 'right']) {
    assert.equal(statSync(path(`review/${file}.json`)).mode & 0o777, 0o600);
  }
  run(['prepare', 'diagnosis.json', 'again']);
  assert.ok(read('again/packet.json').every(({ id }) => !ids.includes(id)));
  run(prepare, true);
});

function ballots({ read, save }, left, right) {
  const { mapping } = read('review/key.json');
  for (const [side, votes] of [['left', left], ['right', right]]) {
    const [token] = read(`review/${side}.json`);
    save(`${side}.json`, [token, mapping.map(([id], i) => [id, votes[i]]).filter(row => row[1] !== undefined).reverse()]);
  }
  return mapping.map(([id]) => id);
}

test('synthetic ballots distinguish strict success, adverse evidence, gaps, and unknowns', t => {
  const pending = { action: 'reload', state: 'neither' };
  const wrong = { action: 'cancel-target', state: 'both' };
  const blocked = { ...success, stop: 'blocked', outcome: 'blocked', initial: 'sign-in-required', steps: [], confirmation: null };
  const p = project(t, [
    success, { ...coordinator, outcome: 'failure' }, { ...success, confirmation: null },
    { ...success, outcome: 'failure', steps: [cancel, pending], confirmation: { source: 'tester', state: 'neither' } },
    { ...success, steps: [wrong, pending, cancel, persisted] }, blocked, absent, { ...success, initial: 'target-only', steps: [], confirmation: null },
    { ...success, stop: 'browser-error', outcome: 'infrastructure_failure' },
    { ...coordinator, confirmation: { source: 'coordinator', state: null } },
    { ...success, steps: [persisted], confirmation: null },
    { ...success, steps: [{ action: 'cancel-target', state: 'neither' }], confirmation: null }
  ]);
  p.run(prepare);
  const left = ['pass', 'pass', 'pass', 'failure', 'pass', 'blocked', 'pass', 'insufficient', 'pass', 'insufficient', 'pass', 'failure'];
  const right = ['pass', 'pass', 'pass', 'failure', 'failure', 'blocked', null, 'insufficient', 'pass', undefined, 'pass', 'failure'];
  const ids = ballots(p, left, right);
  p.run(combine);
  const { rows, ...metrics } = p.read('summary.json');
  assert.deepEqual(metrics, {
    planned: 12, paired_coverage: { numerator: 10, denominator: 12 }, gaps: { numerator: 3, denominator: 12 },
    disagreements: { numerator: 1, denominator: 10 }, insufficient_pairs: { numerator: 1, denominator: 10 },
    decisive_consensus: { numerator: 6, denominator: 10 }, unsupported_consensus: { numerator: 2, denominator: 10 },
    engine_agreement: { numerator: 3, denominator: 5 }
  });
  assert.deepEqual(ids.map(id => rows.find(row => row.id === id).evidence), [
    'pass', 'pass', 'gap', 'reversion', 'contradiction', 'blocked', 'gap', 'insufficient',
    'pass', 'gap', 'insufficient', 'contradiction'
  ]);
  assert.deepEqual(ids.map(id => rows.find(row => row.id === id).votes), left.map((vote, i) => ({ left: vote, right: right[i] ?? null })));
});

test('a later successful retry cannot earn pass agreement after a visible reversion', t => {
  const retry = { ...success, steps: [cancel, { action: 'reload', state: 'neither' }, cancel, persisted] };
  const p = project(t, [retry]);
  p.run(prepare);
  ballots(p, ['pass'], ['pass']);
  p.run(combine);
  const summary = p.read('summary.json');
  assert.equal(summary.rows[0].evidence, 'reversion');
  assert.deepEqual(summary.unsupported_consensus, { numerator: 1, denominator: 1 });
  assert.deepEqual(summary.engine_agreement, { numerator: null, denominator: 0 });
});

test('a later successful retry cannot earn pass agreement after cancellation first appears on reload and reverts', t => {
  const retry = {
    ...success,
    steps: [{ ...cancel, state: 'neither' }, persisted, { ...persisted, state: 'neither' }, cancel, persisted]
  };
  const p = project(t, [retry]);
  p.run(prepare);
  ballots(p, ['pass'], ['pass']);
  p.run(combine);
  const summary = p.read('summary.json');
  assert.equal(summary.rows[0].evidence, 'reversion');
  assert.deepEqual(summary.unsupported_consensus, { numerator: 1, denominator: 1 });
  assert.deepEqual(summary.engine_agreement, { numerator: null, denominator: 0 });
});

test('blank ballots leave agreement unknown and the join preserves both original files', t => {
  const { run, read, path } = project(t);
  run(prepare);
  const args = combine.with(3, 'review/left.json').with(4, 'review/right.json');
  const before = args.slice(3, 5).map(file => readFileSync(path(file)));
  run(args);
  const { rows, ...metrics } = read('summary.json');
  assert.deepEqual(metrics, {
    planned: 1, paired_coverage: { numerator: 0, denominator: 1 }, gaps: { numerator: 0, denominator: 1 },
    disagreements: { numerator: null, denominator: 0 }, insufficient_pairs: { numerator: null, denominator: 0 },
    decisive_consensus: { numerator: null, denominator: 0 }, unsupported_consensus: { numerator: null, denominator: 0 },
    engine_agreement: { numerator: null, denominator: 0 }
  });
  assert.deepEqual(rows[0].votes, { left: null, right: null });
  assert.deepEqual(args.slice(3, 5).map(file => readFileSync(path(file))), before);
  assert.equal(statSync(path('summary.json')).mode & 0o777, 0o600);
  run(args, true);
});

test('join rejects swapped, foreign, malformed and changed frozen inputs', t => {
  const p = project(t);
  const { run, read, path, save, diagnosis } = p;
  run(prepare);
  run(['prepare', 'diagnosis.json', 'another']);
  const [id] = ballots(p, ['pass'], ['pass']);
  run(combine.with(3, 'right.json').with(4, 'left.json'), true);
  run(combine.with(4, 'left.json'), true);
  run(combine.with(3, 'another/left.json'), true);
  const [token] = read('left.json');
  for (const rows of [[[id, 'secret']], [['unknown', 'pass']], [[id, null], [id, 'pass']]]) {
    save('invalid.json', [token, rows]);
    run(combine.with(3, 'invalid.json'), true);
  }
  writeFileSync(path('invalid.json'), ' '.repeat(1024 * 1024 + 1));
  run(combine.with(3, 'invalid.json'), true);
  for (const file of ['key.json', 'packet.json']) {
    const name = `review/${file}`;
    const original = readFileSync(path(name));
    writeFileSync(path(name), Buffer.concat([original, Buffer.from('\n')]));
    run(combine, true);
    writeFileSync(path(name), original);
  }
  save('diagnosis.json', { ...diagnosis, summary: { planned: 1, pass: 1 } });
  run(combine, true);
  assert.equal(existsSync(path('summary.json')), false);
});

test('prepare rejects foreign fields, out-of-bounds data and inconsistent confirmation records', t => {
  const { run, save, path, diagnosis } = project(t);
  const { confirmation, ...v1Slot } = success;
  for (const patch of [
    { version: 1 }, { experiment_id: 'secret' }, { suite_revision: 'secret' }, { provider: 'secret' },
    { slots: [] }, { summary: { planned: 0 } }, { summary: { planned: 1, pass: 0.5 } }, { summary: { planned: 1, pass: 2 } },
    ...[
      v1Slot, { ...success, model: 'secret' }, { ...absent, confirmation },
      { ...success, confirmation: { ...confirmation, source: 'secret' } },
      { ...success, confirmation: { ...confirmation, state: 'neither' } },
      { ...success, confirmation: { ...confirmation, state: 'secret' } },
      { ...success, confirmation: { ...confirmation, order_id: 'secret' } },
      { ...success, steps: [cancel] }, { ...success, steps: [persisted, cancel] },
      { ...success, steps: Array(11).fill(persisted) },
      { ...success, steps: [cancel, { ...persisted, order_id: 'secret' }] }
    ].map(slot => ({ slots: [slot] }))
  ]) {
    save('diagnosis.json', { ...diagnosis, ...patch });
    run(prepare, true);
  }
  save('original.json', diagnosis);
  symlinkSync(path('original.json'), path('linked.json'));
  run(prepare.with(1, 'linked.json'), true);
  writeFileSync(path('diagnosis.json'), JSON.stringify(diagnosis) + ' '.repeat(1024 * 1024));
  run(prepare, true);
  assert.equal(existsSync(path('review')), false);
});

test('prepare rejects impossible confirmation timelines before issuing any packet', t => {
  const pending = { action: 'reload', state: 'neither' };
  for (const limit of [10, 20]) {
    const fill = limit === 10 ? [] : Array(11).fill(absent);
    const boundary = [...Array(limit - 2).fill(pending), cancel];
    const valid = project(t, [{ ...coordinator, steps: boundary }, ...fill]);
    valid.run(prepare);
    const tester = project(t, [{ ...success, steps: [...boundary, persisted], stop: 'step-limit' }, ...fill]);
    tester.run(prepare);
    for (const sample of [valid, tester]) {
      assert.equal(sample.read('review/packet.json').find(row => row.window.confirmation).window.steps.length, limit);
    }
    const p = project(t, [success, ...fill]);
    for (const slot of [
      { ...coordinator, steps: [pending, ...boundary] },
      ...['time-limit', 'step-limit', 'token-limit', 'invalid-response', 'invalid-usage', 'provider-error', 'browser-error'].map(stop => ({ ...coordinator, stop })),
      { ...coordinator, steps: [], confirmation: { source: 'coordinator', state: 'both' }, outcome: 'failure' },
      { ...coordinator, steps: [cancel, persisted] },
      { ...coordinator, initial: 'target-only' },
      { ...coordinator, steps: [{ ...cancel, state: 'neither' }] },
      { ...success, steps: [persisted] },
      { ...success, steps: [{ ...persisted, state: null }, cancel, persisted] },
      { ...success, steps: [cancel, pending, { ...cancel, state: 'both' }, persisted] },
      { ...success, steps: [cancel, { ...persisted, state: null }], confirmation: { source: 'tester', state: null } }
    ]) {
      p.save('diagnosis.json', { ...p.diagnosis, slots: [slot, ...fill] });
      p.run(prepare, true);
      assert.equal(existsSync(p.path('review')), false);
    }
  }
});

test('version 1 keeps immediate success without a reload under the old rubric', t => {
  const p = project(t, [{ ...success, steps: [cancel], confirmation: null }]);
  const { run, read, save, diagnosis } = p;
  run(prepare, true, 'stop-review');
  const immediate = { stop: 'finish', outcome: 'pass', initial: 'neither', steps: [cancel] };
  save('diagnosis.json', { ...diagnosis, version: 1, slots: [immediate] });
  run(prepare, true);
  run(prepare, false, 'stop-review');
  const [id] = ballots(p, ['pass'], ['pass']);
  assert.deepEqual(read('review/packet.json'), [{ id, window: { initial: 'neither', steps: [cancel] } }]);
  run(combine, false, 'stop-review');
  assert.equal(read('summary.json').agreements, 1);
});
