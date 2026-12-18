// Next.js 16 static export writes client segment-cache payloads for dynamic
// segments ([locale], [slug]) into nested directories such as
//   out/ru/__next.$d$locale/__PAGE__.txt
// but the client requests them as flattened dotted names:
//   /ru/__next.$d$locale.__PAGE__.txt
// Copy every nested payload to the flattened path so prefetching and client
// navigation work on static hosting (GitHub Pages) without 404s.

import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve('out');
let copied = 0;

function collectFiles(dir) {
  const result = [];
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) result.push(...collectFiles(full));
    else result.push(full);
  }
  return result;
}

function walk(dir) {
  for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
    if (!entry.isDirectory()) continue;
    const full = path.join(dir, entry.name);
    if (entry.name.startsWith('__next.')) {
      for (const file of collectFiles(full)) {
        const rel = path.relative(full, file).split(path.sep).join('.');
        const target = path.join(dir, `${entry.name}.${rel}`);
        if (!fs.existsSync(target)) {
          fs.copyFileSync(file, target);
          copied++;
        }
      }
    }
    walk(full);
  }
}

if (fs.existsSync(root)) {
  walk(root);
  console.log(`Segment cache: flattened ${copied} payload file(s)`);
} else {
  console.warn('Segment cache: out/ not found, skipping');
}
