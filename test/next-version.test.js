import test from 'node:test';
import assert from 'node:assert/strict';
import { nextVersion } from '../scripts/next-version.js';

test('equal to registry: bumps patch', () => assert.equal(nextVersion('0.1.0', '0.1.0'), '0.1.1'));
test('behind registry: bumps registry patch', () => assert.equal(nextVersion('0.1.0', '0.1.9'), '0.1.10'));
test('ahead of registry: uses package version', () => assert.equal(nextVersion('0.2.0', '0.1.5'), '0.2.0'));
test('never published: uses package version', () => assert.equal(nextVersion('0.1.0', ''), '0.1.0'));
