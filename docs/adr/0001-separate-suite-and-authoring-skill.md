# Keep the suite and authoring skill separate

**Status** Accepted

## Context

Contributors need a reusable way to turn a UX research question into a browser-based scenario. The engine also needs versioned inputs it can load for repeatable experiments. Testers act independently as users, with access to the deployed interface and their assigned task.

## Decision

- Keep personas, scenarios, assertions, and experiments as versioned documents in `ux-test-suite`. The engine can identify a case by its scenario ID and suite revision.
- Distribute `author-ux-scenarios` from `skills/author-ux-scenarios/`. It teaches a coding agent how to draft and review suite documents in a contributor's project. The skill includes a local copy of the draft format reference for use after installation.
- Delegate execution, evaluation, and standardized reports to [agentic-ux](https://github.com/KroderDev/agentic-ux). Give each tester an independent session with its scenario, persona, and starting context. Give the evaluator the assertions and collected evidence.

## Consequences

The same suite revision can be used across personas, models, and repetitions. Contributors can use the authoring skill in different projects and submit individual cases for review. The suite can be loaded without installing an agent skill.

Assertions are public for review in this repository. During execution, provide the tester only its assigned materials and keep the assertion file, other runs, and application source outside the tester's session.
