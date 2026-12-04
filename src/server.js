import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { readWorkspace, writeWorkspace, readBody } from './workspace.js';
import { listRecipes, createRecipe } from './recipes.js';
import { createWatchHub } from './watcher.js';
import { search } from './search.js';
import { Ctx, listIdentifiers, findDefinition } from './symbols/index.js';

const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };
const MAX_FILE_SIZE = 1024 * 1024;
const VENDOR_PREFIX = '/vendor/highlight.js/';
let vendorDir;
function getVendorDir() {
  vendorDir ??= path.dirname(createRequire(import.meta.url).resolve('@highlightjs/cdn-assets/package.json'));
  return vendorDir;
}
const LOOPBACK = new Set(['localhost', '127.0.0.1', '[::1]']);

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

export async function listDirectory(root, relPath = '') {
  const realRoot = await fs.realpath(root);
  const target = path.resolve(realRoot, relPath);
  if (!isInside(realRoot, target)) throw httpError(403, 'Path outside root');
  let realTarget;
  try {
    realTarget = await fs.realpath(target);
  } catch {
    throw httpError(404, 'Not found');
  }
  if (!isInside(realRoot, realTarget)) throw httpError(403, 'Path outside root');
  const dirents = await fs.readdir(realTarget, { withFileTypes: true }).catch((e) => {
    throw httpError(e.code === 'ENOTDIR' ? 400 : 404, 'Cannot list directory');
  });
  const entries = await Promise.all(
    dirents.map(async (d) => {
      let isDir = d.isDirectory();
      if (d.isSymbolicLink()) {
        try {
          const real = await fs.realpath(path.join(realTarget, d.name));
          // Symlinks leaving the root are not exposed.
          if (!isInside(realRoot, real)) return null;
          isDir = (await fs.stat(real)).isDirectory();
        } catch {
          return null;
        }
      }
      return {
        name: d.name,
        path: path.relative(realRoot, path.join(realTarget, d.name)).split(path.sep).join('/'),
        type: isDir ? 'directory' : 'file',
      };
    }),
  );
  return entries
    .filter(Boolean)
    .sort((a, b) => (a.type === b.type ? a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }) : a.type === 'directory' ? -1 : 1));
}

export async function readFileContent(root, relPath = '') {
  const realRoot = await fs.realpath(root);
  const target = path.resolve(realRoot, relPath);
  if (!isInside(realRoot, target)) throw httpError(403, 'Path outside root');
  let realTarget;
  try {
    realTarget = await fs.realpath(target);
  } catch {
    throw httpError(404, 'Not found');
  }
  if (!isInside(realRoot, realTarget)) throw httpError(403, 'Path outside root');
  const stat = await fs.stat(realTarget);
  if (!stat.isFile()) throw httpError(400, 'Not a file');
  if (stat.size > MAX_FILE_SIZE) throw httpError(413, 'File too large');
  const buf = await fs.readFile(realTarget);
  if (buf.includes(0)) throw httpError(415, 'Binary file');
  return {
    name: path.basename(realTarget),
    path: path.relative(realRoot, realTarget).split(path.sep).join('/'),
    size: stat.size,
    content: buf.toString('utf8'),
  };
}

// Resolves a root-relative path to a real file path inside the root (throws 403/404/400).
async function confineFile(root, relPath) {
  const realRoot = await fs.realpath(root);
  const target = path.resolve(realRoot, relPath);
  if (!isInside(realRoot, target)) throw httpError(403, 'Path outside root');
  let real;
  try {
    real = await fs.realpath(target);
  } catch {
    throw httpError(404, 'Not found');
  }
  if (!isInside(realRoot, real)) throw httpError(403, 'Path outside root');
  if (!(await fs.stat(real)).isFile()) throw httpError(400, 'Not a file');
  return { realRoot, real };
}

export async function listSymbols(root, relPath = '') {
  const { realRoot, real } = await confineFile(root, relPath);
  return listIdentifiers(new Ctx(realRoot), real);
}

export async function definitionAt(root, relPath, line, col) {
  const { realRoot, real } = await confineFile(root, relPath);
  if (!Number.isInteger(line) || !Number.isInteger(col) || line < 1 || col < 1) throw httpError(400, 'Bad position');
  const def = await findDefinition(new Ctx(realRoot), real, line, col);
  if (!def) throw httpError(404, 'Definition not found');
  return def;
}

function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function sameOrigin(req) {
  const origin = req.headers.origin;
  if (origin === undefined) return true;
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
}

function send(res, status, body, type = 'text/plain; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff' });
  res.end(body);
}

