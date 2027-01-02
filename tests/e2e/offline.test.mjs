// Without the internet: Vamp opens again after the first visit, and it still has its sounds. And what happens when there is a new version,
// when the network is slow, and in browsers that keep nothing or do not know import maps.
//
// These tests need a website that can be switched off and updated, so they make a copy of Vamp in a folder of its own.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { currentVersion } from '../../tools/version.mjs';
import { setup, until } from './helpers.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const VERSION = currentVersion();
const PARTS = [
  'index.html',
  'about.html',
  'slides.html',
  'manifest.webmanifest',
  'sw.js',
  'css',
  'js',
  'assets',
  'tools',
];

let folder;
let vamp;
let port;
let server;

const listen = (one) =>
  new Promise((done, fail) => {
    one.once('error', fail);
    one.listen(port, '127.0.0.1', () => done(one));
  });

async function switchOff() {
  await new Promise((done) => {
    server.close(done);
    server.closeAllConnections();
  });
}

// The website of the copy, as it is now.
async function switchOn() {
  const { startServer } = await import(pathToFileURL(join(folder, 'tools/serve.mjs')));
  server = await startServer(port);
  port = server.address().port;
}

const change = (file, from, to) => {
  const text = readFileSync(join(folder, file), 'utf8');
  assert.match(text, from);
  writeFileSync(join(folder, file), text.replace(from, to));
};

before(async () => {
  port = 0;
  folder = mkdtempSync(join(tmpdir(), 'vamp-'));
  PARTS.forEach((part) => cpSync(join(ROOT, part), join(folder, part), { recursive: true }));
  await switchOn();
  vamp = await setup(server);
});

after(async () => {
  await vamp.close();
  await switchOff();
  rmSync(folder, { recursive: true });
});

// The names of everything that the browser keeps, in one cache or in all of them.
const keptIn = (page, name) =>
  page.evaluate(async (only) => {
    const names = (await caches.keys()).filter((one) => !only || one === only);
    const lists = await Promise.all(names.map(async (one) => (await caches.open(one)).keys()));
    return lists.flat().map(({ url }) => url.replace(`${window.location.origin}/`, ''));
  }, name);

// The first visit, until everything is there.
async function visit(options) {
  const page = await vamp.open({ offline: true, ...options });
  await until(page, async () => {
    const { active } = await navigator.serviceWorker.ready;
    return active.state === 'activated';
  });
  return page;
}

// Gives the copy another version, the way it is done for the website.
const publish = (version) =>
  execFileSync(process.execPath, [join(folder, 'tools/version.mjs'), String(version)], { stdio: 'pipe' });

// Are the recordings there, or only the strings that the browser makes?
const hasRecordings = (page, id) => page.evaluate((one) => window.vamp.engine.sound.bring(one).done, id);

const hasPictures = (page) =>
  page.evaluate(
    () => [...document.images].every(({ naturalWidth }) => naturalWidth) && document.fonts.check('20px Caprasimo'),
  );

