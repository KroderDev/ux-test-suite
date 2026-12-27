# Exercise the installed consumer CLI

**Status** Proposed

## Context

[ADR 0004](0004-pin-engine-conformance.md) covers source-based catalog conformance. It cannot tell a consumer whether the published archive installs a usable executable, can execute and report a synthetic attempt, or can run the browser example from [ADR 0007](0007-local-reading-list-demo.md).

## Decision

Add a separate [consumer quickstart](../quickstart.md) using the official, checksum-verified v0.7.0 archive in an empty Node 24 project. Exercise the installed binary from a fresh private working directory with absolute input paths. Check validation and four plans, run only the synthetic smoke attempt, then require the loopback app checks to pass, fail with complete evidence, and pass again. Check structured output and temporary artifacts without printing raw evidence, and remove the outputs after the run.

Extending the source conformance job would reuse part of its planning coverage but would leave package installation and browser outcomes untested. An independent exercise takes an archive and Chromium install, but checks the same entry point a consumer uses and can fail separately from source conformance.

## Consequences

No catalog format or authoring migration is required. Testers still receive only their assigned materials; the smoke report is evaluator output. The synthetic attempt cannot establish live-model or application behavior, and incomplete smoke evidence remains unverified. Local rejection tests validate the exercise's diagnostics and cleanup; integration with the real package and browser requires the release assets.
