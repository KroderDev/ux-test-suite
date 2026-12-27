---
name: author-ux-scenarios
description: Draft, revise, or review browser-based UX test scenarios and their evaluator assertions for ux-test-suite. Use when someone wants to turn a user goal into a test case, define observable success and failure, or compare personas or models in a repeatable UX experiment.
---
# Author UX scenarios

1. Find the target suite root and review existing cases if present. Use the bundled [draft v1 reference](references/suite-format.md) for templates, paths, and contract rules. In a fresh project, follow the [redacted worked example and fixture checklist](examples/reading-list/README.md); no existing suite is required.
2. Translate the request into one user-facing goal. Specify the initial screen, account role, and synthetic fixture state. Phrase the task as something the persona would want to accomplish. Include navigation steps only when the study evaluates a prescribed path.
3. Draft the evaluator-only assertions. Ask for browser evidence that shows the final outcome and whether state the user wanted preserved stayed intact. Describe what would prevent a meaningful start separately from what would show failure after a valid start.
4. Reuse a suitable persona or follow [Design contrasting personas](references/persona-design.md) to vary behavior without changing the goal. Start with a one-run smoke draft, then follow [Plan a controlled comparison](references/controlled-experiment.md) to vary one factor and count runs and budgets. Leave model configuration and fixture setup to the coordinator.
5. Follow [Review a suite](references/suite-review.md) before handing off. Run validation and planning with a compatible engine if available; otherwise mark those checks pending. Use only authorized test environments and synthetic data.
6. Give the tester only its assigned brief and prepared browser. Put essential user-facing limits in the objective or starting point: the v0.4.0 engine brief projects those two sections and persona behavior, not the full scenario. Do not give the tester the skill, suite tree, evaluator assertions, or evidence checklist.

Summarize the files created, the evidence needed, and any fixture assumptions the requester must verify before execution.
