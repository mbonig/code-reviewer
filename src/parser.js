import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { Parser, Language } from 'web-tree-sitter';

const require = createRequire(import.meta.url);

// extension -> grammar name (a .wasm in @vscode/tree-sitter-wasm)
const GRAMMAR_BY_EXT = {
  '.ts': 'typescript', '.mts': 'typescript', '.cts': 'typescript',
  '.tsx': 'tsx',
  '.js': 'javascript', '.mjs': 'javascript', '.cjs': 'javascript', '.jsx': 'javascript',
  '.py': 'python',
  '.rs': 'rust',
};

export function grammarFor(file) {
  return GRAMMAR_BY_EXT[path.extname(file).toLowerCase()] ?? null;
}

let initPromise;
let wasmDir;
const languages = new Map();
const cache = new Map(); // abs path -> { mtimeMs, size, parsed }
const CACHE_MAX = 200;

function grammarDir() {
  wasmDir ??= path.join(path.dirname(require.resolve('@vscode/tree-sitter-wasm/package.json')), 'wasm');
  return wasmDir;
}

function loadLanguage(name) {
  if (!languages.has(name)) {
    initPromise ??= Parser.init();
    languages.set(name, initPromise.then(() => Language.load(path.join(grammarDir(), `tree-sitter-${name}.wasm`))));
  }
  return languages.get(name);
}

// Parses text with the named grammar. Callers must not keep the tree after calling `delete()` themselves;
// trees returned from `parseFile` are cached and must be treated as read-only.
export async function parseText(text, grammar) {
  const language = await loadLanguage(grammar);
  const parser = new Parser();
  try {
    parser.setLanguage(language);
    return parser.parse(text);
  } finally {
    parser.delete();
  }
}

// Reads and parses an absolute file path. Returns null for unsupported languages.
// Result: { grammar, text, tree } (cached by path + mtime + size).
export async function parseFile(absPath) {
  const grammar = grammarFor(absPath);
  if (!grammar) return null;
  const stat = await fs.stat(absPath);
  const hit = cache.get(absPath);
  if (hit && hit.mtimeMs === stat.mtimeMs && hit.size === stat.size) return hit.parsed;
  const text = (await fs.readFile(absPath)).toString('utf8');
  const tree = await parseText(text, grammar);
  const parsed = { grammar, text, tree };
  if (hit) hit.parsed.tree.delete();
  cache.delete(absPath);
  cache.set(absPath, { mtimeMs: stat.mtimeMs, size: stat.size, parsed });
  if (cache.size > CACHE_MAX) {
    const [oldKey, old] = cache.entries().next().value;
    old.parsed.tree.delete();
    cache.delete(oldKey);
  }
  return parsed;
}
