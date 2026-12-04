// "Search anywhere": file-name and declared-symbol search under the served root.
import fs from 'node:fs/promises';
import path from 'node:path';
import { grammarFor } from './parser.js';
import { Ctx, listDeclarations } from './symbols/index.js';

const MAX_FILES = 20000;
const MAX_PARSE_SIZE = 256 * 1024;
const FILE_LIST_TTL = 5000;
const REINDEX_AFTER = 2000;
const WAIT_MS = 300;
const FILE_RESULTS = 20;
const SKIP_DIRS = new Set(['node_modules']);

const states = new Map(); // realRoot -> { files, filesAt, decls: Map<rel, {mtimeMs,size,list}>, job, jobEnd }

function stateFor(realRoot) {
  let s = states.get(realRoot);
  if (!s) states.set(realRoot, (s = { files: null, filesAt: 0, decls: new Map(), job: null, jobEnd: 0 }));
  return s;
}

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Breadth-first, bounded walk. Skips node_modules and dot-directories; symlinked directories are not followed and
// symlinked files must resolve inside the root.
async function walk(realRoot) {
  const files = [];
  const queue = [''];
  while (queue.length && files.length < MAX_FILES) {
    const rel = queue.shift();
    let dirents;
    try {
      dirents = await fs.readdir(path.join(realRoot, rel), { withFileTypes: true });
    } catch {
      continue;
    }
    for (const d of dirents) {
      const childRel = rel ? `${rel}/${d.name}` : d.name;
      if (d.isDirectory()) {
        if (!d.name.startsWith('.') && !SKIP_DIRS.has(d.name)) queue.push(childRel);
      } else if (d.isFile()) {
        files.push(childRel);
      } else if (d.isSymbolicLink()) {
        try {
          const real = await fs.realpath(path.join(realRoot, childRel));
          if (isInside(realRoot, real) && (await fs.stat(real)).isFile()) files.push(childRel);
        } catch {}
      }
      if (files.length >= MAX_FILES) break;
    }
  }
  return files;
}

async function fileList(realRoot, s, fresh) {
  if (fresh || !s.files || Date.now() - s.filesAt > FILE_LIST_TTL) {
    s.files = await walk(realRoot);
    s.filesAt = Date.now();
  }
  return s.files;
}

async function index(realRoot, s, files) {
  const ctx = new Ctx(realRoot);
  const live = new Set(files);
  for (const rel of s.decls.keys()) if (!live.has(rel)) s.decls.delete(rel);
  for (const rel of files) {
    if (!grammarFor(rel)) continue;
    const abs = path.join(realRoot, rel);
    try {
      const st = await fs.stat(abs);
      if (st.size > MAX_PARSE_SIZE) continue;
      const cached = s.decls.get(rel);
      if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) continue;
      s.decls.set(rel, { mtimeMs: st.mtimeMs, size: st.size, list: await listDeclarations(ctx, abs) });
    } catch {
      s.decls.delete(rel);
    }
    await new Promise((r) => setImmediate(r)); // let requests through while indexing
  }
}

function startJob(realRoot, s, files, fresh) {
  if (s.job || (!fresh && Date.now() - s.jobEnd < REINDEX_AFTER)) return;
  s.job = index(realRoot, s, files)
    .catch(() => {})
    .finally(() => {
      s.job = null;
      s.jobEnd = Date.now();
    });
}

// 0 = no match; higher is better: exact > prefix > substring > subsequence.
export function score(name, q) {
  const n = name.toLowerCase();
  if (n === q) return 4;
  if (n.startsWith(q)) return 3;
  if (n.includes(q)) return 2;
  let i = 0;
  for (const c of n) if (c === q[i] && ++i === q.length) return 1;
  return 0;
}

export async function search(root, query, { limit = 50, waitMs = WAIT_MS, fresh = false } = {}) {
  const q = String(query ?? '').trim().toLowerCase();
  if (!q) return { files: [], symbols: [], indexing: false };
  const realRoot = await fs.realpath(root);
  const s = stateFor(realRoot);
  const files = await fileList(realRoot, s, fresh);
  startJob(realRoot, s, files, fresh);
  if (s.job) {
    let timer;
    await Promise.race([s.job, new Promise((r) => (timer = setTimeout(r, waitMs)))]);
    clearTimeout(timer);
  }

  const fileHits = [];
  for (const rel of files) {
    const name = rel.slice(rel.lastIndexOf('/') + 1);
    const sc = score(name, q) * 2 || (rel.toLowerCase().includes(q) ? 1 : 0);
    if (sc) fileHits.push({ name, path: rel, sc });
  }
  fileHits.sort((a, b) => b.sc - a.sc || a.path.length - b.path.length || a.path.localeCompare(b.path));
  const outFiles = fileHits.slice(0, Math.min(FILE_RESULTS, limit)).map(({ name, path }) => ({ name, path }));

  const symHits = [];
  for (const [rel, { list }] of s.decls) {
    for (const d of list) {
      const sc = score(d.name, q);
      if (sc) symHits.push({ name: d.name, kind: d.kind, path: rel, line: d.line, offset: d.offset, sc });
    }
  }
  symHits.sort((a, b) => b.sc - a.sc || a.path.length - b.path.length || a.path.localeCompare(b.path) || a.offset - b.offset);
  const symbols = symHits.slice(0, Math.max(0, limit - outFiles.length)).map(({ sc, ...rest }) => rest);
  return { files: outFiles, symbols, indexing: !!s.job };
}
