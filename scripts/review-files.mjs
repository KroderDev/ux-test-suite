import { createHash } from 'node:crypto';
import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export function check(valid) {
  if (!valid) throw Error();
}

export function read(path, { ignoreBOM = false } = {}) {
  const file = lstatSync(path);
  check(file.isFile() && file.size <= 1024 * 1024 && realpathSync(path) === resolve(path));
  return new TextDecoder('utf8', { fatal: true, ignoreBOM }).decode(readFileSync(path));
}

export function write(path, text) {
  check(realpathSync(dirname(path)) === resolve(dirname(path)));
  writeFileSync(path, text, { flag: 'wx', mode: 0o600 });
}

export function digest(value) {
  return createHash('sha256').update(JSON.stringify(value)).digest('hex');
}

export function choices(path, side, key, packet, allowed) {
  const response = JSON.parse(read(path));
  check(Array.isArray(response) && response.length === 2 && response[0] === digest([key, packet, side]));
  const rows = response[1];
  check(Array.isArray(rows) && rows.length <= packet.length);
  const result = new Map();
  for (const row of rows) {
    check(Array.isArray(row) && row.length === 2);
    const [id, choice] = row;
    check(!result.has(id) && packet.some(item => item.id === id));
    check(choice === null || allowed.includes(choice));
    result.set(id, choice);
  }
  return result;
}

export function templates(review, key, packet) {
  check(realpathSync(dirname(review)) === resolve(dirname(review)));
  mkdirSync(review, { mode: 0o700 });
  write(join(review, 'key.json'), JSON.stringify(key));
  write(join(review, 'packet.json'), JSON.stringify(packet, null, 2));
  for (const side of ['left', 'right']) {
    const token = digest([key, packet, side]);
    const rows = packet.map(({ id }) => JSON.stringify([id, null]));
    write(join(review, `${side}.json`), `["${token}",[\n  ${rows.join(',\n  ')}\n]]\n`);
  }
}
