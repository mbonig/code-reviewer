import test from 'node:test';
import assert from 'node:assert/strict';
import { clampGeometry } from '../public/geometry.js';

test('keeps in-bounds geometry unchanged', () => {
  const g = { x: 10, y: 20, width: 300, height: 200 };
  assert.deepEqual(clampGeometry(g, 1000, 800, 200, 120), g);
});

test('pulls windows beyond the canvas edge back inside', () => {
  assert.deepEqual(clampGeometry({ x: 900, y: 790, width: 300, height: 200 }, 1000, 800, 200, 120), { x: 700, y: 600, width: 300, height: 200 });
  assert.deepEqual(clampGeometry({ x: -50, y: -5, width: 300, height: 200 }, 1000, 800, 200, 120), { x: 0, y: 0, width: 300, height: 200 });
});

test('shrinks oversized windows but respects the minimum size', () => {
  assert.deepEqual(clampGeometry({ x: 0, y: 0, width: 5000, height: 5000 }, 1000, 800, 200, 120), { x: 0, y: 0, width: 1000, height: 800 });
  assert.deepEqual(clampGeometry({ x: 0, y: 0, width: 10, height: 10 }, 1000, 800, 200, 120), { x: 0, y: 0, width: 200, height: 120 });
});
