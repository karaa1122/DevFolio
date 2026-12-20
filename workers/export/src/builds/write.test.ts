import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Repo } from './github';
import { plainCaseStudy } from './write';

test('without Claude, a project still names what it is built with', () => {
  const { stack } = plainCaseStudy({
    description: 'A shop', readme: '',
    languages: [{ name: 'TypeScript', size: 900 }, { name: 'CSS', size: 80 }, { name: 'HTML', size: 70 }, { name: 'Dockerfile', size: 60 }],
    manifests: { 'web/package.json': '{"dependencies":{"next":"1","react":"1"}}', Dockerfile: 'FROM scratch' },
  } as unknown as Repo);
  assert.deepEqual([...stack].sort(), ['CSS', 'Docker', 'Next.js', 'React', 'TypeScript']);
  assert.equal(stack[0], 'TypeScript');
});

test('a stack names Vue once, though it is both a language and a package', () => {
  const { stack } = plainCaseStudy({
    description: 'A player', readme: '', languages: [{ name: 'Vue', size: 900 }],
    manifests: { 'package.json': '{"dependencies":{"vue":"3"}}' },
  } as unknown as Repo);
  assert.deepEqual(stack, ['Vue']);
});
