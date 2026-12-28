// The first minute, for somebody who has never strummed: with a finger, with a mouse, with the buttons only and with the keyboard only.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup, until } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const headline = (page) => page.locator('h1').textContent();

// Opens Vamp for the very first time.
async function firstVisit(options) {
  const page = await vamp.open({ settings: null, ...options });
  await page.evaluate(() => window.listen());
  await page.run(0.5);
  assert.equal(await headline(page), 'Guitar or ukulele?');
  return page;
}

// How many strings sounded since the last time.
const strings = (page) => page.evaluate(() => window.heard.splice(0).length);

// The app is open, with this instrument, and nothing went wrong on the way.
async function inTheApp(page, inst) {
  await until(page, () => window.vamp.screen.state.song);
  assert.equal(await page.evaluate(() => window.vamp.screen.state.inst), inst);
  assert.ok(await page.getByRole('button', { name: 'Play', exact: true }).isVisible());
  assert.deepEqual(page.errors, []);
}

describe('from the first question to the app', () => {
  for (const [how, options] of [
    ['with a finger on a small phone', { width: 320, height: 568 }],
    ['with a finger on a phone', {}],
    ['with a finger on a phone on its side', { width: 844, height: 390 }],
    ['with a finger on a tablet', { width: 820, height: 1180, touch: true }],
    ['with a mouse', { width: 1280, height: 800 }],
    ['with less movement', { width: 1280, height: 800, calm: true }],
    ['on a device without 3D', { flat: true }],
  ]) {
    it(how, async () => {
      const page = await firstVisit(options);
      const { hand } = page;
      await page.press(/^Ukulele/);
      assert.equal(await page.evaluate(() => window.vamp.engine.stage.inst.id), 'ukulele');
      await page.press('This one');
      await page.run(1);
      assert.equal(await headline(page), 'Go on. Touch the strings.');
      await strings(page);

      await hand.take(-0.9);
      await hand.go(-0.9, 0.9);
      assert.equal(await headline(page), 'That was a strum.');
      assert.equal(await strings(page), 4, 'all four strings sound');
      await hand.go(0.9, -0.9);
      assert.equal(await headline(page), 'Now miss on purpose.');
      assert.ok((await strings(page)) > 0, 'and on the way back too');
      await hand.go(-0.9, 0.9);
      assert.equal(await headline(page), 'That was a ghost.');
      assert.equal(await strings(page), 0, 'a ghost makes no sound');
      await hand.letGo();
      await page.run(1);
      assert.equal(await headline(page), 'Oops. It fell in.');
      await hand.tap(0);
      await page.run(1);
      assert.equal(await headline(page), 'See? Nothing broke.');
      assert.deepEqual(
        await page.evaluate(() => [window.scrollX, window.scrollY, window.visualViewport.scale]),
        [0, 0, 1],
        'the page has not moved under the finger',
      );

      await page.press('Play something');
      await inTheApp(page, 'ukulele');
      // The next time there is no first minute, and the ukulele is still a ukulele.
      await page.start();
      await inTheApp(page, 'ukulele');
      await page.context().close();
    });
  }

  it('with the buttons only', async () => {
    const page = await firstVisit();
    await page.press('This one');
    const said = [];
    for (const button of ['Show me', 'Show me', 'Show me', 'Let go', 'Shake it out']) {
      await page.run(0.6);
      await strings(page);
      await page.press(button);
      await page.run(1.6);
      said.push([await headline(page), (await strings(page)) > 0]);
    }
    assert.deepEqual(said, [
      ['That was a strum.', true],
      ['Now miss on purpose.', true],
      ['That was a ghost.', false],
      ['Oops. It fell in.', false],
      ['See? Nothing broke.', false],
    ]);
    await page.press('Play something');
    await inTheApp(page, 'guitar');
  });

  it('with the keyboard only', async () => {
    const page = await firstVisit({ width: 1280, height: 800 });
    const here = () => page.evaluate(() => document.activeElement.textContent.trim());
    const tabTo = async (word) => {
      for (let i = 0; (await here()) !== word; i++) {
        assert.ok(i < 6, `Tab does not lead to "${word}"`);
        await page.keyboard.press('Tab');
      }
    };
    await tabTo('This one');
    await page.keyboard.press('Enter');
    // From here on the keyboard is always on the button that goes on.
    for (const button of ['Show me', 'Show me', 'Show me', 'Let go', 'Shake it out', 'Play something']) {
      assert.equal(await here(), button);
      await page.keyboard.press(button.length % 2 ? 'Enter' : 'Space');
      await page.run(2.2);
    }
    await inTheApp(page, 'guitar');
  });

  it('or not at all', async () => {
    const page = await firstVisit();
    await page.press('Skip');
    await inTheApp(page, 'guitar');
    await page.start();
    await inTheApp(page, 'guitar');
  });
});

