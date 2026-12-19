// Draws the Fate app icon — a golden rune "F" emblem on a dark sigil disc — as SVG,
// rasterises it with headless Chrome (Playwright) and writes:
//   build/icon.svg   source
//   build/icon.png   512×512 (Linux, window icon)
//   build/icon.ico   16…256 multi-size (Windows exe, installer, taskbar)
// Usage: node scripts/make-icon.mjs   (needs /usr/bin/google-chrome or Playwright's Chromium)
import { chromium } from 'playwright';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '../build');
mkdirSync(out, { recursive: true });

// 256-unit canvas. The rune is a stylised Elder-Futhark-flavoured F: a tall stave with two
// rising, tapering branches, cut by a small diamond — readable down to 16 px.
const RUNE = 'M 98 46 L 118 40 L 118 214 L 98 206 Z M 112 60 L 176 34 L 186 52 L 112 88 Z M 112 108 L 168 82 L 176 100 L 112 134 Z';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">
  <defs>
    <radialGradient id="disc" cx="50%" cy="38%" r="70%">
      <stop offset="0" stop-color="#2a2140"/>
      <stop offset="0.55" stop-color="#14101f"/>
      <stop offset="1" stop-color="#07060c"/>
    </radialGradient>
    <linearGradient id="rim" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#ffe9a3"/>
      <stop offset="0.45" stop-color="#e0a838"/>
      <stop offset="1" stop-color="#7a4a12"/>
    </linearGradient>
    <linearGradient id="gold" x1="0.2" y1="0" x2="0.8" y2="1">
      <stop offset="0" stop-color="#fff6cf"/>
      <stop offset="0.35" stop-color="#ffd84a"/>
      <stop offset="0.7" stop-color="#e39b22"/>
      <stop offset="1" stop-color="#9c5a10"/>
    </linearGradient>
    <radialGradient id="halo" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffcf5a" stop-opacity="0.55"/>
      <stop offset="0.6" stop-color="#ff9e2c" stop-opacity="0.12"/>
      <stop offset="1" stop-color="#ff9e2c" stop-opacity="0"/>
    </radialGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="5" result="b"/>
      <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <circle cx="128" cy="128" r="122" fill="url(#rim)"/>
  <circle cx="128" cy="128" r="112" fill="url(#disc)"/>
  <circle cx="128" cy="128" r="100" fill="none" stroke="#e0a838" stroke-opacity="0.35" stroke-width="2"/>
  <g fill="#ffd84a" fill-opacity="0.55">
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const x = 128 + Math.cos(a) * 106, y = 128 + Math.sin(a) * 106;
      return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${i % 3 === 0 ? 3.2 : 1.8}"/>`;
    }).join('')}
  </g>
  <circle cx="128" cy="124" r="78" fill="url(#halo)"/>
  <g filter="url(#glow)">
    <path id="rune" fill="#5a3108" stroke="#5a3108" stroke-width="6" stroke-linejoin="round" d="${RUNE}"/>
    <path fill="url(#gold)" d="${RUNE}"/>
    <path fill="#fff6cf" stroke="#5a3108" stroke-width="2" d="M 156 146 L 168 160 L 156 174 L 144 160 Z"/>
  </g>
</svg>`;
writeFileSync(join(out, 'icon.svg'), svg);

const sizes = [16, 24, 32, 48, 64, 128, 256, 512];
const executablePath = existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined;
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage();
const pngs = new Map();
for (const size of sizes) {
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`);
  pngs.set(size, await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } }));
}
await browser.close();
writeFileSync(join(out, 'icon.png'), pngs.get(512));

// ICO with PNG-compressed entries (supported since Windows Vista).
const icoSizes = sizes.filter((s) => s <= 256);
const header = Buffer.alloc(6 + 16 * icoSizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoSizes.length, 4);
let offset = header.length;
icoSizes.forEach((s, i) => {
  const png = pngs.get(s);
  const e = 6 + i * 16;
  header.writeUInt8(s >= 256 ? 0 : s, e);
  header.writeUInt8(s >= 256 ? 0 : s, e + 1);
  header.writeUInt8(0, e + 2);
  header.writeUInt8(0, e + 3);
  header.writeUInt16LE(1, e + 4);
  header.writeUInt16LE(32, e + 6);
  header.writeUInt32LE(png.length, e + 8);
  header.writeUInt32LE(offset, e + 12);
  offset += png.length;
});
writeFileSync(join(out, 'icon.ico'), Buffer.concat([header, ...icoSizes.map((s) => pngs.get(s))]));
console.log(`[desktop] icon written to ${out} (${icoSizes.join(', ')} px ico + 512 px png)`);
