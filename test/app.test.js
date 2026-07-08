'use strict';

const test = require('node:test');
const assert = require('node:assert');

const {
  buildRedirectUrl,
  normalizeUrl,
  loadConfig,
  STORAGE_KEY,
} = require('../app.js');

test('STORAGE_KEY is the spec value', () => {
  assert.strictEqual(STORAGE_KEY, 'tesla-theatre-config');
});

test('buildRedirectUrl wraps and encodes the target URL', () => {
  assert.strictEqual(
    buildRedirectUrl('https://www.primevideo.com'),
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fwww.primevideo.com'
  );
});

test('buildRedirectUrl encodes query strings in the target', () => {
  assert.strictEqual(
    buildRedirectUrl('https://example.com/watch?a=1&b=2'),
    'https://www.youtube.com/redirect?q=https%3A%2F%2Fexample.com%2Fwatch%3Fa%3D1%26b%3D2'
  );
});

test('normalizeUrl prepends https:// when scheme is missing', () => {
  assert.strictEqual(normalizeUrl('dropout.tv'), 'https://dropout.tv/');
});

test('normalizeUrl keeps an explicit http scheme', () => {
  assert.strictEqual(normalizeUrl('http://example.com/path'), 'http://example.com/path');
});

test('normalizeUrl trims whitespace', () => {
  assert.strictEqual(normalizeUrl('  https://example.com  '), 'https://example.com/');
});

test('normalizeUrl rejects empty and whitespace-only input', () => {
  assert.strictEqual(normalizeUrl(''), null);
  assert.strictEqual(normalizeUrl('   '), null);
});

test('normalizeUrl rejects unparseable input', () => {
  assert.strictEqual(normalizeUrl('not a url'), null);
});

test('normalizeUrl rejects hostnames without a dot', () => {
  assert.strictEqual(normalizeUrl('localhost'), null);
});

test('loadConfig returns defaults for null input', () => {
  assert.deepStrictEqual(loadConfig(null), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig returns defaults for corrupt JSON', () => {
  assert.deepStrictEqual(loadConfig('{oops'), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig returns defaults for non-object JSON', () => {
  assert.deepStrictEqual(loadConfig('"hello"'), { hiddenPresetIds: [], customServices: [] });
});

test('loadConfig passes through a valid config', () => {
  const stored = JSON.stringify({
    hiddenPresetIds: ['peacock'],
    customServices: [{ id: 'c-1', name: 'Dropout', url: 'https://dropout.tv/', color: '#FFB400' }],
  });
  assert.deepStrictEqual(loadConfig(stored), {
    hiddenPresetIds: ['peacock'],
    customServices: [{ id: 'c-1', name: 'Dropout', url: 'https://dropout.tv/', color: '#FFB400' }],
  });
});

test('loadConfig repairs wrong-typed fields individually', () => {
  const stored = JSON.stringify({ hiddenPresetIds: 'nope', customServices: [{ id: 'c-1' }] });
  assert.deepStrictEqual(loadConfig(stored), {
    hiddenPresetIds: [],
    customServices: [{ id: 'c-1' }],
  });
});
