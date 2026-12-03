// tree-sitter adapter for Python.
import path from 'node:path';
import { lookupLexical, resolveBinding, resolveIdentifier, lookupMember, uniqueMember } from './index.js';

export const identTypes = new Set(['identifier']);
const COMPREHENSIONS = ['list_comprehension', 'dictionary_comprehension', 'set_comprehension', 'generator_expression'];
export const scopes = new Set(['module', 'function_definition', 'class_definition', 'lambda', ...COMPREHENSIONS]);
export const hoistScopes = scopes;

// Class bodies are not visible from nested functions, lambdas or comprehensions.
export function invisible(scope, prev) {
  return scope.type === 'class_definition' && prev !== null;
}

const bind = (node, kind, extra = {}) => ({ name: node.text, node, kind, ...extra });

function targetNames(node, out = []) {
  if (!node) return out;
  switch (node.type) {
    case 'identifier':
      out.push(node);
      break;
    case 'pattern_list':
    case 'tuple_pattern':
    case 'list_pattern':
    case 'list_splat_pattern':
    case 'as_pattern_target':
    case 'parenthesized_expression':
      for (const c of node.namedChildren) targetNames(c, out);
      break;
    default:
  }
  return out;
}

function paramNames(p, out = []) {
  switch (p.type) {
    case 'identifier':
      out.push(p);
      break;
    case 'default_parameter':
    case 'typed_default_parameter':
      paramNames(p.childForFieldName('name'), out);
      break;
    case 'typed_parameter':
      if (p.namedChild(0)) paramNames(p.namedChild(0), out);
      break;
    case 'list_splat_pattern':
    case 'dictionary_splat_pattern':
    case 'tuple_pattern':
      for (const c of p.namedChildren) paramNames(c, out);
      break;
    default:
  }
  return out;
}

function relativeLevel(moduleName) {
  if (!moduleName) return { level: 0, dotted: '' };
  if (moduleName.type === 'relative_import') {
    const prefix = moduleName.namedChildren.find((c) => c.type === 'import_prefix');
    const dn = moduleName.namedChildren.find((c) => c.type === 'dotted_name');
    return { level: prefix ? prefix.text.length : 0, dotted: dn ? dn.text : '' };
  }
  return { level: 0, dotted: moduleName.text };
}

export function declare(n) {
  switch (n.type) {
    case 'function_definition':
      return n.childForFieldName('name') ? [bind(n.childForFieldName('name'), 'function')] : [];
    case 'class_definition':
      return n.childForFieldName('name') ? [bind(n.childForFieldName('name'), 'class')] : [];
    case 'assignment':
      return targetNames(n.childForFieldName('left')).map((id) => bind(id, 'variable'));
    case 'for_statement':
    case 'for_in_clause':
      return targetNames(n.childForFieldName('left')).map((id) => bind(id, 'variable'));
    case 'as_pattern':
      return targetNames(n.childForFieldName('alias')).map((id) => bind(id, 'variable'));
    case 'named_expression':
      return n.childForFieldName('name') ? [bind(n.childForFieldName('name'), 'variable')] : [];
    case 'import_statement': {
      const out = [];
      for (const c of n.childrenForFieldName('name')) {
        if (c.type === 'dotted_name') out.push(bind(c.namedChild(0), 'module', { imp: { dotted: c.namedChild(0).text, level: 0, name: '*' } }));
        else if (c.type === 'aliased_import') {
          out.push(bind(c.childForFieldName('alias'), 'module', { imp: { dotted: c.childForFieldName('name').text, level: 0, name: '*' } }));
        }
      }
      return out;
    }
    case 'import_from_statement': {
      const { level, dotted } = relativeLevel(n.childForFieldName('module_name'));
      const out = [];
      for (const c of n.childrenForFieldName('name')) {
        if (c.type === 'dotted_name') out.push(bind(c.namedChild(c.namedChildCount - 1), 'import', { imp: { dotted, level, name: c.text } }));
        else if (c.type === 'aliased_import') {
          out.push(bind(c.childForFieldName('alias'), 'import', { imp: { dotted, level, name: c.childForFieldName('name').text } }));
        }
      }
      const star = n.namedChildren.find((c) => c.type === 'wildcard_import');
      if (star) out.push({ name: '*', node: star, kind: 'wildcard', imp: { dotted, level, name: '*', wildcard: true } });
      return out;
    }
    default:
      return [];
  }
}

