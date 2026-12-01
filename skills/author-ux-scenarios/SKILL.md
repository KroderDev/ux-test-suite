---
name: author-ux-scenarios
description: Draft, revise, or review browser-based UX test scenarios and their evaluator assertions for ux-test-suite. Use when someone wants to turn a user goal into a test case, define observable success and failure, or compare personas or models in a repeatable UX experiment.
---
# Author UX scenarios

1. Find the target suite and review nearby cases before choosing an ID. Use [the suite format](references/suite-format.md) for file templates and field meanings, including when working outside the upstream repository.
2. Translate the request into one user-facing goal. Specify the initial screen, account role, and synthetic fixture state. Phrase the task as something the persona would want to accomplish. Include navigation steps only when the study evaluates a prescribed path.
3. Draft the matching assertion file. Use after-action evidence visible in the UI, and include a check for any key side effect the user asks to avoid. Define a blocker as a missing precondition or an unavailable starting state. A tester getting lost in a functioning interface is a UX outcome.
4. Reuse suitable personas and add an experiment only when the user wants to compare perspectives or models. Keep the goal and fixtures constant across the runs being compared. Specify model slots and a per-run budget.
5. Review the result for isolation and reproducibility. Match file names to IDs, resolve every experiment reference, ensure fixtures can reset, and keep evaluator assertions out of the scenario and persona text. Use only authorized test environments and synthetic data.

Summarize the files created, the evidence needed, and any fixture assumptions the requester must verify before execution.
