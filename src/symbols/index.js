// Scope-aware symbol identification and definition lookup built on tree-sitter.
// Language adapters (typescript.js, python.js, rust.js) describe the syntax; this module owns
// scope-chain lookup, caching and result formatting.
import fs from 'node:fs/promises';
import path from 'node:path';
import { parseFile, grammarFor } from '../parser.js';
import * as typescript from './typescript.js';
import * as python from './python.js';
import * as rust from './rust.js';

const ADAPTERS = { typescript, tsx: typescript, javascript: typescript, python, rust };
export const MAX_DEPTH = 25;

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Builds { scopes: Map<scopeNodeId, Map<name, binding[]>>, members: member[] } for a parsed file.
function buildIndex(parsed, adapter) {
  const scopes = new Map();
  const members = [];
  const add = (scopeNode, b) => {
    let names = scopes.get(scopeNode.id);
    if (!names) scopes.set(scopeNode.id, (names = new Map()));
    const list = names.get(b.name);
    if (list) list.push(b);
    else names.set(b.name, [b]);
  };
  const home = (node, set) => {
    for (let a = node; a; a = a.parent) if (set.has(a.type)) return a;
    return parsed.tree.rootNode;
  };
  const walk = (n) => {
    if (adapter.scopes.has(n.type)) for (const b of adapter.own(n)) add(n, b);
    for (const b of adapter.declare(n)) add(home(n.parent, b.hoist ? adapter.hoistScopes : adapter.scopes), b);
    if (adapter.members) for (const m of adapter.members(n)) members.push(m);
    for (let i = 0; i < n.namedChildCount; i++) walk(n.namedChild(i));
  };
  walk(parsed.tree.rootNode);
  return { scopes, members };
}

export class Ctx {
  constructor(realRoot) {
    this.root = realRoot;
  }

  // Loads and indexes a file under the root. Returns null when outside the root, missing or unsupported.
  async load(abs) {
    let real;
    try {
      real = await fs.realpath(abs);
    } catch {
      return null;
    }
    if (!isInside(this.root, real)) return null;
    let parsed;
    try {
      parsed = await parseFile(real);
    } catch {
      return null;
    }
    if (!parsed) return null;
    const adapter = ADAPTERS[parsed.grammar];
    parsed.file = real;
    parsed.adapter = adapter;
    parsed.index ??= buildIndex(parsed, adapter);
    return parsed;
  }

  async exists(abs) {
    try {
      return (await fs.stat(abs)).isFile() && isInside(this.root, await fs.realpath(abs));
    } catch {
      return false;
    }
  }

  async isDir(abs) {
    try {
      return (await fs.stat(abs)).isDirectory() && isInside(this.root, await fs.realpath(abs));
    } catch {
      return false;
    }
  }
}

function pick(candidates, idNode, preferNs) {
  let list = candidates;
  if (preferNs) {
    const matching = list.filter((b) => !b.ns || b.ns === 'both' || b.ns === preferNs);
    if (matching.length) list = matching;
  }
  const withVis = list.filter((b) => b.visibleFrom !== undefined);
  if (withVis.length) {
    const valid = withVis.filter((b) => b.visibleFrom <= idNode.startIndex || b.node.id === idNode.id);
    if (valid.length) return valid[valid.length - 1];
  }
  return list[0];
}

// Lexical lookup of `name` visible from `fromNode`. Returns { parsed, binding } or null.
export function lookupLexical(parsed, fromNode, name, idNode = fromNode) {
  const { adapter, index } = parsed;
  const preferNs = adapter.nsOf ? adapter.nsOf(idNode) : null;
  let prev = null;
  for (let a = fromNode; a; a = a.parent) {
    if (!adapter.scopes.has(a.type)) continue;
    const skip = adapter.invisible?.(a, prev);
    const found = skip ? null : index.scopes.get(a.id)?.get(name);
    if (found) return { parsed, binding: pick(found, idNode, preferNs) };
    prev = a;
  }
  return null;
}

