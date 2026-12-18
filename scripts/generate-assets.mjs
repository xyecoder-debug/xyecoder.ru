// Regenerates the PNG icons and the Open Graph cover from their SVG sources.

import sharp from 'sharp';

const icon = 'public/favicon.svg';

await Promise.all([
  sharp(icon).resize(16, 16).png().toFile('public/favicon-16x16.png'),
  sharp(icon).resize(32, 32).png().toFile('public/favicon-32x32.png'),
  sharp(icon).resize(180, 180).png().toFile('public/apple-touch-icon.png'),
  sharp(icon).resize(192, 192).png().toFile('public/android-chrome-192x192.png'),
  sharp(icon).resize(512, 512).png().toFile('public/android-chrome-512x512.png'),
]);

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
  </defs>
  <rect width="1200" height="630" fill="#050505"/>
  <rect width="1200" height="630" fill="url(#grid)"/>
  <rect width="1200" height="630" fill="url(#glow)"/>
  <g font-family="Consolas, 'Courier New', monospace">
    <circle cx="72" cy="74" r="7" fill="#EF4444" fill-opacity="0.8"/>
    <circle cx="100" cy="74" r="7" fill="#EAB308" fill-opacity="0.8"/>
    <circle cx="128" cy="74" r="7" fill="#22C55E" fill-opacity="0.8"/>
    <text x="72" y="270" font-size="92" font-weight="700" fill="white" fill-opacity="0.95">xyecoder</text>
    <text x="72" y="345" font-size="38" fill="white" fill-opacity="0.6">Разбираюсь в системах. Создаю инструменты.</text>
    <text x="72" y="430" font-size="26" fill="#10B981" fill-opacity="0.85">$ whoami</text>
    <text x="72" y="470" font-size="26" fill="white" fill-opacity="0.5">Николай · C# · .NET · Cybersecurity · Networking</text>
    <text x="72" y="560" font-size="24" fill="white" fill-opacity="0.3">xyecoder.ru</text>
    <rect x="72" y="590" width="10" height="24" fill="#10B981" fill-opacity="0.8"/>
  </g>
  <rect x="0.5" y="0.5" width="1199" height="629" fill="none" stroke="white" stroke-opacity="0.08"/>
</svg>`;

await sharp(Buffer.from(og)).png().toFile('public/og-image.png');

console.log('Generated icons and og-image.png');
