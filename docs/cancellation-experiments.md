# Order cancellation experiment plans

All four plans use `cancel-order` ([scenario](../scenarios/cancel-order.md), [withheld assertions](../assertions/cancel-order.yaml)). The original 12-run experiment remains the crossed baseline; the two smaller comparison plans each change one factor. The smoke plan is a deterministic selection for checking setup, not a sample for either comparison.

| Experiment ID | Personas in plan order | Model slots in plan order | Repetitions per cell | Per-run caps | Planned runs |
| --- | --- | --- | --- | --- | --- |
| [`order-cancellation`](../experiments/order-cancellation.yaml) | `novice-shopper`, `experienced-shopper`, `exploratory-shopper` | `baseline`, `comparison` | 1, 2 | 20 steps, 180 s | 12 |
| [`order-cancellation-smoke`](../experiments/order-cancellation-smoke.yaml) | `novice-shopper` | `baseline` | 1 | 10 steps, 90 s | 1 |
| [`order-cancellation-persona-comparison`](../experiments/order-cancellation-persona-comparison.yaml) | `novice-shopper`, `experienced-shopper` | `baseline` | 1, 2 | 20 steps, 180 s | 4 |
| [`order-cancellation-model-comparison`](../experiments/order-cancellation-model-comparison.yaml) | `novice-shopper` | `baseline`, `comparison` | 1, 2 | 20 steps, 180 s | 4 |

## What to hold fixed

Use the [reference shop's clean cancellation control](search-recovery-fixtures.md): fixture ID `correct` (the shop variant), from agentic-ux v0.3.0 at source revision `17410054bd554619e59a49a57b27129a1e688098`. Start each attempt on **Your orders** as a signed-in synthetic shopper, with UX-1042 and UX-1043 both Pending and showing similar canvas totes. Open a fresh shop session and browser for every attempt; each session gets its own customer and orders, and its state is discarded afterward. Keep the fixture revision, starting view and state, browser conditions, harness, evidence collection and evaluator checks fixed within each comparison. Record the fixture revision separately from the `suite_revision` that the planner derives from selected suite files.

- **Smoke:** For an execution check, bind `baseline` to a fixed scripted tester with no live inference. The plan itself is deterministic; timing in a browser is not. Do not pool smoke observations with comparison outcomes: the tester binding and caps differ.
- **Persona comparison:** Bind `baseline` to one declared model artifact and configuration for all four attempts. The only planned change is the persona brief. Compare novice repetition 1 with experienced repetition 1, and likewise for repetition 2.
- **Model comparison:** Bind `baseline` to the same model artifact and configuration as in the persona comparison. Bind `comparison` to a second compatible model artifact, keeping other settings (including sampling parameters and token limits), prompt construction and persona fixed. Compare the two slots at each matching repetition index. If other settings must differ, report a comparison of configurations rather than attributing the difference to the model alone.

Before execution, record the slot bindings outside v1 YAML: model names, immutable artifact revisions, provider/runner and sampling settings (including seeds if supported). Use the same seed for both sides of a matched repetition where supported. Repetition numbers label independent attempts; they do not reset a model's randomness on their own. Give the tester only the assigned persona and scenario and access to its session. Fixture provisioning details and assertions stay with the coordinator/evaluator.

## Plan offline or execute separately

From the suite root, using a built checkout of the pinned engine:

```sh
engine_dir=/absolute/path/to/agentic-ux
node "$engine_dir/dist/cli.js" plan . order-cancellation-smoke
node "$engine_dir/dist/cli.js" plan . order-cancellation-persona-comparison
node "$engine_dir/dist/cli.js" plan . order-cancellation-model-comparison
node scripts/conformance.mjs "$engine_dir"
```

Conformance checks all four plans' ordered members, budgets, cardinalities and run IDs without launching a browser, resolving model slots or calling a provider. Runs expand in declaration order by scenario, persona, model and repetition; each run ID combines its `suite_revision` and one-based position. A planned run ID identifies a slot, not an execution attempt.

The [v0.3.0 pilot](https://github.com/KroderDev/agentic-ux/blob/v0.3.0/docs/pilot.md) runs the original 12-run matrix only, with its own slot bindings. For the three new plans, execution requires a separate coordinator to provision fresh sessions using the [reference-shop adapters](https://github.com/KroderDev/agentic-ux/blob/v0.3.0/docs/reference-shop.md), bind the tester for each slot, enforce the run caps and collect evidence. Offline conformance does not verify those steps or claim any execution results.

## Interpret the observations

Keep **application evidence** (the two observed order statuses and any visible feedback) separate from **tester observations** (actions, step counts, elapsed time and the tester's stated stop reason). A tester can report being blocked after the application has already recorded a successful cancellation. Use the withheld assertions and captured state to judge the outcome; report missing starting fixtures, incomplete evidence and provider/browser faults separately from an observed unmet outcome.

Report the individual attempts and each matched pair, including blocked or faulted attempts and evidence gaps. Two attempts per cell on one synthetic task may reveal something worth investigating, but cannot establish reliability, statistical significance or general model/persona rankings; fixed execution order can also introduce timing effects. Personas are instructions to an automated tester, not participants. Use human research to learn what real shoppers understand, expect or find difficult.