export function own(n) {
  if (n.type !== 'function_definition' && n.type !== 'lambda') return [];
  const params = n.childForFieldName('parameters');
  const out = [];
  if (params) for (const p of params.namedChildren) for (const id of paramNames(p)) out.push(bind(id, 'parameter'));
  return out;
}

function enclosingClass(n) {
  for (let a = n.parent; a; a = a.parent) {
    if (a.type === 'class_definition') return a;
    if (a.type === 'function_definition' || a.type === 'lambda') {
      let p = a.parent;
      if (p?.type === 'decorated_definition') p = p.parent;
      if (p?.type === 'block' && p.parent?.type === 'class_definition') return p.parent;
    }
  }
  return null;
}

function directClass(n) {
  let p = n.parent;
  if (p?.type === 'decorated_definition') p = p.parent;
  return p?.type === 'block' && p.parent?.type === 'class_definition' ? p.parent : null;
}

export function members(n) {
  if (n.type === 'function_definition') {
    const cls = directClass(n);
    const name = n.childForFieldName('name');
    return cls && name ? [{ name: name.text, node: name, owner: cls.id, kind: 'method' }] : [];
  }
  if (n.type === 'assignment') {
    const left = n.childForFieldName('left');
    if (left?.type === 'identifier') {
      const cls = n.parent?.type === 'expression_statement' && n.parent.parent?.type === 'block' && n.parent.parent.parent?.type === 'class_definition' ? n.parent.parent.parent : null;
      return cls ? [{ name: left.text, node: left, owner: cls.id, kind: 'property' }] : [];
    }
    if (left?.type === 'attribute' && ['self', 'cls'].includes(left.childForFieldName('object')?.text)) {
      const cls = enclosingClass(n);
      const attr = left.childForFieldName('attribute');
      return cls && attr ? [{ name: attr.text, node: attr, owner: cls.id, kind: 'property' }] : [];
    }
  }
  return [];
}

export function classOf(node) {
  const p = node.parent;
  return p?.type === 'class_definition' && p.childForFieldName('name')?.id === node.id ? p : null;
}

export function baseClasses(cls) {
  const sup = cls.childForFieldName('superclasses');
  return sup ? sup.namedChildren.filter((c) => c.type === 'identifier') : [];
}

export function qualifier(id) {
  const p = id.parent;
  if (p?.type === 'attribute' && p.childForFieldName('attribute')?.id === id.id) return p.childForFieldName('object');
  return null;
}

// ---------- module resolution ----------

// Returns { file, dir } for a dotted module path, or null.
export async function pyModule(ctx, fromFile, dotted, level) {
  const segs = dotted ? dotted.split('.') : [];
  let bases = [];
  if (level > 0) {
    let d = path.dirname(fromFile);
    for (let i = 1; i < level; i++) d = path.dirname(d);
    bases = [d];
  } else {
    for (let d = path.dirname(fromFile); ; d = path.dirname(d)) {
      bases.push(d);
      if (d === ctx.root || d === path.dirname(d)) break;
    }
    bases.push(path.join(ctx.root, 'src'));
  }
  let dirOnly = null;
  for (const base of bases) {
    const p = path.join(base, ...segs);
    if (segs.length) {
      if (await ctx.exists(p + '.py')) return { file: p + '.py', dir: null };
    }
    if (await ctx.exists(path.join(p, '__init__.py'))) return { file: path.join(p, '__init__.py'), dir: p };
    if (!dirOnly && segs.length + level > 0 && (await ctx.isDir(p))) dirOnly = { file: null, dir: p };
  }
  return dirOnly;
}

export async function resolveImport(ctx, parsed, binding, depth, visited) {
  const { dotted, level, name } = binding.imp;
  const loc = await pyModule(ctx, parsed.file, dotted, level);
  if (name === '*') {
    const mod = loc?.file && (await ctx.load(loc.file));
    return mod ? { parsed: mod, node: null, kind: 'module' } : null;
  }
  const mod = loc?.file && (await ctx.load(loc.file));
  if (mod) {
    const r = await exportedLookup(ctx, mod, name, depth, visited);
    if (r) return r;
  }
  // `from pkg import submodule`
  const baseDir = loc?.dir;
  if (baseDir) {
    for (const cand of [path.join(baseDir, name + '.py'), path.join(baseDir, name, '__init__.py')]) {
      const m = (await ctx.exists(cand)) && (await ctx.load(cand));
      if (m) return { parsed: m, node: null, kind: 'module' };
    }
  }
  return null;
}

