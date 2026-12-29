# UX Test Suite

A versioned collection of browser-based UX test cases for [agentic-ux](https://github.com/KroderDev/agentic-ux). The suite defines the user goal, perspective, evidence, and experiment matrix. The engine runs sessions independently and compares their reports.

## Start here

Follow the [installed CLI quickstart](docs/quickstart.md) to verify the release archive, plan four cancellation experiments and compare immediate and reload-confirmed mock runs. The Chromium checks cover a five-action journey, a narrow-only visual change and five save flows where the next action depends on the visible controls.

The [order cancellation example](scenarios/cancel-order.md) asks a customer to cancel a synthetic order. Its [assertions](assertions/cancel-order.yaml) check the final state, and its [experiment](experiments/order-cancellation.yaml) compares three personas across two model slots with two repetitions each. See the [cancellation experiment plans](docs/cancellation-experiments.md) for a one-run smoke check and separate persona and model comparisons.

The suite also defines [catalog search](scenarios/search-catalog.md), [cart quantity recovery](scenarios/recover-cart-quantity.md), [return policy lookup](scenarios/find-return-policy.md) and [email preferences](scenarios/update-email-preferences.md). The [reference shop fixtures](docs/search-recovery-fixtures.md) describe the starting state and controls for each case. The [compatibility matrix](docs/search-recovery-fixtures.md#compatibility-matrix) records what the engine observed in ten isolated Chromium sessions.

The [task completion case](scenarios/complete-task.md) checks whether a change survives reopening a local copy of TodoMVC. The [fixture guide](docs/todomvc.md) describes the pinned app, reset and evidence requirements.

Try the [reading-list demo](docs/local-app.md) to check a separately served application on your own machine. Its two controls exercise the same interaction with a working and a deliberately missing heading update.

Use the [book finder](docs/book-finder.md) with an engine that supports version 2 journeys to enter a title, navigate by keyboard, scroll and open a second page. Compare a missing result with a change that affects only the narrow layout.

Try the [save flow](docs/save-flow.md) to check whether a new save survives a reload and leaves the other book unchanged. Five variants share one set of allowed actions, including a branch that requires an extra step.

For other comparisons, the suite also includes [goal-oriented](personas/goal-oriented-shopper.md) and [cautious](personas/cautious-shopper.md) shoppers. The [behavior review](docs/persona-behavior-review.md) explains when to choose each of the five profiles.

Use the [evaluator benchmark](docs/benchmark.md) to check whether known defects are detected without flagging clean controls. It covers visual stability, keyboard access, cancellation of the wrong order and cart quantity recovery. Keep expectations and recordings out of tester sessions.

For an independent check, [prepare blinded review packets](docs/review.md) from the same recordings and combine two reviewers' initial responses for offline calibration.

For cancellation experiments, [review the order observations independently](docs/stop-review.md) before comparing the two reviewers' decisions with either the evaluator outcome or the tester's reason for stopping.

For version 2 diagnoses, use the [blind persistence review](docs/persistence-review.md). Two reviewers assess whether the change survived a fresh reload and left the other order pending. The [reviewer handoff](docs/persistence-review-handoff.md) provides the rubric and return instructions.

| Path | Contents |
| --- | --- |
| `personas/` | User knowledge, expectations, and behavior |
| `scenarios/` | Goals, starting points, preconditions, and constraints |
| `assertions/` | Observable outcomes and required evidence for the evaluator |
| `experiments/` | Scenario and persona selections, model slots, repetitions, and per-run budgets |
| `benchmark/` | Evaluator-only expectations for paired browser controls |
| `skills/` | Installable guidance for agents that author suite inputs |

The [v1 format](skills/author-ux-scenarios/references/suite-format.md) is a draft. CI verifies this catalog and the cancellation plans against a [pinned engine release](docs/automation.md#engine-conformance).

## Run the order cancellation example

| Role | Materials and responsibilities |
| --- | --- |
| Tester | Receives the [assigned scenario](scenarios/cancel-order.md), one of the three personas selected by its existing experiment ([novice](personas/novice-shopper.md), [experienced](personas/experienced-shopper.md), or [exploratory](personas/exploratory-shopper.md)), and an isolated browser session starting on order history as the signed-in test customer. Gets no assertion file, evidence checklist, other runs, or application source. |
| Evaluator | Receives the [matching assertions](assertions/cancel-order.yaml) and evidence from that run. Final captures should show both order IDs and statuses: UX-1042 canceled and UX-1043 still Pending. If only UX-1042 is visible, the second check is unverified and the run cannot pass. |
| Coordinator | Uses the [experiment](experiments/order-cancellation.yaml) and suite revision to resolve inputs and plan sessions. Maps `baseline` and `comparison` to the configured models for the study outside the suite files and arranges fixture setup and evidence collection through the engine. Receives the run reports for comparison. |

The test environment must provide two synthetic, cancellable orders with similar item descriptions (UX-1042 and UX-1043), both Pending. Provision a fresh copy of both orders for the isolated test account and start a fresh signed-in browser session for every run, so no cancellation carries over, even in parallel. Plan **12 runs**: 1 scenario × 3 personas × 2 model slots × 2 repetitions, each with its own limit of 20 steps and 180 seconds.

A missing starting order or an unexpected sign-in screen blocks the run; capture the screen or record the missing fixture. If the order UI loaded with the expected starting state but the target is still uncanceled at the end, or the wrong order changed status, the observed outcome is a failure. A runner crash is an infrastructure fault and is reported separately.

## Use the authoring skill

Use the [reviewed installation guide](docs/authoring-install.md) to copy just the [`author-ux-scenarios`](skills/author-ux-scenarios/SKILL.md) text package into a project from an exact source revision. It includes draft v1 templates and tasks for designing personas, planning a controlled comparison, and reviewing a suite, all using the same [synthetic reading-list example](skills/author-ux-scenarios/examples/reading-list/README.md). No existing suite or engine is needed to start drafting.

Try asking your authoring agent to “Use `author-ux-scenarios` to draft a UX scenario in this empty project. Follow the bundled example and keep assertions separate for the evaluator.”

See the [keyboard and viewport study protocol](docs/device-conditions.md) to compare session conditions while reusing an existing case and persona.

## Contribute

Use the [draft format reference](skills/author-ux-scenarios/references/suite-format.md) to propose a scenario and its assertions. Add a persona or experiment when it introduces a perspective or comparison the suite does not yet cover. For feedback on the format, open an issue with a user flow and the information that was hard to express.

From the repository root with Node.js 24:

```sh
npm ci --ignore-scripts --no-audit --no-fund
sha256sum -c .agents/skills.sha256
node scripts/validate.mjs
node --test
```

See [engine conformance](docs/automation.md#engine-conformance) to verify the catalog and cancellation plans against the pinned engine source checkout.

See [ADR 0001](docs/adr/0001-separate-suite-and-authoring-skill.md) for the boundary between the suite, skill, and engine.