it('the guitar says hello when you choose it, and the ukulele too', async () => {
  const page = await firstVisit();
  for (const [button, inst, strum] of [
    [/^Ukulele/, 'ukulele', 'C'],
    [/^Guitar/, 'guitar', 'G'],
  ]) {
    await page.press(button);
    assert.equal(await page.getByRole('button', { name: button }).getAttribute('aria-pressed'), 'true');
    await until(page, () => window.vamp.engine.stage.mode !== 'rest');
    await page.run(1.6);
    assert.equal(await strings(page), inst === 'guitar' ? 6 : 4, `it plays ${strum}`);
  }
  assert.deepEqual(page.errors, []);
});

it('after that hello your own strum counts, however quick it is, and so does "Show me"', async () => {
  for (const [button, all] of [
    [/^Ukulele/, 4],
    [/^Guitar/, 6],
  ]) {
    const helloFrom = async () => {
      const page = await firstVisit();
      await page.press(button);
      await until(page, () => window.vamp.engine.stage.mode !== 'rest');
      await page.run(1.6);
      await page.press('This one');
      await page.run(1);
      await strings(page);
      return page;
    };
    const shown = await helloFrom();
    await shown.press('Show me');
    await shown.run(1);
    assert.equal(await headline(shown), 'That was a strum.');
    await shown.context().close();

    for (const frames of [1, 3, 12]) {
      const page = await helloFrom();
      await page.hand.flick(-0.9, 0.9, frames);
      assert.equal(await headline(page), 'That was a strum.', `${all} strings in ${frames} frames`);
      const notes = await page.evaluate(() => window.heard.map((x) => [x.string, x.at]));
      assert.equal(await strings(page), all, `all of them sound, in ${frames} frames`);
      assert.ok(
        notes.every(([, at], i) => !i || at > notes[i - 1][1] + 0.004),
        'one after the other',
      );
      await page.hand.flick(0.9, -0.9, frames);
      assert.equal(await headline(page), 'Now miss on purpose.');
      await page.hand.flick(-0.9, 0.9, frames);
      assert.equal(await headline(page), 'That was a ghost.');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  }
});

it('it can be done again, and then everything is as it was', async () => {
  const settings = {
    id: 'shuffle',
    bpm: 77,
    inst: 'ukulele',
    chords: 'Am F',
    capo: 2,
    left: true,
    tone: 4,
    dark: true,
  };
  const page = await vamp.open({ settings });
  const kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('vamp.settings')));
  const was = await kept();
  await page.press('Vamp. About this app');
  await page.press('The first minute again');
  assert.equal(await headline(page), 'Guitar or ukulele?');
  assert.equal(await page.getByRole('button', { name: /^Ukulele/ }).getAttribute('aria-pressed'), 'true');
  await page.press('Skip');
  await inTheApp(page, 'ukulele');
  assert.deepEqual(await kept(), was);
  assert.equal(await page.locator('.chord').count(), 2);
});
