import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { check, choices, digest, read, templates, write } from './review-files.mjs';
import { validateDiagnosis } from './review-diagnosis.mjs';

function build(path, ids) {
  const text = read(path, { ignoreBOM: true });
  const slots = validateDiagnosis(JSON.parse(text), 1);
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
