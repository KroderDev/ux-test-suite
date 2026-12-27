import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { startServer } from '../examples/book-finder/server.mjs';

test('serves the book search and details at an ephemeral IPv4 loopback origin', async (t) => {
  const server = await startServer();
  t.after(() => server.close());

  assert.match(server.origin, /^http:\/\/127\.0\.0\.1:[1-9]\d*$/);
  const search = await fetch(`${server.origin}/`);
  assert.equal(search.status, 200);
  assert.equal(search.headers.get('content-type'), 'text/html; charset=utf-8');
  const html = await search.text();
  assert.match(html, /<h1\b[^>]*>Book finder<\/h1>/);
  assert.match(html, /<label for="book-title">Book title<\/label>/);
  assert.match(html, /<input\b[^>]*id="book-title"[^>]*type="text"[^>]*>/);
  assert.match(html, /<button\b[^>]*type="button"[^>]*>Find book<\/button>/);
  assert.doesNotMatch(html, /<form\b/);
  assert.match(html, /<section\b[^>]*hidden[^>]*>[\s\S]*?<a href="\/details">Maps for a Paper Moon<\/a>/);

  const details = await fetch(`${server.origin}/details`);
  assert.equal(details.status, 200);
  assert.match(await details.text(), /<h1>Maps for a Paper Moon<\/h1>/);

  const method = await fetch(`${server.origin}/details`, { method: 'POST' });
  assert.equal(method.status, 405);
  assert.equal(method.headers.get('allow'), 'GET');
  assert.equal((await fetch(`${server.origin}/other`)).status, 404);
});

test('serves isolated working, broken and restyled controls at the same paths', async (t) => {
  const variants = ['broken', 'restyled', 'working'];
  const servers = [];
  for (const variant of variants) {
    const server = await startServer(variant);
    t.after(() => server.close());
    servers.push(server);
  }

  const origins = servers.map(({ origin }) => origin);
  assert.equal(new Set(origins).size, variants.length);
  const getHtml = async (origin, path) => {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200);
    return response.text();
  };
  const [brokenSearch, restyledSearch, workingSearch] = await Promise.all(origins.map((origin) => getHtml(origin, '/')));
  assert.equal(brokenSearch, workingSearch);
  assert.equal(restyledSearch, workingSearch);

  const [brokenDetails, restyledDetails, workingDetails] = await Promise.all(origins.map((origin) => getHtml(origin, '/details')));
  assert.match(brokenDetails, /<h1>Book details unavailable<\/h1>/);
  assert.equal(brokenDetails.replace('<h1>Book details unavailable</h1>', '<h1>Maps for a Paper Moon</h1>'), workingDetails);
  assert.match(restyledDetails, /<h1>Maps for a Paper Moon<\/h1>/);
  assert.match(restyledDetails, /@media \(width < 600px\)/);
  assert.doesNotMatch(workingDetails, /@media \(width < 600px\)/);

  await assert.rejects(startServer('unknown'), /expected working, broken, or restyled/i);
});

test('the v2 config describes the same five-action journey for every variant', async () => {
  const file = new URL('../examples/book-finder/journey.json', import.meta.url);
  assert.deepEqual(JSON.parse(await readFile(file, 'utf8')), {
    version: 2,
    path: '/',
    before: { role: 'heading', name: 'Book finder' },
    steps: [
      { action: 'fill', target: { role: 'textbox', name: 'Book title' }, sample: 'title' },
      { action: 'press', target: { role: 'textbox', name: 'Book title' }, key: 'Tab' },
      { action: 'press', target: { role: 'button', name: 'Find book' }, key: 'Enter' },
      { action: 'scroll', pixels: 500 },
      { action: 'activate', target: { role: 'link', name: 'Maps for a Paper Moon' }, path: '/details' },
    ],
    after: { role: 'heading', name: 'Maps for a Paper Moon' },
  });
});

test('the CLI serves the chosen variant and closes with an incomplete request', { timeout: 4000 }, async (t) => {
  const child = spawn(process.execPath, ['examples/book-finder/server.mjs', 'broken']);
  t.after(() => {
    if (child.exitCode === null && child.signalCode === null) child.kill('SIGKILL');
  });
  const lines = createInterface({ input: child.stdout });
  t.after(() => lines.close());
  const [origin] = await Promise.race([
    once(lines, 'line'),
    once(child, 'exit').then(([code]) => assert.fail(`Server exited before startup (exit ${code})`)),
  ]);
  const response = await fetch(`${origin}/details`);
  assert.equal(response.status, 200);
  assert.match(await response.text(), /<h1>Book details unavailable<\/h1>/);

  const socket = connect(Number(new URL(origin).port), '127.0.0.1');
  t.after(() => socket.destroy());
  await once(socket, 'connect');
  socket.on('error', (error) => assert.equal(error.code, 'ECONNRESET'));
  const closed = new Promise((resolve) => socket.once('close', resolve));
  socket.write('GET / HTTP/1.1\r\n');
  const exit = once(child, 'exit');
  child.kill('SIGTERM');
  assert.deepEqual(await exit, [0, null]);
  await closed;
  await assert.rejects(fetch(origin), (error) => error.cause?.code === 'ECONNREFUSED');
});
