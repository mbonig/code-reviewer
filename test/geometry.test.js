import test from 'node:test';
import assert from 'node:assert/strict';
import { clampGeometry } from '../public/geometry.js';

test('keeps geometry unchanged', () => {
  const g = { x: 10, y: 20, width: 300, height: 200 };
  assert.deepEqual(clampGeometry(g, 200, 120), g);
});

test('does not pull windows into the visible canvas', () => {
  assert.deepEqual(clampGeometry({ x: -800, y: 3000, width: 300, height: 200 }, 200, 120), { x: -800, y: 3000, width: 300, height: 200 });
});

test('respects the minimum size', () => {
  assert.deepEqual(clampGeometry({ x: 0, y: 0, width: 10, height: 10 }, 200, 120), { x: 0, y: 0, width: 200, height: 120 });
});
