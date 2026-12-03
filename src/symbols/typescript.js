// tree-sitter adapter for TypeScript, TSX and JavaScript.
import fs from 'node:fs/promises';
import path from 'node:path';
import { lookupLexical, resolveBinding, lookupMember, uniqueMember } from './index.js';

export const identTypes = new Set([
  'identifier', 'type_identifier', 'property_identifier', 'shorthand_property_identifier',
  'shorthand_property_identifier_pattern', 'private_property_identifier',
]);

const FUNCTION_LIKE = new Set([
  'function_declaration', 'function_expression', 'function', 'generator_function', 'generator_function_declaration',
  'arrow_function', 'method_definition', 'function_signature', 'method_signature', 'abstract_method_signature',
]);
const CLASS_LIKE = new Set(['class_declaration', 'abstract_class_declaration', 'class', 'interface_declaration', 'enum_declaration']);

export const hoistScopes = new Set(['program', ...FUNCTION_LIKE]);
export const scopes = new Set([
  'program', 'statement_block', 'for_statement', 'for_in_statement', 'catch_clause', 'switch_body',
  ...FUNCTION_LIKE, ...CLASS_LIKE, 'type_alias_declaration',
]);

const EXTENSIONS = ['.ts', '.tsx', '.mts', '.cts', '.js', '.jsx', '.mjs', '.cjs', '.d.ts'];

// Collects binding identifier nodes from a declaration pattern.
function patternNames(node, out = []) {
  if (!node) return out;
  switch (node.type) {
    case 'identifier':
    case 'shorthand_property_identifier_pattern':
      out.push(node);
      break;
    case 'pair_pattern':
      patternNames(node.childForFieldName('value'), out);
      break;
    case 'assignment_pattern':
    case 'object_assignment_pattern':
      patternNames(node.childForFieldName('left'), out);
      break;
    case 'required_parameter':
    case 'optional_parameter':
      patternNames(node.childForFieldName('pattern'), out);
      break;
    case 'object_pattern':
    case 'array_pattern':
    case 'rest_pattern':
      for (let i = 0; i < node.namedChildCount; i++) patternNames(node.namedChild(i), out);
      break;
    default:
  }
  return out;
}

const bind = (node, kind, extra = {}) => ({ name: node.text, node, kind, ...extra });

function stringValue(node) {
  if (!node || node.type !== 'string') return null;
  const frag = node.namedChildren.find((c) => c.type === 'string_fragment');
  return frag ? frag.text : '';
}

function requireSpec(valueNode) {
  if (!valueNode) return null;
  let v = valueNode;
  if (v.type === 'await_expression') v = v.namedChild(0);
  if (v?.type !== 'call_expression') return null;
  const fn = v.childForFieldName('function');
  const args = v.childForFieldName('arguments');
  if (fn?.text !== 'require' || !args || args.namedChildCount < 1) return null;
  return stringValue(args.namedChild(0));
}

function importBindings(n) {
  const out = [];
  const spec = stringValue(n.childForFieldName('source'));
  if (spec === null) return out;
  for (const clause of n.namedChildren) {
    if (clause.type === 'import_clause') {
      for (const c of clause.namedChildren) {
        if (c.type === 'identifier') out.push(bind(c, 'import', { imp: { spec, name: 'default' } }));
        else if (c.type === 'namespace_import') {
          const id = c.namedChildren.find((x) => x.type === 'identifier');
          if (id) out.push(bind(id, 'import', { imp: { spec, name: '*' } }));
        } else if (c.type === 'named_imports') {
          for (const s of c.namedChildren) {
            if (s.type !== 'import_specifier') continue;
            const nameNode = s.childForFieldName('name');
            const alias = s.childForFieldName('alias');
            out.push(bind(alias ?? nameNode, 'import', { imp: { spec, name: nameNode.text } }));
          }
        }
      }
    } else if (clause.type === 'import_require_clause') {
      const id = clause.namedChildren.find((x) => x.type === 'identifier');
      if (id) out.push(bind(id, 'import', { imp: { spec, name: '*' } }));
    }
  }
  return out;
}

