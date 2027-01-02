// The two minute tour and the page about everything: do their words fit on every screen, and do all buttons, keys and ways to scroll work?

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAME } from '../../tools/browser.mjs';
import { each, setup, until } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const PAGES = ['slides.html', 'about.html'];

const SIZES = [
  [320, 568],
  [360, 640],
  [360, 740],
  [375, 667],
  [390, 664],
  [390, 844],
  [430, 932],
  [568, 270],
  [568, 320],
  [640, 280],
  [667, 375],
  [740, 360],
  [756, 308],
  [844, 390],
  [932, 430],
  [768, 1024],
  [820, 1180],
  [1024, 700],
  [1024, 768],
  [1200, 549],
  [1265, 992],
  [1280, 720],
  [1366, 650],
  [1440, 900],
  [1920, 1080],
  [2560, 1300],
];

// Goes through all pages and presses all buttons that change something. Gives back what does not fit.
async function misfits() {
  const { screen } = window.vamp;
  const { root, top, pages: scroller } = screen.refs;
  const wrong = [];
  const boxOf = (el) => el.getBoundingClientRect();
  const over = (a, b, x, y) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > x &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > y;
  const anyOver = (boxes, x, y) => boxes.some((a, i) => boxes.slice(i + 1).some((b) => over(a, b, x, y)));
  const seen = (elements) => [...elements].map(boxOf).filter((box) => box.width && box.height);

  // On a phone a long page may scroll. Everywhere else there has to be room for all of it, and for the guitar.
  const roomy = Math.min(window.innerWidth, window.innerHeight) > 600;

  const look = (name) => {
    const page = screen.at();
    const say = (what) => wrong.push(`${name}: ${what}`);
    // What is explained in plain words comes below the first window, and may be as long as it likes.
    const higher = page.querySelector('.first').offsetHeight - Math.ceil(scroller.clientHeight);
    const room = boxOf(page.querySelector('.words')).top - boxOf(top).bottom;
    if (page.scrollWidth > window.innerWidth + 1) {
      say(`too wide by ${page.scrollWidth - window.innerWidth}`);
    }
    if (roomy && higher > 1) {
      say(`higher than the window by ${higher}`);
    }
    if (roomy && (room < 100 || screen.place().R < 44)) {
      say(`only ${Math.round(room)} px for the guitar`);
    }
    if (room < 0) {
      say('the words begin under the buttons at the top');
    }
    const cut = [...page.querySelectorAll('button, dt, dd, span, p, li, h1, h2, h3, kbd')].filter((el) => {
      const box = boxOf(el);
      const inLine = getComputedStyle(el).display === 'inline';
      const spills = el.scrollWidth > el.clientWidth + 2 && !inLine;
      return box.width && (box.right > window.innerWidth - 4 || box.left < 4 || spills);
    });
    if (cut.length) {
      say(`cut: ${cut.map((el) => el.textContent.trim().slice(0, 24)).join(', ')}`);
    }
    const parts = seen(page.querySelectorAll('.say > *, .more > *'));
    const next = root.querySelector('.next');
    if (next && higher < 2 && parts.some((box) => box.bottom > boxOf(next).top + 6)) {
      say('the words run into the line at the bottom');
    }
    if (anyOver(parts, 2, 3)) {
      say('two parts lie over each other');
    }
    if (anyOver(seen(page.querySelectorAll('.stroke > span')), 1, 5)) {
      say('labels touch');
    }
  };

  for (const [i, page] of screen.pages.entries()) {
    screen.go(i);
    const buttons = page.picks ? [] : page.tries || [];
    for (const j of buttons.length ? buttons.keys() : [0]) {
      if (j) {
        screen.press(i, j);
      }
      await window.run(0.05);
      look([page.name || page.cap, j && buttons[j][0]].filter(Boolean).join(', '));
    }
  }
  return wrong;
}

describe('the words fit', () => {
  PAGES.forEach((path) => {
    it(`${path} on ${SIZES.length} screens`, async () => {
      const wrong = [];
      await each(SIZES, async ([width, height]) => {
        const page = await vamp.open({ path, width, height, calm: true });
        const found = await page.evaluate(misfits);
        wrong.push(...found.map((what) => `${width}x${height} ${what}`), ...page.errors);
        await page.context().close();
      });
      assert.deepEqual(wrong, []);
    });
  });
});

