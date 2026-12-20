import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PortfolioSchema, timeAgo, verifiedSkills } from '@devfolio/shared';
import type { Repo } from './github';
import { worthReading } from './rank';
import { computeEvidence, detectLanguages, detectTools } from './skills';

const NOW = new Date('2026-12-20T12:00:00Z');
const daysAgo = (n: number) => new Date(NOW.getTime() - n * 86_400_000).toISOString();

const repo = (name: string, over: Partial<Repo> = {}): Repo => ({
  name, description: '', url: `https://github.com/ada/${name}`, homepage: null, stars: 0, isFork: false, isArchived: false,
  isTemplate: false, pushedAt: daysAgo(10), createdAt: daysAgo(400), language: 'TypeScript',
  languages: [{ name: 'TypeScript', size: 1000 }], topics: [], myCommits: 10, myLastCommitAt: daysAgo(10), readme: '', files: [], folders: [], manifests: {}, ...over,
});
const tools = (file: string, text: string) => detectTools({ manifests: { [file]: text }, languages: [] }).sort();

test('commits, repos and last use add up from the repos that use the skill', () => {
  const evidence = computeEvidence('ada', [
    repo('engine', { myCommits: 900, myLastCommitAt: daysAgo(3), manifests: { 'package.json': '{"dependencies":{"react":"19"}}' } }),
    repo('notes', { myCommits: 340, myLastCommitAt: daysAgo(200) }),
    repo('tool', { myCommits: 5, languages: [{ name: 'Go', size: 10 }] }),
  ], NOW);
  const [typescript, react, go] = verifiedSkills(evidence);
  assert.deepEqual([typescript.name, typescript.commits, typescript.repos.map((r) => r.name)], ['TypeScript', 1240, ['engine', 'notes']]);
  assert.equal(timeAgo(typescript.lastUsedAt, NOW.getTime()), '3 days ago');
  assert.deepEqual([react.name, react.kind, react.commits, react.repos.length], ['React', 'tool', 900, 1]);
  assert.deepEqual([go.name, go.commits], ['Go', 5]);
  assert.equal(evidence.repos[0].name, 'engine', 'the latest work comes first');
  assert.deepEqual(verifiedSkills(evidence, ['TypeScript', 'Go']).map((s) => s.name), ['React']);
});

test('forks, repos without own commits and the profile page prove nothing', () => {
  const evidence = computeEvidence('ada', [
    repo('fork', { isFork: true }), repo('untouched', { myCommits: 0, myLastCommitAt: null }), repo('Ada'),
  ], NOW);
  assert.deepEqual([evidence.repos, evidence.skills], [[], []]);
});

test('traces of a language and build files are not skills', () => {
  const languages = [{ name: 'Python', size: 900 }, { name: 'C', size: 80 }, { name: 'Shell', size: 20 }, { name: 'Makefile', size: 5000 }, { name: 'Markdown', size: 5000 }];
  assert.deepEqual(detectLanguages({ languages }), ['Python', 'C']);
  assert.deepEqual(detectLanguages({ languages: [] }), []);
});

