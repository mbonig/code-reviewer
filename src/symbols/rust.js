// tree-sitter adapter for Rust.
import fs from 'node:fs/promises';
import path from 'node:path';
import { lookupLexical, resolveBinding, uniqueMember } from './index.js';

export const identTypes = new Set(['identifier', 'type_identifier', 'field_identifier', 'shorthand_field_identifier']);
export const scopes = new Set([
  'source_file', 'mod_item', 'function_item', 'function_signature_item', 'impl_item', 'trait_item', 'struct_item', 'enum_item',
  'closure_expression', 'block', 'match_arm', 'for_expression', 'if_expression', 'while_expression',
]);
export const hoistScopes = scopes;

const bind = (node, kind, extra = {}) => ({ name: node.text, node, kind, ...extra });
const isAssoc = (n) => n.parent?.type === 'declaration_list' && (n.parent.parent?.type === 'impl_item' || n.parent.parent?.type === 'trait_item');

// Binding identifiers in a pattern (lowercase identifiers and field shorthands; uppercase ones are constants/variants).
function patternNames(node, out = []) {
  if (!node) return out;
  switch (node.type) {
    case 'identifier':
      if (!/^[A-Z]/.test(node.text)) out.push(node);
      break;
    case 'shorthand_field_identifier':
      out.push(node);
      break;
    case 'scoped_identifier': case 'type_identifier': case 'field_identifier': case 'primitive_type': case 'generic_type':
    case 'scoped_type_identifier': case 'string_literal': case 'integer_literal': case 'boolean_literal': case 'char_literal':
      break;
    case 'tuple_struct_pattern':
    case 'struct_pattern': {
      const ty = node.childForFieldName('type');
      for (const c of node.namedChildren) if (c.id !== ty?.id) patternNames(c, out);
      break;
    }
    default:
      for (const c of node.namedChildren) patternNames(c, out);
  }
  return out;
}

function typeParamNodes(n) {
  const tp = n.childForFieldName('type_parameters');
  if (!tp) return [];
  const out = [];
  for (const c of tp.namedChildren) {
    const nm = c.type === 'type_identifier' ? c : (c.childForFieldName('name') ?? c.childForFieldName('left'));
    if (nm && (nm.type === 'type_identifier' || nm.type === 'identifier')) out.push(nm);
  }
  return out;
}

function flatten(node) {
  if (!node) return null;
  switch (node.type) {
    case 'identifier': case 'type_identifier': case 'crate': case 'self': case 'super': case 'metavariable':
      return [node.text];
    case 'scoped_identifier': case 'scoped_type_identifier': {
      const p = flatten(node.childForFieldName('path'));
      const nm = flatten(node.childForFieldName('name'));
      return p && nm ? [...p, ...nm] : null;
    }
    case 'generic_type': case 'generic_type_with_turbofish':
      return flatten(node.childForFieldName('type'));
    default:
      return null;
  }
}

function useBindings(decl) {
  const out = [];
  const leaf = (node, prefix, aliasNode) => {
    const segs = [...prefix, ...(flatten(node) ?? [])];
    if (!segs.length) return;
    const last = segs[segs.length - 1];
    const target = aliasNode ?? (node.type === 'scoped_identifier' ? node.childForFieldName('name') : node);
    if (last === 'self' && !aliasNode) {
      const mod = segs[segs.length - 2];
      const idNode = prefixNode;
      if (mod && idNode) out.push({ name: mod, node: idNode, kind: 'module', imp: { path: segs.slice(0, -1), from: decl } });
      return;
    }
    out.push({ name: target.text, node: target, kind: 'import', imp: { path: segs, from: decl } });
  };
  let prefixNode = null;
  const walk = (node, prefix) => {
    switch (node.type) {
      case 'use_declaration':
        walk(node.childForFieldName('argument'), prefix);
        break;
      case 'identifier': case 'scoped_identifier':
        leaf(node, prefix);
        break;
      case 'use_as_clause': {
        const p = node.childForFieldName('path');
        leaf(p, prefix, node.childForFieldName('alias'));
        break;
      }
      case 'use_wildcard': {
        const segs = [...prefix, ...(flatten(node.namedChild(0)) ?? [])];
        out.push({ name: '*', node, kind: 'wildcard', imp: { path: segs, wildcard: true, from: decl } });
        break;
      }
      case 'scoped_use_list': {
        const p = node.childForFieldName('path');
        const segs = [...prefix, ...(flatten(p) ?? [])];
        const saved = prefixNode;
        prefixNode = p?.type === 'scoped_identifier' ? p.childForFieldName('name') : p;
        walk(node.childForFieldName('list'), segs);
        prefixNode = saved;
        break;
      }
      case 'use_list':
        for (const c of node.namedChildren) walk(c, prefix);
        break;
      default:
    }
  };
  walk(decl, []);
  return out;
}

