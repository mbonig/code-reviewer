import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeRect, resizeCorner, moveRect, contains, membersIn, relativeTo } from '../public/recipe-geometry.js';

const r = { left: 10, top: 10, right: 110, bottom: 60 };

test('normalizeRect orders corners', () => {
  assert.deepEqual(normalizeRect(50, 40, 10, 5), { left: 10, top: 5, right: 50, bottom: 40 });
});

test('resizeCorner keeps the opposite corner and flips when dragged past it', () => {
  assert.deepEqual(resizeCorner(r, 'se', 200, 100), { left: 10, top: 10, right: 200, bottom: 100 });
  assert.deepEqual(resizeCorner(r, 'nw', 0, 0), { left: 0, top: 0, right: 110, bottom: 60 });
  assert.deepEqual(resizeCorner(r, 'ne', 0, 100), { left: 0, top: 60, right: 10, bottom: 100 });
  assert.deepEqual(resizeCorner(r, 'sw', 150, 0), { left: 110, top: 0, right: 150, bottom: 10 });
});

test('moveRect translates', () => {
  assert.deepEqual(moveRect(r, 5, -5), { left: 15, top: 5, right: 115, bottom: 55 });
});

test('contains / membersIn require full containment', () => {
  const inside = { left: 20, top: 20, right: 50, bottom: 50, id: 1 };
  const partial = { left: 100, top: 20, right: 150, bottom: 50, id: 2 };
  const edge = { ...r, id: 3 };
  assert.equal(contains(r, inside), true);
  assert.equal(contains(r, partial), false);
  assert.deepEqual(membersIn(r, [inside, partial, edge]).map((i) => i.id), [1, 3]);
});

test('relativeTo is offset from the top-left', () => {
  assert.deepEqual(relativeTo({ left: 100, top: 50, right: 300, bottom: 200 }, 130, 80), { x: 30, y: 30 });
});
