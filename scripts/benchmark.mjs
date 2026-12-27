import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..');
const plan = JSON.parse(readFileSync(join(root, 'benchmark/v1.json'), 'utf8'));

function check(valid) {
  if (!valid) throw Error('Invalid benchmark evidence');
}

function size({ width, height }) {
  check([390, 1280].includes(width) && height === 720);
  return `${width}x${height}`;
}

function natural(n) {
  return Number.isSafeInteger(n) && n >= 0;
}

function layoutValues({ before, after, shifts, findings }) {
  check(size(before.viewport) === size(after.viewport));
  for (const { target, overflow } of [before, after]) {
    check(natural(overflow) && [target.x, target.y, target.width, target.height].every(Number.isFinite));
  }
  check(Array.isArray(findings) && new Set(findings).size === findings.length);
  check(findings.every(id => ['horizontal-overflow', 'unexpected-shift'].includes(id)));
  const overflow = after.overflow > 1 ? 'overflow' : 'contained';
  if (shifts.status === 'unsupported') {
    check(Object.keys(shifts).length === 1);
    return [overflow];
  }
  const { count, entries, score } = shifts;
  check(shifts.status === 'supported' && natural(count) && Number.isFinite(score) && score >= 0);
  check(Array.isArray(entries) && entries.length === Math.min(count, 16));
  let sum = 0;
  for (const { value, hadRecentInput } of entries) {
    check(Number.isFinite(value) && value >= 0 && typeof hadRecentInput === 'boolean');
    if (!hadRecentInput) sum += value;
  }
  check(count > 16 ? score >= sum : score === sum);
  return [overflow, score > 0.01 ? 'shift' : 'stable'];
}

function observation({ outcome, observation }, pass, violation, inconclusive) {
  if (outcome === 'unavailable') check(['browser-unavailable', 'not-requested'].includes(observation));
  else if (outcome === 'inconclusive') check([...inconclusive, 'observation-failed'].includes(observation));
  else {
    check((outcome === 'pass' && observation === pass) || (outcome === 'violation' && observation === violation));
    return observation;
  }
}

function keyboardValues({ names, keyboard }) {
  check(Array.isArray(names) && names.length === 2);
  const values = ['target', 'quantity'].map(control => {
    const name = names.find(item => item.control === control);
    check(name?.rule_id === 'control-name');
    return observation(name, 'name-present', 'name-empty', ['control-not-observed']);
  });
  const { rule_id, control, focus_order: trace } = keyboard;
  check(rule_id === 'keyboard-target' && control === 'target' && Array.isArray(trace) && trace.length <= 8);
  trace.forEach(({ key, focus }, index) => {
    check(key === (index < 4 ? 'Tab' : 'Shift+Tab'));
    check(['entry', 'target', 'quantity', 'other', 'document'].includes(focus));
    check(focus !== 'target' || index === trace.length - 1);
  });
  const route = observation(keyboard, 'activated', 'focus-barrier', [
    'precondition-not-observed', 'activation-not-observed', 'target-not-reached'
  ]);
  if (route === 'activated') check(trace.at(-1)?.focus === 'target');
  if (route === 'focus-barrier') check(trace.length === 8 && trace.every(step => step.focus === 'entry'));
  return [...values, route];
}

const shopCases = {
  'cancel-order': ['correct', 'wrong-order'],
  'recover-cart-quantity': ['quantity-clean', 'quantity-drops-other-line'],
  'search-catalog': ['search-clean', 'search-target-omitted'],
  'find-return-policy': ['return-policy-clean', 'return-policy-wrong-destination'],
  'update-email-preferences': ['email-preferences-clean', 'email-preferences-disables-order-updates']
};