export function declare(n) {
  switch (n.type) {
    case 'function_item':
    case 'function_signature_item':
    case 'const_item':
    case 'type_item':
    case 'static_item': {
      if (isAssoc(n)) return [];
      const name = n.childForFieldName('name');
      return name ? [bind(name, n.type.startsWith('function') ? 'function' : n.type === 'type_item' ? 'type' : 'constant')] : [];
    }
    case 'struct_item': case 'enum_item': case 'union_item': case 'trait_item': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, n.type.replace('_item', ''))] : [];
    }
    case 'macro_definition': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, 'macro')] : [];
    }
    case 'mod_item': {
      const name = n.childForFieldName('name');
      if (!name) return [];
      return [bind(name, 'module', n.childForFieldName('body') ? {} : { imp: { modFile: true, from: n } })];
    }
    case 'use_declaration':
      return useBindings(n);
    case 'let_declaration':
      return patternNames(n.childForFieldName('pattern')).map((id) => bind(id, 'variable', { visibleFrom: n.endIndex }));
    case 'let_condition':
      return patternNames(n.childForFieldName('pattern')).map((id) => bind(id, 'variable', { visibleFrom: n.endIndex }));
    default:
      return [];
  }
}

export function own(n) {
  const out = [];
  for (const id of typeParamNodes(n)) out.push(bind(id, 'type-parameter'));
  switch (n.type) {
    case 'function_item':
    case 'function_signature_item': {
      const params = n.childForFieldName('parameters');
      if (params) for (const p of params.namedChildren) if (p.type === 'parameter') for (const id of patternNames(p.childForFieldName('pattern'))) out.push(bind(id, 'parameter'));
      break;
    }
    case 'closure_expression': {
      const params = n.childForFieldName('parameters');
      if (params) for (const p of params.namedChildren) for (const id of patternNames(p.type === 'parameter' ? p.childForFieldName('pattern') : p)) out.push(bind(id, 'parameter'));
      break;
    }
    case 'match_arm':
      for (const id of patternNames(n.childForFieldName('pattern'))) out.push(bind(id, 'variable'));
      break;
    case 'for_expression':
      for (const id of patternNames(n.childForFieldName('pattern'))) out.push(bind(id, 'variable'));
      break;
    default:
  }
  return out;
}

function typeName(typeNode) {
  const f = flatten(typeNode);
  return f ? f[f.length - 1] : null;
}

export function members(n) {
  const mk = (node, ownerName, kind) => (node && ownerName ? [{ name: node.text, node, owner: 0, ownerName, kind }] : []);
  switch (n.type) {
    case 'function_item': case 'function_signature_item': case 'const_item': case 'type_item': {
      if (!isAssoc(n)) return [];
      const holder = n.parent.parent;
      const ownerName = holder.type === 'impl_item' ? typeName(holder.childForFieldName('type')) : holder.childForFieldName('name')?.text;
      return mk(n.childForFieldName('name'), ownerName, n.type.startsWith('function') ? 'method' : 'associated');
    }
    case 'field_declaration': {
      const holder = n.parent?.parent;
      return mk(n.childForFieldName('name'), holder?.childForFieldName('name')?.text, 'field');
    }
    case 'enum_variant':
      return mk(n.childForFieldName('name'), n.parent?.parent?.childForFieldName('name')?.text, 'variant');
    default:
      return [];
  }
}

