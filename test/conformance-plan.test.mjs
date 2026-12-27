import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyPlan } from '../scripts/conformance.mjs';

const revision = 'a'.repeat(64);

function smokePlan() {
  return {
    version: 1,
    suite_revision: revision,
    experiment_id: 'order-cancellation-smoke',
    runs: [{
      run_id: `${revision}-1`,
      scenario_id: 'cancel-order',
      persona_id: 'novice-shopper',
      model: 'baseline',
      repetition: 1,
      budget: { max_steps: 10, timeout_seconds: 90 },
    }],
  };
}

test('accepts the pinned planner shape for the one-run smoke plan', () => {
  verifyPlan(smokePlan(), 'order-cancellation-smoke');
});

test('rejects a valid-looking run ID that belongs to the wrong plan position', () => {
  const plan = smokePlan();
  plan.runs[0].run_id = `${revision}-2`;
  assert.throws(() => verifyPlan(plan, 'order-cancellation-smoke'), /run 1: run ID/);
});

test('rejects a changed smoke budget and a missing run', () => {
  const plan = smokePlan();
  plan.runs[0].budget.timeout_seconds = 180;
  assert.throws(() => verifyPlan(plan, 'order-cancellation-smoke'), /run 1: budget/);
  plan.runs.pop();
  assert.throws(() => verifyPlan(plan, 'order-cancellation-smoke'), /expected 1 runs/);
});

test('rejects a second persona in the model comparison even with four runs and valid IDs', () => {
  const experiment = 'order-cancellation-model-comparison';
  const plan = {
    version: 1,
    suite_revision: revision,
    experiment_id: experiment,
    runs: [
      [1, 'baseline', 1],
      [2, 'baseline', 2],
      [3, 'comparison', 1],
      [4, 'comparison', 2],
    ].map(([position, model, repetition]) => ({
      run_id: `${revision}-${position}`,
      scenario_id: 'cancel-order',
      persona_id: 'novice-shopper',
      model,
      repetition,
      budget: { max_steps: 20, timeout_seconds: 180 },
    })),
  };
  verifyPlan(plan, experiment);
  plan.runs[2].persona_id = 'experienced-shopper';
  assert.throws(() => verifyPlan(plan, experiment), /run 3: scenario, persona, model and repetition/);
});
