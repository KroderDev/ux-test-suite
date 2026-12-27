import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const validator = fileURLToPath(new URL('../scripts/validate.mjs', import.meta.url));
const suite = {
  'scenarios/cancel-order.md': '---\nversion: 1\nid: cancel-order\n---\n# Cancel an order\n',
  'assertions/cancel-order.yaml': 'version: 1\nscenario_id: cancel-order\nchecks: [{ id: visibly-canceled }]\n',
  'personas/new-shopper.md': '---\r\nversion: 1\r\nid: new-shopper\r\n---\r\n# New shopper\r\n',
  'experiments/cancellation.yaml': 'version: 1\nid: "cancellation"\nscenario_ids: [cancel-order]\npersona_ids:\n  - new-shopper\n',
};

function run(t, changes = {}) {
  const cwd = mkdtempSync(join(tmpdir(), 'ux-suite-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const [name, content] of Object.entries({ ...suite, ...changes })) {
    const path = join(cwd, name);
    mkdirSync(dirname(path), { recursive: true });
    if (content !== null) writeFileSync(path, content);
  }
  const result = spawnSync(process.execPath, [validator], { cwd, encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

test('accepts a suite with paired assertions and resolved experiment references', (t) => {
  const { status, stderr } = run(t);
  assert.equal(status, 0, stderr);
  assert.equal(stderr, '');
});

test('rejects malformed YAML with the offending file in the diagnostic', (t) => {
  const { status, stderr } = run(t, { 'experiments/cancellation.yaml': 'id: [cancellation\n' });
  assert.equal(status, 1);
  assert.match(stderr, /experiments\/cancellation\.yaml:.*YAML/);
});

test('reports invalid, mismatched, and duplicate IDs', (t) => {
  const { status, stderr } = run(t, {
    'personas/new-shopper.md': '---\nid: New_Shopper\n---\n',
    'experiments/second.yaml': suite['experiments/cancellation.yaml'],
    'assertions/cancel-order.yaml': 'scenario_id: cancel-order\nchecks: [{ id: visible }, { id: visible }, { id: Nope }]\n',
  });
  assert.equal(status, 1);
  assert.match(stderr, /personas\/new-shopper\.md:.*id.*lowercase/);
  assert.match(stderr, /experiments\/second\.yaml:.*id.*filename stem/);
  assert.match(stderr, /experiments\/second\.yaml:.*duplicate id/);
  assert.match(stderr, /assertions\/cancel-order\.yaml:.*duplicate check id/);
  assert.match(stderr, /assertions\/cancel-order\.yaml:.*checks\[2\]\.id.*lowercase/);
});

test('reports both missing and orphaned scenario assertions', (t) => {
  const { status, stderr } = run(t, {
    'assertions/cancel-order.yaml': null,
    'assertions/orphan.yaml': 'scenario_id: orphan\nchecks: [{ id: visible }]\n',
  });
  assert.equal(status, 1);
  assert.match(stderr, /scenarios\/cancel-order\.md:.*missing assertions/);
  assert.match(stderr, /assertions\/orphan\.yaml:.*missing scenario/);
});

test('reports unknown and malformed experiment references', (t) => {
  const { status, stderr } = run(t, {
    'experiments/cancellation.yaml': 'id: cancellation\nscenario_ids: [missing-case, 12]\npersona_ids: [missing-shopper]\n',
    'experiments/scalar.yaml': 'id: scalar\nscenario_ids: cancel-order\npersona_ids: [new-shopper]\n',
  });
  assert.equal(status, 1);
  assert.match(stderr, /experiments\/cancellation\.yaml:.*unknown scenario ID "missing-case"/);
  assert.match(stderr, /experiments\/cancellation\.yaml:.*scenario_ids\[1\].*lowercase/);
  assert.match(stderr, /experiments\/cancellation\.yaml:.*unknown persona ID "missing-shopper"/);
  assert.match(stderr, /experiments\/scalar\.yaml:.*scenario_ids.*list/);
});

test('rejects duplicate YAML keys and missing Markdown front matter', (t) => {
  const { status, stderr } = run(t, {
    'personas/new-shopper.md': '# New shopper\n\n---\nid: new-shopper\n---\n',
    'experiments/cancellation.yaml': 'id: cancellation\nid: overwritten\n',
  });
  assert.equal(status, 1);
  assert.match(stderr, /personas\/new-shopper\.md:.*missing YAML front matter/);
  assert.match(stderr, /experiments\/cancellation\.yaml:.*Map keys must be unique/);
});