describe('without the internet', () => {
  let page;

  before(async () => {
    page = await visit();
  });

  after(() => page.context().close());

  it('after the first visit every file is there', async () => {
    const [, list] = readFileSync(join(folder, 'sw.js'), 'utf8').match(/FILES = \[(.*?)\];/s);
    const files = [...list.matchAll(/'(.*?)'/g)].map(([, name]) => name.replace('./', ''));
    assert.ok(files.length > 80);
    assert.deepEqual((await keptIn(page, `vamp-v${VERSION}`)).sort(), files.sort());
  });

  it('as soon as somebody plays, the recordings of both instruments and the voice are there', async () => {
    await page.press('Play');
    assert.equal(await hasRecordings(page, 'guitar'), true);
    await until(page, async () => (await (await caches.open('vamp-sounds-7')).keys()).length === 19);
    // Their addresses say which ones they are. Without that, a browser that still has older ones would take those.
    assert.ok((await keptIn(page, 'vamp-sounds-7')).every((name) => name.endsWith('?v=7')));
  });

  it('it opens again the way you left it, and plays the recordings', async () => {
    await page.evaluate(() => {
      const { screen } = window.vamp;
      screen.choose(screen.state.list.find(({ id }) => id === 'shuffle'));
      screen.setTempo(93);
    });
    await switchOff();
    await assert.rejects(fetch(vamp.address));

    await page.start();
    assert.equal(await page.state('id'), 'shuffle');
    assert.equal(await page.state('bpm'), 93);
    assert.equal(await hasPictures(page), true);
    await page.press('Play');
    assert.equal(await page.state('playing'), true);
    for (const id of ['guitar', 'ukulele']) {
      assert.equal(await hasRecordings(page, id), true);
    }
    assert.deepEqual(page.errors, []);
  });

  it('the other pages open too, and a wrong address leads to the app', async () => {
    for (const path of ['about.html', 'slides.html']) {
      await page.goto(vamp.address + path);
      await page.locator('h1, h2').first().waitFor();
      assert.equal(await hasPictures(page), true, path);
    }
    await page.start('nothing-here?at=all');
    assert.equal(await page.state('id'), 'shuffle');
  });

  it('a new version is there at the first visit, and the old one is thrown away', async () => {
    change('js/main.js', /window\.vamp = vamp;/, 'window.vamp = vamp;\nwindow.isNew = true;');
    publish(VERSION + 1);
    await switchOn();
    page.errors = [];
    await page.start();
    assert.equal(await page.evaluate(() => window.isNew), true);

    await until(page, async (old) => !(await caches.keys()).includes(old), `vamp-v${VERSION}`);
    assert.deepEqual((await page.evaluate(() => caches.keys())).sort(), ['vamp-sounds-7', `vamp-v${VERSION + 1}`]);
    await switchOff();
    await page.start();
    assert.equal(await page.evaluate(() => window.isNew), true);
    assert.deepEqual(page.errors, []);
  });

  it('a network that does not answer is not waited for longer than three seconds', async () => {
    server = await listen(createServer(() => {}));
    const began = Date.now();
    await page.start();
    const waited = Date.now() - began;
    assert.ok(waited > 2500 && waited < 7000, `waited for ${waited} ms`);
    await switchOff();
  });
});

describe('in other browsers', () => {
  before(() => switchOn());

  it('one that does not know import maps opens without the internet as well', async () => {
    change('index.html', /<script type="importmap">.*?<\/script>/s, '');
    publish(VERSION + 2);
    const page = await visit();
    const plain = () => performance.getEntriesByName(new URL('js/engine.js', window.location.href).href).length;
    assert.ok((await page.evaluate(plain)) > 0, 'the scripts come by their plain names');
    await switchOff();
    await page.start();
    assert.deepEqual(page.errors, []);
    await page.context().close();
    await switchOn();
  });

  it('one that does not let a page keep anything still plays the recordings', async () => {
    const page = await vamp.open();
    await page.addInitScript(() => {
      delete window.caches;
      delete Navigator.prototype.serviceWorker;
    });
    await page.start();
    assert.equal(await page.evaluate(() => 'caches' in window || 'serviceWorker' in navigator), false);
    await page.press('Play');
    assert.equal(await hasRecordings(page, 'guitar'), true);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  it('inside another website, in a frame without an address of its own, nothing is missing', async () => {
    const context = await vamp.browser.newContext({ viewport: { width: 420, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    const body = '<iframe sandbox="allow-scripts" width="390" height="844" src="index.html"></iframe>';
    await page.route('**/school.html', (route) => route.fulfill({ contentType: 'text/html', body }));
    await page.goto(`${vamp.address}school.html`);
    const [, frame] = page.frames();
    await until(frame, () => window.vamp && window.vamp.screen);
    assert.equal(await frame.evaluate(() => window.origin), 'null');
    await frame.getByRole('button', { name: 'Guitar' }).first().click();
    assert.equal(await hasRecordings(frame, 'guitar'), true);
    // Without its skin, the hand would leave an error behind.
    await until(frame, () =>
      performance.getEntriesByType('resource').some(({ name }) => name.endsWith('hand-skin.jpg')),
    );
    assert.deepEqual(errors, []);
    await context.close();
  });
});