export function qualifier(id) {
  const p = id.parent;
  if (!p) return null;
  if ((p.type === 'scoped_identifier' || p.type === 'scoped_type_identifier') && p.childForFieldName('name')?.id === id.id) return p.childForFieldName('path');
  if (p.type === 'field_expression' && p.childForFieldName('field')?.id === id.id) return p.childForFieldName('value');
  return null;
}

// ---------- module locations ----------

const isModFile = (file) => ['mod.rs', 'lib.rs', 'main.rs'].includes(path.basename(file));

async function crateRoot(ctx, parsed) {
  for (let d = path.dirname(parsed.file); ; d = path.dirname(d)) {
    if (await ctx.exists(path.join(d, 'Cargo.toml'))) {
      for (const f of ['src/lib.rs', 'src/main.rs']) if (await ctx.exists(path.join(d, f))) return ctx.load(path.join(d, f));
    }
    for (const f of ['lib.rs', 'main.rs']) if (await ctx.exists(path.join(d, f))) return ctx.load(path.join(d, f));
    if (d === ctx.root || d === path.dirname(d)) return null;
  }
}

function inlineMods(node) {
  const names = [];
  for (let a = node.parent; a; a = a.parent) if (a.type === 'mod_item' && a.childForFieldName('body')) names.unshift(a.childForFieldName('name').text);
  return names;
}

async function resolveModFile(ctx, parsed, modItem) {
  const name = modItem.childForFieldName('name').text;
  const dir = path.dirname(parsed.file);
  const base = path.join(isModFile(parsed.file) ? dir : path.join(dir, path.basename(parsed.file, '.rs')), ...inlineMods(modItem));
  for (const cand of [path.join(base, name + '.rs'), path.join(base, name, 'mod.rs')]) {
    if (await ctx.exists(cand)) return ctx.load(cand);
  }
  return null;
}

const rootLoc = (parsed) => ({ parsed, container: parsed.tree.rootNode });

function moduleLoc(parsed, node) {
  for (let a = node; a; a = a.parent) if (a.type === 'mod_item' && a.childForFieldName('body') && a.id !== node.id) return { parsed, container: a };
  return rootLoc(parsed);
}

async function parentLoc(ctx, loc) {
  const { parsed, container } = loc;
  if (container.type === 'mod_item') return moduleLoc(parsed, container);
  const file = parsed.file;
  const dir = path.dirname(file);
  const D = isModFile(file) && path.basename(file) === 'mod.rs' ? path.dirname(dir) : dir;
  const cands = isModFile(file) && path.basename(file) !== 'mod.rs' ? [] : [path.join(D, 'mod.rs'), path.join(D, 'lib.rs'), path.join(D, 'main.rs'), D + '.rs'];
  for (const c of cands) if (c !== file && (await ctx.exists(c))) {
    const m = await ctx.load(c);
    if (m) return rootLoc(m);
  }
  return null;
}

// Converts a lookup result into a module location, or null if it is an ordinary item.
function asLoc(r) {
  if (!r) return null;
  if (r.node === null) return rootLoc(r.parsed);
  const p = r.node.parent;
  if (p?.type === 'mod_item' && p.childForFieldName('name')?.id === r.node.id && p.childForFieldName('body')) return { parsed: r.parsed, container: p };
  return null;
}

function localMember(parsed, typeNameStr, name) {
  const m = parsed.index.members.find((x) => x.ownerName === typeNameStr && x.name === name);
  return m ? { parsed, node: m.node, kind: m.kind } : null;
}

