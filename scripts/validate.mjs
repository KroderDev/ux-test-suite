import { readdirSync, readFileSync } from 'node:fs';
import { parseDocument } from 'yaml';

function parseFile(path) {
  let content = readFileSync(path, 'utf8');
  if (path.endsWith('.md')) {
    const frontMatter = /^\uFEFF?---[ \t]*\r?\n([\s\S]*?)^---[ \t]*(?:\r?\n|$)/m.exec(content);
    if (!frontMatter || frontMatter.index !== 0) throw new Error('missing YAML front matter');
    content = frontMatter[1];
  }
  const document = parseDocument(content, { prettyErrors: false });
  const problem = document.errors[0] ?? document.warnings[0];
  if (problem) throw new Error(`invalid YAML: ${problem.message}`);
  const data = document.toJS({ mapAsMap: true, maxAliasCount: 0 });
  if (!(data instanceof Map)) throw new Error('expected a YAML mapping');
  return data;
}

const errors = [];

function report(path, message) {
  errors.push(`${path}: ${message}`);
}

function validId(path, field, id) {
  if (typeof id === 'string' && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id)) return true;
  report(path, `${field} must be a lowercase, hyphenated ID`);
  return false;
}

function load(directory, extension, field = 'id') {
  const files = new Map();
  const seen = new Set();
  try {
    for (const file of readdirSync(directory, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (!file.name.endsWith(extension)) continue;
      const path = `${directory}/${file.name}`;
      try {
        if (!file.isFile()) throw new Error('expected a regular file');
        const data = parseFile(path);
        const id = data.get(field);
        if (!validId(path, field, id)) continue;
        if (seen.has(id)) report(path, `duplicate ${field} "${id}"`);
        seen.add(id);
        if (id !== file.name.slice(0, -extension.length)) {
          report(path, `${field} "${id}" must match the filename stem`);
          continue;
        }
        files.set(id, { path, data });
      } catch (error) {
        report(path, error.message);
      }
    }
  } catch (error) {
    report(directory, error.message);
  }
  return files;
}

function checkReferences({ path, data }, type, targets) {
  const field = `${type}_ids`;
  const ids = data.get(field);
  if (!Array.isArray(ids)) {
    report(path, `${field} must be a list of IDs`);
    return;
  }
  for (const [index, id] of ids.entries()) {
    if (validId(path, `${field}[${index}]`, id) && !targets.has(id)) {
      report(path, `unknown ${type} ID "${id}" in ${field}`);
    }
  }
}

const scenarios = load('scenarios', '.md');
const assertions = load('assertions', '.yaml', 'scenario_id');
const personas = load('personas', '.md');
const experiments = load('experiments', '.yaml');

for (const [id, { path }] of scenarios) {
  if (!assertions.has(id)) report(path, `missing assertions/${id}.yaml`);
}
for (const [id, { path, data }] of assertions) {
  if (!scenarios.has(id)) report(path, `missing scenario scenarios/${id}.md`);
  const checks = data.get('checks');
  if (!Array.isArray(checks)) {
    report(path, 'checks must be a list with check IDs');
    continue;
  }
  const seen = new Set();
  for (const [index, check] of checks.entries()) {
    const checkId = check instanceof Map ? check.get('id') : undefined;
    if (!validId(path, `checks[${index}].id`, checkId)) continue;
    if (seen.has(checkId)) report(path, `duplicate check id "${checkId}"`);
    seen.add(checkId);
  }
}
for (const experiment of experiments.values()) {
  checkReferences(experiment, 'scenario', scenarios);
  checkReferences(experiment, 'persona', personas);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('Suite validation passed.');
}
