// Generates the cat mark sources (favicon.svg, avatar-cat.svg), PNG icons, favicon.ico
// and the Open Graph cover. Run with: pnpm generate:assets

import {readFile, writeFile} from 'node:fs/promises';
import sharp from 'sharp';

// Same pixel map as src/components/pixel-cat.tsx: '#' is fur, 'o' is an eye slit.
const CAT_ROWS = [
  '................................',
  '................................',
  '................................',
  '........###.....###.............',
  '.......#####...#####............',
  '......###############...........',
  '.....#################..........',
  '....###################.........',
  '.#..####################........',
  '.##.####################........',
  '.###########oo####oo####........',
  '.#.#.###################........',
  '.##..###################........',
  '.....##################.........',
  '......################..........',
  '.......####..####..####.........',
  '................................',
  '................................',
];

for (const row of CAT_ROWS) {
  if (row.length !== 32) throw new Error(`CAT_ROWS row must be 32 chars, got ${row.length}: "${row}"`);
}

function pixelPath(rows, offsetX = 0, offsetY = 0) {
  let d = '';
  rows.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === '#') d += `M${x + offsetX} ${y + offsetY}h1v1h-1z`;
    });
  });
  return d;
}

// ---- Cat head mark (16x16 logical grid, rendered as 2px pixels on a 32x32 canvas) ----
const HEAD_ROWS = [
  '................',
  '..#..........#..',
  '.###........###.',
  '.####......####.',
  '.##############.',
  '################',
  '################',
  '###..######..###',
  '###..######..###',
  '################',
  '######.##.######',
  '################',
  '.##############.',
  '..############..',
  '...##########...',
  '....########....',
];

for (const row of HEAD_ROWS) {
  if (row.length !== 16) throw new Error(`HEAD_ROWS row must be 16 chars, got ${row.length}: "${row}"`);
}

function headRects(fill, scale = 2) {
  let out = '';
  HEAD_ROWS.forEach((row, y) => {
    [...row].forEach((cell, x) => {
      if (cell === '#') out += `<rect x="${x * scale}" y="${y * scale}" width="${scale}" height="${scale}" fill="${fill}"/>`;
    });
  });
  return out;
}

const headEyes = `<rect x="6" y="14" width="4" height="4" fill="#34D399"/><rect x="22" y="14" width="4" height="4" fill="#34D399"/>`;

const faviconSvg = `<svg width="32" height="32" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect width="32" height="32" rx="7" fill="#0a0a0a"/>
  <rect x="0.5" y="0.5" width="31" height="31" rx="6.5" stroke="white" stroke-opacity="0.1"/>
  ${headRects('#ffffff')}
  ${headEyes}
</svg>
`;

const catBodyPath = pixelPath(CAT_ROWS);

const avatarSvg = `<svg width="512" height="512" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="glow" cx="0.5" cy="0.45" r="0.6">
      <stop offset="0" stop-color="#10B981" stop-opacity="0.22"/>
      <stop offset="1" stop-color="#10B981" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="512" height="512" rx="72" fill="#080808"/>
  <rect width="512" height="512" rx="72" fill="url(#glow)"/>
  <g transform="translate(35 140) scale(14)" fill="#ffffff" shape-rendering="crispEdges">
    <path d="${catBodyPath}"/>
  </g>
  <rect x="0.75" y="0.75" width="510.5" height="510.5" rx="71.25" fill="none" stroke="white" stroke-opacity="0.1"/>
</svg>
`;

await writeFile('public/favicon.svg', faviconSvg);
await writeFile('public/avatar-cat.svg', avatarSvg);

// ---- PNG icons ----
const icon = 'public/favicon.svg';
const sizeTargets = [
  [16, 'favicon-16x16.png'],
  [32, 'favicon-32x32.png'],
  [48, 'favicon-48x48.png'],
  [180, 'apple-touch-icon.png'],
  [192, 'android-chrome-192x192.png'],
  [512, 'android-chrome-512x512.png'],
];

await Promise.all(
  sizeTargets.map(([size, file]) => sharp(icon).resize(size, size).png().toFile(`public/${file}`)),
);