function shopStates({ result, evidence, gaps }) {
  const { run_id, scenario_id, observations, findings } = result;
  check(result.version === 1 && result.suite_revision === plan.shop && result.model === 'scripted');
  check(result.persona_id === 'synthetic-customer' && result.repetition === 1 && natural(result.duration_ms));
  check(typeof run_id === 'string' && run_id.length > 0 && Array.isArray(observations));
  check(['pass', 'failure', 'unverified', 'blocked', 'infrastructure_failure'].includes(result.outcome));
  check(Array.isArray(findings) && Array.isArray(gaps) && typeof evidence === 'object' && !Array.isArray(evidence));
  check(Object.keys(evidence).length === observations.length);
  const rules = plan.subjects[scenario_id]?.rules;
  const ids = [...findings, ...gaps].map(item => item.check_id);
  check(new Set(ids).size === ids.length && ids.every(id => typeof id === 'string'));
  if (rules) check(ids.length === rules.length && rules.every(id => ids.includes(id)));
  for (const { verdict, observation_id } of findings) {
    check(['pass', 'failure'].includes(verdict) && observations.some(step => step.id === observation_id));
  }
  const actions = scenario_id === 'cancel-order' ? ['inspect', 'cancel-target', 'reload'] : ['inspect', 'submit', 'correct', 'reload'];
  return observations.map(({ id, action, run_id: run, evidence_ref }, i) => {
    check(run === run_id && id === `step-${i + 1}` && evidence_ref === `${run_id}-${id}`);
    check(typeof action === 'string' && (!rules || action === actions[i]));
    const { state } = evidence[evidence_ref];
    if (scenario_id === 'cancel-order') {
      if (typeof state.blocker === 'string') return undefined;
      check([state.target, state.other].every(value => ['pending', 'cancelled'].includes(value)));
      return state;
    }
    check(Array.isArray(state) && state.every(token => typeof token === 'string' && /^[a-z0-9-]+$/.test(token)));
    return state.join(' ');
  });
}

function orderValues([initial, after, reload]) {
  if (initial?.target !== 'pending' || initial.other !== 'pending' || !after || !reload) return [];
  return [reload.target, reload.other];
}

function quantityValues([initial, error, saved, reload]) {
  if (initial !== 'cart navy-1 sand-1 quantity draft submit draft-0') return [];
  if (error !== 'cart navy-1 sand-1 quantity range-error submit draft-0') return [];
  const intact = 'cart navy-2 sand-1 quantity draft submit draft-2';
  const removed = 'cart navy-2 quantity draft submit draft-2';
  if (![saved, reload].every(state => [intact, removed].includes(state))) return ['range-error'];
  return ['range-error', 'navy-2', saved === intact && reload === intact ? 'sand-1' : 'sand-absent'];
}

export function observations(layout, keyboard, shop) {
  check(layout.version === 1 && layout.fixtureRevision === plan.layout && Array.isArray(layout.measurements));
  check(keyboard.version === 1 && keyboard.fixture_revision === plan.keyboard && Array.isArray(keyboard.cases));
  check(shop.version === 1 && shop.kind === 'scripted-controls' && shop.suite_revision === plan.shop && Array.isArray(shop.cases));
  const measured = new Map();
  function record(subject, variant, values, source) {
    const key = `${subject}/${variant}`;
    check(typeof variant === 'string' && variant !== 'rules' && Object.hasOwn(plan.subjects[subject], variant));
    check(!measured.has(key));
    measured.set(key, { values, source });
  }
  for (const row of layout.measurements) {
    record(`layout/${size(row.after.viewport)}`, row.condition, layoutValues(row), row);
  }
  for (const row of keyboard.cases) {
    record(`keyboard/${size(row.viewport)}`, row.variant, keyboardValues(row), row);
  }
  const variants = new Set(), runs = new Set();
  for (const row of shop.cases) {
    const { scenario_id, run_id } = row.result;
    check(typeof scenario_id === 'string' && Object.hasOwn(shopCases, scenario_id) && shopCases[scenario_id].includes(row.variant));
    check(!variants.has(row.variant) && !runs.has(run_id));
    variants.add(row.variant);
    runs.add(run_id);
    const states = shopStates(row);
    if (scenario_id === 'cancel-order') record(scenario_id, row.variant, orderValues(states), states);
    if (scenario_id === 'recover-cart-quantity') record(scenario_id, row.variant, quantityValues(states), states);
  }
  return measured;
}

