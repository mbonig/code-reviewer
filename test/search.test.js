import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { search, score } from '../src/search.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-search-'));
const root = path.join(tmp, 'root');
const w = (rel, text = '') => {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
};
w('src/server.js', 'export function handleRequest() {}\nexport class Router { route() {} }\n');
w('src/other.ts', 'export const helper = 1;\n');
w('node_modules/pkg/server.js', 'function hidden() {}\n');
w('.git/server.js', '');
fs.mkdirSync(path.join(tmp, 'outside'));
fs.writeFileSync(path.join(tmp, 'outside', 'server-secret.js'), 'function secret() {}\n');
fs.symlinkSync(path.join(tmp, 'outside'), path.join(root, 'link'));
const opts = { fresh: true, waitMs: 5000 };

test('ranks exact > prefix > substring > fuzzy', () => {
  assert.deepEqual(['abc', 'abcd', 'xabc', 'axbxc'].map((n) => score(n, 'abc')), [4, 3, 2, 1]);
  assert.equal(score('zzz', 'abc'), 0);
});

test('empty query returns nothing', async () => {
  assert.deepEqual(await search(root, '  ', opts), { files: [], symbols: [], indexing: false });
});

test('matches file names, skipping node_modules, dot-dirs and escaping symlinks', async () => {
  const r = await search(root, 'server', opts);
  assert.deepEqual(r.files.map((f) => f.path), ['src/server.js']);
});

test('matches declared symbols with kind, line and offset', async () => {
  const r = await search(root, 'handleRequest', opts);
  assert.equal(r.symbols[0].name, 'handleRequest');
  assert.equal(r.symbols[0].path, 'src/server.js');
  assert.equal(r.symbols[0].line, 1);
  assert.ok(Number.isInteger(r.symbols[0].offset) && r.symbols[0].kind);
  assert.ok((await search(root, 'route', opts)).symbols.some((s) => s.name === 'route'));
  assert.equal((await search(root, 'hidden', opts)).symbols.length, 0);
  assert.equal((await search(root, 'secret', opts)).symbols.length, 0);
});

test('edits invalidate the symbol cache', async () => {
  assert.equal((await search(root, 'freshFn', opts)).symbols.length, 0);
  await new Promise((r) => setTimeout(r, 20));
  w('src/other.ts', 'export const helper = 1;\nexport function freshFn() {}\n');
  assert.equal((await search(root, 'freshFn', opts)).symbols.length, 1);
});
