# Evolve the suite contract compatibly

**Status** Accepted

## Context

The suite format is a draft, and scenarios and experiments need stable references for repeatable runs. Contract changes must let existing suites remain usable while authors and evaluators adopt improvements.

## Decision

- Evolve the contract additively where possible. Keep existing valid documents valid; give new optional fields defined defaults or behavior when omitted.
- Treat incompatible changes as a new contract version. Document migration and compatibility behavior before requiring the new version; do not silently reinterpret an existing version.
- For every field or semantic change, update the draft format reference, published authoring skill, representative suite examples, and evaluator-facing documentation together. Add validation that covers the intended compatibility behavior.
- Preserve stable IDs and reference meanings. If a rename is unavoidable, document the migration and provide an explicit transition rather than silently breaking references.
- Record each consequential follow-up choice in a new, sequentially numbered ADR.

## Consequences

Existing suites can continue to be understood while the contract grows, and authors have one coordinated description of each supported version. Incompatible changes require deliberate migration work and synchronized documentation and validation.
