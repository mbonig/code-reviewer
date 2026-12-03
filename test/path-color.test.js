import test from 'node:test';
import assert from 'node:assert/strict';
import { pathColor } from '../public/path-color.js';

test('pathColor is deterministic', () => {
  assert.equal(pathColor('src/a.js'), pathColor('src/a.js'));
});

test('pathColor differs for different paths', () => {
  assert.notEqual(pathColor('src/a.js'), pathColor('src/b.js'));
  assert.notEqual(pathColor('a/index.js'), pathColor('b/index.js'));
});
