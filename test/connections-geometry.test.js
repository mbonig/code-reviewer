import test from 'node:test';
import assert from 'node:assert/strict';
import { clampY, anchorSide, linkEndpoints, linkPath } from '../public/connections-geometry.js';

const view = (left, top = 100) => ({ left, top, w: 300, h: 200, scrollLeft: 0, scrollTop: 0 });
const end = (v, y = 50) => ({ x0: 10, x1: 60, y, view: v });

test('clampY clamps to the edges', () => {
  assert.equal(clampY(-5, 0, 10), 0);
  assert.equal(clampY(50, 0, 10), 10);
  assert.equal(clampY(5, 0, 10), 5);
});

test('anchorSide: destination right of source', () => {
  assert.deepEqual(anchorSide(100, 500), { src: 'right', dst: 'left' });
  assert.deepEqual(anchorSide(500, 100), { src: 'left', dst: 'right' });
});

test('destination on the right: symbol end -> declaration start', () => {
  const e = linkEndpoints(end(view(0)), end(view(400)));
  assert.equal(e.x1, 60);
  assert.equal(e.x2, 410);
  assert.equal(e.y1, 150);
  assert.equal(e.dir1, 1);
  assert.equal(e.dir2, -1);
});

test('destination on the left flips sides so the line never crosses the symbols', () => {
  const e = linkEndpoints(end(view(400)), end(view(0)));
  assert.equal(e.x1, 410); // symbol start
  assert.equal(e.x2, 60); // declaration end
  assert.equal(e.dir1, -1);
  assert.equal(e.dir2, 1);
});

test('scrolled out of view: Y clamps to the body edges', () => {
  const src = end(view(0), -500); // far above the visible body
  const dst = end(view(400), 5000); // far below
  const e = linkEndpoints(src, dst);
  assert.equal(e.y1, 100);
  assert.equal(e.y2, 300);
});

test('scroll offsets move the anchor', () => {
  const v = { ...view(0), scrollTop: 30 };
  assert.equal(linkEndpoints(end(v), end(view(400))).y1, 120);
});

test('linkPath is a cubic Bézier starting and ending at the endpoints', () => {
  const d = linkPath({ x1: 0, y1: 0, x2: 200, y2: 100, dir1: 1, dir2: -1 });
  assert.ok(d.startsWith('M0 0H0C'));
  assert.ok(d.endsWith('H200'));
});

test('endpoints report the window border each end exits through', () => {
  const r = linkEndpoints(end(view(0)), end(view(400)));
  assert.equal(r.bx1, 300); // source window right border
  assert.equal(r.bx2, 400); // destination window left border
  const l = linkEndpoints(end(view(400)), end(view(0)));
  assert.equal(l.bx1, 400);
  assert.equal(l.bx2, 300);
});

test('linkPath runs horizontally to the borders and curves only between them', () => {
  const d = linkPath({ x1: 60, y1: 150, x2: 410, y2: 250, dir1: 1, dir2: -1, bx1: 300, bx2: 400 });
  assert.ok(d.startsWith('M60 150H300C'));
  assert.ok(d.includes('400 250H410'));
});
