import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

function exercise(...args) {
  const cwd = mkdtempSync(join(tmpdir(), 'authoring-caller-'));
  const script = fileURLToPath(new URL('../scripts/authoring-install.mjs', import.meta.url));
  try {
    const result = spawnSync(process.execPath, [script, ...args], {
      cwd,
      env: {},
      encoding: 'utf8',
      timeout: 10_000,
    });
    if (result.error) throw result.error;
    assert.equal(result.status, 0, result.stderr);
    assert.deepEqual(readdirSync(cwd), []);
    return result.stdout;
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
}

test('the standalone exercise installs the text package without an engine or existing suite', () => {
  assert.match(exercise(), /Installed 10 text files and prepared the worked example in a fresh project\./);
});

const engine = process.env.AUTHORING_ENGINE_DIR;

test('installed workflow examples distinguish format errors from review findings', { skip: !engine }, () => {
  const output = exercise(engine);
  assert.match(output, /Persona: same goal and starting point; distinct behavior accepted, duplicate behavior rejected in review\./);
  assert.match(output, /Experiment: 4 runs \(40 steps, 360 run-seconds\); 8-run two-factor plan rejected in review\./);
  assert.match(output, /Suite review: isolated brief accepted; stale reference rejected by validation and leaked evidence rejected in review\./);
});
