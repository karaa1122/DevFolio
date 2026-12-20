import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dropInventedNumbers, firstParagraph, keepKnownTerms } from './ground';

test('keeps numbers from the source and drops sentences with invented ones', () => {
  const source = 'Parses 1,200 files per second. Needs Node 20.';
  assert.equal(
    dropInventedNumbers('Parses 1200 files per second. Used by 50,000 teams. Runs on Node 20.', source),
    'Parses 1200 files per second. Runs on Node 20.',
  );
  assert.equal(dropInventedNumbers('It cut costs by 40%.', source), '');
  assert.equal(dropInventedNumbers('It streams results.', source), 'It streams results.');
});

test('keeps only technologies the source names', () => {
  const source = 'package.json: next, postgres\nLanguages: TypeScript, C++';
  assert.deepEqual(keepKnownTerms(['TypeScript', 'Kubernetes', 'C++', 'Postgres', 'C++'], source), [
    'TypeScript',
    'C++',
    'Postgres',
  ]);
});

test('finds the first real sentence of a README', () => {
  const readme =
    '<h1 align="center">Tool</h1>\n\n[![ci](https://x/y.svg)](https://x)\n\n# Tool\n\n```sh\nnpm install tool-with-a-long-name-here\n```\n\nA **small** tool that turns [logs](https://x) into readable timelines.\n\n## Install';
  assert.equal(firstParagraph(readme), 'A small tool that turns logs into readable timelines.');
  assert.equal(firstParagraph('# Only a title'), '');
  assert.ok(firstParagraph('word '.repeat(200)).length <= 281);
});