// ---- favicon.ico (PNG-in-ICO container, served from public/ and src/app/) ----
const icoPngs = await Promise.all(
  [16, 32, 48].map(async (size) => ({size, buffer: await sharp(icon).resize(size, size).png().toBuffer()})),
);

function buildIco(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);

  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const {size, buffer} of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size >= 256 ? 0 : size, 0);
    entry.writeUInt8(size >= 256 ? 0 : size, 1);
    entry.writeUInt8(0, 2);
    entry.writeUInt8(0, 3);
    entry.writeUInt16LE(1, 4);
    entry.writeUInt16LE(32, 6);
    entry.writeUInt32LE(buffer.length, 8);
    entry.writeUInt32LE(offset, 12);
    offset += buffer.length;
    entries.push(entry);
  }

  return Buffer.concat([header, ...entries, ...images.map((image) => image.buffer)]);
}

const ico = buildIco(icoPngs);
await writeFile('public/favicon.ico', ico);
await writeFile('src/app/favicon.ico', ico);

// ---- Open Graph cover ----
const og = `
<svg width="1200" height="630" viewBox="0 0 1200 630" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <pattern id="grid" width="36" height="36" patternUnits="userSpaceOnUse">
      <path d="M 36 0 L 0 0 0 36" fill="none" stroke="white" stroke-opacity="0.05"/>
    </pattern>
    <radialGradient id="glow" cx="0.22" cy="0.3" r="0.75">
      <stop offset="0" stop-color="#10B981" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#10B981" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="catGlow" cx="0.5" cy="0.5" r="0.55">
      <stop offset="0" stop-color="#10B981" stop-opacity="0.2"/>
      <stop offset="1" stop-color="#10B981" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="1200" height="630" fill="#050505"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g font-family="Consolas, 'Courier New', monospace">
    <circle cx="72" cy="74" r="7" fill="#EF4444" fill-opacity="0.8"/>
    <circle cx="100" cy="74" r="7" fill="#EAB308" fill-opacity="0.8"/>
    <circle cx="128" cy="74" r="7" fill="#22C55E" fill-opacity="0.8"/>
    <text x="72" y="270" font-size="92" font-weight="700" fill="white" fill-opacity="0.95">xyecoder</text>
    <text x="72" y="340" font-size="32" fill="white" fill-opacity="0.62">Разбираюсь в системах. Создаю инструменты.</text>
    <text x="72" y="425" font-size="26" fill="#10B981" fill-opacity="0.85">$ whoami</text>
    <text x="72" y="466" font-size="24" fill="white" fill-opacity="0.5">C# · C++ · .NET · Windows · Linux · Networking</text>
    <text x="72" y="560" font-size="24" fill="white" fill-opacity="0.3">xyecoder.ru</text>
    <rect x="72" y="590" width="10" height="24" fill="#10B981" fill-opacity="0.8"/>
  </g>
  <g transform="translate(980 170) scale(8)">
    <circle cx="16" cy="16" r="26" fill="url(#catGlow)"/>
    <g shape-rendering="crispEdges">
      ${headRects('#ffffff', 1)}
    </g>
    <rect x="3" y="7" width="2" height="2" fill="#34D399"/>
    <rect x="11" y="7" width="2" height="2" fill="#34D399"/>
  </g>
  <g font-family="Consolas, 'Courier New', monospace" fill="#34D399" fill-opacity="0.75">
    <text x="1118" y="180" font-size="26">z</text>
    <text x="1142" y="140" font-size="34">z</text>
    <text x="1168" y="94" font-size="44">Z</text>
  </g>
  <rect x="0.5" y="0.5" width="1199" height="629" fill="none" stroke="white" stroke-opacity="0.08"/>
</svg>`;

await sharp(Buffer.from(og)).png().toFile('public/og-image.png');

// Keep the readback check: fail loudly if an output came out empty.
for (const file of ['public/og-image.png', 'public/favicon.ico', 'public/avatar-cat.svg']) {
  const stat = await readFile(file);
  if (stat.length === 0) throw new Error(`${file} is empty`);
}

console.log('Generated cat assets, icons, favicon.ico and og-image.png');
