# Review confirmed persistence separately from immediate cancellation

**Status** Proposed

## Context

An immediate cancellation view can be transient. [ADR 0009](0009-stop-review.md) intentionally allows a version 1 stop review to assess that observation without requiring a reload. Using its pass rubric for persistence would count evidence that cannot show whether the change survived.

## Decision

Keep the version 1 command, projection and rubric. Use a separate [persistence review](../persistence-review.md) for version 2 diagnoses, with an explicit final confirmation observation. Reuse the private file protocol and project the same ordered action/state window for both reviewers. The packet marks whether the last reload was designated as confirmation, without showing who performed it. A tester confirmation references its existing final reload; a coordinator confirmation adds exactly one new observation at the end.

Reusing the old pass rubric would make the two claims indistinguishable. Inferring confirmation from any reload would allow stale or premature evidence to qualify. Requiring a designated fresh reload needs cooperation from the producer and custodian, but keeps those claims separate without disclosing source or engine decisions to reviewers.

Preserve both original votes. Report paired coverage and disagreements independently from evidence-supported consensus and engine agreement. In particular, matching pass ballots cannot earn engine agreement on an unconfirmed window. Publish only aggregate human agreement based on separately verified human returns.

## Consequences

Authors and testers need no suite format or scenario migration. Existing version 1 exports still use the original stop-review command. Evaluators who want persistence review must use a genuine version 2 export, verify reload provenance and independent locking outside the tool, and follow the local deletion policy. Validate examples and both CLI protocols with `node --test test/persistence-review.test.mjs test/stop-review.test.mjs`; scripted controls are not human ratings.