export function createServer(root) {
  const hub = createWatchHub(root);
  const server = http.createServer(async (req, res) => {
    try {
      const host = (req.headers.host ?? '').replace(/:\d+$/, '');
      if (!LOOPBACK.has(host)) return send(res, 403, 'Forbidden');
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'PUT' && url.pathname === '/api/watch') {
        if (!sameOrigin(req)) return send(res, 403, 'Forbidden');
        if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return send(res, 415, 'Expected application/json');
        let doc;
        try {
          doc = JSON.parse(await readBody(req));
        } catch {
          throw httpError(400, 'Invalid JSON');
        }
        if (typeof doc?.client !== 'string' || !Array.isArray(doc.paths)) throw httpError(400, 'Invalid body');
        if (!(await hub.setPaths(doc.client, doc.paths.filter((p) => typeof p === 'string')))) throw httpError(404, 'Unknown client');
        res.writeHead(204, { 'X-Content-Type-Options': 'nosniff' });
        return res.end();
      }
      if (req.method === 'PUT' && url.pathname === '/api/workspace') {
        if (!sameOrigin(req)) return send(res, 403, 'Forbidden');
        if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return send(res, 415, 'Expected application/json');
        let doc;
        const body = await readBody(req);
        try {
          doc = JSON.parse(body);
        } catch {
          throw httpError(400, 'Invalid JSON');
        }
        await writeWorkspace(root, doc);
        res.writeHead(204, { 'X-Content-Type-Options': 'nosniff' });
        return res.end();
      }
      const recipeMatch = url.pathname.match(/^\/api\/recipes\/([^/]+)$/);
      if (req.method === 'PUT' && recipeMatch) {
        if (!sameOrigin(req)) return send(res, 403, 'Forbidden');
        if (!/^application\/json\s*(;|$)/i.test(req.headers['content-type'] ?? '')) return send(res, 415, 'Expected application/json');
        let doc;
        const body = await readBody(req);
        try {
          doc = JSON.parse(body);
        } catch {
          throw httpError(400, 'Invalid JSON');
        }
        let name;
        try {
          name = decodeURIComponent(recipeMatch[1]);
        } catch {
          throw httpError(400, 'Invalid recipe name');
        }
        await createRecipe(root, name, doc);
        res.writeHead(204, { 'X-Content-Type-Options': 'nosniff' });
        return res.end();
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'Method not allowed');
      if (url.pathname === '/api/watch' && req.method === 'GET') {
        const id = url.searchParams.get('client');
        if (!id || id.length > 100 || !sameOrigin(req)) return send(res, 400, 'Bad request');
        res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff' });
        res.write(': connected\n\n');
        hub.connect(id, (rel) => res.write(`event: change\ndata: ${JSON.stringify(rel)}\n\n`));
        const ping = setInterval(() => res.write(': ping\n\n'), 25000);
        res.on('close', () => {
          clearInterval(ping);
          hub.disconnect(id);
        });
        return;
      }
      if (url.pathname === '/api/workspace') {
        return send(res, 200, JSON.stringify(await readWorkspace(root)), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/recipes') {
        return send(res, 200, JSON.stringify({ names: await listRecipes(root) }), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/tree') {
        const entries = await listDirectory(root, url.searchParams.get('path') ?? '');
        return send(res, 200, JSON.stringify(entries), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/file') {
        const file = await readFileContent(root, url.searchParams.get('path') ?? '');
        return send(res, 200, JSON.stringify(file), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/symbols') {
        const list = await listSymbols(root, url.searchParams.get('path') ?? '');
        return send(res, 200, JSON.stringify(list), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/search') {
        const limit = Math.min(Math.max(Number(url.searchParams.get('limit')) || 50, 1), 100);
        const result = await search(root, url.searchParams.get('q') ?? '', { limit });
        return send(res, 200, JSON.stringify(result), 'application/json; charset=utf-8');
      }
      if (url.pathname === '/api/definition') {
        const def = await definitionAt(root, url.searchParams.get('path') ?? '', Number(url.searchParams.get('line')), Number(url.searchParams.get('col')));
        return send(res, 200, JSON.stringify(def), 'application/json; charset=utf-8');
      }
      if (url.pathname.startsWith(VENDOR_PREFIX)) {
        const sub = decodeURIComponent(url.pathname.slice(VENDOR_PREFIX.length));
        const base = getVendorDir();
        const file = path.join(base, path.normalize(sub));
        const allowed = ['es', 'styles'].some((d) => isInside(path.join(base, d), file));
        if (!allowed) return send(res, 403, 'Forbidden');
        try {
          return send(res, 200, await fs.readFile(file), MIME[path.extname(file)] ?? 'application/octet-stream');
        } catch {
          return send(res, 404, 'Not found');
        }
      }
      let name = url.pathname === '/' ? '/index.html' : decodeURIComponent(url.pathname);
      const file = path.join(PUBLIC_DIR, path.normalize(name));
      if (!isInside(PUBLIC_DIR, file)) return send(res, 403, 'Forbidden');
      try {
        const data = await fs.readFile(file);
        return send(res, 200, data, MIME[path.extname(file)] ?? 'application/octet-stream');
      } catch {
        return send(res, 404, 'Not found');
      }
    } catch (err) {
      send(res, err.status ?? 500, err.status ? err.message : 'Internal error');
    }
  });
  server.on('close', () => hub.closeAll());
  server.hub = hub;
  return server;
}

export function startServer({ root, port = 3000, explicitPort = false }) {
  const server = createServer(root);
  return new Promise((resolve, reject) => {
    const tryListen = (p, attemptsLeft) => {
      const onError = (err) => {
        if (err.code === 'EADDRINUSE' && !explicitPort && attemptsLeft > 0) tryListen(p + 1, attemptsLeft - 1);
        else reject(err);
      };
      server.once('error', onError);
      server.listen(p, '127.0.0.1', () => {
        server.off('error', onError);
        resolve({ server, port: server.address().port, url: `http://localhost:${server.address().port}` });
      });
    };
    tryListen(port, 50);
  });
}