export async function exportedLookup(ctx, mod, name, depth, visited) {
  if (depth > 25) return null;
  const key = `export:${mod.file}:${name}`;
  if (visited.has(key)) return null;
  visited.add(key);
  const top = mod.index.scopes.get(mod.tree.rootNode.id);
  const hit = top?.get(name);
  if (hit) return resolveBinding(ctx, mod, hit[0], depth + 1, visited);
  for (const w of top?.get('*') ?? []) {
    const r = await resolveImport(ctx, mod, { ...w, imp: { ...w.imp, name: '*' } }, depth + 1, visited).catch(() => null);
    const m = r?.parsed;
    const found = m && (await exportedLookup(ctx, m, name, depth + 1, visited));
    if (found) return found;
  }
  return null;
}

export async function resolveFallback(ctx, parsed, id, depth, visited) {
  const top = parsed.index.scopes.get(parsed.tree.rootNode.id);
  for (const w of top?.get('*') ?? []) {
    const r = await resolveImport(ctx, parsed, { ...w, imp: { ...w.imp, name: '*' } }, depth + 1, visited);
    const found = r?.parsed && (await exportedLookup(ctx, r.parsed, id.text, depth + 1, visited));
    if (found) return found;
  }
  return null;
}

// ---------- special positions and member access ----------

function dottedOf(node) {
  if (node.type === 'identifier') return node.text;
  if (node.type === 'attribute') {
    const o = dottedOf(node.childForFieldName('object'));
    return o ? `${o}.${node.childForFieldName('attribute').text}` : null;
  }
  return null;
}

export async function resolveSpecial(ctx, parsed, id, depth, visited) {
  const p = id.parent;
  if (!p) return undefined;
  if ((p.type === 'function_definition' || p.type === 'class_definition') && p.childForFieldName('name')?.id === id.id) {
    return { parsed, node: id, kind: p.type === 'class_definition' ? 'class' : 'function' };
  }
  if (p.type === 'keyword_argument' && p.childForFieldName('name')?.id === id.id) return null;
  // positions inside import statements
  const dn = p.type === 'dotted_name' ? p : null;
  const stmt = dn?.parent?.type === 'aliased_import' ? dn.parent.parent : dn?.parent;
  if (dn && stmt && (stmt.type === 'import_statement' || stmt.type === 'import_from_statement' || stmt.type === 'relative_import')) {
    const fromStmt = stmt.type === 'relative_import' ? stmt.parent : stmt;
    const segs = dn.namedChildren;
    const idx = segs.findIndex((s) => s.id === id.id);
    const prefix = segs.slice(0, idx + 1).map((s) => s.text).join('.');
    const inModuleName = stmt.type === 'relative_import' || (fromStmt.type === 'import_from_statement' && fromStmt.childForFieldName('module_name')?.id === dn.id);
    if (stmt.type === 'import_statement' || inModuleName) {
      const rel = stmt.type === 'relative_import' ? relativeLevel(stmt) : { level: 0, dotted: prefix };
      const dotted = stmt.type === 'relative_import' ? prefix : prefix;
      const loc = await pyModule(ctx, parsed.file, dotted, rel.level);
      const m = loc?.file && (await ctx.load(loc.file));
      return m ? { parsed: m, node: null, kind: 'module' } : null;
    }
    // imported name that has an alias: `from m import name as alias`
    if (p.parent?.type === 'aliased_import' && p.parent.childForFieldName('name')?.id === dn.id) {
      const { level, dotted: mod } = relativeLevel(fromStmt.childForFieldName('module_name'));
      return resolveImport(ctx, parsed, { imp: { dotted: mod, level, name: dn.text }, node: id }, depth + 1, visited);
    }
  }
  return undefined;
}

async function bindingResult(ctx, parsed, id, depth, visited) {
  const hit = lookupLexical(parsed, id, id.text, id);
  return hit ? resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, new Set(visited)) : null;
}

