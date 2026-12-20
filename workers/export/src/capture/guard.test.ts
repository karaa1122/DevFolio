import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { isPublicAddress, startGuardProxy } from './guard';

test('only public addresses pass', () => {
  for (const ip of [
    '127.0.0.1', '10.1.2.3', '172.18.0.2', '192.168.1.1', '169.254.169.254', '100.100.0.1', '0.0.0.0',
    '::1', 'fe80::1', 'fd00::1', '::ffff:127.0.0.1', '::ffff:a9fe:a9fe', '2002:7f00:1::', '64:ff9b::a00:1', 'nonsense',
  ]) {
    assert.equal(isPublicAddress(ip), false, ip);
  }
  for (const ip of ['1.1.1.1', '140.82.121.4', '172.32.0.1', '2606:4700::1111']) {
    assert.equal(isPublicAddress(ip), true, ip);
  }
});

test('the proxy refuses private targets for both plain HTTP and CONNECT', async () => {
  let reached = false;
  const secret = http.createServer((_, res) => {
    reached = true;
    res.end('secret');
  });
  await new Promise<void>((r) => secret.listen(0, '127.0.0.1', r));
  const { port } = secret.address() as AddressInfo;
  const proxy = await startGuardProxy();
  const { hostname, port: proxyPort } = new URL(proxy.url);

  const ask = (method: string, path: string) =>
    new Promise<number | undefined>((resolve, reject) => {
      const req = http.request({ host: hostname, port: proxyPort, method, path });
      req.on('response', (res) => resolve(res.statusCode));
      req.on('connect', (res) => resolve(res.statusCode));
      req.on('error', reject);
      req.end();
    });

  try {
    assert.equal(await ask('GET', `http://127.0.0.1:${port}/`), 403);
    assert.equal(await ask('GET', 'http://localhost/'), 403);
    assert.equal(await ask('GET', 'http://169.254.169.254/opc/v2/instance/'), 403);
    assert.equal(await ask('CONNECT', 'localhost:443'), 403);
    assert.equal(await ask('CONNECT', `127.0.0.1:${port}`), 403);
    assert.equal(await ask('CONNECT', '[::1]:443'), 403);
    assert.equal(reached, false);
  } finally {
    secret.close();
    proxy.close();
  }
});
