# Validate and release suite revisions independently

**Status** Proposed

## Context

The suite needs reviewable revisions before the engine publishes schemas. Authors should be able to check references without a browser, service credentials or a copy of the engine. The draft format version and the revision that contains a particular experiment are different identifiers.

## Options

Waiting for the engine leaves broken links undetected. Maintaining a second full schema risks disagreement with the engine. A local reference check can catch authoring errors while leaving schema conformance to the shared contract.

## Decision

Use Node.js 24 and one locked YAML parser to check IDs, filenames, scenario/assertion pairs and experiment references offline. Run the same checks in read-only CI. Record a suite revision with a Git tag; use Release Please's `simple` strategy and `version.txt` independently of document `version` fields. Only the release workflow on `main` writes releases, using the repository token. A maintainer reviews and merges the bot's PR.

## Consequences

The validator tests include broken pairs and references. A successful check says nothing about browser outcomes or full schema conformance. Consumers can continue to pin a commit; a new suite tag does not migrate existing documents. Verify each release against the reviewed commit as described in [repository automation](../automation.md).
