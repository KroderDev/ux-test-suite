import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const page = (broken) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Reading list</title>
  <style>
    :root { color-scheme: light; font-family: system-ui, sans-serif; color: #1c2633; background: #f2f5f7; }
    body { margin: 0; padding: clamp(1rem, 5vw, 4rem); }
    main { max-width: 42rem; margin: 0 auto; }
    h1 { font-size: clamp(2rem, 7vw, 3rem); margin-bottom: 0.5rem; }
    .intro { color: #465465; margin-top: 0; }
    article { display: flex; align-items: center; justify-content: space-between; gap: 1.25rem; margin-top: 2rem; padding: 1.25rem; background: white; border: 1px solid #d7dfe5; border-radius: 0.75rem; }
    h2 { font-size: 1.2rem; margin: 0 0 0.35rem; }
    .author, #status { color: #465465; margin: 0; }
    button { flex: 0 0 auto; padding: 0.7rem 1rem; border: 0; border-radius: 0.5rem; color: white; background: #145da0; font: inherit; font-weight: 650; cursor: pointer; }
    button:hover { background: #0d467a; }
    button:focus-visible { outline: 3px solid #984600; outline-offset: 3px; }
    @media (max-width: 28rem) { article { align-items: stretch; flex-direction: column; } button { width: 100%; } }
  </style>
</head>
<body>
  <main data-variant="${broken ? 'broken' : 'working'}">
    <h1 id="list-heading">Reading list</h1>
    <p class="intro">Keep a few good reads close at hand.</p>
    <article>
      <div>
        <h2>Maps for a Paper Moon</h2>
        <p class="author">Demo Author</p>
        <p id="status" aria-live="polite">Not saved yet</p>
      </div>
      <button id="save-button" type="button">Save for later</button>
    </article>
  </main>
  <script>
    const button = document.querySelector('#save-button');
    const heading = document.querySelector('#list-heading');
    const status = document.querySelector('#status');
    button.addEventListener('click', () => {
      status.textContent = 'Saved to your reading list';
      button.textContent = 'Saved';
      button.disabled = true;
      ${broken ? '' : "heading.textContent = 'Saved for later';"}
    });
  </script>
</body>
</html>`;

function response(res, status, body, contentType = 'text/plain; charset=utf-8') {
  res.writeHead(status, {
    'content-type': contentType,
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  res.end(body);
}

export async function startServer() {
  const server = createServer((req, res) => {
    if (req.method !== 'GET') {
      res.writeHead(405, { allow: 'GET', 'content-type': 'text/plain; charset=utf-8' });
      res.end('Method not allowed');
      return;
    }

    if (req.url === '/') {
      response(res, 200, page(false), 'text/html; charset=utf-8');
      return;
    }
    if (req.url === '/broken') {
      response(res, 200, page(true), 'text/html; charset=utf-8');
      return;
    }
    response(res, 404, 'Not found');
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  const address = server.address();
  const origin = `http://127.0.0.1:${address.port}`;
  return {
    origin,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await startServer();
  process.stdout.write(`${server.origin}\n`);
  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}
