// Makes the pictures of Vamp: the logo, the icons, and a small picture of every pick. They come from js/core/brand.js and
// js/core/presets.js, so do this after you change the logo or a pick, or add a pattern:
//
//   npm install
//   node tools/pictures.mjs
//
// It draws with a real browser, the same one that the tests use.

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { BRAND } from '../js/core/brand.js';
import { NIGHT_COLOURS } from '../js/core/presets.js';
import { launch } from './browser.mjs';
import { startServer } from './serve.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));

// The colours of the logo. sky is behind it on an icon.
const DAY = { letters: '#0f2347', wedge: '#f9b13c', sky: '#8ccdea' };
const NIGHT = { letters: NIGHT_COLOURS.word, wedge: '#f9b13c' };

function save(name, data) {
  const file = join(ROOT, 'assets', name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, data);
  console.log(`assets/${name}  ${(data.length / 1024).toFixed(1)} KB`);
}

/* ---------- the logo and the icons ---------- */

const svg = (box, inside) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${inside}</svg>\n`;

// The V: a pick with a wedge cut out of it.
const mark = ({ letters, wedge }) =>
  `<path d="${BRAND.wedge}" fill="${wedge}" stroke="${wedge}"/><path d="${BRAND.vee}" fill="${letters}"/>`;

const logo = (colours) => {
  const [x, y, scale] = BRAND.at;
  const amp = `<path d="${BRAND.amp}" fill="${colours.letters}"/>`;
  return svg(BRAND.vb.join(' '), `<g transform="translate(${x} ${y}) scale(${scale})">${mark(colours)}</g>${amp}`);
};

// round: the corners. scale: how big the V is. A phone may cut a circle out of an icon, and that one has a smaller V.
const icon = ({ round = 33, scale = 1.04 } = {}) =>
  svg(
    '-72 -72 144 144',
    `<rect x="-72" y="-72" width="144" height="144" rx="${round}" fill="${DAY.sky}"/><g transform="translate(0 ${(3 * scale) / 1.04}) scale(${scale})">${mark(DAY)}</g>`,
  );

const FILES = {
  'logo.svg': logo(DAY),
  'logo-dark.svg': logo(NIGHT),
  'logo-mark.svg': svg('-46 -52 92 104', mark(DAY)),
  'icons/icon.svg': icon(),
  'icons/favicon.svg': icon({ scale: 1.2 }),
};

// [name, how big it is, what is on it]. An iPhone rounds the corners by itself.
const ICONS = [
  ['icons/favicon-32.png', 32, FILES['icons/favicon.svg']],
  ['icons/apple-touch-icon.png', 180, icon({ round: 0 })],
  ['icons/icon-192.png', 192, FILES['icons/icon.svg']],
  ['icons/icon-512.png', 512, FILES['icons/icon.svg']],
  ['icons/icon-maskable-512.png', 512, icon({ round: 0, scale: 0.86 })],
];

/* ---------- everything that needs a browser ---------- */

async function drawIcons(browser) {
  for (const [name, size, picture] of ICONS) {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    await page.setContent(`<style>body { margin: 0 } svg { display: block; width: ${size}px }</style>${picture}`);
    save(name, await page.screenshot({ omitBackground: true }));
    await page.close();
  }
}

async function drawPicks(browser, address) {
  const page = await browser.newPage();
  await page.goto(`${address}/package.json`); // any page of this server will do
  const picks = await page.evaluate(async () => {
    const { Stage } = await import('/js/stage/stage.js');
    const { PRESETS } = await import('/js/core/presets.js');
    const { ownPreset } = await import('/js/core/own.js');
    const canvas = document.createElement('canvas');
    const stage = new Stage(canvas, { keep: true });
    return [...PRESETS, ownPreset({ id: 'own' })].map((preset) => {
      stage.setLevel(preset, true);
      stage.portrait(79.3, 92, 2.5);
      return [preset.id, canvas.toDataURL('image/webp', 0.92).split(',')[1]];
    });
  });
  picks.forEach(([id, data]) => save(`picks/${id}.webp`, Buffer.from(data, 'base64')));
  await page.close();
}

Object.entries(FILES).forEach(([name, text]) => save(name, text));
const server = await startServer(0);
const browser = await launch();
try {
  await drawIcons(browser);
  await drawPicks(browser, `http://127.0.0.1:${server.address().port}`);
} finally {
  await browser.close();
  server.close();
}
