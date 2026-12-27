import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { check, choices, digest, read, templates, write } from './review-files.mjs';
import { observations, score } from './benchmark.mjs';

const plan = JSON.parse(readFileSync(new URL('../benchmark/v1.json', import.meta.url)));
const rules = {
  'horizontal-overflow': 'Root overflow at final sample',
  'unexpected-shift': 'Shift total excluding recent input',
  'target/control-name': 'Button accessible name at inspection',
  'quantity/control-name': 'Textbox accessible name at inspection',
  'target/keyboard-target': 'Focus from entry and Enter activation',
  'target-order-canceled': 'Selected order before cancellation and after reload',
  'other-order-unchanged': 'Other order before cancellation and after reload',
  'invalid-quantity-rejected': 'Response to submitting zero',
  'corrected-quantity-saved': 'Edited line before edit, after correction and after reload',
  'other-line-unchanged': 'Other line before edit, after correction and after reload'
};

function quantities(states, line) {
  function count(state) {
    if (state.includes(`${line}-1`)) return 1;
    if (state.includes(`${line}-2`)) return 2;
    return 'absent';
  }
  return { before: count(states[0]), saved: count(states[2]), reload: count(states[3]) };
}

function project(rule, row, i) {
  const value = row?.values[i];
  if (value === undefined) return null;
  const { source } = row;
  switch (rule) {
    case 'horizontal-overflow': return { overflowPx: source.after.overflow };
    case 'unexpected-shift': return { shiftTotal: source.shifts.score };
    case 'target/control-name':
    case 'quantity/control-name': return { named: value === 'name-present' };
    case 'target/keyboard-target':
      return { focus: source.keyboard.focus_order.map(step => step.focus), enterActivated: value === 'activated' };
    case 'target-order-canceled': return { before: source[0].target, reload: value };
    case 'other-order-unchanged': return { before: source[0].other, reload: value };
    case 'invalid-quantity-rejected': return { submitted: 0, rangeMessage: value === 'range-error' };
    case 'corrected-quantity-saved': return quantities(source, 'navy');
    case 'other-line-unchanged': return quantities(source, 'sand');
    default: throw Error();
  }
}

function capture(dir) {
  return ['layout', 'keyboard', 'matrix'].map(name => read(join(dir, `${name}.json`)));
}

function build(number, dir, ids) {
  const batch = Number(number);
  check(Number.isSafeInteger(batch) && batch > 0 && String(batch) === number);
  const captures = capture(dir);
  const reports = captures.map(text => JSON.parse(text));
  const measured = observations(...reports);
  const mapping = [];
  const packet = [];
  for (const [subject, { rules: names, ...variants }] of Object.entries(plan.subjects)) {
    for (const variant of Object.keys(variants)) {
      const key = `${subject}/${variant}`;
      names.forEach((rule, i) => {
        const id = ids ? ids[mapping.length] : randomUUID();
        check(typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id));
        mapping.push([id, `${key}/${rule}`]);
        packet.push({ id, rule: rules[rule], window: project(rule, measured.get(key), i) });
      });
    }
  }
  check(packet.length === 30 && new Set(packet.map(item => item.id)).size === 30);
  packet.sort((a, b) => a.id < b.id ? -1 : 1);
  const key = { batch, captures: digest(captures), mapping };
  return { key, packet, reports };
}

function prepare(number, dir, review) {
  const { key, packet } = build(number, dir);
  templates(review, key, packet);
}

function combine(dir, review, left, right, out) {
  const frozen = read(join(review, 'key.json'));
  const { batch, mapping } = JSON.parse(frozen);
  const { key, packet, reports } = build(String(batch), dir, mapping.map(row => row[0]));
  check(frozen === JSON.stringify(key));
  check(read(join(review, 'packet.json')) === JSON.stringify(packet, null, 2));
  const allowed = ['problem', 'clean', 'insufficient'];
  const a = choices(left, 'left', key, packet, allowed);
  const b = choices(right, 'right', key, packet, allowed);
  const reviews = [];
  for (const [id, slot] of mapping) {
    if (a.get(id) && b.get(id)) reviews.push([slot, a.get(id), b.get(id)]);
  }
  write(out, JSON.stringify({ batch, score: score(...reports), reviews }));
}

try {
  const [command, ...args] = process.argv.slice(2);
  if (command === 'prepare' && args.length === 3) prepare(...args);
  else if (command === 'join' && args.length === 5) combine(...args);
  else throw Error();
} catch {
  console.error('Review failed.');
  process.exitCode = 1;
}
