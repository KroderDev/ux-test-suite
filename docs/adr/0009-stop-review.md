# Compare cancellation outcomes against blind initial votes

**Status** Proposed

## Context

A tester's decision to finish or stop at an obstacle is distinct from the evaluator's cancellation outcome. Showing either to reviewers risks anchoring their judgments. The browser rule choices in [ADR 0006](0006-blinded-review.md) cannot express that distinction.

## Decision

Use a separate [offline command](../stop-review.md) for version 1 cancellation diagnoses. Rather than redact raw runs manually or recreate the engine, validate the bounded export and project only the initial view and action/view sequence. Reuse the private file and side-bound ballot protocol. Retain all planned slots for coverage, but compare evaluator labels and tester claims separately only on observed, decisive initial consensus. Export aggregate counts with unknown comparisons for empty denominators.

## Consequences

Authors need no suite or example migration. Testers still receive only their assigned materials. The existing browser review format stays compatible. Evaluators must verify provenance and independent locking, preserve originals privately and accept that reduced windows can leave questions unresolved. Validate both protocols with `node --test test/review.test.mjs test/stop-review.test.mjs` using synthetic controls.
