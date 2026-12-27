import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

test('the standalone exercise installs the text package without an engine or existing suite', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'authoring-caller-'));
  const script = fileURLToPath(new URL('../scripts/authoring-install.mjs', import.meta.url));
  try {
    const result = spawnSync(process.execPath, [script], {
      cwd,
      env: {},
      encoding: 'utf8',
      timeout: 10_000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /Installed 7 text files and prepared the worked example in a fresh project\./);
    assert.deepEqual(readdirSync(cwd), []);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
