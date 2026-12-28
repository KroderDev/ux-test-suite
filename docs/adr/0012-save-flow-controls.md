# ADR 0012: Save flow controls

**Status:** Accepted

## Context

A save confirmation alone cannot establish that the user saved the right book. A control needs to distinguish a new, durable save from an existing confirmation, a transient confirmation, and a save that affects the wrong book. The same exploration config must work with each variant, including one with an extra discovery step.

## Decision

Add a dedicated static fixture with two pages, a shared exploration config, and five independently started variants. Use native buttons and a real shelf link to expose one configured action at a time. Observe the starting and target headings and a separately named status for the other book; check the target again after reloading the same path.

Extending the [reading list demo](0007-local-reading-list-demo.md) would combine its single-page check with a different exploration contract. Holding state on the server would require a write API and a per-run reset protocol. `sessionStorage` scopes saves to a tab at the fixture origin and survives reload. A separate stored key for the wrong book keeps the wrong-item control distinct from the transient control, which stores nothing.

## Consequences

Authors use one config and change the bound origin for each variant. Testers need a fresh browser context for each run and see only the reading desk and shelf. Evaluators can distinguish the controls through visible state without inspecting storage. Existing suite examples and schemas require no migration. [The save flow guide](../save-flow.md) documents reset, expected observations, and the checks that require a browser.
