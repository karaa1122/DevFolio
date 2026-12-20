import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Repo } from './github';
import { isTutorial, pickBest, readmeQuality, scoreRepo } from './rank';

const NOW = Date.parse('2026-12-20T00:00:00Z');
const daysAgo = (n: number) => new Date(NOW - n * 86_400_000).toISOString();

const repo = (over: Partial<Repo> = {}): Repo => ({
  name: 'thing',
  description: 'A thing',
  url: 'https://github.com/someone/thing',
  homepage: null,
  stars: 0,
  isFork: false,
  isArchived: false,
  isTemplate: false,
  pushedAt: daysAgo(30),
  createdAt: daysAgo(400),
  language: 'TypeScript',
  languages: [{ name: 'TypeScript', size: 1000 }],
  topics: [],
  myCommits: 20,
  myLastCommitAt: daysAgo(30),
  readme: '',
  files: [],
  folders: [],
  manifests: {},
  ...over,
});
const names = (repos: Repo[]) => repos.map((r) => r.name);

test('each signal raises the score on its own', () => {
  const base = scoreRepo(repo(), NOW);
  const better: Partial<Repo>[] = [
    { stars: 50 },
    { myLastCommitAt: daysAgo(1) },
    { myCommits: 300 },
    { readme: '# Thing\n\n## Install\n\n```sh\nnpm i\n```\n' + 'Explains it. '.repeat(100) },
    { homepage: 'https://thing.dev' },
  ];
  for (const signal of better) {
    assert.ok(scoreRepo(repo(signal), NOW) > base, JSON.stringify(signal).slice(0, 60));
  }
});

test('forks and the profile README repo are never picked', () => {
  const picks = pickBest(
    [repo({ name: 'fork', isFork: true, stars: 9000 }), repo({ name: 'Someone' }), repo({ name: 'mine' })],
    'someone',
    NOW,
  );
  assert.deepEqual(names(picks), ['mine']);
});

test('a tutorial clone loses to a modest original project', () => {
  const clone = repo({ name: 'netflix-clone', homepage: 'https://x.dev', stars: 5 });
  const original = repo({ name: 'invoice-parser' });
  assert.deepEqual(names(pickBest([clone, original], 'someone', NOW)), ['invoice-parser', 'netflix-clone']);
});

test('tutorial detection reads separators and leaves real names alone', () => {
  for (const name of ['react_todo_app', 'learn-rust', 'advent-of-code-2025', 'spotify-clone', 'flux-router-example']) {
    assert.ok(isTutorial({ name, description: '' }), name);
  }
  for (const name of ['cyclone', 'discourse', 'practical-cache', 'learned-index']) {
    assert.ok(!isTutorial({ name, description: '' }), name);
  }
});

test('an old project with many stars outranks a fresh empty one', () => {
  const classic = repo({ name: 'classic', stars: 4000, myLastCommitAt: daysAgo(1500), myCommits: 200 });
  const scratch = repo({ name: 'scratch', myLastCommitAt: daysAgo(1), myCommits: 2 });
  assert.equal(pickBest([scratch, classic], 'someone', NOW)[0].name, 'classic');
});

test('picks six strong repos, but stops at four when the rest are filler', () => {
  const strong = Array.from({ length: 8 }, (_, i) => repo({ name: `strong-${i}`, stars: 100 }));
  assert.equal(pickBest(strong, 'someone', NOW).length, 6);

  const weak = { myCommits: 1, myLastCommitAt: daysAgo(2000), pushedAt: daysAgo(2000), description: '' };
  const filler = Array.from({ length: 6 }, (_, i) => repo({ name: `weak-${i}`, ...weak }));
  assert.equal(pickBest([...strong.slice(0, 2), ...filler], 'someone', NOW).length, 4);
});

test('handles a profile with nothing to rank', () => {
  assert.deepEqual(pickBest([], 'someone', NOW), []);
  assert.equal(readmeQuality(''), 0);
});
