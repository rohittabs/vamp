// Presses everything in no particular order, and types whatever comes to mind. After every few presses the app must still make sense:
// the page shows the pattern that it has, you hear what is written, and the next time it opens the way you left it.
//
// The order comes from a number, so that a mistake can be made again: SEED=1234 node --test tests/e2e/surprise.test.mjs

import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { each, playBars, setup } from './helpers.mjs';

const SEED = Number(process.env.SEED) || 1;
const ROUNDS = 10;
const PRESSES = 40;

const PAGES = [
  { width: 390, height: 844 },
  { width: 844, height: 390 },
  { width: 1440, height: 900 },
];

// Every shortcut of the app and of the maker, and some keys that do nothing.
const KEYS = [...' duxg0159[]-+tmfivnbpecka?>lhwrjqz', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].concat(
  'Escape Enter Tab Backspace Delete Home End'.split(' '),
);

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

// Only what a finger can reach: nothing that is hidden, switched off or lies under something else. Gives back what it did.
async function pressAround({ seed, presses, keys }) {
  let last = seed;
  const random = () => {
    last = (last * 48271) % 2147483647;
    return last / 2147483647;
  };
  const one = (list) => list[Math.floor(random() * list.length)];
  const send = (el, type, x, y) =>
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: x, clientY: y, isPrimary: true }));
  const middle = (el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return [left + width / 2, top + height / 2, width];
  };
  const inReach = (el) => {
    const [x, y, width] = middle(el);
    const there = width && !el.disabled && document.elementFromPoint(x, y);
    return there && (el === there || el.contains(there));
  };
  const did = [];

  for (let i = 0; i < presses; i++) {
    const el = one([...document.querySelectorAll('.screen button, .screen input, .screen .fader')].filter(inReach));
    if (random() < 0.25) {
      const key = one(keys);
      (document.activeElement || document.body).dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, shiftKey: random() < 0.2 }),
      );
      did.push(`key ${key}`);
    } else if (el.matches('.fader')) {
      const [x, y] = middle(el);
      send(el, 'pointerdown', x, y);
      send(el, 'pointermove', x + 80 * random() - 40, y + 60 * random() - 30);
      send(el, 'pointerup', x, y);
      did.push(`drag ${el.getAttribute('aria-label')}`);
    } else if (el.matches('input')) {
      el.focus();
      el.value = one(['', '7', '88', '400', 'Rainy day', 'Bm7', 'G D/F# Em7 C', 'x', '<b>&"']);
      el.dispatchEvent(new Event('input', { bubbles: true }));
      if (random() < 0.7) {
        el.blur();
      }
      did.push(`type "${el.value}" into ${el.getAttribute('aria-label')}`);
    } else {
      el.focus();
      el.click();
      did.push(el.getAttribute('aria-label') || el.textContent.trim());
    }
    await window.run(0.05 + 0.2 * random());
  }
  return did;
}

// Back to the app, with every window closed and the music off. Gives back what it knows, and whether the page shows that.
async function lookAtIt() {
  const { vamp: app, run } = window;
  // Somebody asked for the first minute again.
  if (!app.screen.state.list) {
    [...document.querySelectorAll('.screen button')].find((el) => /Skip/.test(el.textContent)).click();
    await run(0.1);
  }
  const { screen, engine } = app;
  if (screen.state.playing) {
    screen.playStop();
  }
  if (screen.state.sheet) {
    screen.openSheet('');
  }
  await run(0.2);
  const { pattern, bpm, inst, capo, song, id, list, front, left, tone, dark, mono, bare, click, hear } = screen.state;
  const wrong = [];
  const count = (selector) => document.querySelectorAll(selector).length;
  if (count('.beat') !== pattern.pers.length || count('.step, .level') !== pattern.steps.length) {
    wrong.push('the strip shows another pattern');
  }
  if (count('.chord') + (document.querySelector('.more') ? 1 : 0) < Math.min(song.length, 2)) {
    wrong.push('chords are missing');
  }
  if (
    engine.p !== pattern ||
    engine.player.bpm !== bpm ||
    engine.inst !== inst ||
    engine.capoAt !== capo ||
    engine.sound.kind !== hear
  ) {
    wrong.push('the guitar plays something else');
  }
  if (bpm < 30 || bpm > 240 || capo < 0 || !song.length || song.length > 12) {
    wrong.push(`${bpm} beats a minute, capo ${capo}, ${song.length} chords`);
  }
  const { pers, steps, dirs, marks, swing } = pattern;
  const kept = { pers, steps, dirs, marks, swing: !!swing, bpm, inst, capo, id, front, left, tone, dark, mono, bare };
  return { wrong, kept: { ...kept, click, hear, patterns: list.length } };
}

it(`${PAGES.length * ROUNDS * PRESSES} presses`, async () => {
  const wrong = [];
  await each(PAGES, async (size) => {
    const page = await vamp.open(size);
    for (let round = 0; round < ROUNDS; round++) {
      const seed = SEED * 1000 + round * 10 + PAGES.indexOf(size);
      await page.evaluate(() => window.listen());
      const did = await page.evaluate(pressAround, { seed, presses: PRESSES, keys: KEYS });
      const was = await page.evaluate(lookAtIt);
      const found = [...was.wrong];
      // The next time.
      await page.start();
      const is = await page.evaluate(lookAtIt);
      Object.keys(is.kept).forEach((name) => {
        const [a, b] = [was.kept[name], is.kept[name]].map((x) => JSON.stringify(x));
        if (a !== b) {
          found.push(`${name} was ${a}, and the next time it is ${b}`);
        }
      });
      found.push(...is.wrong, ...(await page.evaluate(playBars, 2)), ...page.errors.splice(0));
      if (found.length) {
        wrong.push(`${size.width} x ${size.height}, round ${round}: ${found.join('\n')}\nafter ${did.join(' > ')}`);
      }
      await page.evaluate(() => window.vamp.screen.playStop());
    }
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});
