import test from 'node:test';
import assert from 'node:assert/strict';
import { lineNumbers } from '../public/line-numbers.js';

test('one number per line', () => {
  assert.equal(lineNumbers('a\nb\nc'), '1\n2\n3');
});

test('a trailing newline does not add a line', () => {
  assert.equal(lineNumbers('a\nb\n'), '1\n2');
});

test('blank lines are numbered', () => {
  assert.equal(lineNumbers('a\n\n\nb'), '1\n2\n3\n4');
});

test('an empty file has no numbers', () => {
  assert.equal(lineNumbers(''), '');
});

test('a single line without a newline is line 1', () => {
  assert.equal(lineNumbers('x'), '1');
});