// Members of a type: its file first, then other .rs files in the same and parent directory (impl blocks can live elsewhere).
async function memberByType(ctx, parsed, typeNameStr, name) {
  const here = localMember(parsed, typeNameStr, name);
  if (here) return here;
  const dirs = [path.dirname(parsed.file), path.dirname(path.dirname(parsed.file))];
  let checked = 0;
  for (const dir of new Set(dirs)) {
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const e of entries) {
      const file = path.join(dir, e.isDirectory() ? path.join(e.name, 'mod.rs') : e.name);
      if (!file.endsWith('.rs') || file === parsed.file || ++checked > 60) continue;
      const m = (await ctx.exists(file)) && (await ctx.load(file));
      const hit = m && localMember(m, typeNameStr, name);
      if (hit) return hit;
    }
  }
  return null;
}

// Looks up `name` among a module's items (including `pub use` re-exports and glob imports).
async function itemIn(ctx, loc, name, depth, visited) {
  const scope = loc.parsed.index.scopes.get(loc.container.id);
  const hit = scope?.get(name);
  if (hit) return resolveBinding(ctx, loc.parsed, hit[0], depth + 1, visited);
  for (const w of scope?.get('*') ?? []) {
    const r = await resolvePath(ctx, loc.parsed, w.imp.from, w.imp.path, depth + 1, visited);
    const l = asLoc(r);
    if (l && !(l.container.id === loc.container.id && l.parsed === loc.parsed)) {
      const found = await itemIn(ctx, l, name, depth + 1, visited);
      if (found) return found;
    } else if (r?.node) {
      const mem = await memberByType(ctx, r.parsed, r.node.text, name);
      if (mem) return mem;
    }
  }
  return null;
}

// Resolves a path like crate::a::B starting from `fromNode`. Returns a lookup result or null.
async function resolvePath(ctx, parsed, fromNode, segs, depth, visited) {
  if (depth > 25 || !segs.length) return null;
  let cur; // { loc } or { item }
  let i = 1;
  const first = segs[0];
  if (first === 'crate') {
    const r = await crateRoot(ctx, parsed);
    if (!r) return null;
    cur = { loc: rootLoc(r) };
  } else if (first === 'self' || first === 'super') {
    let loc = moduleLoc(parsed, fromNode);
    i = 0;
    for (; i < segs.length && (segs[i] === 'self' || segs[i] === 'super'); i++) {
      if (segs[i] === 'super') {
        loc = await parentLoc(ctx, loc);
        if (!loc) return null;
      }
    }
    cur = { loc };
  } else if (first === 'Self') {
    let impl = null;
    for (let a = fromNode; a; a = a.parent) if (a.type === 'impl_item' || a.type === 'trait_item') { impl = a; break; }
    const tn = impl && (impl.type === 'impl_item' ? typeName(impl.childForFieldName('type')) : impl.childForFieldName('name')?.text);
    const hit = tn && lookupLexical(parsed, impl, tn, impl);
    const r = hit && (await resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, visited));
    if (!r) return null;
    cur = asLoc(r) ? { loc: asLoc(r) } : { item: r };
  } else {
    const hit = lookupLexical(parsed, fromNode, first, fromNode);
    let r = hit && (await resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, visited));
    if (!r) r = await globLookup(ctx, parsed, fromNode, first, depth, visited);
    if (!r) return null;
    cur = asLoc(r) ? { loc: asLoc(r) } : { item: r };
    if (segs.length === 1) return r;
  }
  if (segs.length === i && !cur.item) return cur.loc.container.type === 'mod_item' ? { parsed: cur.loc.parsed, node: cur.loc.container.childForFieldName('name'), kind: 'module' } : { parsed: cur.loc.parsed, node: null, kind: 'module' };
  for (; i < segs.length; i++) {
    const seg = segs[i];
    let r;
    if (cur.loc) r = await itemIn(ctx, cur.loc, seg, depth + 1, visited);
    else r = await memberByType(ctx, cur.item.parsed, cur.item.node.text, seg);
    if (!r) return null;
    if (i === segs.length - 1) return r;
    cur = asLoc(r) ? { loc: asLoc(r) } : { item: r };
  }
  return null;
}

