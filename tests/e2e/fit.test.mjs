// Does everything fit? On small phones and large screens, with a notch and without one, with the shortest pattern and the fullest one:
// nothing leaves the page, no button lies over another one, and no word is cut off.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAME } from '../../tools/browser.mjs';
import { each, setup } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const SIZES = [
  [320, 454],
  [320, 568],
  [360, 640],
  [375, 548],
  [375, 667],
  [390, 664],
  [390, 844],
  [430, 390],
  [430, 740],
  [430, 932],
  [568, 320],
  [667, 375],
  [740, 360],
  [844, 390],
  [932, 430],
  [768, 954],
  [768, 1024],
  [820, 1180],
  [1024, 700],
  [1024, 768],
  [1200, 549],
  [1280, 720],
  [1366, 650],
  [1440, 900],
  [1920, 1080],
  [2560, 1300],
].map(([width, height]) => ({ width, height, touch: width < 1000 }));

// Small windows on a computer. With a mouse there are words under Play, if there is room for them.
const WINDOWS = [
  [700, 900],
  [740, 520],
  [844, 400],
  [1000, 600],
].map(([width, height]) => ({ width, height, touch: false }));

// iPhones with a notch or an island. From the home screen: upright, where the page begins below the clock, and on their side. And on
// their side below the bars of Safari.
const NOTCHES = [
  [375, 812, 50],
  [390, 844, 47],
  [393, 852, 59],
  [402, 874, 62],
  [440, 956, 62],
].flatMap(([width, height, notch]) => [
  { width, height: height - notch, edges: { bottom: 34 } },
  { width: height, height: width, edges: { left: notch, right: notch, bottom: 21 } },
  { width: height, height: width - 50, edges: { left: notch, right: notch, bottom: 21 } },
]);

// Phones, tablets and computers that are not up to date: there the lines of a text break wherever they are full.
const OLD = [
  [320, 568],
  [375, 548],
  [375, 667],
  [667, 375],
  [768, 954],
  [1024, 700],
  [1280, 720],
].map(([width, height]) => ({ width, height, touch: width < 1200, old: true }));

const ALL = [...SIZES, ...WINDOWS, ...(NAME === 'chromium' ? [...NOTCHES, ...OLD] : [])];

const sizeOf = ({ width, height, edges, old }) =>
  `${width} x ${height}${edges ? ' with a notch' : ''}${old ? ' in an older browser' : ''}`;

/* ---------- a ruler for the page ---------- */

function bringRuler() {
  const boxOf = (el) => el.getBoundingClientRect();
  const seen = (selector, inside = document) =>
    [...inside.querySelectorAll(selector)].filter((el) => {
      const { width, height } = boxOf(el);
      return width && height && getComputedStyle(el).visibility === 'visible';
    });
  const nameOf = (el) => (el.getAttribute('aria-label') || el.value || el.textContent).trim().slice(0, 24);
  // How much two boxes lie over each other, from side to side and from top to bottom.
  const shared = (a, b) => [
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  ];
  // Pairs of things that lie over each other by more than a hair.
  const pairs = (things, x = 2, y = 2) =>
    things.flatMap(({ name, box }, i) =>
      things
        .slice(i + 1)
        .filter((other) => shared(box, other.box)[0] > x && shared(box, other.box)[1] > y)
        .map((other) => `"${name}" lies over "${other.name}"`),
    );
  // Only the letters, without the room around them.
  const lettersOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  // A word in the middle of a line has no width of its own.
  const cut = (el) => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline';
  // What the notch leaves of the page.
  const room = () => {
    const ruler = document.body.appendChild(document.createElement('div'));
    ruler.style.cssText = `position: fixed; visibility: hidden; top: env(safe-area-inset-top, 0px); left: env(safe-area-inset-left, 0px);
      right: env(safe-area-inset-right, 0px); bottom: env(safe-area-inset-bottom, 0px)`;
    const box = boxOf(ruler);
    ruler.remove();
    return box;
  };
  const outside = (elements, frame) =>
    elements
      .filter((el) => {
        const box = boxOf(el);
        return (
          box.left < frame.left - 1 ||
          box.right > frame.right + 1 ||
          box.top < frame.top - 1 ||
          box.bottom > frame.bottom + 1
        );
      })
      .map((el) => `"${nameOf(el)}" leaves the page`);
  window.ruler = { boxOf, seen, nameOf, shared, pairs, lettersOf, cut, room, outside };
}

