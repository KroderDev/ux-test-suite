import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { check, choices, digest, read, templates, write } from './review-files.mjs';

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

function validate(input) {
  exact(input, ['version', 'experiment_id', 'suite_revision', 'summary', 'slots']);
  const { version, experiment_id, suite_revision, summary, slots } = input;
  check(version === 1 && typeof suite_revision === 'string' && /^[0-9a-f]{64}$/.test(suite_revision));
  const planned = plans.get(experiment_id);
  check(Array.isArray(slots) && slots.length === planned && summary.planned === planned);
  for (const [name, count] of Object.entries(summary)) {
    check(/^[a-z][a-z0-9]*(_[a-z0-9]+)*$/.test(name));
    check(Number.isSafeInteger(count) && count >= 0 && count <= planned);
  }
  for (const slot of slots) {
    exact(slot, ['stop', 'outcome', 'initial', 'steps']);
    const { stop, outcome, initial, steps } = slot;
    check(states.includes(initial) && Array.isArray(steps) && steps.length <= (planned === 1 ? 10 : 20));
    if (stop === null) check(outcome === 'absent' && initial === null && !steps.length);
    else check(stops.includes(stop) && outcomes.includes(outcome));
    for (const step of steps) {
      exact(step, ['action', 'state']);
      check(['cancel-target', 'reload'].includes(step.action) && states.includes(step.state));
    }
  }
  return slots;
}

function build(path, ids) {
  const text = read(path, { ignoreBOM: true });
  const slots = validate(JSON.parse(text));
  const mapping = slots.map((_, i) => [ids ? ids[i] : randomUUID(), i]);
  const packet = mapping.map(([id, i]) => {
    check(typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id));
    const { initial, steps } = slots[i];
    return { id, window: { initial, steps: steps.map(({ action, state }) => ({ action, state })) } };
  });
  packet.sort((a, b) => a.id < b.id ? -1 : 1);
  check(new Set(packet.map(item => item.id)).size === slots.length);
  return { key: { diagnosis: digest(text), mapping }, packet, slots };
}

function observed({ stop, outcome, initial, steps }) {
  return ['pass', 'failure', 'blocked'].includes(outcome)
    && !['invalid-usage', 'invalid-response', 'provider-error', 'browser-error'].includes(stop)
    && [initial, ...steps.map(step => step.state)].every(state => state !== null && state !== 'unrecognized-ui');
}

function summarize(slots, mapping, left, right) {
  const rows = mapping.map(([id, i]) => ({ ...slots[i], a: left.get(id), b: right.get(id) }));
  const coverage = rows.filter(observed).length;
  const pairs = rows.filter(row => row.a && row.b);
  const decisive = pairs.filter(row => row.a === row.b && row.a !== 'insufficient' && observed(row));
  function compare(stop, expected) {
    const selected = decisive.filter(row => row.stop === stop);
    return {
      compared: selected.length,
      discrepancies: selected.length ? selected.filter(row => row.a !== expected).length : null
    };
  }
  return {
    planned: slots.length, observed: coverage, gaps: slots.length - coverage, paired: pairs.length,
    disagreements: pairs.length ? pairs.filter(row => row.a !== row.b).length : null,
    insufficient: pairs.filter(row => row.a === 'insufficient' || row.b === 'insufficient').length,
    decisive: decisive.length,
    agreements: decisive.length ? decisive.filter(row => row.a === row.outcome).length : null,
    finish: compare('finish', 'pass'), blocked: compare('blocked', 'blocked')
  };
}

function combine(path, review, left, right, out) {
  const frozen = read(join(review, 'key.json'), { ignoreBOM: true });
  const ids = JSON.parse(frozen).mapping.map(row => row[0]);
  const { key, packet, slots } = build(path, ids);
  check(frozen === JSON.stringify(key));
  check(read(join(review, 'packet.json'), { ignoreBOM: true }) === JSON.stringify(packet, null, 2));
  const allowed = ['pass', 'failure', 'blocked', 'insufficient'];
  const a = choices(left, 'left', key, packet, allowed);
  const b = choices(right, 'right', key, packet, allowed);
  write(out, JSON.stringify(summarize(slots, key.mapping, a, b)));
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'prepare' && args.length === 2) {
    const { key, packet } = build(args[0]);
    templates(args[1], key, packet);
  } else if (command === 'join' && args.length === 5) combine(...args);
  else throw Error();
} catch {
  console.error('Review failed.');
  process.exitCode = 1;
}
