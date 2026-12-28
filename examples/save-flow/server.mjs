import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const variants = ['working', 'branch', 'transient', 'preexisting', 'wrong-item'];

function controls(shelf, needsReveal) {
  if (shelf) {
    return `<button id="save-book" type="button"${needsReveal ? ' hidden' : ''}>Save Paper Moon</button>${needsReveal ? `
      <p id="shelf-closed" hidden><a href="/">Return to reading desk</a> to show the books first.</p>` : ''}`;
  }
  return `${needsReveal ? '<button id="show-books" type="button">Show books</button>\n      ' : ''}<a href="/shelf"${needsReveal ? ' hidden' : ''}>Open shelf</a>`;
}

function interaction({ needsReveal, savedKey, savesOther }) {
  return `<script>
    const unsaved = document.querySelector('#unsaved');
    const saved = document.querySelector('#saved');
    const saveBook = document.querySelector('#save-book');
    const showBooks = document.querySelector('#show-books');
    const openShelf = document.querySelector('a[href="/shelf"]');
    const savedKey = ${JSON.stringify(savedKey)};
    const revealKey = 'books-shown';

    function showSaved() {
      unsaved.hidden = true;
      saved.hidden = false;
      if (${savesOther}) {
        const other = document.querySelector('#other-book');
        other.textContent = 'Sand Atlas saved';
        other.setAttribute('aria-label', other.textContent);
      }
    }

    function revealShelfLink() {
      openShelf.hidden = false;
      showBooks.hidden = true;
    }

    function restore() {
      if (${needsReveal}) {
        const revealed = sessionStorage.getItem(revealKey) === 'yes';
        if (showBooks && revealed) revealShelfLink();
        if (saveBook) {
          saveBook.hidden = !revealed;
          document.querySelector('#shelf-closed').hidden = revealed;
        }
      }
      if (savedKey && sessionStorage.getItem(savedKey) === 'yes') showSaved();
    }

    restore();
    window.addEventListener('pageshow', restore);

    showBooks?.addEventListener('click', () => {
      sessionStorage.setItem(revealKey, 'yes');
      revealShelfLink();
      openShelf.focus();
    });

    saveBook?.addEventListener('click', () => {
      if (savedKey) sessionStorage.setItem(savedKey, 'yes');
      showSaved();
      saved.focus();
    });
  </script>`;
}

function page(heading, shelf, behavior) {
  const target = behavior.alreadySaved ? '<h2>Paper Moon saved</h2>' : `
      <div id="unsaved">
        <h2>Paper Moon</h2>
        <p>Paper Moon is not saved.</p>
        ${controls(shelf, behavior.needsReveal)}
      </div>
      <h2 id="saved" tabindex="-1" hidden>Paper Moon saved</h2>`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="data:,">
  <title>${heading}</title>
  <style>
    :root { color-scheme: light; font: 100%/1.5 system-ui, sans-serif; color: #1c2633; background: #f2f5f7; }
    body { margin: 0; padding: clamp(1rem, 5vw, 3rem); }
    main { max-width: 36rem; margin-inline: auto; }
    h1 { font-size: clamp(2rem, 7vw, 3rem); line-height: 1.15; }
    h2 { margin-top: 0; }
    article { padding: 1rem; border: 1px solid #d7dfe5; border-radius: 0.75rem; background: #fff; }
    button, a { font: inherit; font-weight: 650; }
    a { color: #0d467a; }
    button { padding: 0.7rem 1rem; border: 0; border-radius: 0.5rem; color: #fff; background: #145da0; cursor: pointer; }
    :focus-visible { outline: 3px solid #984600; outline-offset: 3px; }
  </style>
</head>
<body>
  <main>
    <h1>${heading}</h1>
    <article>${target}
    </article>
    <p id="other-book" role="status" aria-label="Sand Atlas unchanged">Sand Atlas unchanged</p>
  </main>
  ${behavior.alreadySaved ? '' : interaction(behavior)}
</body>
</html>`;
}

function respond(res, status, body, headers = {}) {
  res.writeHead(status, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    ...headers,
  });
  res.end(body);
}

export async function startServer(variant = 'working') {
  if (!variants.includes(variant)) {
    throw new RangeError(`Unknown save-flow variant; expected one of: ${variants.join(', ')}.`);
  }
  const behavior = {
    alreadySaved: variant === 'preexisting',
    needsReveal: variant === 'branch',
    savedKey: { working: 'paper-moon-saved', branch: 'paper-moon-saved', 'wrong-item': 'sand-atlas-saved' }[variant] ?? null,
    savesOther: variant === 'wrong-item',
  };
  const pages = new Map([
    ['/', page('Reading desk', false, behavior)],
    ['/shelf', page('Bookshelf', true, behavior)],
  ]);
  const server = createServer({
    headersTimeout: 1000,
    requestTimeout: 2000,
    connectionsCheckingInterval: 250,
  }, (req, res) => {
    if (req.method !== 'GET') {
      return respond(res, 405, 'Method not allowed', { allow: 'GET' });
    }
    if (!pages.has(req.url)) {
      return respond(res, 404, 'Not found');
    }
    respond(res, 200, pages.get(req.url), { 'content-type': 'text/html; charset=utf-8' });
  });

  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });

  let closing;
  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close() {
      closing ??= new Promise((resolve, reject) => {
        server.close((error) => error ? reject(error) : resolve());
        server.closeAllConnections();
      });
      return closing;
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { origin, close } = await startServer(process.argv[2]);
  process.once('SIGINT', close);
  process.once('SIGTERM', close);
  process.stdout.write(`${origin}\n`);
}