async function open(options) {
  const page = await vamp.open(options);
  await page.evaluate(bringRuler);
  await page.run(0.3);
  return page;
}

/* ---------- the app ---------- */

// Lays one pattern after the other on the strip, with and without labels, and measures. Gives back what is wrong.
async function measureApp(making) {
  const { makePattern } = await import('/js/core/pattern.js');
  const { boxOf, seen, nameOf, shared, pairs, lettersOf, room, outside } = window.ruler;
  const { screen, engine } = window.vamp;
  const { stage } = engine;
  const frame = room();
  const wrong = [];
  const patterns = {
    eighths: [2, 2, 2, 2],
    'a mix': [2, 4, 3, 2],
    sixteenths: [4, 4, 4, 4],
    'three beats of triplets': [3, 3, 3],
    'fast triplets': [6, 6, 6, 6],
    '32nds': [8, 8, 8, 8],
    'six beats of 32nds': Array(6).fill(8),
  };
  const labels = {
    '': [''],
    ' with labels': ['>', 'm', '', 'mL', '', 'b'],
    ' with all labels': ['>m:80b:30L', 'm:80M', '>', '>b:70H', '', '>m:100b:100M'],
  };
  if (making) {
    screen.makeNew();
  }
  for (const [pattern, pers] of Object.entries(patterns)) {
    for (const [with_, marks] of Object.entries(labels)) {
      for (const tool of making ? ['strum', 'palm'] : ['']) {
        const n = pers.reduce((a, b) => a + b);
        if (tool) {
          screen.takeTool(tool);
        }
        screen.change(
          makePattern({
            pers,
            steps: Array.from({ length: n }, (_, i) => [1, 1, 2, 1, 0, 1][i % 6]),
            marks: Array.from({ length: n }, (_, i) => marks[i % marks.length]),
          }),
        );
        await window.run(0.1);
        engine.fit();
        stage.glide(1);
        await window.run(0.02);
        const full = pattern === 'six beats of 32nds' || with_ === ' with all labels';
        const say = (what) => wrong.push(`${pattern}${with_}${tool === 'palm' ? ', bars' : ''}: ${what}`);

        // It has to fit. Only a pattern that is as full as it can be may scroll, and a little earlier the smallest phone of all and a phone
        // on its side. Then Play is at the end.
        const page = document.querySelector('.page');
        const tall = page.scrollHeight - page.clientHeight;
        const tiny = frame.width < 330 && frame.height < 480;
        const most = full ? 200 : tiny ? 110 : n > 16 && frame.height < 400 ? 40 : 1;
        if (tall > most) {
          say(`too tall by ${tall}`);
        }
        if (page.scrollWidth > page.clientWidth + 1) {
          say(`too wide by ${page.scrollWidth - page.clientWidth}`);
        }
        const buttons = seen('.page button, .page input');
        const strokes = seen('.step, .level');
        if (tall <= 1) {
          outside(buttons, frame).forEach(say);
        } else {
          page.scrollTop = tall;
          outside(seen('.play, .strip'), frame).forEach(say);
          page.scrollTop = 0;
        }
        pairs(buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))).forEach(say);
        if (Math.min(...strokes.map((el) => boxOf(el).width)) < 8.5) {
          say('the picks are too small');
        }
        const chords = document.querySelector('.chords');
        if (chords.scrollWidth > chords.clientWidth + 1) {
          say('the chords are cut off');
        }
        // Three letters above a pick need 18 pixels. Less than that is left only for 32nds on the smallest pages.
        const words = seen('.labels > span').filter((el) => el.textContent);
        if (boxOf(document.querySelector('.line')).width / screen.state.pattern.fine > 18) {
          pairs(
            words.map((el) => ({ name: el.textContent, box: lettersOf(el.firstChild) })),
            0.5,
            5,
          ).forEach(say);
        }

        // Beats that share a line are equally wide, and all counts of a beat stand next to each other.
        const beats = seen('.beat').map(boxOf);
        const share = Math.min(
          beats.length,
          Math.round(boxOf(document.querySelector('.strip')).width / beats[0].width),
        );
        if (beats.filter((box) => Math.abs(box.top - beats[0].top) < 2).length !== share) {
          say('a beat falls into the next line');
        }
        if (
          seen('.counts').some((el) => {
            const tops = [...el.querySelectorAll('span')].map((count) => boxOf(count).top);
            return Math.max(...tops) - Math.min(...tops) > 2;
          })
        ) {
          say('a count falls into the next line');
        }

        // The name and the picks, and the words under Play.
        const strip = boxOf(document.querySelector('.strip'));
        const side = boxOf(document.querySelector('.side'));
        if (shared(side, strip)[0] > 0 && shared(side, strip)[1] > 6) {
          say('the name lies over the picks');
        }
        const [hint] = seen('.play-hint');
        const counts = seen('.kind, .counts').map(lettersOf);
        if (hint && counts.some((box) => shared(box, boxOf(hint))[0] > 1 && shared(box, boxOf(hint))[1] > 1)) {
          say('the words under Play lie over the counts');
        }
        // The dark neck of the guitar must not lie behind dark words.
        const edges = [1, -1].map((s) => stage.onScreen([-9, s * stage.wood.neck, 0]).y);
        const neck = { top: Math.min(...edges), bottom: Math.max(...edges) };
        const lies = (selector, by) =>
          seen(selector).some((el) => Math.min(neck.bottom, boxOf(el).bottom) - Math.max(neck.top, boxOf(el).top) > by);
        if (making && lies('.count', 9)) {
          say('the neck lies under the ways to count');
        }
        if (
          making &&
          lies('.name-row input', 12) &&
          getComputedStyle(document.querySelector('.name-row')).borderRadius === '0px'
        ) {
          say('the neck lies under the name');
        }
      }
    }
  }
  return wrong;
}

