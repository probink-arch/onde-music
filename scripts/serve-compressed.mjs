import { createServer, request as httpRequest } from 'node:http';
import { gzipSync } from 'node:zlib';

const listenPort = Number(process.argv[2] || 8095);
const targetPort = Number(process.argv[3] || 8085);
const COMPRESSIBLE = /^(text\/|application\/(javascript|json|manifest)|image\/svg)/i;

function cacheControl(url) {
  if (url.startsWith('/_expo/static/') || /\/data\/[^/]+\.[a-f0-9]{12}\.json$/.test(url) || url.startsWith('/assets/')) {
    return 'public, max-age=31536000, immutable';
  }
  if (url.startsWith('/data/')) return 'public, max-age=300';
  return 'no-cache';
}

const server = createServer((req, res) => {
  const headers = { ...req.headers, host: `127.0.0.1:${targetPort}` };
  delete headers['accept-encoding'];
  const proxy = httpRequest(
    {
      hostname: '127.0.0.1',
      port: targetPort,
      path: req.url,
      method: req.method,
      headers,
    },
    (upstream) => {
      const chunks = [];
      upstream.on('data', (chunk) => chunks.push(chunk));
      upstream.on('end', () => {
        const body = Buffer.concat(chunks);
        const type = String(upstream.headers['content-type'] || '');
        const accept = String(req.headers['accept-encoding'] || '');
        const outHeaders = { ...upstream.headers };
        delete outHeaders['content-length'];
        delete outHeaders['transfer-encoding'];
        outHeaders['cache-control'] = cacheControl(req.url || '/');
        if (COMPRESSIBLE.test(type) && accept.includes('gzip') && body.length > 512) {
          const compressed = gzipSync(body);
          outHeaders['content-encoding'] = 'gzip';
          outHeaders['vary'] = 'Accept-Encoding';
          outHeaders['content-length'] = String(compressed.length);
          res.writeHead(upstream.statusCode || 200, outHeaders);
          res.end(compressed);
          return;
        }
        outHeaders['content-length'] = String(body.length);
        res.writeHead(upstream.statusCode || 200, outHeaders);
        res.end(body);
      });
    },
  );
  proxy.on('error', (error) => {
    res.writeHead(502, { 'content-type': 'text/plain; charset=utf-8' });
    res.end(String(error));
  });
  req.pipe(proxy);
});

server.listen(listenPort, '127.0.0.1', () => {
  console.log(`compressed http://127.0.0.1:${listenPort}/ -> ${targetPort}`);
});