test('reads dependencies from every supported manifest', () => {
  assert.deepEqual(tools('package.json', '{"dependencies":{"next":"1","react":"1"},"devDependencies":{"vitest":"1"}}'), ['Next.js', 'React', 'Vitest']);
  assert.deepEqual(tools('requirements.txt', '# web\nDjango>=4\nscikit_learn==1.2\n-r other.txt\n'), ['Django', 'scikit-learn']);
  assert.deepEqual(tools('pyproject.toml', '[project]\ndependencies = ["fastapi[all]>=0.1", "numpy"]\n'), ['FastAPI', 'NumPy']);
  assert.deepEqual(tools('pyproject.toml', '[tool.poetry.dependencies]\nflask = "^3"\n'), ['Flask']);
  assert.deepEqual(tools('go.mod', 'module x.dev/y\n\nrequire (\n\tgithub.com/labstack/echo/v4 v4.1.0\n\tgorm.io/gorm v1.2.0 // indirect\n)\n'), ['Echo', 'GORM']);
  assert.deepEqual(tools('Cargo.toml', '[dependencies]\ntokio = { version = "1" }\n\n[dependencies.axum]\nversion = "0.7"\n'), ['Axum', 'Tokio']);
  assert.deepEqual(tools('Gemfile', "gem 'rails', '~> 7'\n  gem \"sidekiq\"\n# gem 'sinatra'\n"), ['Ruby on Rails', 'Sidekiq']);
  assert.deepEqual(tools('composer.json', '{"require":{"php":"8","laravel/framework":"11"}}'), ['Laravel']);
  assert.deepEqual(tools('pom.xml', '<artifactId>spring-boot-starter-web</artifactId>'), ['Spring Boot']);
  assert.deepEqual(tools('build.gradle', "plugins { id 'com.android.application' }\nimplementation 'io.ktor:ktor-server:2'"), ['Android', 'Ktor']);
  assert.deepEqual(tools('pubspec.yaml', 'dependencies:\n  flutter:\n    sdk: flutter\n'), ['Flutter']);
  assert.deepEqual(tools('Dockerfile', 'FROM scratch'), ['Docker']);
});

test('reads the parts of a split repo like its root folder', () => {
  const manifests = {
    'package.json': '{"private":true,"devDependencies":{"vitest":"3"}}',
    'frontend/package.json': '{"dependencies":{"react":"19"}}',
    'services/match/requirements.txt': 'fastapi\n',
    'apps/api/Dockerfile': 'FROM scratch',
  };
  assert.deepEqual(detectTools({ manifests, languages: [] }).sort(), ['Docker', 'FastAPI', 'React', 'Vitest']);
});

test('a published package does not claim the frameworks it is only tested against', () => {
  const pkg = { exports: './index.js', devDependencies: { svelte: '5', '@angular/core': '19', vitest: '3' }, peerDependencies: { react: '19' } };
  assert.deepEqual(tools('package.json', JSON.stringify(pkg)), ['React', 'Vitest']);
  assert.deepEqual(tools('package.json', JSON.stringify({ ...pkg, private: true })), ['Angular', 'React', 'Svelte', 'Vitest']);
});

test('a mention is not a dependency, and broken or hostile files are skipped', () => {
  assert.deepEqual(tools('package.json', '{"name":"react","description":"like vue","keywords":["svelte"]}'), []);
  assert.deepEqual(tools('package.json', '{{ template }}'), []);
  assert.deepEqual(tools('package.json', 'null'), []);
  assert.deepEqual(tools('package.json', '{"dependencies":{"constructor":"1","__proto__":"1","toString":"1"}}'), []);
});

test('evidence fits the portfolio document', () => {
  const github = computeEvidence('ada', [repo('engine')], NOW);
  const id = '00000000-0000-4000-8000-000000000000';
  assert.deepEqual(PortfolioSchema.parse({ id, userId: id, slug: 'ada', layout: {}, github }).github, github);
});

test('the newest work is always read, even when stars outrank it', () => {
  const famous = Array.from({ length: 60 }, (_, i) => repo(`famous-${i}`, { stars: 5000 + i, pushedAt: daysAgo(900) }));
  const read = worthReading([...famous, repo('today', { pushedAt: daysAgo(0) }), repo('fork', { isFork: true, pushedAt: daysAgo(0) })]);
  assert.equal(read.length, 40);
  assert.ok(read.some((r) => r.name === 'today'));
  assert.ok(!read.some((r) => r.isFork));
});

test('relative times read naturally at the edges', () => {
  const ago = (ms: number) => timeAgo(new Date(NOW.getTime() - ms).toISOString(), NOW.getTime());
  const day = 86_400_000;
  assert.deepEqual(
    [-5000, 0, 59 * 60_000, 60 * 60_000, day, 13 * day, 14 * day, 70 * day, 400 * day, 800 * day].map(ago),
    ['1 minute ago', '1 minute ago', '59 minutes ago', '1 hour ago', '1 day ago', '13 days ago', '2 weeks ago', '2 months ago', '13 months ago', '2 years ago'],
  );
});