// `use some::module::*;` glob imports visible from a position.
async function globLookup(ctx, parsed, fromNode, name, depth, visited) {
  for (let a = fromNode; a; a = a.parent) {
    if (!scopes.has(a.type)) continue;
    for (const w of parsed.index.scopes.get(a.id)?.get('*') ?? []) {
      const r = await resolvePath(ctx, parsed, w.imp.from, w.imp.path, depth + 1, visited);
      const l = asLoc(r);
      if (l) {
        const found = await itemIn(ctx, l, name, depth + 1, visited);
        if (found) return found;
      } else if (r?.node) {
        const mem = await memberByType(ctx, r.parsed, r.node.text, name);
        if (mem) return mem;
      }
    }
  }
  return null;
}

export async function resolveImport(ctx, parsed, binding, depth, visited) {
  const { imp } = binding;
  if (imp.modFile) {
    const m = await resolveModFile(ctx, parsed, imp.from);
    return m ? { parsed: m, node: null, kind: 'module' } : null;
  }
  return resolvePath(ctx, parsed, imp.from, imp.path, depth + 1, visited);
}

export function resolveFallback(ctx, parsed, id, depth, visited) {
  return globLookup(ctx, parsed, id, id.text, depth, visited);
}

// ---------- special positions and members ----------

function usePrefix(id) {
  // Path segments from the start of a `use` tree up to and including `id`.
  const p = id.parent;
  let segs;
  let top = id;
  if (p?.type === 'scoped_identifier' && p.childForFieldName('name')?.id === id.id) {
    segs = flatten(p);
    top = p;
  } else if (p?.type === 'use_as_clause' && p.childForFieldName('alias')?.id === id.id) {
    segs = flatten(p.childForFieldName('path'));
    top = p;
  } else segs = [id.text];
  if (!segs) return null;
  for (let a = top.parent; a && a.type !== 'use_declaration'; a = a.parent) {
    if (a.type === 'scoped_use_list') {
      const list = a.childForFieldName('list');
      if (top.id === list?.id || list?.namedChildren.some((c) => c.id === top.id)) segs = [...(flatten(a.childForFieldName('path')) ?? []), ...segs];
    }
    top = a;
  }
  return segs;
}

export async function resolveSpecial(ctx, parsed, id, depth, visited) {
  const p = id.parent;
  if (!p) return undefined;
  for (let a = p; a; a = a.parent) {
    if (a.type === 'use_declaration') {
      const segs = usePrefix(id);
      return segs ? resolvePath(ctx, parsed, a, segs, depth + 1, visited) : null;
    }
    if (a.type === 'function_item' || a.type === 'block' || a.type === 'mod_item') break;
  }
  if (p.type === 'mod_item' && p.childForFieldName('name')?.id === id.id && !p.childForFieldName('body')) {
    const m = await resolveModFile(ctx, parsed, p);
    return m ? { parsed: m, node: null, kind: 'module' } : null;
  }
  if (parsed.index.members.some((m) => m.node.id === id.id)) return { parsed, node: id, kind: 'member' };
  if (p.type === 'field_initializer' && p.childForFieldName('field')?.id === id.id) {
    const ty = typeName(p.parent?.parent?.childForFieldName('name'));
    const hit = ty && lookupLexical(parsed, id, ty, id);
    const r = hit && (await resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, visited));
    return (r?.node && (await memberByType(ctx, r.parsed, r.node.text, id.text))) ?? null;
  }
  return undefined;
}

