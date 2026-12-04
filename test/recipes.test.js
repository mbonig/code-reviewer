import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../src/server.js';
import { isValidRecipeName } from '../src/recipes.js';

function mkRoot() {
  const root = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'cr-rc-')), 'root');
  fs.mkdirSync(root);
  return { root, dir: path.join(root, '.code-reviewer', 'recipes') };
}
const recipe = { version: 1, windows: [{ id: 1, path: 'a.js', origin: 'file', symbol: null, x: 0, y: 0, width: 300, height: 200 }], links: [] };
const put = (url, name, body = recipe) =>
  fetch(`${url}/api/recipes/${encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('list is empty when no recipes exist', async () => {
  const { root } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.deepEqual(await (await fetch(`${url}/api/recipes`)).json(), { names: [] });
  } finally {
    server.close();
  }
});

test('first save creates the directory and file; listing returns it', async () => {
  const { root, dir } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.equal((await put(url, 'auth-flow')).status, 204);
    const saved = JSON.parse(fs.readFileSync(path.join(dir, 'auth-flow.json'), 'utf8'));
    assert.equal(saved.name, 'auth-flow');
    assert.deepEqual(saved.windows, recipe.windows);
    assert.equal((await put(url, 'second.v1')).status, 204);
    assert.deepEqual(await (await fetch(`${url}/api/recipes`)).json(), { names: ['auth-flow', 'second.v1'] });
  } finally {
    server.close();
  }
});

test('invalid names and bodies are rejected without writing', async () => {
  const { root, dir } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    for (const name of ['../workspace', '.hidden', 'a b', 'a/b', 'x'.repeat(101), '%']) {
      const res = await fetch(`${url}/api/recipes/${name === '%' ? '%' : encodeURIComponent(name)}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(recipe) });
      assert.equal(res.status, 400, name);
    }
    assert.equal((await put(url, 'ok', { version: 1, windows: [{ path: 'a.js' }] })).status, 400);
    assert.equal((await put(url, 'ok', { ...recipe, name: 'other' })).status, 400);
    assert.equal(fs.existsSync(path.join(dir, 'ok.json')), false);
    assert.equal(fs.existsSync(path.join(root, '.code-reviewer', 'workspace.json')), false);
  } finally {
    server.close();
  }
});

test('isValidRecipeName rejects dot names', () => {
  for (const n of ['.', '..', '', '.a', 'a/b']) assert.equal(isValidRecipeName(n), false, n);
  assert.equal(isValidRecipeName('src_a.ts'), true);
});

test('duplicate names (case-insensitive) respond 409 and keep the original', async () => {
  const { root, dir } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.equal((await put(url, 'auth-flow')).status, 204);
    const before = fs.readFileSync(path.join(dir, 'auth-flow.json'), 'utf8');
    assert.equal((await put(url, 'auth-flow', { ...recipe, windows: [] })).status, 409);
    assert.equal((await put(url, 'Auth-Flow')).status, 409);
    assert.equal(fs.readFileSync(path.join(dir, 'auth-flow.json'), 'utf8'), before);
  } finally {
    server.close();
  }
});

test('workspace accepts window origin and rejects unknown values', async () => {
  const { root } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  const w = { path: 'a.js', x: 1, y: 2, width: 300, height: 200 };
  const putWs = (win) => fetch(`${url}/api/workspace`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ version: 1, windows: [win] }) });
  try {
    assert.equal((await putWs({ ...w, origin: 'symbol-search', symbol: 'listPlayers' })).status, 204);
    assert.equal((await putWs({ ...w, origin: 'file' })).status, 204);
    assert.equal((await putWs(w)).status, 204);
    assert.equal((await putWs({ ...w, origin: 'bogus' })).status, 400);
    assert.equal((await putWs({ ...w, symbol: 5 })).status, 400);
  } finally {
    server.close();
  }
});
