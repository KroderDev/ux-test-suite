import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';

const success = {
  stop: 'finish', outcome: 'pass', initial: 'neither',
  steps: [{ action: 'cancel-target', state: 'target-only' }, { action: 'reload', state: 'target-only' }]
};
const absent = { stop: null, outcome: 'absent', initial: null, steps: [] };

function project(t, slots = [success]) {
  const cwd = mkdtempSync(join(tmpdir(), 'stop-review-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = name => join(cwd, name);
  const read = name => JSON.parse(readFileSync(path(name)));
  const save = (name, value) => writeFileSync(path(name), JSON.stringify(value));
  const diagnosis = {
    version: 1, suite_revision: 'a'.repeat(64),
    experiment_id: slots.length === 1 ? 'order-cancellation-smoke' : 'order-cancellation',
    summary: { planned: slots.length, private_count: 1 }, slots
  };
  save('input', diagnosis);
  function run(args, fails = false) {
    const result = spawnSync(process.execPath, [resolve('scripts/stop-review.mjs'), ...args], { cwd, encoding: 'utf8' });
    assert.equal(result.stdout, '');
    assert.equal(result.stderr, fails ? 'Review failed.\n' : '');
    assert.equal(result.status, fails ? 1 : 0);
  }
  return { path, read, save, diagnosis, run };
}

const prepare = ['prepare', 'input', 'review'];
const combine = ['join', 'input', 'review', 'review/left.json', 'review/right.json', 'summary'];

test('synthetic pairs separate evaluator agreement from tester discrepancies and exclude gaps', t => {
  const blocked = { stop: 'blocked', outcome: 'blocked', initial: 'sign-in-required', steps: [] };
  const failure = { ...success, outcome: 'failure', steps: [{ action: 'cancel-target', state: 'both' }] };
  const { read, save, run } = project(t, [
    success, failure, blocked, { ...success, stop: 'blocked', outcome: 'blocked' },
    success, success, success, absent, { ...success, outcome: 'unverified' },
    { ...success, stop: 'browser-error', outcome: 'infrastructure_failure' },
    { ...success, steps: [{ action: 'reload', state: null }] }, success
  ]);
  run(prepare);
  const { mapping } = read('review/key.json');
  const votes = ['pass', 'failure', 'blocked', 'pass', 'insufficient', 'pass', 'pass', 'pass', 'pass', 'pass', 'pass', 'pass'];
  for (const side of ['left', 'right']) {
    const file = `review/${side}.json`;
    const rows = mapping.map(([id], i) => [id, votes[i]]);
    if (side === 'right') {
      rows[5][1] = 'failure';
      rows[6][1] = null;
      rows.pop();
    }
    save(file, [read(file)[0], rows.reverse()]);
  }
  run(combine);
  assert.deepEqual(read('summary'), {
    planned: 12, observed: 8, gaps: 4, paired: 10, disagreements: 1, insufficient: 1,
    decisive: 4, agreements: 3,
    finish: { compared: 2, discrepancies: 1 }, blocked: { compared: 2, discrepancies: 1 }
  });
});

test('blank ballots leave disagreement and agreement unknown and cannot overwrite results', t => {
  const { run, read, path } = project(t);
  run(prepare);
  run(combine);
  assert.equal(statSync(path('summary')).mode & 0o777, 0o600);
  assert.deepEqual(read('summary'), {
    planned: 1, observed: 1, gaps: 0, paired: 0, disagreements: null, insufficient: 0,
    decisive: 0, agreements: null,
    finish: { compared: 0, discrepancies: null }, blocked: { compared: 0, discrepancies: null }
  });
  run(combine, true);
});

test('join rejects reused sides, foreign or invalid votes and changes to the frozen files', t => {
  const { path, read, run, save, diagnosis } = project(t);
  run(prepare);
  run(['prepare', 'input', 'again']);
  const [token, [[id]]] = read('review/left.json');
  for (const rows of [[[id, 'secret']], [['unknown', 'pass']], [[id, null], [id, 'pass']]]) {
    save('changed', [token, rows]);
    run(combine.with(3, 'changed'), true);
  }
  run(combine.with(3, 'review/right.json'), true);
  run(combine.with(3, 'again/left.json'), true);
  for (const file of ['key', 'packet']) {
    const name = `review/${file}.json`;
    const original = readFileSync(path(name));
    save(name, read(`again/${file}.json`));
    run(combine, true);
    writeFileSync(path(name), original);
  }
  save('input', { ...diagnosis, summary: { planned: 1 } });
  run(combine, true);
  writeFileSync(path('input'), '\ufeff' + JSON.stringify(diagnosis));
  run(combine, true);
  assert.equal(existsSync(path('summary')), false);
});

test('rejects unexpected private fields, invalid plans, counts, states and unsafe files before output', t => {
  const { save, diagnosis, path, run } = project(t);
  for (const patch of [
    { model: 'secret' }, { version: 2 }, { experiment_id: 'unknown' }, { suite_revision: 'Z'.repeat(64) },
    { slots: [] }, { summary: {} }, { summary: { planned: 1, total: 2 } }, { summary: { planned: 1, raw: 'secret' } },
    ...[
      { user: 'secret' }, { stop: null }, { outcome: 'absent' }, { initial: 'secret' },
      { steps: Array(11).fill(success.steps[0]) }, { steps: [{ ...success.steps[0], url: 'secret' }] },
      { steps: [{ action: 'reload', state: ['neither'] }] }, { steps: [{ action: 'secret', state: null }] }
    ].map(fields => ({ slots: [{ ...success, ...fields }] }))
  ]) {
    save('input', { ...diagnosis, ...patch });
    run(prepare, true);
  }
  save('source', diagnosis);
  symlinkSync(path('source'), path('link'));
  run(['prepare', 'link', 'review'], true);
  writeFileSync(path('input'), JSON.stringify(diagnosis) + ' '.repeat(1024 * 1024));
  run(prepare, true);
  assert.equal(existsSync(path('review')), false);
});

test('preparation gives both sides only fresh opaque IDs, observations and blank votes', t => {
  const { path, read, run } = project(t);
  run(prepare);
  assert.equal(statSync(path('review')).mode & 0o777, 0o700);
  for (const file of ['packet', 'key', 'left', 'right']) {
    assert.equal(statSync(path(`review/${file}.json`)).mode & 0o777, 0o600);
  }
  const packet = read('review/packet.json');
  const id = packet[0].id;
  assert.match(id, /^[a-f0-9-]{36}$/);
  assert.deepEqual(packet, [{ id, window: { initial: 'neither', steps: success.steps } }]);
  const tokens = ['left', 'right'].map(side => {
    const [token, rows] = read(`review/${side}.json`);
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.deepEqual(rows, [[id, null]]);
    return token;
  });
  assert.notEqual(...tokens);
  run(['prepare', 'input', 'again']);
  assert.notEqual(read('again/packet.json')[0].id, id);
  run(prepare, true);
});
