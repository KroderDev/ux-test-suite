# ADR 0011: Verify the 0.8.0 consumer quickstart

**Status:** Accepted

## Context

[ADR 0008](0008-exercise-the-installed-consumer-cli.md) established an independent check of the published consumer CLI. Version 0.8.0 adds diagnosis and new browser contracts that suite validation and the version 1 reading list cannot exercise. The [offline stop review](0009-stop-review.md) also needs a check that its export can be prepared and joined without exposing evaluator identifiers or inventing human labels.

## Decision

Keep the [same quickstart invocation](../quickstart.md) and require the installed 0.8.0 CLI. Diagnose the existing mock batch, verify the passing cancellation and reload, and exercise the real local review commands with untouched blank ballots. Report only that one stripped window was prepared, there were zero pairs, and agreement is unknown.

Keep the reading list to guard version 1 compatibility. Exercise the version 2 [book finder controls](0010-book-finder-journey-controls.md) with fresh loopback servers and require complete journey evidence in the working, broken and restored cases. Compare separate working and candidate origins at both viewports: identical for a second working fixture, changed only at the narrow viewport for the restyled fixture, and unavailable for the broken fixture. The positive visual change requires an integer pixel count within the frame, not a browser-specific golden count. Bound each visual invocation to 150 seconds to allow eight sequential fresh browser sessions while retaining cleanup on failure or interruption.

Separate manual examples would keep the quickstart shorter, but would not check that the installed executable and offline review commands work together. Extending the existing exercise adds browser runtime while retaining its private workspace, bounded output and summary-only reporting. This supersedes ADR 0008's version pin and coverage description; its decision to exercise the installed release separately from source conformance still applies.

## Consequences

Authors do not migrate suite files or existing app configurations. Testers continue to use synthetic fixtures and must provide the pinned CLI and its Chromium installation. Evaluators get a compatibility check for the review handoff, not a measured agreement rate or a claim about live-model behavior. Local tests use fake CLI output with real loopback fixtures and offline review commands; checking the published executable and browser still requires the release assets.
