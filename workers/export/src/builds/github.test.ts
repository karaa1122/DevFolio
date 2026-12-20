import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHomepage, stripEmoji } from './github';

test('keeps a project site and adds a missing scheme', () => {
  assert.equal(cleanHomepage('thing.dev/docs'), 'https://thing.dev/docs');
  assert.equal(cleanHomepage('http://thing.github.io'), 'http://thing.github.io/');
});

test('rejects listings, other schemes and junk', () => {
  for (const value of [
    null, '', '  ', 'https://github.com/a/b', 'https://www.npmjs.com/package/x', 'javascript:alert(1)',
    'file:///etc/passwd', 'localhost', 'https://marketplace.visualstudio.com/items?itemName=a.b',
  ]) {
    assert.equal(cleanHomepage(value), null, String(value));
  }
});

test('strips emoji and shortcodes but keeps ordinary text', () => {
  assert.equal(stripEmoji(':zap: Delightful  packages 🌈'), 'Delightful packages');
  assert.equal(stripEmoji('⌨️ Keyboard 👩‍💻 tools 🇫🇷'), 'Keyboard tools');
  assert.equal(stripEmoji('C++ at 10:30:45, 100% #1 日本語'), 'C++ at 10:30:45, 100% #1 日本語');
});
