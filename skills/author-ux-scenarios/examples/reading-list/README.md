# Worked example: Organize a reading list

This example is redacted by construction: the reading list, titles and shelf are invented. No deployment address, real account, credentials or production data are included. The example represents a draft, not a deployed fixture.

## Draft in an empty project

1. Read the [draft v1 format](../../references/suite-format.md). Pick one goal and a separate item whose state matters to the user. Here a member wants to move one saved article without reorganizing the rest of the list.
2. For a practice draft, copy the four files below into the indicated paths at the target suite root. For your own case, adapt the goal and seed data, and update file stems and references together. Keep the fixture checklist with the coordinator, outside the four input directories.

| Draft file and target path | Audience |
| --- | --- |
| [`scenarios/file-saved-article.md`](scenarios/file-saved-article.md) | Coordinator; tester gets the assigned goal and starting point |
| [`personas/occasional-reader.md`](personas/occasional-reader.md) | Coordinator; tester gets the assigned perspective |
| [`assertions/file-saved-article.yaml`](assertions/file-saved-article.yaml) | Evaluator only during execution |
| [`experiments/reading-list-smoke.yaml`](experiments/reading-list-smoke.yaml) | Coordinator; one planned run with an unconfigured `baseline` slot |

3. Review the draft against the format. With an already built agentic-ux v0.4.0, run `node /absolute/path/to/agentic-ux/dist/cli.js validate .` and `node /absolute/path/to/agentic-ux/dist/cli.js plan . reading-list-smoke` from the draft suite root. These v1 checks need no browser, model or live fixtures. Without the engine, review the four documents manually and mark engine validation pending.
4. To see a rejected draft, change the experiment's scenario reference from `file-saved-article` to `missing-article`. The engine should reject the experiment for referencing a scenario that is not present. Restore the original reference before planning again.

Next, [add a contrasting reader](../../references/persona-design.md), [plan the comparison](../../references/controlled-experiment.md), and [review the draft](../../references/suite-review.md).

## Fixture checklist before any browser run

- [ ] Prepare an authorized synthetic workspace and an independently seeded member per run. No production connection or real credentials enter the suite, browser evidence or brief.
- [ ] Start a fresh signed-in browser on Saved articles. Confirm both invented titles, **Paper Comets** and **Quiet Kites**, are in the unsorted list and that the **Weekend** shelf exists and is empty.
- [ ] Confirm the member can move saved articles. Reset the list, shelf and session independently for every run, including parallel runs; do not reuse a mutated workspace.
- [ ] Give the tester only the prepared browser and assigned brief. Keep this checklist, the suite tree and the assertion file outside the tester session. Map the `baseline` slot privately before any live execution.
- [ ] Provide the evaluator the assertion file and run-scoped browser evidence. Capture the initial state and both destinations after a fresh page load; redact any unrelated session details. A missing start is blocked, an observed wrong final state is failure, and absent final evidence leaves a check unverified. Record runner faults separately.