// Resolves an identifier node to a definition result { parsed, node, kind } or null.
export async function resolveIdentifier(ctx, parsed, idNode, depth = 0, visited = new Set()) {
  if (depth > MAX_DEPTH) return null;
  const { adapter } = parsed;
  const special = adapter.resolveSpecial ? await adapter.resolveSpecial(ctx, parsed, idNode, depth, visited) : undefined;
  if (special !== undefined) return special;
  const qualifier = adapter.qualifier?.(idNode);
  if (qualifier) return adapter.resolveMember(ctx, parsed, idNode, qualifier, depth, visited);
  const name = idNode.text;
  let hit = lookupLexical(parsed, idNode, name);
  if (!hit) return adapter.resolveFallback ? adapter.resolveFallback(ctx, parsed, idNode, depth, visited) : null;
  return resolveBinding(ctx, hit.parsed, hit.binding, depth, visited);
}

export async function resolveBinding(ctx, parsed, binding, depth = 0, visited = new Set()) {
  if (depth > MAX_DEPTH) return null;
  if (binding.imp) {
    const key = `${parsed.file}:${binding.node.startIndex}`;
    if (visited.has(key)) return null;
    visited.add(key);
    return parsed.adapter.resolveImport(ctx, parsed, binding, depth + 1, visited);
  }
  return { parsed, node: binding.node, kind: binding.kind };
}

// Looks up a member (method/field) declared on a class-like node, following base classes.
export async function lookupMember(ctx, parsed, classNode, name, depth = 0, seen = new Set()) {
  if (depth > MAX_DEPTH) return null;
  const key = `${parsed.file}:${classNode.id}`;
  if (seen.has(key)) return null;
  seen.add(key);
  const own = parsed.index.members.find((m) => m.name === name && m.owner === classNode.id);
  if (own) return { parsed, node: own.node, kind: own.kind };
  for (const base of parsed.adapter.baseClasses?.(classNode) ?? []) {
    const r = await resolveIdentifier(ctx, parsed, base, depth + 1);
    if (!r) continue;
    const cls = r.parsed.adapter.classOf?.(r.node);
    if (!cls) continue;
    const found = await lookupMember(ctx, r.parsed, cls, name, depth + 1, seen);
    if (found) return found;
  }
  return null;
}

// Unique same-file member with this name (used when the receiver's type is unknown).
export function uniqueMember(parsed, name) {
  const found = parsed.index.members.filter((m) => m.name === name);
  return found.length === 1 ? { parsed, node: found[0].node, kind: found[0].kind } : null;
}

function offsetOf(text, line, col) {
  let off = 0;
  for (let l = 1; l < line; l++) {
    const nl = text.indexOf('\n', off);
    if (nl < 0) return -1;
    off = nl + 1;
  }
  return off + col - 1;
}

function lineStart(text, index) {
  return text.lastIndexOf('\n', index - 1) + 1;
}

const CALLS = { call_expression: 'function', call: 'function', new_expression: 'constructor', macro_invocation: 'macro' };

// If the identifier is the callee of a call (`a.b.name<T>(args)`), returns the end index of the whole call.
function callEndOf(n) {
  let cur = n;
  for (let p = cur.parent; p; cur = p, p = cur.parent) {
    const field = CALLS[p.type];
    if (field) return p.childForFieldName(field)?.id === cur.id ? p.endIndex : null;
    const last = p.child(p.childCount - 1);
    const isMember = last?.id === cur.id && p.type !== 'arguments' && /member|attribute|field|scoped|path|selector/.test(p.type);
    const isGeneric = p.type === 'generic_function' && p.childForFieldName('function')?.id === cur.id;
    if (!isMember && !isGeneric) return null;
  }
  return null;
}

