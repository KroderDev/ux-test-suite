# Bind private review responses to shuffled observations

**Status** Proposed

## Context

[ADR 0005](0005-evaluator-only-benchmark.md) separates the browser benchmark from tester inputs. A reviewer needs enough evidence to judge a rule without seeing the fixture label, automated decision or original position. Manual redaction and spreadsheet joins risk leaking arbitrary text, dropping gaps and pairing different batches.

## Decision

Use a checkout-only [offline workflow](../review.md). Reuse the scorer's observation validation and project only fixed rule descriptions and selected measurements. Assign random IDs and sort by them, keeping the mapping separate. Give each reviewer the same packet and a separate JSON template bound to its side, packet, mapping, batch and captures. Rebuild locally at join rather than storing a trusted precomputed score. Export only paired initial choices alongside the normal score for agentic-ux v0.5.0 calibration.

## Consequences

Authors need no format or example migration. Testers still receive only their briefs. Evaluators must preserve the original files privately through replay and enforce independent locking themselves. Reformatting captures or regenerating IDs requires fresh templates and review. This detects accidental substitutions without a service or identity registry; it cannot authenticate reviewers or evidence. Validate with `node --test test/review.test.mjs` using synthetic inputs.