export function declare(n) {
  switch (n.type) {
    case 'function_declaration':
    case 'generator_function_declaration':
    case 'function_signature': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, 'function', { ns: 'value' })] : [];
    }
    case 'class_declaration':
    case 'abstract_class_declaration': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, 'class', { ns: 'both' })] : [];
    }
    case 'interface_declaration':
    case 'type_alias_declaration': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, n.type === 'interface_declaration' ? 'interface' : 'type', { ns: 'type' })] : [];
    }
    case 'enum_declaration': {
      const name = n.childForFieldName('name');
      return name ? [bind(name, 'enum', { ns: 'both' })] : [];
    }
    case 'internal_module':
    case 'module': {
      const name = n.childForFieldName('name');
      const first = name?.type === 'nested_identifier' ? name.namedChild(0) : name;
      return first?.type === 'identifier' ? [bind(first, 'namespace')] : [];
    }
    case 'variable_declarator': {
      const name = n.childForFieldName('name');
      const decl = n.parent;
      const hoist = decl?.type === 'variable_declaration';
      const spec = requireSpec(n.childForFieldName('value'));
      if (spec !== null && name) {
        if (name.type === 'identifier') return [bind(name, 'import', { imp: { spec, name: '*' }, hoist })];
        if (name.type === 'object_pattern') {
          const out = [];
          for (const c of name.namedChildren) {
            if (c.type === 'shorthand_property_identifier_pattern') out.push(bind(c, 'import', { imp: { spec, name: c.text }, hoist }));
            else if (c.type === 'pair_pattern') {
              const key = c.childForFieldName('key');
              const val = c.childForFieldName('value');
              if (val?.type === 'identifier') out.push(bind(val, 'import', { imp: { spec, name: key.text }, hoist }));
            }
          }
          return out;
        }
      }
      return patternNames(name).map((id) => bind(id, 'variable', { hoist, ns: 'value' }));
    }
    case 'import_statement':
      return importBindings(n);
    case 'for_in_statement': {
      return [];
    }
    default:
      return [];
  }
}

export function own(n) {
  const out = [];
  const t = n.type;
  if (FUNCTION_LIKE.has(t)) {
    const params = n.childForFieldName('parameters');
    if (params) for (const p of params.namedChildren) for (const id of patternNames(p)) out.push(bind(id, 'parameter', { ns: 'value' }));
    const single = n.childForFieldName('parameter'); // arrow function with a bare parameter
    if (single) for (const id of patternNames(single)) out.push(bind(id, 'parameter', { ns: 'value' }));
    if ((t === 'function_expression' || t === 'function' || t === 'generator_function') && n.childForFieldName('name')) {
      out.push(bind(n.childForFieldName('name'), 'function', { ns: 'value' }));
    }
  }
  if (t === 'catch_clause') for (const id of patternNames(n.childForFieldName('parameter'))) out.push(bind(id, 'variable', { ns: 'value' }));
  if (t === 'for_in_statement' && n.childForFieldName('kind')) for (const id of patternNames(n.childForFieldName('left'))) out.push(bind(id, 'variable', { ns: 'value' }));
  const tp = n.childForFieldName('type_parameters');
  if (tp) for (const p of tp.namedChildren) {
    const name = p.childForFieldName('name');
    if (name) out.push(bind(name, 'type-parameter', { ns: 'type' }));
  }
  return out;
}

function ownerOf(n) {
  for (let a = n.parent; a; a = a.parent) if (CLASS_LIKE.has(a.type) || a.type === 'type_alias_declaration') return a;
  return null;
}

export function members(n) {
  const mk = (node, kind) => {
    const owner = ownerOf(n);
    return owner && node ? [{ name: node.text, node, owner: owner.id, kind }] : [];
  };
  switch (n.type) {
    case 'public_field_definition':
    case 'property_signature':
      return mk(n.childForFieldName('name'), 'property');
    case 'field_definition':
      return mk(n.childForFieldName('property'), 'property');
    case 'method_definition':
    case 'method_signature':
    case 'abstract_method_signature':
      return mk(n.childForFieldName('name'), 'method');
    case 'enum_assignment':
      return mk(n.childForFieldName('name'), 'enum-member');
    case 'required_parameter':
    case 'optional_parameter': {
      // constructor parameter properties: constructor(private x: T)
      if (!n.namedChildren.some((c) => c.type === 'accessibility_modifier' || c.type === 'readonly')) return [];
      const id = n.childForFieldName('pattern');
      return id?.type === 'identifier' ? mk(id, 'property') : [];
    }
    case 'enum_body':
      return n.namedChildren.filter((c) => c.type === 'property_identifier').flatMap((c) => mk(c, 'enum-member'));
    case 'assignment_expression': {
      // this.x = ... inside a class
      const left = n.childForFieldName('left');
      if (left?.type === 'member_expression' && left.childForFieldName('object')?.type === 'this') {
        const prop = left.childForFieldName('property');
        const cls = enclosingClass(n);
        return cls && prop ? [{ name: prop.text, node: prop, owner: cls.id, kind: 'property' }] : [];
      }
      return [];
    }
    default:
      return [];
  }
}

