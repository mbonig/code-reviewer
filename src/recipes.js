import fs from 'node:fs/promises';
import path from 'node:path';
import { CONFIG_DIR, httpError, validateWorkspace } from './workspace.js';

export const RECIPES_DIR = 'recipes';
const NAME_RE = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/; // no leading dot, so never "." or ".."

export function isValidRecipeName(name) {
  return typeof name === 'string' && NAME_RE.test(name);
}

function isInside(parent, child) {
  const rel = path.relative(parent, child);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
}

// Resolves the recipes directory, optionally creating it; returns null when it does not exist (and !create).
async function recipesDir(root, create) {
  const realRoot = await fs.realpath(root);
  const config = path.join(realRoot, CONFIG_DIR);
  const dir = path.join(config, RECIPES_DIR);
  if (create) await fs.mkdir(dir, { recursive: true });
  let real;
  try {
    real = await fs.realpath(dir);
  } catch {
    return null;
  }
  if (!isInside(realRoot, real)) throw httpError(403, 'Config directory outside root');
  return real;
}

export async function listRecipes(root) {
  const dir = await recipesDir(root, false);
  if (!dir) return [];
  const names = (await fs.readdir(dir)).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).filter(isValidRecipeName);
  return names.sort();
}

// Returns an error message, or null when `doc` is a valid recipe body.
export function validateRecipe(doc) {
  if (!doc || typeof doc !== 'object' || Array.isArray(doc)) return 'Recipe must be an object';
  if (!Number.isFinite(doc.version)) return 'Missing version';
  // Reuse the window/link checks from the workspace schema.
  return validateWorkspace({ version: doc.version, windows: doc.windows, links: doc.links });
}

// Creates `<name>.json`; never overwrites. 400 for a bad name/body, 409 when the name is taken (case-insensitively).
export async function createRecipe(root, name, doc) {
  if (!isValidRecipeName(name)) throw httpError(400, 'Invalid recipe name');
  const err = validateRecipe(doc);
  if (err) throw httpError(400, err);
  if (doc.name !== undefined && doc.name !== name) throw httpError(400, 'Recipe name does not match');
  const dir = await recipesDir(root, true);
  if ((await listRecipes(root)).some((n) => n.toLowerCase() === name.toLowerCase())) throw httpError(409, 'Recipe name already used');
  const body = JSON.stringify({ ...doc, name }, null, 2) + '\n';
  try {
    await fs.writeFile(path.join(dir, `${name}.json`), body, { flag: 'wx' });
  } catch (e) {
    if (e.code === 'EEXIST') throw httpError(409, 'Recipe name already used');
    throw e;
  }
}
