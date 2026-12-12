#!/usr/bin/env node
/**
 * Test-only host for a production-mode branch build. It serves `dist/` from the GitHub Actions runner and
 * proxies only `/api/*` to the production API, using the already-allowed GitHub Pages origin upstream.
 * This lets Puppeteer exercise this branch's actual compiled UI against the real backend without deploying
 * the branch or weakening production CORS.
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, resolve, sep } from 'node:path';

const root = resolve(process.env.CHAT_UI_BUILD_DIR || 'dist');
const port = Number(process.env.CHAT_UI_PORT || 4179);
const upstream = new URL('https://sham-perfume-49bf.vercel.app');
const mime = {
  '.css': 'text/css; charset=utf-8', '.html': 'text/html; charset=utf-8', '.ico': 'image/x-icon',
  '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.svg': 'image/svg+xml', '.txt': 'text/plain; charset=utf-8', '.wasm': 'application/wasm', '.webp': 'image/webp', '.woff2': 'font/woff2',
};

async function bodyOf(request) {
  const chunks = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  return Buffer.concat(chunks);
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url || '/', 'http://127.0.0.1');
    if (url.pathname.startsWith('/api/')) {
      const headers = new Headers({
        accept: String(request.headers.accept || 'application/json'),
        origin: 'https://spculculat-oss.github.io',
        'user-agent': 'ShamChatUIRepro/1.0',
      });
      if (request.headers['content-type']) headers.set('content-type', String(request.headers['content-type']));
      const method = request.method || 'GET';
      const body = method === 'GET' || method === 'HEAD' || method === 'OPTIONS' ? undefined : await bodyOf(request);
      const remote = await fetch(new URL(`${url.pathname}${url.search}`, upstream), { method, headers, ...(body ? { body } : {}) });
      response.statusCode = remote.status;
      for (const name of ['content-type', 'cache-control', 'retry-after']) {
        const value = remote.headers.get(name);
        if (value) response.setHeader(name, value);
      }
      response.end(Buffer.from(await remote.arrayBuffer()));
      return;
    }

    const pathname = decodeURIComponent(url.pathname);
    let file = resolve(root, `.${pathname}`);
    if (file !== root && !file.startsWith(`${root}${sep}`)) {
      response.writeHead(403).end('Forbidden');
      return;
    }
    if (!existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html');
    if (!existsSync(file)) {
      response.writeHead(404).end('Build output not found');
      return;
    }
    response.setHeader('Content-Type', mime[extname(file).toLowerCase()] || 'application/octet-stream');
    response.setHeader('Cache-Control', file.endsWith('.html') ? 'no-cache' : 'public, max-age=60');
    response.end(readFileSync(file));
  } catch (error) {
    console.error(`chat UI proxy failed: ${String(error).slice(0, 300)}`);
    if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'application/json; charset=utf-8' });
    response.end(JSON.stringify({ code: 'CHAT_UI_PROXY_FAILED', error: 'The live test proxy could not reach the backend.' }));
  }
});

server.listen(port, '127.0.0.1', () => console.log(`Branch UI test host: http://127.0.0.1:${port}/`));
