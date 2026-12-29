# ADR 0014: Verify durable cancellation in the consumer quickstart

**Status:** Accepted

## Context

The installed consumer quickstart from [ADR 0011](0011-verify-the-0-8-0-consumer-quickstart.md) checks that the mock tester observed cancellation after a reload. It does not check the required-reload verification command, which must designate a confirmation observation for [persistence review](0013-persistence-review.md). The existing app checks also do not exercise the exploratory save-flow controls from [ADR 0012](0012-save-flow-controls.md).

## Decision

Keep the same quickstart invocation and require the installed 0.9.0 CLI. Retain the legacy mock run, version 1 diagnosis and stop review, and all existing browser checks. Run `verify` separately into a fresh private directory and require exit 0 and empty stdout. Diagnose that batch as version 2: the single passing attempt starts with neither order cancelled, cancels only the target, and finishes after a tester reload confirms the target alone is still cancelled. Prepare and join untouched blank persistence ballots, requiring zero of one paired and no engine agreement denominator. Require a version 1 findings report for the selected smoke revision with one planned attempt and no findings.

Run `explore` with the same checked-in config against each fresh loopback save-flow fixture. Require the exact outcome, completed step count, reload flag and exit code. The working and branch controls pass; transient and wrong-item fail for different observable reasons; the preexisting state stays unverified. Keep subprocess output bounded, stop each fixture on failure or interruption, and print only fixed summaries.

Separate manual examples would shorten the quickstart, but would not exercise these contracts together at the installed CLI boundary. This decision supersedes the release pin in ADR 0011 and extends its coverage. The separation of the installed consumer check from engine source conformance in [ADR 0008](0008-exercise-the-installed-consumer-cli.md) still applies.

## Consequences

Authors do not need to migrate suite files or app configs. Testers need the pinned CLI and its Chromium installation to verify the actual release. Local tests exercise the public quickstart with a stub CLI, real loopback fixtures and the real offline review commands. For evaluators, blank ballots verify the handoff, not human agreement; an empty findings list describes only the synthetic smoke.
