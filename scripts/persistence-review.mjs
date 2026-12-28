import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { check, choices, digest, read, templates, write } from './review-files.mjs';
import { validateDiagnosis } from './review-diagnosis.mjs';

const decisiveVotes = ['pass', 'failure', 'blocked'];
const allowed = [...decisiveVotes, 'insufficient'];
const unknown = state => state === null || state === 'unrecognized-ui';
const obstacle = state => state === 'sign-in-required' || state === 'ambiguous-orders';

function windowFor({ initial, steps, confirmation }) {
  const observations = steps.map(({ action, state }) => ({ action, state }));
  if (confirmation?.source === 'coordinator') observations.push({ action: 'reload', state: confirmation.state });
  return { initial, steps: observations, confirmation: confirmation !== null };
}

function build(path, ids) {
  const text = read(path, { ignoreBOM: true });
  const slots = validateDiagnosis(JSON.parse(text), 2);
  const mapping = slots.map((_, i) => [ids ? ids[i] : randomUUID(), i]);
  const packet = mapping.map(([id, i]) => {
    check(typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id));
    return { id, window: windowFor(slots[i]) };
  });
  packet.sort((a, b) => a.id < b.id ? -1 : 1);
  check(new Set(packet.map(item => item.id)).size === slots.length);
  return { key: { diagnosis: digest(text), mapping }, packet, slots };
}

function classify({ initial, steps, confirmation }) {
  const last = steps.length ? steps.at(-1).state : initial;
  if (unknown(initial)) return 'gap';
  if (initial !== 'neither') return obstacle(initial) && obstacle(last) ? 'blocked' : 'insufficient';
  if (steps.some(({ state }) => state === 'other-only' || state === 'both')) return 'contradiction';

  let previous = initial;
  let successfulCancel = -1;
  let sawTargetOnly = false;
  for (const [i, { action, state }] of steps.entries()) {
    if (action === 'cancel-target' && previous === 'neither' && state === 'target-only') {
      successfulCancel = i;
    }
    if (sawTargetOnly && state === 'neither') return 'reversion';
    if (state === 'target-only') sawTargetOnly = true;
    previous = state;
  }
  if (obstacle(last)) return 'blocked';
  if (steps.some(({ state }) => unknown(state))) return 'gap';
  if (!steps.some(({ action }) => action === 'cancel-target')) return 'insufficient';
  if (last === 'neither') return 'contradiction';
  if (successfulCancel === -1) return 'insufficient';
  if (!confirmation) return 'gap';
  return last === 'target-only' && successfulCancel < steps.length - 1 ? 'pass' : 'insufficient';
}

function ratio(numerator, denominator) {
  return { numerator: denominator ? numerator : null, denominator };
}

function engineOutcome({ stop, outcome }) {
  if (['invalid-usage', 'invalid-response', 'provider-error', 'browser-error'].includes(stop)) return null;
  return decisiveVotes.includes(outcome) ? outcome : null;
}

function summarize(slotsById, packet, left, right) {
  const rows = packet.map(({ id, window }) => ({
    id, votes: { left: left.get(id) ?? null, right: right.get(id) ?? null },
    evidence: classify(window), engine_outcome: engineOutcome(slotsById.get(id))
  }));
  const pairs = rows.filter(({ votes }) => votes.left !== null && votes.right !== null);
  const matching = pairs.filter(({ votes }) => votes.left === votes.right && decisiveVotes.includes(votes.left));
  const decisive = matching.filter(({ evidence, votes }) => {
    const expected = ['contradiction', 'reversion'].includes(evidence) ? 'failure' : evidence;
    return votes.left === expected;
  });
  const compared = decisive.filter(row => row.engine_outcome !== null);
  return {
    planned: rows.length,
    paired_coverage: ratio(pairs.length, rows.length),
    gaps: ratio(rows.filter(({ evidence }) => evidence === 'gap').length, rows.length),
    disagreements: ratio(pairs.filter(({ votes }) => votes.left !== votes.right).length, pairs.length),
    insufficient_pairs: ratio(pairs.filter(({ votes }) => Object.values(votes).includes('insufficient')).length, pairs.length),
    decisive_consensus: ratio(decisive.length, pairs.length),
    unsupported_consensus: ratio(matching.length - decisive.length, pairs.length),
    engine_agreement: ratio(compared.filter(({ engine_outcome, votes }) => engine_outcome === votes.left).length, compared.length),
    rows
  };
}

function combine(path, review, left, right, out) {
  const frozen = read(join(review, 'key.json'), { ignoreBOM: true });
  const ids = JSON.parse(frozen).mapping.map(row => row[0]);
  const { key, packet, slots } = build(path, ids);
  check(frozen === JSON.stringify(key));
  check(read(join(review, 'packet.json'), { ignoreBOM: true }) === JSON.stringify(packet, null, 2));
  const a = choices(left, 'left', key, packet, allowed);
  const b = choices(right, 'right', key, packet, allowed);
  const slotsById = new Map(key.mapping.map(([id, i]) => [id, slots[i]]));
  write(out, JSON.stringify(summarize(slotsById, packet, a, b), null, 2));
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