/* ---------- a page to use ---------- */

const pageOf = (page) => page.evaluate(() => window.vamp.screen.state.page);
const stateOf = (page) => page.evaluate(() => window.vamp.screen.state);

// Until the page with this number is there, and stands still.
const arrived = (page, i) =>
  until(
    page,
    (to) => {
      const { screen } = window.vamp;
      const { pages } = screen.refs;
      const there = screen.state.page === to && Math.abs(pages.scrollTop - screen.at().offsetTop) < 3;
      return there && screen.heading === undefined;
    },
    i,
  );

const button = (page, name) => page.getByRole('button', { name, exact: true });

describe('from page to page', () => {
  it('goes with the keys', async () => {
    const page = await vamp.open({ path: 'slides.html' });
    const last = await page.evaluate(() => window.vamp.screen.pages.length - 1);
    for (const [key, to] of [
      ['ArrowDown', 1],
      ['PageDown', 2],
      ['ArrowRight', 3],
      ['ArrowUp', 2],
      ['ArrowLeft', 1],
      ['PageUp', 0],
      ['ArrowUp', 0],
      ['End', last],
      ['ArrowDown', last],
      ['Home', 0],
    ]) {
      await page.keyboard.press(key);
      await arrived(page, to);
    }
    assert.deepEqual(page.errors, []);
  });

  it('goes with a swipe, and with the line at the bottom', async () => {
    const page = await vamp.open({ path: 'slides.html' });
    await page.evaluate(() => {
      const { screen } = window.vamp;
      screen.refs.pages.scrollTo({ top: screen.at(3).offsetTop - 5 });
    });
    await arrived(page, 3);
    const mouse = await page.evaluate(() => window.matchMedia('(hover: hover) and (pointer: fine)').matches);
    await page.getByRole('button', { name: mouse ? /Scroll or press/ : /Swipe up/ }).click();
    await arrived(page, 4);
    const clear = await page.evaluate(() =>
      [...document.querySelectorAll('.page')].flatMap((el, i) => (el.dataset.here === 'true' ? [i] : [])),
    );
    assert.deepEqual(clear, [4], 'only the words of this page can be read well');
    await page.keyboard.press('End');
    await page.evaluate(() => window.run(0.1));
    assert.equal(await page.locator('.next').count(), 0, 'after the last page nothing comes');
  });

  it('reads a page that is higher than the window to its end first', async () => {
    const page = await vamp.open({ path: 'about.html', width: 390, height: 664 });
    const at = await page.evaluate(() => window.vamp.screen.pages.findIndex(({ name }) => name === 'Every stroke'));
    await page.evaluate((i) => window.vamp.screen.go(i), at);
    await arrived(page, at);
    // How far it is to the end of this page, in pixels.
    const rest = () =>
      page.evaluate((i) => {
        const { pages } = window.vamp.screen.refs;
        const { offsetTop, offsetHeight } = window.vamp.screen.at(i);
        return offsetTop + offsetHeight - pages.scrollTop - pages.clientHeight;
      }, at);
    for (let left = await rest(); left > 8; left = await rest()) {
      await page.keyboard.press('ArrowDown');
      const aim = Math.max(0, left - 664 * 0.7);
      for (let k = 0; k < 100 && Math.abs((await rest()) - aim) > 3; k++) {
        await page.waitForTimeout(20);
      }
      assert.ok(Math.abs((await rest()) - aim) < 4, `${await rest()} px to go, and not ${aim}`);
      assert.equal(await pageOf(page), at);
    }
    await page.keyboard.press('ArrowDown');
    await arrived(page, at + 1);
    await page.keyboard.press('ArrowLeft');
    await arrived(page, at);
    await page.evaluate((i) => window.vamp.screen.at(i).querySelector('.on button').click(), at);
    await arrived(page, at + 1);
    await page.evaluate((i) => window.vamp.screen.at(i).querySelector('.on button + button').click(), at + 1);
    await arrived(page, 0);
  });

  it('shows where the keyboard is only to people who walk with Tab', async () => {
    const page = await vamp.open({ path: 'slides.html', width: 1280, height: 800 });
    const frame = () =>
      page.evaluate(() => {
        const { pages } = window.vamp.screen.refs;
        const { outlineStyle } = getComputedStyle(pages);
        return [document.activeElement === pages, outlineStyle !== 'none'];
      });
    await page.evaluate(() => window.vamp.screen.refs.pages.focus());
    await page.mouse.click(6, 400);
    await page.keyboard.press('ArrowDown');
    await arrived(page, 1);
    assert.deepEqual(await frame(), [true, false]);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    assert.deepEqual(await frame(), [true, true]);
  });

  it('has a button for every part of the page about everything', async () => {
    const page = await vamp.open({ path: 'about.html', width: 1280, height: 800 });
    const names = await page.locator('.chips button').allTextContents();
    const wanted = await page.evaluate(() => window.vamp.screen.pages.slice(1, -1).map(({ name }) => name));
    assert.deepEqual(names, wanted);
    for (const [i, name] of names.entries()) {
      await page.evaluate(() => window.vamp.screen.go(0));
      await arrived(page, 0);
      await button(page, name).first().click();
      await arrived(page, i + 1);
    }
  });
});