describe('the app, with every kind of pattern', () => {
  for (const making of [false, true]) {
    it(making ? 'while you make one' : 'while you play one', async () => {
      const wrong = [];
      await each(ALL, async (size) => {
        const page = await open(size);
        const found = await page.evaluate(measureApp, making);
        wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
        await page.context().close();
      });
      assert.deepEqual(wrong, []);
    });
  }
});

/* ---------- the windows ---------- */

async function measureWindows() {
  const { boxOf, seen, nameOf, pairs, cut, room } = window.ruler;
  const { screen } = window.vamp;
  const wrong = [];
  const frame = room();
  for (const inst of ['guitar', 'ukulele']) {
    screen.setInstrument(inst);
    for (const left of [false, true]) {
      screen.setHand(left, screen.state.tone);
      for (const name of ['patterns', 'you', 'keys', 'about', 'capo', 'chords', 'shape']) {
        screen.openSheet(name === 'shape' ? 'chords' : name);
        await window.run(0.1);
        const press = async (word) => {
          const button = seen('.sheet button').find((el) => el.textContent.trim() === word);
          if (button) {
            button.click();
            await window.run(0.1);
          }
        };
        if (name === 'shape') {
          await press('Change the shape');
        }
        const [sheet] = seen('.sheet');
        const say = (what) => wrong.push(`${name}, ${inst}${left ? ', left-handed' : ''}: ${what}`);
        const box = boxOf(sheet);
        if (
          box.left < frame.left - 1 ||
          box.right > frame.right + 1 ||
          box.top < frame.top - 1 ||
          box.bottom > window.innerHeight + 1
        ) {
          say(`leaves the page: ${[box.left, box.top, box.right, box.bottom].map(Math.round)}`);
        }
        if (cut(sheet)) {
          say(`too wide by ${sheet.scrollWidth - sheet.clientWidth}`);
        }
        const buttons = seen('button, input, a', sheet);
        buttons
          .filter((el) => !el.matches('.fret, input') && cut(el))
          .forEach((el) => say(`"${nameOf(el)}" is cut off`));
        pairs(buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))).forEach(say);
        // To the very end: the last line must not hide behind the edge of a phone.
        sheet.scrollTop = 99999;
        const last = Math.max(...seen('*', sheet).map((el) => boxOf(el).bottom));
        if (last > frame.bottom + 1 && last > box.bottom - 4) {
          say('the end of it lies under the edge');
        }
        await press('Cancel');
        screen.openSheet('');
        await window.run(0.1);
      }
    }
  }
  return wrong;
}

