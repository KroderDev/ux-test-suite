# Review a suite

Review the [reading-list draft](../examples/reading-list/README.md) with the [four-run persona plan](controlled-experiment.md). Use the [format reference](suite-format.md) to check structure; a passing engine check does not establish sound study design.

| Review item | Accept for this draft | Reject and repair |
| --- | --- | --- |
| References | The experiment resolves `file-saved-article`, its matching assertions, and both personas in the same revision. | An experiment still points to `missing-article` after a rename. Validation rejects it. Restore the stable ID or update all affected references together. |
| Tester materials | The brief names the goal and starting point and describes the assigned reader. The evaluator alone gets the final-state checks and capture checklist. | A tester brief quotes the capture checklist. Validation may pass because the text is well formed. Remove it and inspect the actual brief before handoff. |
| Independent fixtures | Each run gets a fresh session and its own seeded workspace with both articles unsorted and Weekend empty. Confirm the reset before launch. | Both readers share a workspace, so the second can start with Paper Comets already filed. Allocate and verify independent workspaces, including for parallel runs. |
| Sample size | Two runs per persona are a small pilot. Report observed routes and outcomes with their denominators, including blocked runs, and use them to plan follow-up. | “Two passes versus one prove this persona always files articles more successfully.” Treat the difference as exploratory; plan more independent repetitions before making broader claims. |

To practice spotting leakage, append the following evaluator instruction to the scenario's **Starting point**. Validate the draft, then inspect the generated tester brief: the sentence appears there even though it belongs only in the evaluator checklist. Remove it before handoff.

```text
Capture the unsorted list and Weekend shelf after a fresh page load with article titles visible.
```

Record validation and planning results separately from the review decisions. State any unverified fixture assumptions and limit claims to the observed runs; a dry plan has no UX outcomes.
