# Keep the benchmark outside authored inputs

**Status** Proposed

## Context

Engine conformance ([ADR 0004](0004-pin-engine-conformance.md)) checks compatibility. To measure missed defects and false alarms we also need paired, resettable browser controls with a known answer for each observation. Revealing that answer can bias testers. A variant name or final outcome cannot establish what appeared in the browser.

## Decision

Version the [evaluator plan](../../benchmark/v1.json) separately and score local structured measurements with a checkout-only command. Adding expected labels to scenarios or experiments would couple an evaluator change to the v1 authoring contract. Counting failed runs alone would hide collateral changes and missing evidence. Instead, match by subject, condition and rule, include clean counterparts and report evidence gaps alongside detection rates. Check all actual engine briefs against temporary copies with and without withheld canaries.

## Consequences

Authors need no migration or new example fields. Testers receive the usual brief only. Evaluators maintain the reviewed fixture and suite pins and repeat the [protocol](../benchmark.md) when observations or interpretations change. The narrower scope makes replay deterministic but cannot establish human usability or general agent performance.
