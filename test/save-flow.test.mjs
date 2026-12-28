import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { startServer } from '../examples/save-flow/server.mjs';

test('serves only the desk and shelf as read-only loopback pages', async (t) => {
  const { origin, close } = await startServer();
  t.after(close);
  assert.match(origin, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);

  for (const [path, heading] of [['/', 'Reading desk'], ['/shelf', 'Bookshelf']]) {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'text/html; charset=utf-8');
    assert.equal(response.headers.get('cache-control'), 'no-store');
    assert.equal(response.headers.get('set-cookie'), null);
    assert.ok((await response.text()).includes(`<h1>${heading}</h1>`));
  }

  for (const path of ['/save', '/shelf?save=1', '/explore.json', '/server.mjs']) {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('content-type'), 'text/plain; charset=utf-8');
    await response.text();
  }
  for (const method of ['POST', 'HEAD', 'PUT', 'OPTIONS']) {
    const response = await fetch(`${origin}/shelf`, { method });
    assert.equal(response.status, 405);
    assert.equal(response.headers.get('allow'), 'GET');
    await response.text();
  }
});

test('serves all five variants concurrently and rejects unsupported variants', async (t) => {
  const variants = ['working', 'branch', 'transient', 'preexisting', 'wrong-item'];
  const servers = await Promise.all(variants.map(async (variant) => {
    const server = await startServer(variant);
    t.after(server.close);
    return server;
  }));

  assert.equal(new Set(servers.map(({ origin }) => origin)).size, variants.length);
  const desks = await Promise.all(servers.map(async ({ origin }) => {
    const response = await fetch(origin);
    assert.equal(response.status, 200);
    return response.text();
  }));
  assert.match(desks[3], /<h2>Paper Moon saved<\/h2>/);
  await assert.rejects(startServer('unknown'), RangeError);
});

test('close settles concurrent calls with an incomplete request', { timeout: 5000 }, async (t) => {
  const { origin, close } = await startServer();
  t.after(close);
  const socket = connect(Number(new URL(origin).port), '127.0.0.1');
  t.after(() => socket.destroy());
  await once(socket, 'connect');
  const disconnected = new Promise((resolve) => socket.once('close', resolve));
  socket.on('error', (error) => assert.equal(error.code, 'ECONNRESET'));
  socket.write('GET / HTTP/1.1\r\n');

  await Promise.all([close(), close(), disconnected]);
  await assert.rejects(fetch(origin), (error) => error.cause?.code === 'ECONNREFUSED');
});

test('navigation and rejected writes do not alter a running or restarted fixture', async (t) => {
  const first = await startServer('branch');
  t.after(first.close);
  const initialDesk = await (await fetch(first.origin)).text();
  assert.match(initialDesk, /Paper Moon is not saved\./);
  await (await fetch(`${first.origin}/shelf`)).text();
  await (await fetch(`${first.origin}/shelf`, { method: 'POST', body: 'save=Paper Moon' })).text();
  assert.equal(await (await fetch(first.origin)).text(), initialDesk);
  await first.close();

  const restarted = await startServer('branch');
  t.after(restarted.close);
  assert.equal(await (await fetch(restarted.origin)).text(), initialDesk);
});

test('the desk and shelf expose the exploration markers and native controls', async (t) => {
  for (const variant of ['working', 'branch']) {
    const { origin, close } = await startServer(variant);
    t.after(close);
    const desk = await (await fetch(origin)).text();
    const shelf = await (await fetch(`${origin}/shelf`)).text();
    for (const html of [desk, shelf]) {
      assert.match(html, /role="status" aria-label="Sand Atlas unchanged">Sand Atlas unchanged</);
      assert.match(html, /Paper Moon is not saved\./);
      assert.doesNotMatch(html, /<form\b/);
    }
    assert.doesNotMatch(desk, />Save Paper Moon<|<h2>Paper Moon saved<\/h2>/);
    assert.match(shelf, /<button\b[^>]*>Save Paper Moon<\/button>/);
    if (variant === 'working') {
      assert.match(desk, /<a href="\/shelf">Open shelf<\/a>/);
      assert.doesNotMatch(desk, />Show books</);
    } else {
      assert.match(desk, /<button\b[^>]*>Show books<\/button>/);
      assert.match(desk, /<a href="\/shelf" hidden>Open shelf<\/a>/);
    }
  }
});

test('the exploration config is the shared bounded contract', async () => {
  const file = new URL('../examples/save-flow/explore.json', import.meta.url);
  const config = JSON.parse(await readFile(file, 'utf8'));
  config.choices.sort((a, b) => a.name.localeCompare(b.name, 'en'));
  assert.deepEqual(config, {
    version: 1,
    path: '/',
    before: { role: 'heading', name: 'Reading desk' },
    goal: { role: 'heading', name: 'Paper Moon saved' },
    preserve: { role: 'status', name: 'Sand Atlas unchanged' },
    choices: [
      { role: 'link', name: 'Open shelf', path: '/shelf' },
      { role: 'button', name: 'Save Paper Moon' },
      { role: 'button', name: 'Show books' },
    ],
    max_steps: 4,
    require_reload: true,
  });
});

test('an incomplete request cannot hold a connection open', { timeout: 4000 }, async (t) => {
  const { origin, close } = await startServer();
  t.after(close);
  const socket = connect(Number(new URL(origin).port), '127.0.0.1');
  t.after(() => socket.destroy());
  await once(socket, 'connect');
  const disconnected = once(socket, 'close');
  socket.resume();
  socket.write('GET / HTTP/1.1\r\n');
  await disconnected;
});

test('the standalone command prints the chosen variant origin and exits on SIGTERM', { timeout: 5000 }, async (t) => {
  const entry = fileURLToPath(new URL('../examples/save-flow/server.mjs', import.meta.url));
  const child = spawn(process.execPath, [entry, 'preexisting']);
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  });
  const lines = createInterface({ input: child.stdout });
  t.after(() => lines.close());
  const exit = once(child, 'exit');
  const [origin] = await Promise.race([
    once(lines, 'line'),
    exit.then(([code]) => assert.fail(`Server exited before startup (exit ${code})`)),
  ]);
  assert.match(origin, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
  assert.match(await (await fetch(origin)).text(), /<h2>Paper Moon saved<\/h2>/);
  child.kill('SIGTERM');
  assert.deepEqual(await exit, [0, null]);
});
