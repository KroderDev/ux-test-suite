# UX Test Suite

A versioned collection of browser-based UX test cases for [agentic-ux](https://github.com/KroderDev/agentic-ux). The suite defines the user goal, perspective, evidence, and experiment matrix. The engine runs sessions independently and compares their reports.

## Start here

The [order cancellation example](scenarios/cancel-order.md) asks a customer to cancel a synthetic order. Its [assertions](assertions/cancel-order.yaml) check the final state, and its [experiment](experiments/order-cancellation.yaml) compares three personas across two model slots with two repetitions each.

| Path | Contents |
| --- | --- |
| `personas/` | User knowledge, expectations, and behavior |
| `scenarios/` | Goals, starting points, preconditions, and constraints |
| `assertions/` | Observable outcomes and required evidence for the evaluator |
| `experiments/` | Scenario and persona selections, model slots, repetitions, and per-run budgets |
| `skills/` | Installable guidance for agents that author suite inputs |

The document format is a draft. The example specifies the fixture state a test environment must provide. The engine must supply the browser session, fixture setup, model configuration, and reporting.

## Use the authoring skill

Install [`author-ux-scenarios`](skills/author-ux-scenarios/SKILL.md) in the project where you want your coding agent to draft UX cases.

```sh
npx skills add KroderDev/ux-test-suite --skill author-ux-scenarios
```

Try asking your agent to “Draft a UX scenario for a first-time customer canceling a test order. Include evaluator assertions and use the existing persona profiles.”

## Contribute

Use the [draft format reference](skills/author-ux-scenarios/references/suite-format.md) to propose a scenario and its assertions. Add a persona or experiment when it introduces a perspective or comparison the suite does not yet cover. For feedback on the format, open an issue with a user flow and the information that was hard to express.

From the repository root with Node.js 24:

```sh
npm ci --ignore-scripts --no-audit --no-fund
sha256sum -c .agents/skills.sha256
node scripts/validate.mjs
node --test
```

See [ADR 0001](docs/adr/0001-separate-suite-and-authoring-skill.md) for the boundary between the suite, skill, and engine.
