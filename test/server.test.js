import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { listDirectory, readFileContent, startServer } from '../src/server.js';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cr-'));
const root = path.join(tmp, 'root');
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.mkdirSync(path.join(root, 'Beta'));
fs.writeFileSync(path.join(root, 'a.txt'), '');
fs.writeFileSync(path.join(root, 'src', 'x.js'), '');
fs.mkdirSync(path.join(tmp, 'outside'));
fs.symlinkSync(path.join(tmp, 'outside'), path.join(root, 'link'));

test('lists root with directories first, case-insensitive', async () => {
  const list = await listDirectory(root, '');
  assert.deepEqual(list.map((e) => e.name), ['Beta', 'src', 'a.txt']);
});

test('lists subdirectory with root-relative paths', async () => {
  assert.deepEqual(await listDirectory(root, 'src'), [{ name: 'x.js', path: 'src/x.js', type: 'file' }]);
});

test('rejects traversal and symlink escape', async () => {
  await assert.rejects(listDirectory(root, '../..'), { status: 403 });
  await assert.rejects(listDirectory(root, 'link'), { status: 403 });
});

test('http: api, host check, port fallback', async () => {
  const a = await startServer({ root, port: 0 });
  const r = await fetch(`${a.url}/api/tree`);
  assert.equal(r.status, 200);
  assert.equal((await fetch(`${a.url}/api/tree?path=..%2F..`)).status, 403);
  assert.equal((await fetch(`${a.url}/`)).status, 200);
  const b = await startServer({ root, port: a.port });
  assert.notEqual(b.port, a.port);
  await assert.rejects(startServer({ root, port: a.port, explicitPort: true }), { code: 'EADDRINUSE' });
  a.server.close(); b.server.close();
});

test('readFileContent: reads text, rejects bad paths', async () => {
  fs.writeFileSync(path.join(root, 'hello.ts'), 'const a = 1;\n');
  fs.writeFileSync(path.join(root, 'bin.dat'), Buffer.from([1, 0, 2]));
  fs.writeFileSync(path.join(root, 'big.txt'), Buffer.alloc(1024 * 1024 + 1, 97));
  fs.writeFileSync(path.join(tmp, 'secret.txt'), 'x');
  fs.symlinkSync(path.join(tmp, 'secret.txt'), path.join(root, 'secretlink'));
  assert.deepEqual(await readFileContent(root, 'hello.ts'), { name: 'hello.ts', path: 'hello.ts', size: 13, content: 'const a = 1;\n' });
  await assert.rejects(readFileContent(root, '../secret.txt'), { status: 403 });
  await assert.rejects(readFileContent(root, 'secretlink'), { status: 403 });
  await assert.rejects(readFileContent(root, 'nope.txt'), { status: 404 });
  await assert.rejects(readFileContent(root, 'src'), { status: 400 });
  await assert.rejects(readFileContent(root, 'big.txt'), { status: 413 });
  await assert.rejects(readFileContent(root, 'bin.dat'), { status: 415 });
});

test('http: /api/file and vendor route', async () => {
  const a = await startServer({ root, port: 0 });
  const ok = await fetch(`${a.url}/api/file?path=hello.ts`);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).content, 'const a = 1;\n');
  assert.equal((await fetch(`${a.url}/api/file?path=..%2Fsecret.txt`)).status, 403);
  assert.equal((await fetch(`${a.url}/api/file?path=bin.dat`)).status, 415);
  const hostBad = await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: a.port, path: '/api/file?path=hello.ts', headers: { Host: 'evil.example' } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', reject);
  });
  assert.equal(hostBad, 403);
  const js = await fetch(`${a.url}/vendor/highlight.js/es/core.min.js`);
  assert.equal(js.status, 200);
  assert.match(js.headers.get('content-type'), /javascript/);
  assert.equal((await fetch(`${a.url}/vendor/highlight.js/styles/github.min.css`)).status, 200);
  assert.equal((await fetch(`${a.url}/vendor/highlight.js/package.json`)).status, 403);
  assert.equal((await fetch(`${a.url}/vendor/highlight.js/es/..%2F..%2Fpackage.json`)).status, 403);
  a.server.close();
});
