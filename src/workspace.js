import fs from 'node:fs/promises';
import path from 'node:path';

export const CONFIG_DIR = '.code-reviewer';
export const WORKSPACE_FILE = 'workspace.json';
export const WINDOW_ORIGINS = ['file', 'symbol-search'];
export const MAX_BODY = 1024 * 1024;

const emptyWorkspace = () => ({ version: 1, windows: [] });

export function httpError(status, message) {
  return Object.assign(new Error(message), { status });
}

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Returns an error message, or null when `doc` is a valid workspace.
export function validateWorkspace(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return 'Workspace must be an object';
  if (!Number.isFinite(doc.version)) return 'Missing version';
  if (!Array.isArray(doc.windows)) return 'windows must be an array';
  for (const w of doc.windows) {
    if (!w || typeof w !== 'object' || typeof w.path !== 'string' || !w.path) return 'Invalid window path';
    for (const k of ['x', 'y', 'width', 'height']) if (!Number.isFinite(w[k])) return `Invalid window ${k}`;
    for (const k of ['scrollTop', 'scrollLeft', 'id']) if (w[k] !== undefined && !Number.isFinite(w[k])) return `Invalid window ${k}`;
    if (w.origin !== undefined && !WINDOW_ORIGINS.includes(w.origin)) return 'Invalid window origin';
    if (w.symbol !== undefined && w.symbol !== null && typeof w.symbol !== 'string') return 'Invalid window symbol';
  }
  if (doc.links !== undefined) {
    if (!Array.isArray(doc.links)) return 'links must be an array';
    for (const l of doc.links) {
      if (!l || typeof l !== 'object') return 'Invalid link';
      for (const k of ['src', 'srcOffset', 'dst', 'dstOffset']) if (!Number.isFinite(l[k])) return `Invalid link ${k}`;
    }
  }
  if (doc.viewport !== undefined) {
    const v = doc.viewport;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return 'Invalid viewport';
    for (const k of ['x', 'y']) if (!Number.isFinite(v[k])) return `Invalid viewport ${k}`;
    if (!Number.isFinite(v.scale) || v.scale <= 0) return 'Invalid viewport scale';
  }
  return null;
}

export async function readWorkspace(root) {
  const realRoot = await fs.realpath(root);
  try {
    const doc = JSON.parse(await fs.readFile(path.join(realRoot, CONFIG_DIR, WORKSPACE_FILE), 'utf8'));
    return validateWorkspace(doc) ? emptyWorkspace() : doc;
  } catch {
    return emptyWorkspace();
  }
}

export async function writeWorkspace(root, doc) {
  const err = validateWorkspace(doc);
  if (err) throw httpError(400, err);
  const realRoot = await fs.realpath(root);
  const dir = path.join(realRoot, CONFIG_DIR);
  let realDir = null;
  try {
    realDir = await fs.realpath(dir);
  } catch {
    // does not exist yet
  }
  if (realDir !== null && !isInside(realRoot, realDir)) throw httpError(403, 'Config directory outside root');
  if (realDir === null) await fs.mkdir(dir, { recursive: true });
  const target = path.join(realDir ?? dir, WORKSPACE_FILE);
  // Keep top-level keys we don't know about (future canvas state) when the body omits them.
  let existing = {};
  try {
    existing = JSON.parse(await fs.readFile(target, 'utf8'));
  } catch {
    // missing or corrupt: nothing to preserve
  }
  const merged = { ...(existing && typeof existing === 'object' && !Array.isArray(existing) ? existing : {}), ...doc };
  const tmp = `${target}.${process.pid}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(merged, null, 2) + '\n');
  await fs.rename(tmp, target);
}

export async function readBody(req, limit = MAX_BODY) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw httpError(413, 'Body too large');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}
