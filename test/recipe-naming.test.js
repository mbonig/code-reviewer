import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultName, sanitizeName, suggestName, isValidName, CODENAMES, MAX_NAME } from '../public/recipe-naming.js';

test('default name: earliest symbol-search symbol wins over earlier file windows', () => {
  const m = [
    { id: 2, path: 'src/a.ts', origin: 'file' },
    { id: 5, path: 'src/b.ts', origin: 'symbol-search', symbol: 'listPlayers' },
    { id: 4, path: 'src/c.ts', origin: 'symbol-search', symbol: 'toPlayerDto' },
  ];
  assert.equal(defaultName(m), 'toPlayerDto');
});

test('default name: falls back to the earliest window path, sanitized', () => {
  const m = [{ id: 9, path: 'x.ts' }, { id: 3, path: 'src/handlers/index.ts', origin: 'file' }];
  assert.equal(defaultName(m), 'src_handlers_index.ts');
});

test('sanitizeName always yields a valid name', () => {
  for (const t of ['a/b c', '../..', '...', '', '日本語', 'x'.repeat(300), '.hidden', 'a  b']) assert.ok(isValidName(sanitizeName(t)), t);
  assert.equal(sanitizeName('x'.repeat(300)).length, MAX_NAME);
  assert.equal(sanitizeName('a/b'), 'a_b');
});

test('isValidName', () => {
  for (const n of ['', '.a', 'a/b', 'a b', '..']) assert.equal(isValidName(n), false, n);
  assert.equal(isValidName('ok-1.2_x'), true);
});

test('suggestName: free name unchanged; collisions get the first unused codename', () => {
  assert.equal(suggestName('auth', []), 'auth');
  assert.equal(suggestName('auth', ['auth']), 'auth-Warty');
  assert.equal(suggestName('auth', ['AUTH', 'auth-warty']), 'auth-Hoary');
});

test('suggestName: numbers when all codenames are used and stays within the length limit', () => {
  const used = ['auth', ...CODENAMES.map((w) => `auth-${w}`)];
  assert.equal(suggestName('auth', used), 'auth-Noble2');
  const long = 'y'.repeat(MAX_NAME);
  const s = suggestName(long, [long]);
  assert.ok(isValidName(s) && s.endsWith('-Warty'));
});
