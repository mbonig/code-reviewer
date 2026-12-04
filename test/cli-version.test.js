import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const bin = new URL('../bin/code-reviewer.js', import.meta.url).pathname;
const { version } = JSON.parse(fs.readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const run = (...a) => execFileSync(process.execPath, [bin, ...a], { encoding: 'utf8' });

test('--version prints the package version', () => {
  assert.equal(run('--version'), `${version}\n`);
});

test('-v prints the package version', () => {
  assert.equal(run('-v'), `${version}\n`);
});

test('--version wins over other arguments', () => {
  assert.equal(run('/nonexistent', '--version'), `${version}\n`);
});
