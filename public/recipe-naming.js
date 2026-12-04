// Pure naming rules for recipes. Names are project-unique and valid filenames ([A-Za-z0-9._-], no leading dot, <= 100).
export const MAX_NAME = 100;
const VALID = /^[A-Za-z0-9_-][A-Za-z0-9._-]{0,99}$/;

export const CODENAMES = [
  'Warty', 'Hoary', 'Breezy', 'Dapper', 'Edgy', 'Feisty', 'Gutsy', 'Hardy', 'Intrepid', 'Jaunty', 'Karmic', 'Lucid', 'Maverick',
  'Natty', 'Oneiric', 'Precise', 'Quantal', 'Raring', 'Saucy', 'Trusty', 'Utopic', 'Vivid', 'Wily', 'Xenial', 'Yakkety', 'Zesty',
  'Artful', 'Bionic', 'Cosmic', 'Disco', 'Eoan', 'Focal', 'Groovy', 'Hirsute', 'Impish', 'Jammy', 'Kinetic', 'Lunar', 'Mantic', 'Noble',
];

export const isValidName = (name) => typeof name === 'string' && VALID.test(name);

// Turns arbitrary text (a symbol or a path) into a valid recipe name.
export function sanitizeName(text) {
  let s = String(text ?? '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/_{2,}/g, '_').replace(/^[._]+/, '').slice(0, MAX_NAME);
  s = s.replace(/_+$/, '');
  return s || 'recipe';
}

// members: [{ id, path, origin, symbol }]. Earliest (lowest id) symbol-search window's symbol, else earliest window's path.
export function defaultName(members) {
  const byId = [...members].sort((a, b) => a.id - b.id);
  const sym = byId.find((m) => m.origin === 'symbol-search' && m.symbol);
  if (sym) return sanitizeName(sym.symbol);
  return sanitizeName(byId[0]?.path);
}

const taken = (name, existing) => existing.some((n) => n.toLowerCase() === name.toLowerCase());
export const isTaken = taken;

// `name` itself when free, else `name-Word` with the first unused codename (then numbered, e.g. `name-Noble2`).
export function suggestName(name, existing) {
  if (!taken(name, existing)) return name;
  const fit = (suffix) => name.slice(0, MAX_NAME - suffix.length - 1) + '-' + suffix;
  for (const word of CODENAMES) if (!taken(fit(word), existing)) return fit(word);
  for (let n = 2; ; n++) {
    const candidate = fit(CODENAMES[CODENAMES.length - 1] + n);
    if (!taken(candidate, existing)) return candidate;
  }
}
