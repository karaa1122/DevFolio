import http from 'node:http';
import net, { BlockList, type AddressInfo } from 'node:net';
import { lookup } from 'node:dns/promises';

const blocked = new BlockList();
for (const [address, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15],
  ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) {
  blocked.addSubnet(address, prefix, 'ipv4');
}
// Teredo, 6to4 and documentation ranges can wrap or stand in for a private address.
for (const [address, prefix] of [['2001::', 32], ['2001:db8::', 32], ['2002::', 16]] as const) {
  blocked.addSubnet(address, prefix, 'ipv6');
}
const globalV6 = new BlockList();
globalV6.addSubnet('2000::', 3, 'ipv6');

export function isPublicAddress(address: string): boolean {
  if (net.isIPv4(address)) return !blocked.check(address, 'ipv4');
  return (
    net.isIPv6(address) && globalV6.check(address, 'ipv6') && !blocked.check(address, 'ipv6')
  );
}

/** Resolves a host to an address that is safe to connect to, or throws. */
async function publicAddress(host: string, port: number): Promise<string> {
  if (port !== 80 && port !== 443) throw new Error(`port ${port} is not allowed`);
  const found = await lookup(host.replace(/^\[|\]$/g, ''), { all: true });
  if (!found.length || !found.every((a) => isPublicAddress(a.address))) {
    throw new Error(`${host} is not a public address`);
  }
  return found[0].address;
}

/**
 * Forward proxy that only reaches public addresses. Chromium opens URLs strangers
 * put on their repos, so all its traffic goes through here: checking the address
 * at connect time also covers redirects, subresources and DNS that changes its answer.
 */
export async function startGuardProxy(): Promise<{ url: string; close: () => void }> {
  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url ?? '');
      const port = Number(url.port || 80);
      const host = await publicAddress(url.hostname, port);
      const upstream = http.request(
        { host, port, method: req.method, path: url.pathname + url.search, headers: req.headers },
        (reply) => {
          res.writeHead(reply.statusCode ?? 502, reply.headers);
          reply.pipe(res);
        },
      );
      upstream.on('error', () => res.destroy());
      res.on('close', () => upstream.destroy());
      req.pipe(upstream);
    } catch {
      res.writeHead(403).end();
    }
  });

  server.on('connect', async (req, client: net.Socket, head: Buffer) => {
    client.on('error', () => client.destroy());
    try {
      const { hostname, port } = new URL(`http://${req.url}`);
      // URL drops the port when it is the scheme's default, 80.
      const target = Number(port || 80);
      const upstream = net.connect(target, await publicAddress(hostname, target));
      upstream.on('error', () => client.destroy());
      client.on('close', () => upstream.destroy());
      upstream.on('connect', () => {
        client.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        upstream.write(head);
        upstream.pipe(client).pipe(upstream);
      });
    } catch {
      client.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    }
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, close: () => server.close() };
}
