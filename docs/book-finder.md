# Book finder journey controls

Book finder is a fictional catalog for exercising version 2 of the `agentic-ux app` command. Use Node 24 and an `agentic-ux` installation that supports app journeys and has its matching Playwright Chromium installed.

From the suite checkout, start one variant:

```sh
node examples/book-finder/server.mjs working
```

Use `broken` or `restyled` in place of `working`, or omit the variant to start `working`. The server prints its own IPv4 loopback origin. In another terminal, replace the example origin below with the one printed by the server:

```sh
agentic-ux app http://127.0.0.1:49152 examples/book-finder/journey.json
```

Keep that server running until the check finishes. Stop it with Ctrl+C. To compare variants, start each separately and run the same command and journey file with each one's origin.

## What the journey checks

The runner observes **Book finder**, fills the **Book title** textbox (`sample: "title"` enters `Paper Moon`), Tabs to **Find book**, and presses Enter. This reveals the result below the fold. The runner scrolls down 500 pixels and activates **Maps for a Paper Moon**, opening `/details`. Finally, it looks for the heading **Maps for a Paper Moon**.

Both `working` and `restyled` print this result and exit 0:

```json
{
  "version": 2,
  "outcome": "pass",
  "evidence": {
    "before": true,
    "completed_steps": 5,
    "afterChecked": true,
    "after": true
  }
}
```

`broken` completes the same five actions but shows **Book details unavailable** as its final heading. It prints this result and exits 1:

```json
{
  "version": 2,
  "outcome": "failure",
  "evidence": {
    "before": true,
    "completed_steps": 5,
    "afterChecked": true,
    "after": false
  }
}
```

An interrupted journey or unavailable Chromium is `unverified`, not the broken control's observed `failure`.

## Compare the layout

For a visual comparison, run the steps in a browser at 390 × 720 and 1280 × 720 CSS pixels. The start pages match. At 390 × 720, the `restyled` details banner is purple and the `working` banner is blue. At 1280 × 720 both banners are blue. The style applies only below 600 CSS pixels and has no effect on the journey result. The starting page also fits a 320 CSS pixel viewport without horizontal scrolling.

The journey command verifies actions and the final heading; a `pass` doesn't establish visual equality, accessibility conformance, or how a shopper would find the result unaided. The catalog is synthetic, served only on an ephemeral loopback port, and has no accounts, submissions, external assets, or persistent state. Reloading the start page resets the search. See [ADR 0010](adr/0010-book-finder-journey-controls.md) for the control design and the [reading list](local-app.md) for the separate version 1 example.
