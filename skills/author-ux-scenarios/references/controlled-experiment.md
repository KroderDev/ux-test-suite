# Plan a controlled comparison

Use this task after the [reading-list smoke draft](../examples/reading-list/README.md) and the [persona contrast](persona-design.md). Follow the [experiment format](suite-format.md#experiment).

1. State the question before planning: with the same model slot, does the reader's behavior change how they find or recover from an unclear action? For a model comparison instead, hold the persona fixed.
2. Hold the goal, assertions, starting state, environment, evaluator, model slot and per-run limits constant for the persona comparison. Seed equivalent but independent fixtures and give both personas the same number of repetitions.
3. Multiply scenarios × personas × model slots × repetitions. Multiply that count by each per-run limit to estimate the aggregate ceilings. These are caps, not actual usage, cost or elapsed wall time under parallelism.

## Accept: Vary the persona alone

Add `experiments/reading-list-personas.yaml`:

```yaml
version: 1
id: reading-list-personas
scenario_ids:
  - file-saved-article
persona_ids:
  - occasional-reader
  - frequent-reader
models:
  - baseline
repetitions: 2
budget:
  max_steps: 10
  timeout_seconds: 90
```

Plan `reading-list-personas` from the draft root. Expect **1 × 2 × 1 × 2 = 4 runs**, two per persona, each with 10 steps and 90 seconds. The total ceilings are **40 steps and 360 run-seconds**. Review the planned members, repetition numbers and limits before execution.

## Reject: Vary persona and model together

Replace the `models` block with:

```yaml
models:
  - baseline
  - comparison
```

The engine can plan this **1 × 2 × 2 × 2 = 8-run** factorial design (80 steps and 720 run-seconds). A reviewer should reject it for this single-factor question: it introduces a second factor and doubles the intended budget. Restore the single slot. Use the [suite review](suite-review.md) to check what the design can support.
