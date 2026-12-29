// A teacher sends a pattern, and a student opens it: on another device, on the very first visit, with something of their own in hand, and with a
// link that has lost a piece.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { playBars, setup, until } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const MINE = {
  id: 'own1',
  name: 'Sunday morning',
  look: 6,
  bpm: 92,
  pers: [2, 4, 3],
  swing: true,
  steps: [1, 1, 1, 0, 2, 1, 1, 0, 1],
  marks: ['>', 'b:30', 'm:80L', '', '', 'H', '', '', '40'],
  chords: [
    'C',
    'Am',
    { root: 7, kind: '', own: { name: 'Sunny G', inst: 'guitar', shape: [3, 2, 0, 0, 3, 3] }, up: 0 },
  ],
  capo: 2,
};

const teacher = (options) =>
  vamp.open({
    stored: { patterns: [MINE] },
    settings: { id: 'own1', bpm: 88, capo: 2, chords: MINE.chords },
    ...options,
  });

// What a page has in hand.
const inHand = (page) =>
  page.evaluate(() => {
    const { pattern, bpm, inst, capo, song } = window.vamp.screen.state;
    const { pers, swing, steps, dirs, marks } = pattern;
    return {
      name: document.querySelector('.title').textContent,
      colour: document.documentElement.style.getPropertyValue('--body'),
      strokes: JSON.stringify({ pers, swing, steps, dirs, marks }),
      song: JSON.stringify(song),
      ...{ bpm, inst, capo },
    };
  });

const says = (page) => page.evaluate(() => document.querySelector('.second .hint').textContent);
const button = (page) => page.evaluate(() => document.querySelector('.make-own').textContent.trim());
const kept = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('vamp.patterns') || '[]'));

// Opens the window with the link, copies it, and gives back what would be pasted: only what stands behind the address of the website.
async function copied(page) {
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (text) => {
      window.pasted = text;
    };
  });
  await page.press('Share this pattern');
  await page.press('Copy the link');
  await until(page, () => Boolean(window.pasted));
  const link = await page.evaluate(() => window.pasted);
  assert.ok(link.startsWith(`${vamp.address}#1`), link);
  await page.press('Done');
  return link.slice(vamp.address.length);
}

// As a tap on a link does while the page is open already.
async function follow(page, path) {
  await page.evaluate((hash) => {
    window.location.hash = hash;
  }, path);
  await until(page, () => !window.location.hash);
  await page.run(0.1);
}

describe('from a teacher to a student', () => {
  it('a pattern of your own arrives, on a phone where Vamp was never opened', async () => {
    const from = await teacher({ width: 1280, height: 800 });
    const path = await copied(from);
    const to = await vamp.open({ path, settings: null });
    assert.deepEqual(await inHand(to), await inHand(from));
    assert.equal((await inHand(to)).bpm, 88, 'the speed that the teacher sees');
    assert.equal(await says(to), 'Sent to you. Keep it, or just play it.');
    assert.equal(to.url(), vamp.address, 'the link is gone from the address');
    assert.deepEqual(await kept(to), [], 'nothing is kept that nobody wanted to keep');
    assert.deepEqual(await to.evaluate(playBars, 3), []);

    // It is still there after a break, and then it stays for good.
    await to.start('');
    assert.equal(await button(to), 'Keep it');
    await to.press('Keep it');
    await to.run(0.1);
    assert.deepEqual([await says(to), await button(to)], ['Saved, with its chords and its speed.', 'Change it']);
    await to.start('');
    assert.deepEqual(await inHand(to), await inHand(from));
    assert.deepEqual(
      (await kept(to)).map(({ name, capo, bpm }) => [name, capo, bpm]),
      [['Sunday morning', 2, 88]],
    );

    // The same link once more does not make a second one.
    await follow(to, path);
    assert.equal(await says(to), 'You have this one already.');
    assert.equal(await button(to), 'Change it');
    assert.equal((await kept(to)).length, 1);
    assert.deepEqual([...from.errors, ...to.errors], []);
    await Promise.all([from.context().close(), to.context().close()]);
  });

  it('one of ours arrives with your chords, your speed and your instrument', async () => {
    const from = await vamp.open({
      settings: { id: 'shuffle', inst: 'ukulele', chords: 'F Bb C7', bpm: 111, capo: 3 },
    });
    const path = await copied(from);
    const to = await vamp.open({ path, settings: { id: 'down', left: true, dark: true } });
    assert.deepEqual(await to.evaluate(() => [window.vamp.screen.state.id, window.vamp.screen.state.draft]), [
      'shuffle',
      null,
    ]);
    const [a, b] = [await inHand(from), await inHand(to)];
    assert.deepEqual({ ...b, colour: '' }, { ...a, colour: '' });
    assert.deepEqual(
      [await to.state('left'), await to.state('dark')],
      [true, true],
      'the hand and the look stay your own',
    );
    assert.equal(await says(to), 'Sent to you, with its chords and its speed.');
    assert.equal(await button(to), 'Make your own');
    assert.deepEqual([...from.errors, ...to.errors], []);
    await Promise.all([from.context().close(), to.context().close()]);
  });

  it('what the student was making is not lost, and neither is a pattern with the same name', async () => {
    const from = await teacher();
    const path = await copied(from);
    const other = { ...MINE, id: 'own7', steps: [1], marks: [], chords: 'G', bpm: 60 };
    const to = await vamp.open({ stored: { patterns: [other] } });
    await to.press('Make your own');
    await to.locator('.step').nth(1).click();
    await to.run(0.1);
    const { strokes } = await to.evaluate(() => ({ strokes: window.vamp.screen.state.pattern.steps }));
    await to.evaluate(() => window.vamp.screen.playStop());
    await follow(to, path);
    assert.equal(await says(to), 'Sent to you. Yours is in the list now.');
    assert.deepEqual(
      [await to.state('playing'), await to.evaluate(() => window.vamp.engine.player.mode)],
      [false, 'rest'],
    );
    assert.equal((await inHand(to)).strokes, (await inHand(from)).strokes);
    await to.type('e');
    const all = await kept(to);
    assert.deepEqual(
      all.map(({ name }) => name),
      ['Sunday morning', 'My pattern', 'Sunday morning 2'],
    );
    assert.deepEqual(all[1].steps, strokes);
    assert.deepEqual(all[0].steps.slice(0, 2), [1, 0], 'the first one is as it was');
    assert.equal(new Set(all.map(({ id }) => id)).size, 3);
    assert.deepEqual(to.errors, []);
    await Promise.all([from.context().close(), to.context().close()]);
  });

  it('a link that has lost a piece opens Vamp, and says so', async () => {
    const from = await teacher();
    const path = (await copied(from)).slice(0, -3);
    for (const settings of [null, { id: 'chuck', bpm: 77 }]) {
      const to = await vamp.open({ path, settings });
      assert.equal(await says(to), 'A piece of that link is missing. Ask for a new one.');
      assert.equal((await inHand(to)).name, settings ? 'The chuck' : 'The campfire');
      assert.equal(await to.state('bpm'), settings ? 77 : 70);
      assert.deepEqual(to.errors, []);
      await to.context().close();
    }
    await from.context().close();
  });
});

