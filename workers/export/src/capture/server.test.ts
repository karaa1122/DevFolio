import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBroken } from './server';

test('a site nobody can open is broken, a slow one is not', () => {
  for (const error of [
    'page.goto: net::ERR_CERT_COMMON_NAME_INVALID at https://a.dev/',
    'page.goto: net::ERR_NAME_NOT_RESOLVED at https://a.dev/',
    'page.goto: net::ERR_TUNNEL_CONNECTION_FAILED at https://a.dev/',
    'page.goto: net::ERR_TOO_MANY_REDIRECTS at https://a.dev/',
  ]) {
    assert.equal(isBroken(new Error(error)), true, error);
  }
  for (const error of ['page.goto: Timeout 8000ms exceeded.', 'page.goto: net::ERR_ABORTED at https://a.dev/x.zip', 'Target closed']) {
    assert.equal(isBroken(new Error(error)), false, error);
  }
});
