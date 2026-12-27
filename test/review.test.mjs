import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { score } from '../scripts/benchmark.mjs';

const plan = JSON.parse(readFileSync(new URL('../benchmark/v1.json', import.meta.url)));
const read = path => JSON.parse(readFileSync(path));
const write = (path, value) => writeFileSync(path, JSON.stringify(value));

function run(...args) {
  return spawnSync(process.execPath, [join(import.meta.dirname, '../scripts/review.mjs'), ...args], { encoding: 'utf8' });
}

function prepare(t) {
  const dir = mkdtempSync(join(tmpdir(), 'private-token-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const viewport = { width: 390, height: 720, text: 'private-token' };
  const before = { viewport, overflow: 0, target: { x: 1, y: 1, width: 20, height: 20 } };
  const measurements = [{ before, after: { ...before, overflow: 7 }, condition: 'clean', shifts: { status: 'unsupported' }, findings: ['unexpected-shift'] }];
  const names = [
    { control: 'target', rule_id: 'control-name', outcome: 'pass', observation: 'name-present' },
    { control: 'quantity', rule_id: 'control-name', outcome: 'unavailable', observation: 'not-requested' }
  ];
  const focus_order = [{ key: 'Tab', focus: 'target', label: 'private-token' }];
  const keyboard = { rule_id: 'keyboard-target', control: 'target', outcome: 'pass', observation: 'activated', focus_order };
  const reports = [
    { version: 1, fixtureRevision: plan.layout, measurements },
    { version: 1, fixture_revision: plan.keyboard, cases: [{ viewport, names, keyboard, variant: 'defect' }] },
    { version: 1, suite_revision: plan.shop, kind: 'scripted-controls', cases: [], summary: 'private-token' }
  ];
  const paths = ['layout', 'keyboard', 'matrix'].map(name => join(dir, `${name}.json`));
  paths.forEach((path, i) => write(path, reports[i]));
  const review = join(dir, 'review');
  const result = run('prepare', '7', dir, review);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  const packet = read(join(review, 'packet.json'));
  return { dir, review, paths, reports, packet };
}

test('prepare privately shuffles fresh opaque windows and projects only observed measurements', t => {
  const { packet, review, dir } = prepare(t);
  assert.equal(packet.length, 30);
  assert.equal(new Set(packet.map(item => item.id)).size, 30);
  assert.doesNotMatch(JSON.stringify(packet), /private-token|unexpected-shift|clean|defect|pass|condition|variant|score|findings|layout\/|keyboard\//);
  assert.deepEqual(packet.map(item => item.window).filter(Boolean).sort((a, b) => Object.keys(a)[0].localeCompare(Object.keys(b)[0])), [
    { focus: ['target'], enterActivated: true }, { named: true }, { overflowPx: 7 }
  ]);
  assert.equal(statSync(review).mode & 0o077, 0);
  for (const name of ['key', 'packet', 'left', 'right']) assert.equal(statSync(join(review, `${name}.json`)).mode & 0o077, 0);
  const other = join(dir, 'other');
  assert.equal(run('prepare', '7', dir, other).status, 0);
  const fresh = read(join(other, 'packet.json'));
  assert.notDeepEqual(packet.map(item => item.rule), fresh.map(item => item.rule));
  assert.ok(fresh.every(item => !packet.some(old => old.id === item.id)));
});

test('join maps paired initial choices including insufficient while keeping gaps and omitting unpaired votes', t => {
  const { dir, reports, packet, review } = prepare(t);
  const left = join(review, 'left.json');
  const right = join(review, 'right.json');
  const out = join(dir, 'batch.json');
  const a = read(left), b = read(right);
  const overflow = packet.findIndex(item => item.window?.overflowPx === 7);
  const gap = packet.findIndex(item => item.window === null);
  const name = packet.findIndex(item => item.window?.named);
  a[1][overflow][1] = 'problem';
  b[1][overflow][1] = 'clean';
  a[1][gap][1] = b[1][gap][1] = 'insufficient';
  a[1][name][1] = 'clean';
  b[1].reverse();
  write(left, a);
  write(right, b);
  const result = run('join', dir, review, left, right, out);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
  const batch = read(out);
  assert.ok(statSync(out).size <= 16384);
  assert.equal(statSync(out).mode & 0o077, 0);
  assert.equal(readFileSync(out, 'utf8'), JSON.stringify(batch));
  assert.equal(batch.reviews.length, 2);
  const missing = batch.reviews.find(([slot]) => batch.score.gaps.includes(slot));
  assert.ok(missing);
  assert.deepEqual(batch.reviews.sort(), [[missing[0], 'insufficient', 'insufficient'], ['layout/390x720/clean/horizontal-overflow', 'problem', 'clean']].sort());
  assert.deepEqual(batch, { batch: 7, score: score(...reports), reviews: batch.reviews });
});

function reject(...args) {
  const result = run(...args);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, '');
  assert.equal(result.stderr, 'Review failed.\n');
}

test('blank templates preserve zero review coverage and never overwrite or redirect the export', t => {
  const { dir, review } = prepare(t);
  const args = ['join', dir, review, join(review, 'left.json'), join(review, 'right.json')];
  const out = join(dir, 'batch.json');
  const alias = join(dir, 'alias');
  symlinkSync(dir, alias);
  reject(...args, join(alias, 'batch.json'));
  assert.equal(run(...args, out).status, 0);
  assert.deepEqual(read(out).reviews, []);
  reject(...args, out);
});

test('join rejects duplicate, unknown or malformed choices, reused sides and foreign packets', t => {
  const { dir, review } = prepare(t);
  const left = join(review, 'left.json');
  const right = join(review, 'right.json');
  const out = join(dir, 'batch.json');
  const [token, rows] = read(left);
  for (const row of [rows[0], ['private-token', 'clean'], [rows[1][0], 'pass'], [rows[1][0], 'problem', 1]]) {
    write(left, [token, [rows[0], row]]);
    reject('join', dir, review, left, right, out);
  }
  reject('join', dir, review, right, right, out);
  const foreign = prepare(t);
  reject('join', dir, review, join(foreign.review, 'left.json'), right, out);
  assert.equal(existsSync(out), false);
});

test('join requires the exact frozen mapping, observations, batch and packet', t => {
  const { dir, review, paths } = prepare(t);
  const out = join(dir, 'batch.json');
  const key = join(review, 'key.json');
  const packet = join(review, 'packet.json');
  for (const [path, change] of [
    [key, data => data.batch++],
    [key, data => data.mapping[0] = data.mapping[1]],
    [key, data => data.mapping.reverse()],
    [packet, data => data.reverse()],
    [paths[0], data => data.measurements[0].after.overflow++]
  ]) {
    const original = readFileSync(path);
    const data = read(path);
    change(data);
    write(path, data);
    reject('join', dir, review, join(review, 'left.json'), join(review, 'right.json'), out);
    writeFileSync(path, original);
  }
  assert.equal(existsSync(out), false);
});

test('prepare refuses overwrites, symlinks, oversized and incompatible inputs without disclosing paths', t => {
  const { dir, review, paths, reports } = prepare(t);
  const other = join(dir, 'other');
  reject('prepare', '1', dir, review);
  reject('prepare', '0', dir, other);
  write(paths[0], { ...reports[0], fixtureRevision: 'private-token' });
  reject('prepare', '1', dir, other);
  write(paths[0], { ...reports[0], note: 'x'.repeat(1024 * 1024) });
  reject('prepare', '1', dir, other);
  rmSync(paths[0]);
  const target = join(dir, 'target');
  write(target, reports[0]);
  symlinkSync(target, paths[0]);
  reject('prepare', '1', dir, other);
  assert.equal(existsSync(other), false);
});

test('cart windows distinguish a missing line from unknown reload evidence without exposing run text', t => {
  const { dir, reports, paths } = prepare(t);
  const run_id = 'private-token';
  const evidence = {};
  const observations = ['inspect', 'submit', 'correct', 'reload'].map((action, i) => {
    const id = `step-${i + 1}`;
    const evidence_ref = `${run_id}-${id}`;
    const states = ['cart navy-1 sand-1 quantity draft submit draft-0', 'cart navy-1 sand-1 quantity range-error submit draft-0',
      'cart navy-2 quantity draft submit draft-2', 'cart navy-2 sand-1 quantity draft submit draft-2'];
    evidence[evidence_ref] = { state: states[i].split(' ') };
    return { id, action, run_id, evidence_ref };
  });
  const scenario_id = 'recover-cart-quantity';
  const gaps = plan.subjects[scenario_id].rules.map(check_id => ({ check_id }));
  const result = { version: 1, suite_revision: plan.shop, run_id, observations, scenario_id, findings: [], outcome: 'unverified',
    persona_id: 'synthetic-customer', model: 'scripted', repetition: 1, duration_ms: 1 };
  reports[2].cases.push({ result, gaps, variant: 'quantity-clean', evidence });
  function windows(name) {
    write(paths[2], reports[2]);
    const review = join(dir, name);
    assert.equal(run('prepare', '7', dir, review).status, 0);
    const packet = read(join(review, 'packet.json'));
    assert.doesNotMatch(JSON.stringify(packet), /private-token|quantity-clean|navy|sand|unverified/);
    return packet.map(item => item.window).filter(Boolean);
  }
  const full = windows('full');
  assert.deepEqual(full.find(item => item.saved === 'absent'), { before: 1, saved: 'absent', reload: 1 });
  assert.deepEqual(full.find(item => item.saved === 2), { before: 1, saved: 2, reload: 2 });
  evidence[observations[3].evidence_ref].state = ['private-token'];
  const partial = windows('partial');
  assert.equal(partial.length, 4);
  assert.deepEqual(partial.find(item => item.rangeMessage), { submitted: 0, rangeMessage: true });
});
