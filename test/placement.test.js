import test from 'node:test';
import assert from 'node:assert/strict';
import { computeLeft, computeTop, computeSize, GAP, MAX_WIDTH } from '../public/placement.js';

test('gap is 25px to the right of the source window', () => {
  assert.equal(GAP, 25);
  assert.equal(computeLeft(600), 625);
});

test('top aligns the first declaration line with the symbol, clamped to the canvas', () => {
  assert.equal(computeTop(300, 20), 280);
  assert.equal(computeTop(10, 20), -10);
});

const base = { chromeWidth: 30, chromeHeight: 60, scrollbar: 15, maxHeight: 800 };

test('short declaration fits without scrollbars', () => {
  const s = computeSize({ ...base, contentWidth: 200, contentHeight: 57 });
  assert.deepEqual(s, { width: 230, height: 117, hScroll: false, vScroll: false });
});

test('wide declaration is capped at 600 and gains horizontal scrollbar height', () => {
  const s = computeSize({ ...base, contentWidth: 1200, contentHeight: 57 });
  assert.equal(s.width, MAX_WIDTH);
  assert.equal(s.height, 117 + 15);
  assert.ok(s.hScroll && !s.vScroll);
});

test('tall declaration is capped in height and gains vertical scrollbar width', () => {
  const s = computeSize({ ...base, contentWidth: 200, contentHeight: 5000 });
  assert.equal(s.height, 800);
  assert.equal(s.width, 245);
  assert.ok(s.vScroll && !s.hScroll);
});

test('rest of the file wider/taller: scrollbars are accounted for even though the declaration fits', () => {
  const s = computeSize({ ...base, contentWidth: 200, contentHeight: 57, moreX: true, moreY: true });
  assert.deepEqual(s, { width: 245, height: 132, hScroll: true, vScroll: true });
});

test('wide and tall: both scrollbars, capped both ways', () => {
  const s = computeSize({ ...base, contentWidth: 1200, contentHeight: 5000 });
  assert.deepEqual(s, { width: MAX_WIDTH, height: 800, hScroll: true, vScroll: true });
});

test('content that only just overflows because of the vertical scrollbar gets a horizontal one', () => {
  const s = computeSize({ ...base, contentWidth: 560, contentHeight: 5000 });
  assert.equal(s.width, MAX_WIDTH);
  assert.ok(s.hScroll && s.vScroll);
});

import { contextRange } from '../public/placement.js';

test('contextRange widens a one-line declaration to 5 above and 10 below', () => {
  assert.deepEqual(contextRange({ declStartLine: 50, declEndLine: 50, symLine: 50, totalLines: 200 }), { startLine: 45, endLine: 60 });
});

test('contextRange keeps a long declaration whole, with 5 lines above it', () => {
  assert.deepEqual(contextRange({ declStartLine: 50, declEndLine: 89, symLine: 50, totalLines: 200 }), { startLine: 45, endLine: 89 });
});

test('contextRange clamps to the file', () => {
  assert.deepEqual(contextRange({ declStartLine: 2, declEndLine: 2, symLine: 2, totalLines: 200 }), { startLine: 1, endLine: 12 });
  assert.deepEqual(contextRange({ declStartLine: 198, declEndLine: 198, symLine: 198, totalLines: 200 }), { startLine: 193, endLine: 200 });
  assert.deepEqual(contextRange({ declStartLine: 1, declEndLine: 1, symLine: 1, totalLines: 3 }), { startLine: 1, endLine: 3 });
});
