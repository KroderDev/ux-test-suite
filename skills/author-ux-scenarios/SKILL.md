---
name: author-ux-scenarios
description: Draft, revise, or review browser-based UX test scenarios and their evaluator assertions for ux-test-suite. Use when someone wants to turn a user goal into a test case, define observable success and failure, or compare personas or models in a repeatable UX experiment.
---
# Author UX scenarios

1. Find the target suite root and review existing cases if present. Use the bundled [draft v1 reference](references/suite-format.md) for templates, paths, and contract rules, including when there is no existing suite.
2. Translate the request into one user-facing goal. Specify the initial screen, account role, and synthetic fixture state. Phrase the task as something the persona would want to accomplish. Include navigation steps only when the study evaluates a prescribed path.
3. Draft the evaluator-only assertions. Ask for browser evidence that shows the final outcome and whether state the user wanted preserved stayed intact. Describe what would prevent a meaningful start separately from what would show failure after a valid start.
4. Reuse suitable personas and add an experiment when it serves the user's comparison. Keep the goal and fixture baseline constant across the runs being compared. Leave concrete model configuration and fixture setup to the coordinator.
5. Review the draft against the reference. Check that each reference resolves, each session can start independently, and tester materials reveal the user's goal and constraints without exposing the evaluator's checks or evidence checklist. Use only authorized test environments and synthetic data.

Summarize the files created, the evidence needed, and any fixture assumptions the requester must verify before execution.
