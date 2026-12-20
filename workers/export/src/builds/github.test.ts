import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cleanHomepage, fetchNestedManifests, stripEmoji, type Profile, type Repo } from './github';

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

/** Answers like GitHub does, from a map of paths to file contents. */
function fakeGithub(files: Record<string, string>) {
  const asked: string[] = [];
  const entries = (dir: string, depth: number): { name: string; object?: unknown }[] => {
    const below = Object.keys(files).filter((f) => f.startsWith(`${dir}/`)).map((f) => f.slice(dir.length + 1).split('/')[0]);
    return [...new Set(below)].map((name) => ({ name, object: depth ? { entries: entries(`${dir}/${name}`, depth - 1) } : {} }));
  };
  const answer = async (_url: unknown, init?: RequestInit) => {
    const { query } = JSON.parse(String(init?.body)) as { query: string };
    const repository: Record<string, unknown> = {};
    for (const [, alias, path] of query.matchAll(/(\w+): object\(expression: "HEAD:([^"]+)"\)/g)) {
      asked.push(path);
      repository[alias] = path in files ? { text: files[path] } : { entries: entries(path, 1) };
    }
    return Response.json({ data: { r0: repository } });
  };
  return { asked, answer };
}

const profile = { login: 'ada' } as Profile;
const splitRepo = (folders: string[], over: Partial<Repo> = {}) =>
  ({ name: 'shop', myCommits: 4, folders, manifests: { 'package.json': '{}' }, ...over }) as Repo;

test('finds the manifests of a split repo and leaves out samples and tests', async (t) => {
  process.env.GITHUB_TOKEN = 'test';
  const files = {
    'frontend/package.json': '{"a":1}',
    'apps/api/Dockerfile': 'FROM scratch',
    'apps/api/src/package.json': 'too deep',
    'packages/examples/package.json': 'a sample',
    'examples/package.json': 'a sample',
    'frontend/index.html': 'not a manifest',
  };
  const github = fakeGithub(files);
  t.mock.method(globalThis, 'fetch', github.answer);
  const repo = splitRepo(['.github', 'apps', 'examples', 'frontend', 'packages', 'tests']);

  assert.equal(await fetchNestedManifests(profile, [repo]), true);
  assert.deepEqual(repo.manifests, {
    'package.json': '{}',
    'frontend/package.json': files['frontend/package.json'],
    'apps/api/Dockerfile': files['apps/api/Dockerfile'],
  });
});

test('asks GitHub nothing about repos that cannot hold a nested project', async (t) => {
  process.env.GITHUB_TOKEN = 'test';
  const github = fakeGithub({});
  t.mock.method(globalThis, 'fetch', github.answer);
  const repos = [splitRepo(['.github', 'src', 'test']), splitRepo([]), splitRepo(['apps'], { myCommits: 0 })];

  assert.equal(await fetchNestedManifests(profile, repos), true);
  assert.deepEqual(github.asked, []);
});
