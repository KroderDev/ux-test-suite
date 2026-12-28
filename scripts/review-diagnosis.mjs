import { check } from './review-files.mjs';

const plans = new Map([
  ['order-cancellation', 12], ['order-cancellation-smoke', 1],
  ['order-cancellation-persona-comparison', 4], ['order-cancellation-model-comparison', 4]
]);
const states = [null, 'neither', 'target-only', 'other-only', 'both', 'sign-in-required', 'ambiguous-orders', 'unrecognized-ui'];
const stops = ['finish', 'blocked', 'invalid-usage', 'invalid-response', 'provider-error', 'browser-error', 'time-limit', 'step-limit', 'token-limit'];
const outcomes = ['pass', 'failure', 'blocked', 'infrastructure_failure', 'unverified'];

function exact(value, keys) {
  check(value && typeof value === 'object' && !Array.isArray(value));
  check(Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value, key)));
}

function validateConfirmation({ initial, stop, steps, confirmation }, limit) {
  const last = steps.at(-1);
  const interrupted = stop === 'browser-error' || stop === 'time-limit';
  if (stop === 'step-limit') check(steps.length === limit);
  if (steps.length === limit && stop !== 'step-limit') check(interrupted && last.state === null);
  if (initial === null) check(!steps.length && (stop === null || interrupted));
  let previous = initial;
  for (const step of steps) {
    if (step.action === 'cancel-target') check(previous === 'neither' || previous === 'other-only');
    if (step.state === null) check(interrupted && step === last);
    previous = step.state;
  }
  if (confirmation === null) return;
  exact(confirmation, ['source', 'state']);
  const { source, state } = confirmation;
  check(states.includes(state));
  check(steps.findLast(step => step.action === 'cancel-target')?.state === 'target-only');
  if (source === 'tester') {
    check(last.action === 'reload' && state !== null && last.state === state);
  } else {
    check(source === 'coordinator' && last.action === 'cancel-target' && steps.length < limit);
    check(stop === 'finish' || stop === 'blocked');
  }
}

export function validateDiagnosis(input, expectedVersion) {
  exact(input, ['version', 'experiment_id', 'suite_revision', 'summary', 'slots']);
  const { version, experiment_id, suite_revision, summary, slots } = input;
  check(version === expectedVersion && typeof suite_revision === 'string' && /^[0-9a-f]{64}$/.test(suite_revision));
  const planned = plans.get(experiment_id);
  const limit = planned === 1 ? 10 : 20;
  check(Array.isArray(slots) && slots.length === planned && summary.planned === planned);
  for (const [name, count] of Object.entries(summary)) {
    check(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(name));
    check(Number.isSafeInteger(count) && count >= 0 && count <= planned);
  }
  const slotKeys = ['stop', 'outcome', 'initial', 'steps'];
  if (version === 2) slotKeys.push('confirmation');
  for (const slot of slots) {
    exact(slot, slotKeys);
    const { stop, outcome, initial, steps } = slot;
    check(states.includes(initial) && Array.isArray(steps) && steps.length <= limit);
    if (stop === null) check(outcome === 'absent' && initial === null && !steps.length);
    else check(stops.includes(stop) && outcomes.includes(outcome));
    for (const step of steps) {
      exact(step, ['action', 'state']);
      check(['cancel-target', 'reload'].includes(step.action) && states.includes(step.state));
    }
    if (version === 2) validateConfirmation(slot, limit);
  }
  return slots;
}