it('all windows, for right and left hands, on a guitar and a ukulele', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    const page = await open(size);
    const found = await page.evaluate(measureWindows);
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

/* ---------- the first minute, and after you stop ---------- */

async function measureFirst() {
  const { boxOf, seen, nameOf, shared, pairs, lettersOf, room, outside } = window.ruler;
  const { screen, engine } = window.vamp;
  const frame = room();
  const wrong = [];
  for (const step of ['choose', 'touch', 'up', 'miss', 'ghost', 'oops', 'fine']) {
    screen.go(step);
    await window.run(0.6);
    const say = (what) => wrong.push(`${step}: ${what}`);
    const buttons = seen('.first button');
    const words = seen('.first h1, .first .words p');
    outside([...buttons, ...words], frame).forEach(say);
    pairs([
      ...buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) })),
      ...words.map((el) => ({ name: nameOf(el), box: lettersOf(el) })),
    ]).forEach(say);
    // The whole hole can be seen: that is where the arrow is, and the eyes of the pick.
    const slot = boxOf(document.querySelector('.slot'));
    words.concat(buttons).forEach((el) => {
      const [x, y] = shared(slot, lettersOf(el));
      if (x > 3 && y > 3) {
        say(`"${nameOf(el)}" lies over the strings`);
      }
    });
    // At the first question nobody has to touch them yet.
    if (slot.left < frame.left || slot.right > frame.right || engine.stage.to0.R < (step === 'choose' ? 24 : 40)) {
      say('the strings are too small, or off the page');
    }
  }
  return wrong;
}

it('the first minute', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    const page = await open({ ...size, settings: null });
    const found = await page.evaluate(measureFirst);
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

async function measureAfter() {
  const { boxOf, seen, nameOf, pairs, lettersOf, cut, room, outside } = window.ruler;
  const { screen } = window.vamp;
  screen.playStop();
  await window.run(75);
  screen.playStop();
  await window.run(0.2);
  const [sheet] = seen('.after');
  if (!sheet) {
    return ['it does not open'];
  }
  const parts = seen('h2, p, .trail, dt, dd, button', sheet);
  const things = parts.map((el) => ({
    name: nameOf(el) || 'the path of the hand',
    box: el.matches('h2, p') ? lettersOf(el) : boxOf(el),
  }));
  const frame = room();
  return [
    ...outside(
      parts.filter((el) => !el.matches('.trail')),
      frame,
    ),
    ...pairs(things),
    ...(cut(sheet) || sheet.scrollHeight > sheet.clientHeight + 1 ? ['it has to scroll'] : []),
  ];
}

it('the window after you stop', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    for (const id of ['campfire', 'sixteens', 'sorts']) {
      const page = await open({ ...size, settings: { id, left: id === 'sorts' } });
      await page.evaluate(() => window.listen());
      const found = await page.evaluate(measureAfter);
      wrong.push(...found.map((what) => `${sizeOf(size)}, ${id}: ${what}`), ...page.errors);
      await page.context().close();
    }
  });
  assert.deepEqual(wrong, []);
});
