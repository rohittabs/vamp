// The window after you stop: only when somebody has played for a while, with the right numbers, and never in the way.

import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

// Plays a pattern for so many bars after the first one, that is for the hand alone, and stops.
const play = (page, bars) =>
  page.evaluate(async (n) => {
    const { screen, engine } = window.vamp;
    screen.playStop();
    const { p, bpm } = engine.player;
    await window.run(((n + 1) * p.beats * 60) / bpm - 0.15);
    screen.playStop();
    await window.run(0.2);
  }, bars);

const sheetOf = (page) => page.state('sheet');

async function open(settings) {
  const page = await vamp.open({ settings });
  await page.evaluate(() => window.listen());
  return page;
}

it('says how long it was, and counts every stroke', async () => {
  const page = await open({ id: 'chuck', bpm: 80 });
  await play(page, 61);
  assert.equal(await sheetOf(page), 'after');
  const sheet = page.locator('.after');
  assert.equal(await sheet.locator('h2').textContent(), 'Your hand never stopped.');
  assert.equal(await sheet.locator('p').textContent(), 'Three minutes of The chuck.');
  const steps = await page.evaluate(() => window.vamp.screen.state.pattern.steps);
  const many = (kind) => 61 * steps.filter((k) => k === kind).length;
  const rows = (await sheet.locator('dl > *').allTextContents()).map((text) => text.trim());
  assert.deepEqual(rows, [many(1), 'strums', many(2), 'chucks', many(0), 'ghosts', 0, 'wrong ones'].map(String));
  assert.match(
    await sheet.locator('.trail').getAttribute('aria-label'),
    /^The path of your hand over 1 plus 2 plus 3 plus 4 plus: .*\bchucks?\b.*, over and over$/,
  );
  assert.deepEqual(page.errors, []);
});

it('comes once for a pattern, and only after most of a minute', async () => {
  const page = await open({ id: 'both', bpm: 120 });
  await play(page, 15);
  assert.equal(await sheetOf(page), '', 'half a minute is too short');
  await play(page, 27);
  assert.equal(await sheetOf(page), 'after');
  await page.press('Close');
  await play(page, 27);
  assert.equal(await sheetOf(page), '', 'not again for the same one');
  await page.evaluate(() => {
    const { screen } = window.vamp;
    screen.choose(screen.state.list.find(({ id }) => id === 'miss'));
  });
  await play(page, 40);
  assert.equal(await sheetOf(page), 'after', 'but for another one');
});

it('does not come while somebody makes a pattern', async () => {
  const page = await open({ id: 'both', bpm: 120 });
  await page.press('Make your own');
  await play(page, 40);
  assert.equal(await sheetOf(page), '');
});

it('goes on with a button or a key', async () => {
  for (const [act, playing, sheet] of [
    [(page) => page.press('Once more'), true, ''],
    [(page) => page.keyboard.press('Space'), true, ''],
    [(page) => page.press('New pick'), false, 'patterns'],
    [(page) => page.press('Close'), false, ''],
    [(page) => page.keyboard.press('Escape'), false, ''],
  ]) {
    const page = await open({ id: 'down', bpm: 160 });
    await play(page, 40);
    assert.equal(await sheetOf(page), 'after');
    await act(page);
    await page.run(0.1);
    assert.deepEqual([await page.state('playing'), await sheetOf(page)], [playing, sheet], String(act));
    await page.context().close();
  }
});
