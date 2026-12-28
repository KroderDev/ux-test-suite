# Save flow demo

This local reading desk tests whether a browser can distinguish a durable save from a misleading confirmation. Both books are fictional. Use the fixture for authorized testing on the same machine.

## Run it standalone

From the repository root with Node 24:

```sh
node examples/save-flow/server.mjs working
```

Open the printed `http://127.0.0.1:<port>/` origin in a browser. Omit the argument for `working`, or select one of the variants below. Press Ctrl+C to stop the server. For automation, import `startServer(variant)` from `examples/save-flow/server.mjs`. It resolves to `{ origin, close }`; call `await close()` in cleanup. Concurrent instances use separate ephemeral loopback ports.

Start each run in a fresh browser context. To reset within the same tab and origin, clear that origin's session storage and navigate to `/`. Reload is part of the check, not a reset: it stays on the current route and keeps that tab's session storage. The server has no saved state, and only serves GET requests for `/` and `/shelf`. Use a browser with JavaScript and session storage enabled.

## Expected observations

Use the same [exploration config](../examples/save-flow/explore.json) with each instance. Start at `/` with the `Reading desk` heading. Look for the `Paper Moon saved` heading after taking the available actions and again after reloading the current page. The `Sand Atlas unchanged` status must remain visible throughout a successful run.

| Variant | Actions | Expected observation |
| --- | --- | --- |
| `working` | Open shelf → Save Paper Moon | Paper Moon is saved, including after reloading `/shelf`; Sand Atlas remains unchanged. |
| `branch` | Show books → Open shelf → Save Paper Moon | The extra action reveals the shelf link. The save survives reloading `/shelf`; Sand Atlas remains unchanged. |
| `transient` | Open shelf → Save Paper Moon | The confirmation appears, but reloading `/shelf` shows Paper Moon is not saved. |
| `preexisting` | None | Both `Reading desk` and `Paper Moon saved` are visible at entry, so the run cannot establish a new save. |
| `wrong-item` | Open shelf → Save Paper Moon | The Paper Moon confirmation appears, but Sand Atlas changes to `Sand Atlas saved`. Reload preserves that wrong save and its misleading confirmation. |

The Node tests cover the public server lifecycle, route and method restrictions, fixture markup, and config. The keyboard flow, narrow layout, accessibility names, and reload behavior are browser checks.
