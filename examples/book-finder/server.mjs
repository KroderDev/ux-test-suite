import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';

const book = 'Maps for a Paper Moon';

const searchPage = `
  <section class="catalog-intro" aria-labelledby="catalog-heading">
    <header class="banner">
      <p class="eyebrow">Lantern Shelf · Fictional catalog</p>
      <h1 id="catalog-heading">Book finder</h1>
      <p>Find a story by typing part of its title, then scroll down to see your result.</p>
      <label for="book-title">Book title</label>
      <div class="search-controls">
        <input id="book-title" type="text" autocomplete="off" spellcheck="false">
        <button id="find-book" type="button">Find book</button>
      </div>
      <p id="search-status" role="status"></p>
    </header>
    <section class="guide" aria-labelledby="guide-heading">
      <h2 id="guide-heading">About this shelf</h2>
      <article>
        <h3>Small adventures</h3>
        <p>Stories on this shelf follow curious people through tucked-away places. Expect handmade maps, patient mysteries, and a little wonder.</p>
      </article>
      <article>
        <h3>What a book entry includes</h3>
        <p>Open a result to see the author, a short synopsis, and the kind of reader who might enjoy the story.</p>
      </article>
      <article>
        <h3>A catalog for practice</h3>
        <p>This shelf has one invented book. There are no accounts, loans, or purchases.</p>
      </article>
    </section>
  </section>
  <section id="search-results" aria-labelledby="results-heading" hidden>
    <h2 id="results-heading">Search results</h2>
    <article>
      <h3><a href="/details">${book}</a></h3>
      <p>By Finch Vale · Fantasy adventure</p>
      <p>An apprentice mapmaker follows a trail of paper lanterns to find an island that only appears by moonlight.</p>
    </article>
    <p>Open the title to read more about the book.</p>
    <article>
      <h3>How titles are matched</h3>
      <p>The whole title is not required. If you remember only a few words in a row, try those first. Uppercase and lowercase letters match the same way.</p>
    </article>
    <article>
      <h3>About the catalog</h3>
      <p>The book and author are invented for this demo. This entry includes a synopsis and reading suggestions, but there is no full book to read or download.</p>
    </article>
    <article>
      <h3>Looking for a different story?</h3>
      <p>Scroll back to the search box to try a different title. Searches apply only to the books on this shelf.</p>
    </article>
  </section>
  <script>
    const title = document.querySelector('#book-title');
    const searchStatus = document.querySelector('#search-status');
    const results = document.querySelector('#search-results');
    document.querySelector('#find-book').addEventListener('click', () => {
      const query = title.value.trim().toLowerCase();
      const found = query !== '' && ${JSON.stringify(book.toLowerCase())}.includes(query);
      results.hidden = !found;
      searchStatus.textContent = found ? 'One book found. Scroll down to see it.' : 'No books found. Try another title.';
    });
  </script>`;

const detailsPage = (heading) => `
  <header class="banner">
    <p class="eyebrow">Lantern Shelf · Book details</p>
    <h1>${heading}</h1>
    <p>By Finch Vale · Fantasy adventure</p>
  </header>
  <article>
    <h2>About the story</h2>
    <p>An apprentice mapmaker follows a trail of paper lanterns to find an island that only appears by moonlight. With each new map, the shoreline looks a little different.</p>
    <h2>Who might enjoy it</h2>
    <p>Readers who like gentle mysteries, unusual journeys, and stories about paying attention.</p>
  </article>`;

const narrowDetailsStyle = '@media (width < 600px) { .banner { background: #67406e; } }';

const page = (title, content, extraStyle = '') => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="data:,">
  <title>${title}</title>
  <style>
    :root { color-scheme: light; font: 100%/1.5 system-ui, sans-serif; color: #202a38; background: #f7f5ef; }
    body { margin: 0; }
    main { max-width: 48rem; margin-inline: auto; padding: 1rem; }
    h1 { font-size: clamp(2rem, 6vw, 3rem); line-height: 1.15; margin-block: 0.25rem 0.75rem; }
    h2, h3 { margin-block: 0 0.5rem; line-height: 1.25; }
    p { margin-block: 0 0.75rem; }
    .banner { padding: clamp(1rem, 4vw, 2rem); border-radius: 0.75rem; color: #fff; background: #19374c; }
    .eyebrow { font-size: 0.875rem; font-weight: 650; }
    label { display: block; font-weight: 650; margin-block: 1rem 0.375rem; }
    .search-controls { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 0.5rem; max-width: 30rem; }
    input, button { box-sizing: border-box; min-width: 0; min-height: 2.75rem; border: 1px solid; border-radius: 0.375rem; font: inherit; padding: 0.5rem 0.75rem; }
    input { background: #fff; color: #202a38; }
    button { background: #f6d485; color: #202a38; font-weight: 650; cursor: pointer; }
    :focus-visible { outline: 3px solid #a35000; outline-offset: 3px; }
    .banner :focus-visible { outline-color: #fff; }
    #search-status { min-height: 3em; margin: 0.5rem 0 0; }
    .catalog-intro { min-height: 100vh; }
    .guide { padding-block: 1.5rem; }
    article { margin-block: 0.75rem; padding: 1rem; border: 1px solid #c5cdd5; border-radius: 0.625rem; background: #fff; }
    article p:last-child { margin-bottom: 0; }
    #search-results { padding-block: 1rem; }
    a { color: #124e71; }
    ${extraStyle}
  </style>
</head>
<body>
  <main>${content}
  </main>
</body>
</html>`;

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
  if (!['working', 'broken', 'restyled'].includes(variant)) {
    throw new RangeError('Unknown book-finder variant; expected working, broken, or restyled.');
  }

  const heading = variant === 'broken' ? 'Book details unavailable' : book;
  const extraStyle = variant === 'restyled' ? narrowDetailsStyle : '';
  const pages = new Map([
    ['/', page('Book finder', searchPage)],
    ['/details', page(book, detailsPage(heading), extraStyle)],
  ]);
  const server = createServer((req, res) => {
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

  return {
    origin: `http://127.0.0.1:${server.address().port}`,
    close: () => new Promise((resolve, reject) => {
      server.close((error) => error ? reject(error) : resolve());
      server.closeAllConnections();
    }),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const server = await startServer(process.argv[2]);
  const shutdown = async () => {
    await server.close();
    process.exit(0);
  };
  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
  process.stdout.write(`${server.origin}\n`);
}
