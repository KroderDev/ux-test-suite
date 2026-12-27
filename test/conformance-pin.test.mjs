import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const conformance = fileURLToPath(new URL('../scripts/conformance.mjs', import.meta.url));
const schemaNames = ['assertions', 'experiment', 'persona', 'result', 'scenario'];

function checkout(t, version) {
  const engine = mkdtempSync(join(tmpdir(), 'ux-engine-pin-'));
  t.after(() => rmSync(engine, { recursive: true, force: true }));
  writeFileSync(join(engine, 'package.json'), JSON.stringify({ version }));
  return engine;
}

function schemas(t, names) {
  const engine = checkout(t, '0.3.0');
  const dir = join(engine, 'schemas', 'v1');
  mkdirSync(dir, { recursive: true });
  for (const name of names) writeFileSync(join(dir, `${name}.schema.json`), '{}\n');
  writeFileSync(join(dir, 'SHA256SUMS'), 'upstream metadata is not a source of trust\n');
  return engine;
}

function verifyPin(engine) {
  const result = spawnSync(process.execPath, [conformance, engine, '--verify-pin'], { encoding: 'utf8' });
  assert.ifError(result.error);
  return result;
}

test('rejects an engine version other than the pinned release', (t) => {
  const { status, stderr } = verifyPin(checkout(t, '0.1.0'));
  assert.equal(status, 1);
  assert.match(stderr, /package\.json: expected engine version 0\.3\.0, got 0\.1\.0/);
});

test('rejects missing and unexpected schema entries', (t) => {
  const engine = schemas(t, ['assertions', 'experiment', 'persona', 'scenario', 'extra']);
  const { status, stderr } = verifyPin(engine);
  assert.equal(status, 1);
  assert.match(stderr, /schemas\/v1:.*missing result\.schema\.json; unexpected extra\.schema\.json/);
});

test('rejects changed schema bytes even with the expected version and inventory', (t) => {
  const { status, stderr } = verifyPin(schemas(t, schemaNames));
  assert.equal(status, 1);
  assert.match(stderr, /schemas\/v1\/assertions\.schema\.json:.*SHA-256 mismatch/);
});
