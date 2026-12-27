# AGENTS.md

## Purpose

Maintain a UX test suite that the [agentic-ux](https://github.com/KroderDev/agentic-ux) engine can run through the user interface of a deployed application. Use synthetic data and describe outcomes that a person can observe in the browser.

## Repository layout

| Path | Contents |
| --- | --- |
| `personas/*.md` | Experience, expectations, and behavior for shopper personas; see the [behavior review](docs/persona-behavior-review.md) for distinctions. |
| `scenarios/*.md` | Stable ID, objective, preconditions, starting point, and constraints. |
| `assertions/*.yaml` | Observable criteria for success, failure, or blocking, and the evidence the evaluator needs. |
| `experiments/*.yaml` | Scenarios, personas, models, repetitions, and run budget. |
| `skills/author-ux-scenarios/` | Installable authoring instructions and the draft suite format. |

## Writing scenarios

- Phrase objectives in the user's language. Include step-by-step navigation only when the study evaluates that specific path.
- Keep withheld assertions outside the materials provided to the agent. Avoid references to source code, internal APIs, and private implementation details.
- Use the exploratory persona to test user mistakes and recovery in authorized workflows, such as form validation or cancellation with test data.
- Define fixtures and preconditions that support parallel runs. Reference credentials by variable name and configure environments outside version-controlled documents.
- Keep IDs stable and document references valid. Once the engine publishes schemas, validate the suite against its declared schema version.

## Format changes

Maintain the [draft format reference](skills/author-ux-scenarios/references/suite-format.md) and example files together. When adding a field, document how the authoring skill and the evaluator use it.

## Contribution and validation

- Follow [CONTRIBUTING.md](CONTRIBUTING.md). Use synthetic data, independently resettable fixtures, stable IDs and valid document references; never expose withheld assertions to the tester.
- Keep changes simple (KISS). Do not add comments to code, tests, or configuration; explain decisions in documentation instead.
- For behavior or validation changes, use red-green-refactor: add a failing test, implement the smallest change, then refactor with tests passing. Run `node --test` and `node scripts/validate.mjs` with Node 24 before submitting.
- Treat the published authoring skill as distinct from the project skills used to contribute. Follow the integrity and usage instructions in [docs/skills.md](docs/skills.md); the authoring skill is under `skills/author-ux-scenarios/`.
- Record consequential suite-contract decisions as numbered ADRs in `docs/adr/`. Keep the draft format reference, authoring instructions, and examples aligned when changing the contract.
- Use a Conventional Commit-style pull request title. Pull requests are squash-merged.