function enclosingClass(n) {
  for (let a = n.parent; a; a = a.parent) if (CLASS_LIKE.has(a.type)) return a;
  return null;
}

export function classOf(node) {
  const p = node.parent;
  return p && CLASS_LIKE.has(p.type) && p.childForFieldName('name')?.id === node.id ? p : null;
}

export function baseClasses(cls) {
  const out = [];
  const take = (c) => {
    if (c.type === 'identifier' || c.type === 'type_identifier') out.push(c);
  };
  for (const c of cls.namedChildren) {
    if (c.type === 'class_heritage' || c.type === 'extends_type_clause') {
      for (const clause of c.namedChildren) {
        take(clause);
        if (clause.type === 'extends_clause' || clause.type === 'implements_clause') for (const x of clause.namedChildren) take(x);
      }
    }
  }
  return out;
}

export function nsOf(id) {
  if (id.type === 'type_identifier') return 'type';
  if (id.type === 'identifier') return 'value';
  return null;
}

export function qualifier(id) {
  const p = id.parent;
  if (!p) return null;
  if (p.type === 'member_expression' && p.childForFieldName('property')?.id === id.id) return p.childForFieldName('object');
  if ((p.type === 'nested_type_identifier' || p.type === 'nested_identifier') && p.childForFieldName('name')?.id === id.id) {
    return p.childForFieldName('module') ?? p.namedChild(0);
  }
  return null;
}

// ---------- module resolution ----------

const tsconfigCache = new Map();

