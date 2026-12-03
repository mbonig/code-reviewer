import test from 'node:test';
import assert from 'node:assert/strict';
import { computePlacement, GAP } from '../public/placement.js';

const base = { srcRight: 600, srcTop: 100, bodyOffset: 40, maxScroll: 2000 };
// Page y of the declaration after placement: window top + body offset + declaration offset - scroll
const declY = (p, input) => p.top + input.bodyOffset + input.declTop - p.scrollTop;

test('gap is 25px to the right of the source window', () => {
  assert.equal(GAP, 25);
  assert.equal(computePlacement({ ...base, symTop: 300, declTop: 100 }).left, 625);
});

test('declaration deep in the file: same top as source window, scrolled to align', () => {
  const input = { ...base, symTop: 300, declTop: 1800 };
  const p = computePlacement(input);
  assert.equal(p.top, 100);
  assert.equal(declY(p, input), 300);
  assert.ok(p.scrollTop > 0);
});

test('declaration near the file start: window moves down, no scroll', () => {
  const input = { ...base, symTop: 400, declTop: 10 };
  const p = computePlacement(input);
  assert.equal(p.scrollTop, 0);
  assert.equal(p.top, 350);
  assert.equal(declY(p, input), 400);
});

test('declaration near the file end: body gets extra space so it can scroll far enough', () => {
  const input = { ...base, symTop: 300, declTop: 2300, maxScroll: 2000 };
  const p = computePlacement(input);
  assert.equal(p.top, 100);
  assert.equal(p.extraBottom, p.scrollTop - 2000);
  assert.ok(p.extraBottom > 0);
  assert.equal(declY(p, input), 300);
});

test('no extra space when the file is long enough', () => {
  assert.equal(computePlacement({ ...base, symTop: 300, declTop: 1000 }).extraBottom, 0);
});

test('alignment holds across a range of positions when feasible', () => {
  for (const symTop of [60, 150, 300, 500, 700]) {
    for (const declTop of [0, 5, 100, 900, 1990, 2400]) {
      const input = { ...base, symTop, declTop };
      const p = computePlacement(input);
      assert.equal(declY(p, input), symTop, `sym ${symTop} decl ${declTop}`);
      assert.ok(p.scrollTop <= base.maxScroll + p.extraBottom && p.scrollTop >= 0);
    }
  }
});
