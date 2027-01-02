// The files: everything that the pages, the style sheets and the code ask for is there, is kept for when there is no internet, and is published.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESETS } from '../../js/core/presets.js';
import { SHORTCUTS } from '../../js/core/shortcuts.js';
import { currentVersion, pages, scripts, withVersion } from '../../tools/version.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const SITE = 'https://rohittabs.github.io/vamp/';

const read = (name) => readFileSync(join(ROOT, name), 'utf8');
const there = (name) => existsSync(join(ROOT, name));
const filesIn = (folder) =>
  readdirSync(join(ROOT, folder), { withFileTypes: true }).flatMap((entry) =>
    entry.isDirectory() ? filesIn(`${folder}/${entry.name}`) : [`${folder}/${entry.name}`],
  );

// What sw.js keeps, without the versions.
const kept = [...read('sw.js').matchAll(/^ {2}'([^']+)',$/gm)].map(([, name]) => name.replace(/\?v=\d+$/, ''));

test('every file that the pages, the style sheets and the manifest ask for is there, and is kept', () => {
  assert.deepEqual(pages().sort(), ['about.html', 'index.html', 'slides.html']);
  const asked = [];
  const ask = (by, name) => asked.push([by, normalize(name.replace(/[?#].*$/, ''))]);
  for (const page of pages()) {
    const html = read(page);
    for (const [, name] of html.matchAll(/(?:src|href)="(?!https?:|#|\{\{)([^"]+)"/g)) {
      ask(page, name);
    }
    for (const [, name] of html.matchAll(/url\((assets[^)]+)\)/g)) {
      ask(page, name);
    }
  }
  for (const css of filesIn('css')) {
    for (const [, name] of read(css).matchAll(/url\(['"]?(?!data:|#)([^'")]+)/g)) {
      ask(css, join(dirname(css), name));
    }
  }
  const { icons, start_url: start } = JSON.parse(read('manifest.webmanifest'));
  icons.forEach(({ src }) => ask('manifest.webmanifest', src));
  assert.equal(start, './');
  assert.ok(asked.length > 60);
  for (const [by, name] of asked) {
    assert.ok(there(name), `${by} asks for ${name}, which is not there`);
    assert.ok(name === './' || kept.includes(name), `${by} asks for ${name}, which sw.js does not keep`);
  }
});

test('whoever gets a link sees the picture and the name', () => {
  for (const page of pages()) {
    const html = read(page);
    const links = [...html.matchAll(/content="(https:\/\/[^"]+)"/g)].map(([, link]) => link);
    assert.ok(links.length >= 2, `${page} has a picture and an address`);
    for (const link of links) {
      assert.ok(link.startsWith(SITE), `${page}: ${link}`);
      const name = link.slice(SITE.length);
      assert.ok(name === '' || there(name), `${page} shows ${name}, which is not there`);
    }
    for (const what of ['title', 'description', 'image', 'url']) {
      assert.match(html, new RegExp(`<meta property="og:${what}" content="[^"]+">`), page);
    }
  }
});

test('every script and style sheet has the same version, and sw.js knows all of them', () => {
  const version = currentVersion();
  for (const [name, text] of withVersion(version)) {
    assert.ok(read(name) === text, `${name} does not fit the files: run "node tools/version.mjs ${version}"`);
  }
  for (const name of [...pages(), ...scripts(), ...filesIn('css'), ...filesIn('assets/picks')]) {
    assert.ok(kept.includes(name), `sw.js does not keep ${name}`);
  }
  for (const name of kept) {
    assert.ok(name === './' || there(name), `sw.js keeps ${name}, which is not there`);
  }
});

test('every script that another one asks for is there', () => {
  for (const script of scripts()) {
    for (const [, name] of read(script).matchAll(/\b(?:from|import)\s*\(?'(\.[^']+)'/g)) {
      const file = join(dirname(script), name);
      assert.ok(there(file), `${script} asks for ${file}, which is not there`);
    }
  }
});

test('every pattern has the picture of its pick, and every string has its recordings', () => {
  const picks = PRESETS.map(({ id }) => `assets/picks/${id}.webp`);
  assert.deepEqual(filesIn('assets/picks').sort(), [...picks, 'assets/picks/own.webp'].sort());
  for (const [inst, files] of [
    ['guitar', 13],
    ['ukulele', 2],
    ['voice', 1],
  ]) {
    const folder = `assets/sounds/${inst}`;
    const { strings, later, more } = JSON.parse(read(`${folder}/clips.json`));
    const all = [...strings, ...later, more];
    const names = all.map(({ file }) => file);
    assert.equal(names.length, files);
    for (const { file, clips } of all) {
      let end = 0;
      for (const [what, , cents, from, long, gain, , again, fall] of clips) {
        assert.ok(from >= end && long > 0.03, `${file}, ${what}: after the one before it`);
        // A string rings on: the end of it is played again and again. In whole samples at 44100 and at 48000 a second, so that it never ticks.
        if (typeof what === 'number') {
          const parts = again * 300;
          assert.ok(Math.abs(parts - Math.round(parts)) < 0.01, `${file}, ${what}: ${again} s are whole samples`);
          assert.ok(again > 0.3 && again < long && fall > 3 && fall < 17, `${file}, ${what}: it rings and dies away`);
        }
        assert.ok(
          Math.abs(cents) < (inst === 'voice' ? 400 : 40) && gain > 0.1 && gain < 3,
          `${file}, ${what}: ${cents} cents, ${gain} times as loud`,
        );
        end = from + long;
      }
    }
    assert.deepEqual(filesIn(folder).sort(), ['clips.json', ...names].map((name) => `${folder}/${name}`).sort());
  }
});

test('the voice has said every word between every two others, and next to a pause', () => {
  // So they run into each other, like the words of somebody who speaks. And each of them is there strong and soft, and twice, so that they can take turns.
  const { clips } = JSON.parse(read('assets/sounds/voice/clips.json')).more;
  for (const word of ['down', 'up', 'chuck']) {
    for (const before of 'duc-') {
      for (const after of 'duc-') {
        const said = clips.filter(([what, which]) => what === word && which[0] === before && which.endsWith(after));
        const strong = said.filter(([, which]) => which.includes('!'));
        const about = `${before} ${word} ${after}`;
        assert.ok(strong.length > 1, `${about}, strong`);
        assert.ok(before === '-' || said.length - strong.length > 1, `${about}, soft`);
        const paces = said.map(([, which]) => parseInt(which.slice(1), 10));
        assert.ok(
          after === '-' || (Math.min(...paces) <= 200 && Math.max(...paces) >= 250),
          `${about}, quick and slow`,
        );
      }
    }
  }
});

test('the whole website is published', () => {
  const copy = read('.github/workflows/pages.yml')
    .match(/^ *cp -r (.+) _site\/$/m)[1]
    .split(' ');
  const needed = new Set(
    [...kept.filter((name) => name !== './'), 'sw.js', 'assets/sounds'].map((name) => name.split('/')[0]),
  );
  assert.deepEqual(copy.sort(), [...needed].sort());
  // GitHub can also publish the branch as it is. Then this file stops it from leaving anything out.
  assert.ok(there('.nojekyll'));
});

test('the README knows the same keys as the app', () => {
  const rows = [...read('README.md').matchAll(/^\| (<kbd>.+<\/kbd>) \| (.+) \|$/gm)].map(([, keys, what]) => [
    [...keys.matchAll(/<kbd>(.+?)<\/kbd>/g)].map(([, key]) => key),
    what,
  ]);
  const [play, look] = SHORTCUTS;
  // "1 to 9" is "1 … 9" in the app.
  const list = [...play.items, ...look.items].map(([keys, what]) => [keys.filter((key) => key !== '\u2026'), what]);
  assert.deepEqual(rows, list);
});

test('no long dashes in anything that a person reads', () => {
  const dash = new RegExp(`[${String.fromCharCode(0x2013, 0x2014)}]`);
  const own = ['js', 'css', 'tests', 'tools', '.github', 'assets/sounds'].flatMap(filesIn);
  for (const name of [...pages(), 'README.md', 'LICENSE', 'manifest.webmanifest', 'sw.js', 'package.json', ...own]) {
    if (/\.mp3$/.test(name)) {
      continue;
    }
    read(name)
      .split('\n')
      .forEach((line, i) =>
        assert.ok(!dash.test(line), `${name}:${i + 1} has a long dash: ${line.trim().slice(0, 90)}`),
      );
  }
});