async function readTsconfig(dir) {
  for (const name of ['tsconfig.json', 'jsconfig.json']) {
    const file = path.join(dir, name);
    if (tsconfigCache.has(file)) {
      const c = tsconfigCache.get(file);
      if (c) return c;
      continue;
    }
    try {
      const raw = await fs.readFile(file, 'utf8');
      const json = JSON.parse(raw.replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1'));
      const o = json.compilerOptions ?? {};
      const c = { dir, baseUrl: o.baseUrl ? path.resolve(dir, o.baseUrl) : null, paths: o.paths ?? {} };
      tsconfigCache.set(file, c);
      return c;
    } catch {
      tsconfigCache.set(file, null);
    }
  }
  return null;
}

async function findTsconfig(ctx, fromDir) {
  for (let d = fromDir; ; d = path.dirname(d)) {
    const c = await readTsconfig(d);
    if (c) return c;
    if (d === ctx.root || d === path.dirname(d)) return null;
  }
}

async function probe(ctx, base) {
  const stripped = base.replace(/\.(m|c)?jsx?$/, '');
  const candidates = [base];
  if (stripped !== base) for (const e of ['.ts', '.tsx', '.mts', '.cts']) candidates.push(stripped + e);
  for (const e of EXTENSIONS) candidates.push(base + e);
  for (const e of EXTENSIONS) candidates.push(path.join(base, 'index' + e));
  for (const c of candidates) if (await ctx.exists(c)) return c;
  return null;
}

export async function resolveModule(ctx, fromFile, spec) {
  const dir = path.dirname(fromFile);
  if (spec.startsWith('.')) return probe(ctx, path.resolve(dir, spec));
  const cfg = await findTsconfig(ctx, dir);
  if (!cfg) return null;
  for (const [pattern, targets] of Object.entries(cfg.paths)) {
    const star = pattern.indexOf('*');
    let match = null;
    if (star < 0) match = pattern === spec ? '' : null;
    else if (spec.startsWith(pattern.slice(0, star)) && spec.endsWith(pattern.slice(star + 1)) && spec.length >= pattern.length - 1) {
      match = spec.slice(star, spec.length - (pattern.length - star - 1));
    }
    if (match === null) continue;
    for (const t of targets) {
      const found = await probe(ctx, path.resolve(cfg.baseUrl ?? cfg.dir, t.replace('*', match)));
      if (found) return found;
    }
  }
  if (cfg.baseUrl) return probe(ctx, path.resolve(cfg.baseUrl, spec));
  return null;
}

// ---------- imports / exports ----------

export async function resolveImport(ctx, parsed, binding, depth, visited) {
  const { spec, name } = binding.imp;
  const target = await resolveModule(ctx, parsed.file, spec);
  if (!target) return null;
  const mod = await ctx.load(target);
  if (!mod) return null;
  if (name === '*') return { parsed: mod, node: null, kind: 'module' };
  return exportedLookup(ctx, mod, name, depth, visited);
}

// Finds the declaration of exported `name` in a module, following re-exports.
export async function exportedLookup(ctx, mod, name, depth, visited) {
  if (depth > 25) return null;
  const key = `export:${mod.file}:${name}`;
  if (visited.has(key)) return null;
  visited.add(key);
  const stars = [];
  const viaLocal = async (id) => {
    const hit = lookupLexical(mod, mod.tree.rootNode, id.text, id);
    return hit ? resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, visited) : { parsed: mod, node: id, kind: 'symbol' };
  };
  for (const stmt of mod.tree.rootNode.namedChildren) {
    if (stmt.type !== 'export_statement') continue;
    const source = stringValue(stmt.childForFieldName('source'));
    const decl = stmt.childForFieldName('declaration');
    const isDefault = stmt.children.some((c) => c.type === 'default');
    if (decl) {
      const decls = decl.type === 'lexical_declaration' || decl.type === 'variable_declaration' ? decl.namedChildren.flatMap(declare) : declare(decl);
      for (const b of decls) {
        if (b.name === name || (isDefault && name === 'default')) return resolveBinding(ctx, mod, b, depth + 1, visited);
      }
      if (isDefault && name === 'default') return { parsed: mod, node: decl.childForFieldName('name') ?? decl, kind: 'default' };
      continue;
    }
    const value = stmt.childForFieldName('value');
    if (isDefault && value && name === 'default') {
      return value.type === 'identifier' ? viaLocal(value) : { parsed: mod, node: value, kind: 'default' };
    }
    let handled = false;
    for (const c of stmt.namedChildren) {
      if (c.type === 'export_clause') {
        handled = true;
        for (const s of c.namedChildren) {
          if (s.type !== 'export_specifier') continue;
          const local = s.childForFieldName('name');
          const exported = (s.childForFieldName('alias') ?? local).text;
          if (exported !== name) continue;
          if (source !== null) {
            const target = await resolveModule(ctx, mod.file, source);
            const m = target && (await ctx.load(target));
            return m ? exportedLookup(ctx, m, local.text, depth + 1, visited) : null;
          }
          return viaLocal(local);
        }
      } else if (c.type === 'namespace_export') {
        handled = true;
        const id = c.namedChildren.find((x) => x.type === 'identifier');
        if (id?.text === name && source !== null) {
          const target = await resolveModule(ctx, mod.file, source);
          const m = target && (await ctx.load(target));
          if (m) return { parsed: m, node: null, kind: 'module' };
        }
      }
    }
    if (!handled && source !== null) stars.push(source); // export * from '...'
  }
  const top = mod.index.scopes.get(mod.tree.rootNode.id)?.get(name);
  if (top && name !== 'default') return resolveBinding(ctx, mod, top[0], depth + 1, visited);
  for (const s of stars) {
    const target = await resolveModule(ctx, mod.file, s);
    const m = target && (await ctx.load(target));
    const r = m && (await exportedLookup(ctx, m, name, depth + 1, visited));
    if (r) return r;
  }
  return null;
}

// ---------- special positions and member access ----------

export async function resolveSpecial(ctx, parsed, id, depth, visited) {
  const p = id.parent;
  if (id.type === 'property_identifier' && !qualifier(id)) return { parsed, node: id, kind: 'property' };
  if (p?.type === 'import_specifier') {
    const nameNode = p.childForFieldName('name');
    if (p.childForFieldName('alias') && nameNode.id === id.id) {
      const spec = stringValue(p.parent.parent.parent.childForFieldName('source'));
      const target = spec !== null && (await resolveModule(ctx, parsed.file, spec));
      const mod = target && (await ctx.load(target));
      return mod ? exportedLookup(ctx, mod, nameNode.text, depth + 1, visited) : null;
    }
    return undefined;
  }
  if (p?.type === 'export_specifier') {
    const local = p.childForFieldName('name');
    const source = stringValue(p.parent.parent.childForFieldName('source'));
    if (source !== null) {
      const target = await resolveModule(ctx, parsed.file, source);
      const mod = target && (await ctx.load(target));
      return mod ? exportedLookup(ctx, mod, local.text, depth + 1, visited) : null;
    }
    const hit = lookupLexical(parsed, local, local.text, local);
    return hit ? resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, visited) : null;
  }
  return undefined;
}

