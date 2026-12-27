import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { connect } from 'node:net';
import { test } from 'node:test';
import { startServer } from '../examples/reading-list/server.mjs';

test('serves the working reading list only from the loopback origin', async (t) => {
  const server = await startServer();
  t.after(() => server.close());

  assert.equal(new URL(server.origin).hostname, '127.0.0.1');
  const response = await fetch(server.origin);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^text\/html; charset=utf-8$/);
  assert.match(html, /<h1 id="list-heading">Reading list<\/h1>/);
  assert.match(html, /name="viewport"/);
  assert.match(html, /Save for later/);
  assert.match(html, /heading\.textContent = 'Saved for later'/);
  assert.match(html, /status\.textContent = 'Saved to your reading list'/);
});

test('provides a separate broken route whose control does not update the heading', async (t) => {
  const server = await startServer();
  t.after(() => server.close());

  const response = await fetch(`${server.origin}/broken`);
  const html = await response.text();

  assert.equal(response.status, 200);
  assert.match(html, /<h1 id="list-heading">Reading list<\/h1>/);
  assert.match(html, /Save for later/);
  assert.match(html, /data-variant="broken"/);
  assert.match(html, /status\.textContent = 'Saved to your reading list'/);
  assert.doesNotMatch(html, /heading\.textContent = 'Saved for later'/);
});

test('rejects non-GET methods and paths that are not explicitly served', async (t) => {
  const server = await startServer();
  t.after(() => server.close());

  const methodResponse = await fetch(server.origin, { method: 'POST' });
  const pathResponse = await fetch(`${server.origin}/other`);

  assert.equal(methodResponse.status, 405);
  assert.equal(methodResponse.headers.get('allow'), 'GET');
  assert.equal(pathResponse.status, 404);
});

test('closes the listening socket during teardown', async () => {
  const server = await startServer();
  await server.close();

  await assert.rejects(fetch(server.origin), (error) => error.cause.code === 'ECONNREFUSED');
});

test('exits promptly on SIGTERM with an incomplete request', { timeout: 4000 }, async (t) => {
  const proc = spawn(process.execPath, ['examples/reading-list/server.mjs']);
  t.after(() => {
    if (proc.exitCode === null) proc.kill('SIGKILL');
  });
  const [line] = await once(proc.stdout, 'data');
  const socket = connect(Number(new URL(line.toString().trim()).port), '127.0.0.1');
  t.after(() => socket.destroy());
  await once(socket, 'connect');
  socket.write('GET / HTTP/1.1\r\n');
  const response = await fetch(line.toString().trim());
  await response.text();
  const exit = once(proc, 'exit');
  proc.kill('SIGTERM');
  assert.deepEqual(await exit, [0, null]);
});