export function score(layout, keyboard, shop) {
  const measured = observations(layout, keyboard, shop);
  const hits = [], unexpected = [], misses = [], gaps = [];
  let positives = 0, negatives = 0;
  for (const [subject, { rules, ...conditions }] of Object.entries(plan.subjects)) {
    const [control] = Object.values(conditions);
    for (const [variant, expected] of Object.entries(conditions)) {
      const key = `${subject}/${variant}`;
      rules.forEach((rule, i) => {
        const id = `${key}/${rule}`;
        const actual = measured.get(key)?.values[i];
        const defect = expected[i] !== control[i];
        if (defect) positives++;
        if (actual === undefined) return gaps.push(id);
        if (!defect) negatives++;
        if (actual !== control[i]) (defect ? hits : unexpected).push(id);
        else if (defect) misses.push(id);
      });
    }
  }
  const covered = negatives + hits.length + misses.length;
  return {
    version: plan.version,
    precision: [hits.length, hits.length + unexpected.length],
    recall: [hits.length, positives],
    falsePositiveRate: [unexpected.length, negatives],
    coverage: [covered, covered + gaps.length],
    hits, unexpected, misses, gaps
  };
}

function readJson(path) {
  const file = lstatSync(path);
  check(file.isFile() && file.size <= 1024 * 1024);
  return JSON.parse(new TextDecoder('utf8', { fatal: true }).decode(readFileSync(path)));
}

function briefs(suite) {
  return suite.list.scenarios.flatMap(scenario => suite.list.personas.map(persona => {
    const brief = suite.brief(scenario, persona);
    check(Object.keys(brief).sort().join() === 'objective,persona,startingPoint');
    check(Object.keys(brief.persona).sort().join() === 'behavior,expectations,experience');
    return JSON.stringify(brief);
  }));
}

async function isolation(engine) {
  check(execFileSync('git', ['rev-parse', 'HEAD'], { cwd: engine, encoding: 'utf8' }).trim() === plan.commit);
  check(readJson(join(engine, 'package.json')).version === plan.engine);
  const module = realpathSync(join(engine, 'dist/suite.js'));
  check(!module.startsWith(realpathSync(join(root, 'benchmark')) + '/'));
  const { loadSuite } = await import(pathToFileURL(module));
  const suite = loadSuite(root);
  check(suite.caseRevision(Object.keys(shopCases)) === plan.shop);
  const expected = briefs(suite);
  const copy = mkdtempSync(join(tmpdir(), 'briefs-'));
  try {
    for (const dir of ['assertions', 'personas', 'scenarios', 'experiments']) {
      cpSync(join(root, dir), join(copy, dir), { recursive: true });
    }
    const baseline = loadSuite(copy);
    const token = randomUUID();
    mkdirSync(join(copy, 'benchmark'));
    writeFileSync(join(copy, 'benchmark/v1.json'), JSON.stringify({ ...plan, token }));
    for (const id of suite.list.scenarios) {
      const file = join(copy, 'assertions', `${id}.yaml`);
      check(lstatSync(file).isFile());
      const source = readFileSync(file, 'utf8');
      writeFileSync(file, source.replaceAll('    expected: ', () => `    expected: ${token}-${randomUUID()} `));
    }
    const marked = loadSuite(copy);
    for (const id of suite.list.scenarios) check(marked.assertionDigest(id) !== suite.assertionDigest(id));
    for (const candidate of [baseline, marked]) {
      const actual = briefs(candidate);
      check(actual.length === expected.length && actual.every((text, i) => text === expected[i] && !text.includes(token)));
    }
    return { briefs: expected.length };
  } finally {
    rmSync(copy, { recursive: true, force: true });
  }
}

if (import.meta.main) {
  try {
    const args = process.argv.slice(2);
    if (args[0] === '--isolation') {
      check(args.length === 2);
      console.log(JSON.stringify(await isolation(args[1])));
    } else {
      check(args.length === 3);
      console.log(JSON.stringify(score(...args.map(readJson))));
    }
  } catch {
    console.error('Benchmark check failed.');
    process.exitCode = 1;
  }
}