describe('the guitar above the words', () => {
  it('moves by itself, but not if somebody has asked for less movement', async () => {
    const moved = async (calm) => {
      const page = await vamp.open({ path: 'slides.html', calm });
      return page.evaluate(async () => {
        const { hand } = window.vamp.engine.stage;
        const seen = new Set();
        for (let i = 0; i < 10; i++) {
          await window.run(0.1);
          seen.add(hand.y.toFixed(2));
        }
        return seen.size;
      });
    };
    assert.ok((await moved(false)) > 6);
    assert.equal(await moved(true), 1);
  });

  it('sounds only while the sound is on', async () => {
    const page = await vamp.open({ path: 'slides.html', width: 1280, height: 800 });
    const heard = (seconds) =>
      page.evaluate(async (s) => {
        window.heard.length = 0;
        await window.run(s);
        return window.heard.length;
      }, seconds);
    await page.evaluate(() => {
      window.listen();
      window.vamp.screen.go(1);
    });
    assert.equal(await heard(4), 0);
    await page.keyboard.press('Space');
    assert.ok((await heard(9)) > 40, 'the space bar turns it on');
    await page.keyboard.press('ArrowDown');
    assert.ok((await heard(9)) > 40, 'and it stays on from page to page');
    await button(page, 'Sound off').click();
    await heard(0.5);
    assert.equal(await heard(4), 0, 'the button turns it off');
    await button(page, 'Sound on').click();
    await page.keyboard.press('Space');
    assert.equal((await stateOf(page)).loud, false, 'the space bar does not press the button once more');
    assert.deepEqual(page.errors, []);
  });

  it('follows every button on every page', async () => {
    for (const path of PAGES) {
      const page = await vamp.open({ path, width: 1280, height: 800 });
      const wrong = await page.evaluate(async () => {
        const { screen, engine } = window.vamp;
        const out = [];
        for (const [i, { tries = [], s, name, cap }] of screen.pages.entries()) {
          screen.go(i);
          await window.run(0.02);
          for (const [j, [word, change]] of tries.entries()) {
            const buttons = screen.at().querySelectorAll('[role=group] :is(.pill, .tin button)');
            buttons[j].click();
            await window.run(0.02);
            const { stage, player } = engine;
            const { bpm = player.bpm, capo = 0 } = { ...s, ...change };
            const is = [player.bpm, engine.capoAt, engine.inst, engine.bare, engine.front, engine.left];
            const wanted = [
              bpm,
              capo,
              change.inst || s.inst || 'guitar',
              !!{ ...s, ...change }.bare,
              !!change.front,
              !!change.left,
            ];
            const strokes = String(engine.p.steps) === String(screen.scene().pattern.steps);
            const pressed = screen.at().querySelectorAll('[role=group] [aria-pressed=true]').length;
            if (String(is) !== String(wanted) || !strokes || pressed !== (change.dice ? 0 : 1) || !stage) {
              out.push([name || cap, word, is, wanted, strokes, pressed]);
            }
          }
        }
        return out;
      });
      assert.deepEqual(wrong, [], path);
      assert.deepEqual(page.errors, [], path);
    }
  });

  it('plays what somebody taps', async () => {
    const page = await vamp.open({ path: 'slides.html' });
    const at = await page.evaluate(() => window.vamp.screen.pages.findIndex(({ s }) => s.make));
    await page.evaluate((i) => window.vamp.screen.go(i), at);
    await arrived(page, at);
    const kinds = () => page.evaluate(() => window.vamp.engine.p.steps.join(''));
    const first = page.locator('.page[data-here=true] .stroke').first();
    assert.equal(await kinds(), '10110121');
    for (const [name, steps] of [
      ['1, down strum', '20110121'],
      ['1, down chuck', '00110121'],
      ['1, down ghost', '10110121'],
    ]) {
      assert.equal(await first.getAttribute('aria-label'), name);
      await first.click();
      await page.evaluate(() => window.run(0.05));
      assert.equal(await kinds(), steps);
    }
  });

  it('turns the lights off and on', async () => {
    const page = await vamp.open({ path: 'about.html' });
    const looks = () =>
      page.evaluate(() => {
        const { scene, state } = window.vamp.screen;
        const { dark, mono } = scene.call(window.vamp.screen);
        return [dark, mono, state.picked[state.page]];
      });
    const moon = page.locator('.top .round').nth(1);
    assert.equal(await moon.getAttribute('aria-label'), 'Lights off');
    await moon.click();
    assert.deepEqual(await looks(), [true, false, 0]);
    assert.equal(await moon.getAttribute('aria-label'), 'Lights on');
    await moon.click();
    assert.deepEqual(await looks(), [false, false, 0]);
    // On the page about colours, the moon presses the button that fits.
    const at = await page.evaluate(() => window.vamp.screen.pages.findIndex(({ name }) => name === 'Colours'));
    await page.evaluate((i) => window.vamp.screen.go(i), at);
    await arrived(page, at);
    assert.deepEqual(await looks(), [true, false, 0], 'its first button is "Lights off"');
    await moon.click();
    assert.deepEqual(await looks(), [false, false, 3]);
    await button(page, 'Both').click();
    assert.deepEqual(await looks(), [true, true, 2]);
    await moon.click();
    assert.deepEqual(await looks(), [false, true, 1]);
  });

  it('is yours: the hand and the lights are the same as in the app', async () => {
    const page = await vamp.open({ path: 'about.html', settings: { left: true, tone: 4, dark: true } });
    const { left, tone, dark } = await page.evaluate(() => window.vamp.screen.scene());
    assert.deepEqual([left, tone, dark], [true, 4, true]);
  });
});

