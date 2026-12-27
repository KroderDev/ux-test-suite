# Pin engine conformance to a source release

**Status** Proposed

## Context

The local checks in [ADR 0003](0003-validate-and-release-suite-revisions.md) catch catalog and reference errors, but they do not show whether agentic-ux accepts the catalog or plans the documented experiment. The suite and the engine release independently. A moving engine ref could break the suite without a suite change, and a second schema implementation could disagree with the engine.

## Decision

Keep the existing author checks and run a separate conformance job against a source checkout of agentic-ux pinned to an exact release commit. Require engine version `0.1.0`, the five expected `schemas/v1` files, and their suite-owned SHA-256 checksums before building. Use the built engine CLI as the contract boundary: validate the live catalog, check the complete order-cancellation plan, and require diagnostics for isolated invalid catalog copies. Run these checks without network access after setup.

The source release and schema pins require deliberate updates, but make CI failures attributable to a reviewed suite or engine change. The engine remains the only full schema validator. See [repository automation](../automation.md#engine-conformance) for verification and upgrades.

## Consequences

Authors can still use the standalone authoring skill and local checks without installing the engine. Testers and evaluators receive the same catalog and role-specific materials; this job neither opens a browser nor runs a model. This decision changes no document fields and requires no catalog migration. A future incompatible contract still follows [ADR 0002](0002-evolve-suite-contract-compatibly.md).