async function resolveObject(ctx, parsed, obj, depth, visited) {
  if (obj.type === 'identifier' || obj.type === 'type_identifier') {
    const hit = lookupLexical(parsed, obj, obj.text, obj);
    return hit ? resolveBinding(ctx, hit.parsed, hit.binding, depth + 1, new Set(visited)) : null;
  }
  if (obj.type === 'member_expression' || obj.type === 'nested_identifier' || obj.type === 'nested_type_identifier') {
    const prop = obj.childForFieldName('property') ?? obj.childForFieldName('name');
    const q = obj.type === 'member_expression' ? obj.childForFieldName('object') : (obj.childForFieldName('module') ?? obj.namedChild(0));
    return prop && q ? resolveMember(ctx, parsed, prop, q, depth + 1, visited) : null;
  }
  return null;
}

// Type annotation / constructor / return-type based inference for a declared variable, parameter or property.
// Returns the type's identifier node (in `parsed`) or null.
function declaredTypeNode(node) {
  const typeOf = (ann) => {
    let t = ann?.type === 'type_annotation' ? ann.namedChild(0) : ann;
    if (t?.type === 'generic_type') t = t.childForFieldName('name');
    return t && (t.type === 'type_identifier' || t.type === 'nested_type_identifier') ? t : null;
  };
  const fromValue = (v) => {
    if (v?.type === 'await_expression') v = v.namedChild(0);
    if (v?.type === 'new_expression') return v.childForFieldName('constructor');
    return null;
  };
  const p = node.parent;
  if (!p) return null;
  if (p.type === 'variable_declarator' && p.childForFieldName('name')?.id === node.id) return typeOf(p.childForFieldName('type')) ?? fromValue(p.childForFieldName('value'));
  if (p.type === 'required_parameter' || p.type === 'optional_parameter') return typeOf(p.childForFieldName('type'));
  if (p.type === 'public_field_definition' || p.type === 'property_signature' || p.type === 'field_definition') {
    return typeOf(p.childForFieldName('type')) ?? fromValue(p.childForFieldName('value'));
  }
  if (p.type === 'member_expression' && p.parent?.type === 'assignment_expression' && p.parent.childForFieldName('left')?.id === p.id) {
    return fromValue(p.parent.childForFieldName('right'));
  }
  return null;
}

async function classOfValue(ctx, r, depth, visited) {
  if (!r?.node) return null;
  if (r.parsed.adapter.classOf(r.node)) return r;
  const tn = declaredTypeNode(r.node);
  if (!tn) return null;
  const t = await resolveObject(ctx, r.parsed, tn, depth + 1, visited);
  return t?.node && t.parsed.adapter.classOf(t.node) ? t : null;
}

export async function resolveMember(ctx, parsed, id, obj, depth, visited) {
  const name = id.text;
  if (obj.type === 'this') {
    const cls = enclosingClass(id);
    const found = cls && (await lookupMember(ctx, parsed, cls, name, depth + 1));
    return found ?? uniqueMember(parsed, name);
  }
  if (obj.type === 'super') {
    const cls = enclosingClass(id);
    for (const base of cls ? baseClasses(cls) : []) {
      const r = await resolveObject(ctx, parsed, base, depth, visited);
      const c = r?.node && r.parsed.adapter.classOf(r.node);
      const found = c && (await lookupMember(ctx, r.parsed, c, name, depth + 1));
      if (found) return found;
    }
    return null;
  }
  const r = await resolveObject(ctx, parsed, obj, depth, visited);
  if (r) {
    if (!r.node) return exportedLookup(ctx, r.parsed, name, depth + 1, visited); // module namespace
    const c = await classOfValue(ctx, r, depth, visited);
    const cls = c && c.parsed.adapter.classOf(c.node);
    if (cls) {
      const found = await lookupMember(ctx, c.parsed, cls, name, depth + 1);
      if (found) return found;
    }
  }
  return uniqueMember(parsed, name);
}
