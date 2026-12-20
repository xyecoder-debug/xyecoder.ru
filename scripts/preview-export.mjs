// Serves the static export from ./out for local previews.

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('out');
const port = Number(process.env.PORT || 4173);

const types = {
  '.html': 'text/html; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.ogg': 'audio/ogg',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.wav': 'audio/wav',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

function resolveFile(urlPath) {
  const clean = urlPath.split('?')[0];
  let file = path.join(root, decodeURIComponent(clean));
  if (clean.endsWith('/')) file = path.join(file, 'index.html');
  else if (!path.extname(file)) {
    const index = path.join(file, 'index.html');
    if (fs.existsSync(index)) file = index;
  }
  return file;
}

http
  .createServer((req, res) => {
    const urlPath = new URL(req.url ?? '/', 'http://localhost').pathname;
    const file = resolveFile(urlPath);

    if (!path.resolve(file).startsWith(root)) {
      res.writeHead(403).end('Forbidden');
      return;
    }

    fs.readFile(file, (err, data) => {
      if (err) {
        const notFound = path.join(root, '404.html');
        res.writeHead(404, {'Content-Type': 'text/html; charset=utf-8'});
        res.end(fs.existsSync(notFound) ? fs.readFileSync(notFound) : 'Not found');
        return;
      }
      res.writeHead(200, {'Content-Type': types[path.extname(file)] ?? 'application/octet-stream'});
      res.end(data);
    });
  })
  .listen(port, () => console.log(`Preview: http://localhost:${port}/`));