describe('the ways out', () => {
  it('lead to the app and to the other page', async () => {
    for (const [path, other] of [PAGES, [...PAGES].reverse()]) {
      const page = await vamp.open({ path });
      const links = await page.locator('.tour a').evaluateAll((all) => all.map((a) => [a.textContent, a.pathname]));
      assert.deepEqual(
        links.map(([, to]) => to),
        ['/', '/', `/${other}`],
        path,
      );
      await page.keyboard.press('End');
      await page.locator(`a[href="${other}"]`).click();
      await page.waitForURL(`**/${other}`);
      await page.getByRole('link', { name: 'Open Vamp' }).first().click();
      await until(page, () => document.querySelector('.app, .first'));
    }
  });

  it('copies the link', async () => {
    const page = await vamp.open({ path: 'slides.html' });
    if (NAME === 'chromium') {
      await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    } else {
      // No other browser lets a test look into the clipboard. Here is a piece of paper instead.
      await page.evaluate(() => {
        let paper = '';
        navigator.clipboard.writeText = async (text) => {
          paper = text;
        };
        navigator.clipboard.readText = async () => paper;
      });
    }
    await page.keyboard.press('End');
    await button(page, 'Copy link').click();
    await page.getByRole('status').filter({ hasText: 'The link is copied.' }).waitFor();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), vamp.address);
  });
});