// Type name (and resolved item) of a declared value: parameter/let annotation, struct field type, or `Type::ctor()` returning Self.
async function itemOfType(ctx, parsed, typeNode, fromNode, depth, visited) {
  let t = typeNode;
  while (t && (t.type === 'reference_type' || t.type === 'pointer_type')) t = t.childForFieldName('type');
  const segs = flatten(t);
  if (!segs) return null;
  const r = await resolvePath(ctx, parsed, fromNode, segs, depth + 1, new Set(visited));
  return r?.node && !asLoc(r) ? r : null;
}

async function itemOfValue(ctx, r, depth, visited) {
  if (!r?.node) return null;
  const { parsed, node } = r;
  const p = node.parent;
  if (!p) return null;
  if (p.type === 'struct_item' || p.type === 'enum_item' || p.type === 'trait_item' || p.type === 'union_item') return r;
  if ((p.type === 'parameter' && p.childForFieldName('pattern')?.id === node.id) || p.type === 'field_declaration') {
    return itemOfType(ctx, parsed, p.childForFieldName('type'), node, depth, visited);
  }
  if (p.type === 'let_declaration' && p.childForFieldName('pattern')?.id === node.id) {
    const annotated = p.childForFieldName('type');
    if (annotated) return itemOfType(ctx, parsed, annotated, node, depth, visited);
    const v = p.childForFieldName('value');
    if (v?.type === 'struct_expression') return itemOfType(ctx, parsed, v.childForFieldName('name'), node, depth, visited);
    if (v?.type === 'call_expression') {
      const fn = v.childForFieldName('function');
      const segs = flatten(fn);
      if (segs && segs.length >= 2) {
        const f = await resolvePath(ctx, parsed, node, segs, depth + 1, new Set(visited));
        const decl = f?.node?.parent;
        if (decl?.type === 'function_item') {
          const ret = decl.childForFieldName('return_type');
          const owner = await resolvePath(ctx, parsed, node, segs.slice(0, -1), depth + 1, new Set(visited));
          if (ret?.text === 'Self') return owner?.node && !asLoc(owner) ? owner : null;
          return itemOfType(ctx, f.parsed, ret, decl, depth, visited);
        }
      }
    }
  }
  return null;
}

async function itemOfObject(ctx, parsed, obj, depth, visited) {
  if (obj.type === 'identifier') {
    const hit = lookupLexical(parsed, obj, obj.text, obj);
    const r = hit && (await resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, new Set(visited)));
    return itemOfValue(ctx, r, depth, visited);
  }
  if (obj.type === 'self') {
    for (let a = obj.parent; a; a = a.parent) {
      if (a.type === 'impl_item' || a.type === 'trait_item') {
        const tn = a.type === 'impl_item' ? typeName(a.childForFieldName('type')) : a.childForFieldName('name')?.text;
        const hit = tn && lookupLexical(parsed, a, tn, a);
        const r = hit && (await resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, new Set(visited)));
        return r?.node ? r : null;
      }
    }
    return null;
  }
  if (obj.type === 'field_expression') {
    const base = await itemOfObject(ctx, parsed, obj.childForFieldName('value'), depth + 1, visited);
    const field = obj.childForFieldName('field');
    const m = base?.node && (await memberByType(ctx, base.parsed, base.node.text, field.text));
    return itemOfValue(ctx, m, depth, visited);
  }
  return null;
}

export async function resolveMember(ctx, parsed, id, obj, depth, visited) {
  const name = id.text;
  if (id.parent.type === 'scoped_identifier' || id.parent.type === 'scoped_type_identifier') {
    const segs = flatten(id.parent);
    return segs ? resolvePath(ctx, parsed, id, segs, depth + 1, visited) : null;
  }
  const item = await itemOfObject(ctx, parsed, obj, depth, visited);
  const m = item?.node && (await memberByType(ctx, item.parsed, item.node.text, name));
  return m ?? uniqueMember(parsed, name);
}