// Annotation / constructor-call based inference for a variable, parameter or attribute. Returns the class result or null.
async function classOfValue(ctx, r, depth, visited) {
  if (!r?.node) return null;
  if (r.parsed.adapter.classOf(r.node)) return r;
  const parsed = r.parsed;
  const node = r.node;
  let p = node.parent;
  let annotation = null;
  let value = null;
  if (p?.type === 'assignment' && p.childForFieldName('left')?.id === node.id) {
    annotation = p.childForFieldName('type');
    value = p.childForFieldName('right');
  } else if (p?.type === 'attribute' && p.parent?.type === 'assignment' && p.parent.childForFieldName('left')?.id === p.id) {
    annotation = p.parent.childForFieldName('type');
    value = p.parent.childForFieldName('right');
  } else if (p?.type === 'typed_parameter' || p?.type === 'typed_default_parameter') {
    annotation = p.childForFieldName('type');
  }
  let typeId = annotation?.namedChild(0);
  if (typeId?.type !== 'identifier') typeId = null;
  if (!typeId && value?.type === 'call') {
    const fn = value.childForFieldName('function');
    if (fn?.type === 'identifier') typeId = fn;
  }
  if (!typeId) return null;
  const t = await resolveIdentifier(ctx, parsed, typeId, depth + 1, visited);
  if (t?.node && t.parsed.adapter.classOf(t.node)) return t;
  // a function returning an annotated class: `def make() -> Foo`
  const fnDef = t?.node?.parent;
  if (fnDef?.type === 'function_definition') {
    const ret = fnDef.childForFieldName('return_type')?.namedChild(0);
    if (ret?.type === 'identifier') {
      const rt = await resolveIdentifier(ctx, t.parsed, ret, depth + 1, visited);
      if (rt?.node && rt.parsed.adapter.classOf(rt.node)) return rt;
    }
  }
  return null;
}

export async function resolveMember(ctx, parsed, id, obj, depth, visited) {
  const name = id.text;
  if (obj.type === 'identifier' && (obj.text === 'self' || obj.text === 'cls')) {
    const cls = enclosingClass(id);
    const found = cls && (await lookupMember(ctx, parsed, cls, name, depth + 1));
    return found ?? uniqueMember(parsed, name);
  }
  if (obj.type === 'call' && obj.childForFieldName('function')?.text === 'super') {
    const cls = enclosingClass(id);
    for (const base of cls ? baseClasses(cls) : []) {
      const r = await resolveIdentifier(ctx, parsed, base, depth + 1);
      const c = r?.node && r.parsed.adapter.classOf(r.node);
      const found = c && (await lookupMember(ctx, r.parsed, c, name, depth + 1));
      if (found) return found;
    }
    return null;
  }
  const dotted = dottedOf(obj);
  if (dotted) {
    const first = obj.type === 'identifier' ? obj : (function f(n) { return n.type === 'attribute' ? f(n.childForFieldName('object')) : n; })(obj);
    const hit = lookupLexical(parsed, first, first.text, first);
    if (hit?.binding.imp && hit.binding.imp.name === '*') {
      // `import a.b.c` / `import a.b as x`: rebuild the module path from the dotted receiver
      const aliased = hit.binding.node.parent?.type === 'aliased_import';
      const full = aliased ? hit.binding.imp.dotted + dotted.slice(first.text.length) : dotted;
      const loc = await pyModule(ctx, parsed.file, full, hit.binding.imp.level);
      const mod = loc?.file && (await ctx.load(loc.file));
      if (mod) {
        const r = await exportedLookup(ctx, mod, name, depth + 1, visited);
        if (r) return r;
      }
      if (loc?.dir) {
        for (const cand of [path.join(loc.dir, name + '.py'), path.join(loc.dir, name, '__init__.py')]) {
          const m = (await ctx.exists(cand)) && (await ctx.load(cand));
          if (m) return { parsed: m, node: null, kind: 'module' };
        }
      }
    }
  }
  {
    const r = obj.type === 'identifier' ? await bindingResult(ctx, parsed, obj, depth, visited) : obj.type === 'attribute' ? await resolveIdentifier(ctx, parsed, obj.childForFieldName('attribute'), depth + 1, visited) : null;
    if (r) {
      if (!r.node) return exportedLookup(ctx, r.parsed, name, depth + 1, visited);
      const c = await classOfValue(ctx, r, depth, visited);
      const cls = c && c.parsed.adapter.classOf(c.node);
      const found = cls && (await lookupMember(ctx, c.parsed, cls, name, depth + 1));
      if (found) return found;
    }
  }
  return uniqueMember(parsed, name);
}

