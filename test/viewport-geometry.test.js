import test from 'node:test';
import assert from 'node:assert/strict';
import { clampZoom, zoomAt, zoomTo, panBy, fitView, centerView, screenToWorld, sanitizeView } from '../public/viewport-geometry.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} != ${b}`);

test('zoomAt keeps the world point under the cursor fixed', () => {
  const v = { x: 30, y: -20, scale: 1 };
  const before = screenToWorld(v, 200, 150);
  const z = zoomAt(v, 2, 200, 150);
  assert.equal(z.scale, 2);
  const after = screenToWorld(z, 200, 150);
  close(after.x, before.x);
  close(after.y, before.y);
});

test('zoom is clamped to 0.1–4', () => {
  assert.equal(zoomAt({ x: 0, y: 0, scale: 3.9 }, 10, 0, 0).scale, 4);
  assert.equal(zoomAt({ x: 0, y: 0, scale: 0.11 }, 0.01, 0, 0).scale, 0.1);
  assert.equal(clampZoom(NaN), 1);
  assert.equal(zoomTo({ x: 0, y: 0, scale: 2 }, 1, 0, 0).scale, 1);
});

test('panBy shifts the offset only', () => {
  assert.deepEqual(panBy({ x: 1, y: 2, scale: 2 }, 10, -5), { x: 11, y: -3, scale: 2 });
});

test('fitView shows all bounds, capped at 100%', () => {
  const v = fitView({ left: 0, top: 0, right: 2000, bottom: 1000 }, 1000, 800, 0);
  close(v.scale, 0.5);
  close(v.x, 0);
  close(v.y, 150); // 1000*0.5 tall, centered in 800
  const small = fitView({ left: 100, top: 100, right: 300, bottom: 200 }, 1000, 800);
  assert.equal(small.scale, 1);
  close(small.x, 500 - 200);
  close(small.y, 400 - 150);
});

test('fitView with padding and tiny zoom floor', () => {
  const v = fitView({ left: 0, top: 0, right: 1e6, bottom: 10 }, 1000, 800);
  assert.equal(v.scale, 0.1);
});

test('fit and center with nothing reset the view', () => {
  assert.deepEqual(fitView(null, 100, 100), { x: 0, y: 0, scale: 1 });
  assert.deepEqual(centerView(null, { x: 5, y: 5, scale: 2 }, 100, 100), { x: 0, y: 0, scale: 1 });
});

test('centerView keeps scale and centers the bounds', () => {
  const v = centerView({ left: 0, top: 0, right: 200, bottom: 100 }, { x: 9, y: 9, scale: 2 }, 1000, 600);
  assert.equal(v.scale, 2);
  close(v.x + 100 * 2, 500);
  close(v.y + 50 * 2, 300);
});

test('sanitizeView validates and clamps', () => {
  assert.equal(sanitizeView({ x: 0, y: 0, scale: 0 }), null);
  assert.equal(sanitizeView({ x: 'a', y: 0, scale: 1 }), null);
  assert.equal(sanitizeView(undefined), null);
  assert.equal(sanitizeView({ x: 1, y: 2, scale: 50 }).scale, 4);
});