// Lists the clickable identifier occurrences of a file. Returns [] for unsupported languages.
export async function listIdentifiers(ctx, abs) {
  if (!grammarFor(abs)) return [];
  const parsed = await ctx.load(abs);
  if (!parsed) return [];
  const { identTypes } = parsed.adapter;
  const out = [];
  const walk = (n) => {
    if (identTypes.has(n.type)) {
      if (n.endIndex > n.startIndex) {
        const sym = { start: n.startIndex, end: n.endIndex, line: n.startPosition.row + 1, col: n.startIndex - lineStart(parsed.text, n.startIndex) + 1 };
        const callEnd = callEndOf(n);
        if (callEnd) sym.callEnd = callEnd; // end of `name(...)` when the identifier is being called
        out.push(sym);
      }
      return;
    }
    for (let i = 0; i < n.childCount; i++) walk(n.child(i));
  };
  walk(parsed.tree.rootNode);
  return out;
}

const WRAPPERS = new Set(['export_statement', 'lexical_declaration', 'variable_declaration', 'decorated_definition']);

// Extent of the whole declaration whose name is `node`: e.g. `export function f() {...}` or `const x = ...;`.
// Bindings that are not the name of a declaration (parameters, imports, ...) get just their own line.
function declarationExtent(text, node) {
  let n = node;
  const p = node.parent;
  if (p && p.childForFieldName('name')?.id === node.id) n = p;
  else if (p && p.type === 'assignment' && p.childForFieldName('left')?.id === node.id) {
    n = p.parent?.type === 'expression_statement' ? p.parent : p;
  }
  if (n === node) {
    const start = lineStart(text, node.startIndex);
    const nl = text.indexOf('\n', node.endIndex);
    return { declStart: start, declEnd: nl < 0 ? text.length : nl, declStartLine: node.startPosition.row + 1, declEndLine: node.endPosition.row + 1 };
  }
  while (n.parent && WRAPPERS.has(n.parent.type)) n = n.parent;
  const endRow = n.endPosition.column === 0 && n.endPosition.row > n.startPosition.row ? n.endPosition.row : n.endPosition.row + 1;
  return { declStart: n.startIndex, declEnd: n.endIndex, declStartLine: n.startPosition.row + 1, declEndLine: endRow };
}

// Finds the definition of the identifier at 1-based (line, col) in `abs`.
export async function findDefinition(ctx, abs, line, col) {
  const parsed = await ctx.load(abs);
  if (!parsed) return null;
  const offset = offsetOf(parsed.text, line, col);
  if (offset < 0 || offset >= parsed.text.length) return null;
  const node = parsed.tree.rootNode.descendantForIndex(offset, offset + 1);
  if (!node || !parsed.adapter.identTypes.has(node.type)) return null;
  const r = await resolveIdentifier(ctx, parsed, node);
  if (!r) return null;
  const target = r.node ?? r.parsed.tree.rootNode;
  const start = r.node ? target.startIndex : 0;
  const text = r.parsed.text;
  const extent = r.node
    ? declarationExtent(text, target)
    : { declStart: 0, declEnd: text.length, declStartLine: 1, declEndLine: text.split('\n').length - (text.endsWith('\n') ? 1 : 0) || 1 };
  return {
    name: r.node ? target.text : path.basename(r.parsed.file),
    path: path.relative(ctx.root, r.parsed.file).split(path.sep).join('/'),
    line: r.node ? target.startPosition.row + 1 : 1,
    column: start - lineStart(r.parsed.text, start) + 1,
    offset: start,
    ...extent,
    kind: r.kind ?? (r.node ? 'symbol' : 'module'),
  };
}

// Lists the declarations of a file for search: module-scope bindings (imports excluded) and class/impl members.
// Returns [] for unsupported languages.
export async function listDeclarations(ctx, abs) {
  if (!grammarFor(abs)) return [];
  const parsed = await ctx.load(abs);
  if (!parsed) return [];
  const out = [];
  const seen = new Set();
  const add = (name, kind, node) => {
    if (!name || seen.has(node.startIndex + ':' + name)) return;
    seen.add(node.startIndex + ':' + name);
    out.push({ name, kind: kind ?? 'symbol', line: node.startPosition.row + 1, offset: node.startIndex });
  };
  for (const list of parsed.index.scopes.get(parsed.tree.rootNode.id)?.values() ?? []) {
    for (const b of list) if (!b.imp) add(b.name, b.kind, b.node);
  }
  for (const m of parsed.index.members) add(m.name, m.kind, m.node);
  return out;
}