describe('the window with the link', () => {
  it('opens and closes with S, and the phone asks where to send it', async () => {
    const page = await teacher();
    await page.evaluate(() => {
      navigator.share = async (what) => {
        window.sent = what;
        throw Object.assign(new Error(), { name: window.trouble || 'AbortError' });
      };
    });
    await page.type('s');
    const shown = await page.evaluate(() =>
      [...document.querySelectorAll('.send .lead')].map((el) => el.innerText).join(),
    );
    assert.match(shown.replace(/\s+/g, ' '), /^Sunday morning ?C Am Sunny G, capo 2, 88 beats a minute, guitar$/);
    const note = () => page.evaluate(() => document.querySelector('.send .note').textContent);
    const before_ = await note();
    await page.press('Send it');
    await until(page, () => Boolean(window.sent));
    const { url, text } = await page.evaluate(() => window.sent);
    assert.equal(text, 'Strum along: Sunday morning');
    assert.equal(url, await page.inputValue('.send input'));
    assert.equal(await note(), before_, 'somebody who changed their mind hears nothing');
    await page.evaluate(() => {
      window.trouble = 'NotAllowedError';
    });
    await page.press('Send it');
    await page.run(0.1);
    assert.equal(await note(), 'That did not work here. Copy the link instead.');
    await page.type('s');
    assert.equal(await page.state('sheet'), '');
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  it('a browser that does not let the page copy still selects the link', async () => {
    const page = await teacher();
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('no'));
      document.execCommand = () => false;
    });
    await page.press('Share this pattern');
    await page.press('Copy the link');
    await until(page, () => document.querySelector('.send .note').textContent === 'Select the link and copy it.');
    const selected = await page.evaluate(() => {
      const { value, selectionStart, selectionEnd } = document.querySelector('.send input');
      return document.activeElement.value === value && selectionEnd - selectionStart === value.length;
    });
    assert.equal(selected, true);
    assert.deepEqual(page.errors, []);
    await page.context().close();
  });

  it('while you make a pattern, the link is the one that you hear', async () => {
    const page = await vamp.open({ width: 1280, height: 800 });
    await page.press('Make your own');
    await page.locator('.step').nth(1).click();
    await page.press('Your hand and your view');
    await page.locator('.links button', { hasText: 'Share this pattern' }).click();
    const path = (await page.inputValue('.send input')).slice(vamp.address.length);
    const to = await vamp.open({ path, settings: null });
    assert.equal((await inHand(to)).strokes, (await inHand(page)).strokes);
    assert.equal((await inHand(to)).name, 'My pattern');
    assert.deepEqual([...page.errors, ...to.errors], []);
    await Promise.all([page.context().close(), to.context().close()]);
  });
});
