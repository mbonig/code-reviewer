import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startServer } from '../src/server.js';

function mkRoot() {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-ws-'));
  const root = path.join(tmp, 'root');
  fs.mkdirSync(root);
  return { tmp, root, file: path.join(root, '.code-reviewer', 'workspace.json') };
}
const win = { path: 'a.js', x: 10, y: 20, width: 300, height: 200 };
const put = (url, body, headers = {}) =>
  fetch(`${url}/api/workspace`, { method: 'PUT', headers: { 'Content-Type': 'application/json', ...headers }, body: typeof body === 'string' ? body : JSON.stringify(body) });

test('GET: missing and corrupt files give an empty workspace', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.deepEqual(await (await fetch(`${url}/api/workspace`)).json(), { version: 1, windows: [] });
    fs.mkdirSync(path.dirname(file));
    fs.writeFileSync(file, '{nope');
    assert.deepEqual(await (await fetch(`${url}/api/workspace`)).json(), { version: 1, windows: [] });
    assert.equal(fs.readFileSync(file, 'utf8'), '{nope');
  } finally {
    server.close();
  }
});

test('PUT: writes stable pretty JSON, creates dir, round-trips', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    const doc = { version: 1, windows: [win] };
    assert.equal((await put(url, doc)).status, 204);
    const first = fs.readFileSync(file, 'utf8');
    assert.equal(first, JSON.stringify(doc, null, 2) + '\n');
    assert.equal((await put(url, doc)).status, 204);
    assert.equal(fs.readFileSync(file, 'utf8'), first);
    assert.deepEqual(await (await fetch(`${url}/api/workspace`)).json(), doc);
    assert.deepEqual(fs.readdirSync(path.dirname(file)), ['workspace.json']);
  } finally {
    server.close();
  }
});

test('PUT: preserves unknown top-level keys', async () => {
  const { root, file } = mkRoot();
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify({ version: 1, windows: [], notes: [{ t: 'hi' }] }));
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.equal((await put(url, { version: 1, windows: [win] })).status, 204);
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    assert.deepEqual(saved.notes, [{ t: 'hi' }]);
    assert.deepEqual(saved.windows, [win]);
  } finally {
    server.close();
  }
});

test('PUT: rejects invalid, oversized, cross-origin, wrong type, other paths', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.equal((await put(url, '{bad')).status, 400);
    assert.equal((await put(url, { version: 1 })).status, 400);
    assert.equal((await put(url, { version: 1, windows: [{ ...win, x: 'a' }] })).status, 400);
    assert.equal((await put(url, { version: 1, windows: [{ ...win, path: 5 }] })).status, 400);
    assert.equal((await put(url, ' '.repeat(1024 * 1024 + 10))).status, 413);
    assert.equal((await put(url, { version: 1, windows: [] }, { Origin: 'http://evil.example' })).status, 403);
    const plain = await fetch(`${url}/api/workspace`, { method: 'PUT', headers: { 'Content-Type': 'text/plain' }, body: '{}' });
    assert.equal(plain.status, 415);
    assert.equal((await fetch(`${url}/api/file?path=a`, { method: 'PUT', body: '{}' })).status, 405);
    assert.equal(fs.existsSync(file), false);
    assert.equal((await put(url, { version: 1, windows: [] }, { Origin: url })).status, 204);
  } finally {
    server.close();
  }
});

test('PUT: refuses a config dir symlinked outside the root', async () => {
  const { tmp, root } = mkRoot();
  fs.mkdirSync(path.join(tmp, 'outside'));
  fs.symlinkSync(path.join(tmp, 'outside'), path.join(root, '.code-reviewer'));
  const { server, url } = await startServer({ root, port: 0 });
  try {
    assert.equal((await put(url, { version: 1, windows: [win] })).status, 403);
    assert.deepEqual(fs.readdirSync(path.join(tmp, 'outside')), []);
  } finally {
    server.close();
  }
});

test('PUT: scroll offsets are optional, stored, and validated', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    const scrolled = { ...win, scrollTop: 120, scrollLeft: 4 };
    assert.equal((await put(url, { version: 1, windows: [scrolled] })).status, 204);
    assert.deepEqual(JSON.parse(fs.readFileSync(file, 'utf8')).windows, [scrolled]);
    assert.equal((await put(url, { version: 1, windows: [{ ...win, scrollTop: 'x' }] })).status, 400);
  } finally {
    server.close();
  }
});

test('PUT: accepts window ids and links, rejects malformed links', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    const link = { src: 1, srcOffset: 5, dst: 2, dstOffset: 40 };
    const doc = { version: 1, windows: [{ ...win, id: 1 }, { ...win, id: 2 }], links: [link] };
    assert.equal((await put(url, doc)).status, 204);
    assert.deepEqual(await (await fetch(`${url}/api/workspace`)).json(), doc);
    const before = fs.readFileSync(file, 'utf8');
    assert.equal((await put(url, { ...doc, links: [{ ...link, dstOffset: 'x' }] })).status, 400);
    assert.equal((await put(url, { ...doc, links: {} })).status, 400);
    assert.equal((await put(url, { version: 1, windows: [{ ...win, id: 'a' }] })).status, 400);
    assert.equal(fs.readFileSync(file, 'utf8'), before);
  } finally {
    server.close();
  }
});

test('PUT: accepts an optional viewport and rejects invalid ones', async () => {
  const { root, file } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    const doc = { version: 1, windows: [], viewport: { x: -120.5, y: 40, scale: 0.5 } };
    assert.equal((await put(url, doc)).status, 204);
    assert.deepEqual((await (await fetch(`${url}/api/workspace`)).json()).viewport, doc.viewport);
    const before = fs.readFileSync(file, 'utf8');
    for (const viewport of [{ x: 0, y: 0, scale: 0 }, { x: 0, y: 0, scale: 'a' }, { x: 'a', y: 0, scale: 1 }, [], null]) {
      assert.equal((await put(url, { ...doc, viewport })).status, 400);
    }
    assert.equal(fs.readFileSync(file, 'utf8'), before);
  } finally {
    server.close();
  }
});

test('window searchSymbol round-trips through the workspace file', async () => {
  const { root } = mkRoot();
  const { server, url } = await startServer({ root, port: 0 });
  try {
    const searchSymbol = { name: 'handleRequest', kind: 'function', line: 3, offset: 42 };
    assert.equal((await put(url, { version: 1, windows: [{ ...win, searchSymbol }] })).status, 204);
    assert.deepEqual((await (await fetch(`${url}/api/workspace`)).json()).windows[0].searchSymbol, searchSymbol);
  } finally {
    server.close();
  }
});
