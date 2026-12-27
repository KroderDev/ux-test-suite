# Local reading-list demo

The reading-list demo is a synthetic, dependency-free app for trying the local `agentic-ux app` check format. It serves a responsive reading list with one fictional book. The app keeps its temporary state in the current page only; reloading starts a fresh page. It does not use storage, telemetry, or resources outside the app.

## Run the demo

Use Node 24 from the repository root:

```sh
node examples/reading-list/server.mjs
```

The command prints the exact ephemeral origin, such as `http://127.0.0.1:41327`. It binds only to `127.0.0.1`; stop it with Ctrl-C. The server module also exports `startServer()`, which resolves to `{ origin, close }` for tests and installation checks. Call `close()` to release the listening socket.

## Run the checks

These commands require the installed `agentic-ux` v0.7 CLI and its Chromium browser. After starting the server, copy its printed origin into each command in a second terminal:

```sh
agentic-ux app <origin> examples/reading-list/working.json
agentic-ux app <origin> examples/reading-list/broken.json
```

Replace `<origin>` with the printed origin, for example `http://127.0.0.1:41327`. The first config checks the visible “Reading list” heading, activates “Save for later,” and expects “Saved for later.” The second uses the same checks and action at `/broken`; that route deliberately leaves the heading unchanged, so its postcondition should be unmet. The control still saves the synthetic book in the current page and updates its button/status on both routes.

Each config is a standalone JSON file containing only version, path, and role/name checks. The server accepts only GET requests and explicitly serves `/` and `/broken`; other paths return 404, and non-GET methods return 405. The origin is loopback-only and ephemeral, and the configs contain no script or URL fields. This is a local demonstration boundary, not a remotely accessible or persistent application.

## Validate

Run the HTTP behavior and teardown tests with:

```sh
node --test test/reading-list-server.test.mjs
```

The HTTP tests cover loopback binding, GET-only routes, distinct document bodies and shutdown with an incomplete request. To verify the UI, open each route, Tab to the button, check the dark focus outline and press Enter. Both routes should show “Saved”; only `/` should update the heading. Reload to restore the enabled button and “Not saved yet”.

The adapter should return `pass` on `/` and `failure` on `/broken`, with `before`, `activated` and `afterChecked` true on both. `unverified` means that the evidence was incomplete. Run the working check again to confirm a clean start. See [ADR 0007](adr/0007-local-reading-list-demo.md).
