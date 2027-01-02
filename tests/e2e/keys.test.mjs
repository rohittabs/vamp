// The keyboard: every key of the list does what the list says, letters stay letters where you write, and Tab leads to every button.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SHORTCUTS } from '../../js/core/shortcuts.js';
import { each, setup, until } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const BIG = { width: 1280, height: 800 };

async function open(options) {
  const page = await vamp.open({ ...BIG, ...options });
  await page.evaluate(() => window.listen());
  await page.run(0.3);
  return page;
}

// What was heard since the last time.
const heard = (page) => page.evaluate(() => window.heard.splice(0));
const count = (page, what) => page.evaluate((list) => window[list].splice(0).length, what);

// A pattern in short: d and u are strums, x is a chuck, r is a rest and a dot is a ghost. And its marks.
const strokes = (page) =>
  page.evaluate(() => {
    const { steps, dirs } = window.vamp.screen.state.pattern;
    return steps.map((kind, i) => ['.', 'du'[dirs[i]], 'x', 'r'][kind]).join('');
  });
const marks = (page) => page.evaluate(() => window.vamp.screen.state.pattern.marks.join('|'));

describe('while you play', () => {
  for (const inst of ['guitar', 'ukulele']) {
    it(`you strum with the keys on a ${inst}`, async () => {
      const page = await open({ settings: { inst } });
      const song = await page.evaluate(() => window.vamp.engine.stage.song);
      const all = (chord) => chord.filter((note) => note !== null).length;
      const mode = () => page.evaluate(() => window.vamp.engine.player.mode);

      for (const [key, up] of [
        ['ArrowDown', false],
        ['ArrowUp', true],
        ['d', false],
        ['u', true],
        ['D', false],
        ['U', true],
      ]) {
        await heard(page);
        const now = await page.evaluate(() => window.time());
        await page.type(key);
        const notes = await heard(page);
        assert.ok(
          notes.length && notes.every((note) => note.up === up && note.at - now < 0.07),
          `${key} strums at once`,
        );
        assert.ok(up || notes.length === all(song[0]), `${key} plays all strings of the chord`);
        await page.run(0.4);
        assert.deepEqual(await heard(page), [], 'and only once');
      }

      // Twelve quick ones, faster than any hand.
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(i % 2 ? 'ArrowUp' : 'ArrowDown');
        await page.run(0.07);
      }
      const quick = await heard(page);
      assert.equal(quick.filter((note, i) => !i || quick[i - 1].up !== note.up).length, 12);

      await page.type('x');
      assert.deepEqual([await count(page, 'chucks'), await count(page, 'heard')], [1, 0], 'X is one chuck');

      await page.keyboard.down('d');
      await page.keyboard.down('d');
      await page.keyboard.down('d');
      await page.keyboard.up('d');
      await page.run(0.1);
      assert.equal(await count(page, 'heard'), all(song[0]), 'held down it is one strum');

      for (const key of [2, 3, 4, 1, 3]) {
        await page.type(String(key));
        const notes = await heard(page);
        assert.ok(
          notes.length > 1 && notes.every(({ string, note }) => note === song[key - 1][string]),
          `chord ${key}`,
        );
        assert.equal(
          await page
            .locator('.chord')
            .nth(key - 1)
            .getAttribute('aria-current'),
          'true',
        );
      }
      await page.type('7');
      assert.equal(await count(page, 'heard'), 0, 'there is no seventh chord');
      await page.type('ArrowDown');
      assert.ok(
        (await heard(page)).every(({ string, note }) => note === song[2][string]),
        'the arrows stay on the chord',
      );

      // Your own stroke stops the music.
      await page.type('Space');
      await page.run(6);
      await page.type('d');
      assert.equal(await mode(), 'rest');
      await page.run(0.5);
      await heard(page);
      await page.run(6);
      assert.deepEqual(
        [await count(page, 'heard'), await page.evaluate(() => window.vamp.engine.stage.busy())],
        [0, false],
      );
      assert.deepEqual(page.errors, []);
    });
  }

  it('Space, Esc, the speed and the metronome', async () => {
    const page = await open({ settings: { bpm: 70 } });
    const bpm = () => page.evaluate(() => [window.vamp.screen.state.bpm, window.vamp.engine.player.bpm]);
    for (const [key, want] of [
      ['[', 65],
      [']', 70],
      ['-', 69],
      ['+', 70],
      ['=', 71],
    ]) {
      await page.type(key);
      assert.deepEqual(await bpm(), [want, want], key);
    }
    for (let i = 0; i < 4; i++) {
      await page.keyboard.down('[');
    }
    await page.keyboard.up('[');
    assert.deepEqual(await bpm(), [51, 51], 'held down it goes on');

    const field = page.getByRole('textbox', { name: /^Beats a minute/ });
    const inField = () => field.evaluate((el) => el === document.activeElement);
    await page.type('t');
    assert.ok(await inField());
    await page.keyboard.type('93');
    await page.type('Enter');
    assert.deepEqual([await bpm(), await inField()], [[93, 93], false]);
    await page.type('t');
    await page.keyboard.type('12d0');
    assert.deepEqual(
      [await field.inputValue(), await count(page, 'heard')],
      ['120', 0],
      'a letter is not for a number',
    );
    await page.type('Escape');
    assert.equal(await inField(), false);
    await page.type('t');
    await page.keyboard.type('80');
    await page.type('Space');
    assert.deepEqual([await bpm(), await page.state('playing')], [[80, 80], true], 'type and play');

    await page.run(5);
    assert.ok((await count(page, 'knocks')) > 3);
    await page.type('m');
    await page.run(0.3);
    await count(page, 'knocks');
    await page.run(4);
    assert.deepEqual([await count(page, 'knocks'), (await count(page, 'heard')) > 10], [0, true]);
    await page.type('m');
    await page.run(3);
    assert.ok((await count(page, 'knocks')) > 2);
    await page.type('Escape');
    assert.equal(await page.state('playing'), false, 'Esc stops');
  });

  it('a click or a tap into a number or a name selects all of it, and what you type takes its place', async () => {
    for (const [touch, options] of [
      [false, {}],
      [true, { width: 390, height: 844 }],
    ]) {
      const page = await open({ settings: { bpm: 70 }, touch, ...options });
      const tempo = page.getByRole('textbox', { name: /^Beats a minute/ });
      const volume = page.locator('.level[data-stroke="2"] .number');
      const name = page.getByRole('textbox', { name: 'The name of your chord' });
      const go = (field) => (touch ? field.tap() : field.click());
      const cursor = (field) => field.evaluate((el) => el.selectionStart === el.selectionEnd);
      const type = async (field, text) => {
        await go(field);
        await page.waitForTimeout(200);
        assert.equal(await cursor(field), false, `${text}: all of it is selected`);
        await page.keyboard.type(text);
        assert.equal(await field.inputValue(), text);
      };
      await type(tempo, '93');
      await page.waitForTimeout(600); // two quick taps select a word
      await go(tempo);
      await page.waitForTimeout(200);
      assert.ok(await cursor(tempo), 'the second time it only puts the cursor there');
      await page.keyboard.press('Enter');
      assert.equal(await page.state('bpm'), 93);

      await page.type('c');
      await page.press('Change the shape');
      await type(name, 'Mine');
      await page.press('Cancel');
      await page.press('Done');
      await page.press('Make your own');
      await page.press('Volume of every stroke');
      await type(volume, '35');
      await page.keyboard.press('Enter');
      assert.equal(await marks(page), '||35|||||');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('other patterns, other looks, and all windows', async () => {
    const page = await open();
    const first = await page.state('id');
    await page.type('ArrowRight');
    const second = await page.state('id');
    assert.notEqual(second, first);
    await page.type('ArrowLeft', 'ArrowLeft', 'ArrowRight');
    assert.equal(await page.state('id'), first);
    await page.type(...Array(13).fill('ArrowRight'));
    assert.equal(await page.state('id'), first, 'thirteen on, and you are home');

    for (const [key, name, on, off] of [
      ['f', 'bare', true, false],
      ['v', 'front', true, false],
      ['n', 'dark', true, false],
      ['b', 'mono', true, false],
      ['i', 'inst', 'ukulele', 'guitar'],
    ]) {
      await page.type(key);
      assert.equal(await page.state(name), on, key);
      await page.type(key);
      assert.equal(await page.state(name), off, `${key} again`);
    }

    const sheet = page.getByRole('dialog');
    for (const [key, name] of [
      ['p', 'Choose a pattern'],
      ['c', 'Your chords'],
      ['k', 'Capo'],
      ['a', 'About Vamp'],
      ['?', 'Keyboard shortcuts'],
    ]) {
      for (const way of [key, 'Escape']) {
        await page.type(key);
        assert.deepEqual([await sheet.count(), await sheet.getAttribute('aria-label')], [1, name]);
        assert.ok(await sheet.evaluate((el) => el === document.activeElement), 'the keyboard is in the window');
        await page.type(way);
        assert.equal(await sheet.count(), 0, `${way} closes it`);
      }
    }
    await page.type('p', 'c');
    assert.deepEqual(
      [await sheet.count(), await sheet.getAttribute('aria-label')],
      [1, 'Your chords'],
      'one at a time',
    );
    await heard(page);
    await page.type('ArrowDown');
    assert.equal(await count(page, 'heard'), 0, 'the arrows belong to the window');
    await page.type('d');
    assert.ok((await count(page, 'heard')) > 1, 'D plays the chord that you look at');
    await page.type('Escape');

    // What belongs to the browser is not ours.
    const was = await page.evaluate(() => JSON.stringify(window.vamp.screen.state));
    await page.type('Control+d', 'Alt+d', 'Control+c', 'Meta+p', 'Alt+ArrowRight', 'F1');
    assert.equal(await page.evaluate(() => JSON.stringify(window.vamp.screen.state)), was);
    assert.equal(await count(page, 'heard'), 0);
    assert.deepEqual(page.errors, []);
  });
});

describe('while you make a pattern', () => {
  it('letters write strokes, and marks belong to the last one', async () => {
    const page = await open({ settings: { id: 'down' } });
    const cursor = () => page.state('cursor');
    await page.type('e');
    assert.ok(await page.getByRole('textbox', { name: 'Name of your pattern' }).isVisible());
    await page.type(...'dudu');
    assert.deepEqual([await strokes(page), await cursor()], ['dudud.d.', 3]);
    assert.equal(await page.locator('.step').nth(3).getAttribute('aria-current'), 'true');
    await page.type(...'xgdd');
    assert.equal(await strokes(page), 'dudux.dd');
    await page.type('u');
    assert.deepEqual([await strokes(page), await cursor()], ['uudux.dd', 0], 'after the last one comes the first');
    await page.type('ArrowRight', 'ArrowRight', 'u');
    assert.deepEqual([await strokes(page), await cursor()], ['uuuux.dd', 2]);

    for (const [keys, want, about] of [
      ['a', '>', 'accent'],
      ['p', '>m', 'palm mute'],
      [['ArrowUp', 'ArrowUp'], '>m:60', 'more of it'],
      ['85', '>m:85', 'or a number'],
      ['b30', '>m:85b:30', 'a brush, 30'],
      ['s', '>m:85b:30s', 'a staccato'],
      [['ArrowDown', 'ArrowDown'], '>m:85b:30s:40', 'a little longer'],
      ['m', '>m:85b:30s:40M', 'the middle strings'],
      ['l', '>m:85b:30s:40L', 'the bass'],
      ['h', '>m:85b:30s:40H', 'the treble'],
    ]) {
      await page.type(...keys);
      assert.equal(await marks(page), `||${want}|||||`, about);
    }
    const labels = await page
      .locator('.step')
      .nth(2)
      .locator('.labels > *')
      .evaluateAll((all) =>
        all.filter((el) => el.getBoundingClientRect().width).map((el) => el.textContent || el.classList[0] || '>'),
      );
    assert.deepEqual(
      labels.sort(),
      ['>', 'P.M.', 'brush', 'dot', 'treble'].sort(),
      'all of it is written above the pick',
    );
    await page.type(...'hpsba');
    assert.equal(await marks(page), '|||||||', 'the same key takes it away');

    await page.type('ArrowRight', 'ArrowUp');
    assert.equal(await marks(page), '|||75||||', 'the arrows are the volume');
    await page.run(1.2);
    await page.type(...'100');
    assert.equal(await marks(page), '|||100||||');
    await page.run(1.2);
    await page.type('7');
    await page.run(1.2);
    await page.type('0');
    assert.equal(await marks(page), '|||5||||', 'a 0 that comes late is a new number, and never quite silent');

    await page.type('ArrowRight', 'ArrowRight', 'p');
    assert.deepEqual(
      [await strokes(page), await marks(page)],
      ['uuuuxudd', '|||5||m||'],
      'a ghost with a mark is a strum',
    );
    await page.type('ArrowLeft', 'a', '9', '0');
    assert.deepEqual([await strokes(page), await marks(page)], ['uuuuxudd', '|||5|>90|m||'], 'a chuck stays a chuck');

    await page.type('ArrowLeft', 'r', 'r');
    assert.equal(await strokes(page), 'uuurrudd', 'two rests');
    await page.type('ArrowUp');
    assert.equal(await marks(page), '|||5|>90|m||', 'a rest has no volume');
    await page.type('s');
    assert.deepEqual(
      [await strokes(page), await marks(page)],
      ['uuurdudd', '|||5|>s90|m||'],
      'with a mark it is a strum',
    );

    // The rest of the keys still work, and nothing is written while a window is open.
    await page.type('[', 'c');
    const was = await strokes(page);
    await page.type('d', 'u', 'Escape');
    assert.equal(await strokes(page), was);
    assert.equal(await page.state('click'), true, 'M was not the metronome');
    assert.deepEqual(page.errors, []);
  });

  it('Esc and E leave it and lose nothing, and Enter saves', async () => {
    const page = await open({ settings: { id: 'down' } });
    const at = () =>
      page.evaluate(() => {
        const { playing, edit, draft, sheet } = window.vamp.screen.state;
        return [playing && 'playing', edit && 'making', draft && 'not saved', sheet].filter(Boolean).join();
      });
    await page.type('e', 'u', 'u');
    const was = await strokes(page);
    await page.type('Space');
    assert.equal(await at(), 'playing,making');
    await page.type('Escape');
    assert.equal(await at(), 'making');
    await page.type('Escape');
    assert.deepEqual([await at(), await strokes(page)], ['not saved', was]);
    await page.type('e');
    assert.equal(await at(), 'making');
    await page.type('e');
    assert.equal(await at(), 'not saved');
    await page.type('ArrowRight');
    assert.deepEqual([await at(), await strokes(page)], ['not saved', was], 'an arrow does not throw it away');
    assert.match(await page.locator('.hint').first().textContent(), /^This one is not saved/);
    await page.type('e', 'Enter');
    assert.equal(await at(), '');
    assert.equal(await page.evaluate(() => window.vamp.screen.state.list.filter((l) => l.own).length), 1);
  });

  it('a name is a name, and Tab and Enter press buttons', async () => {
    const page = await open();
    await page.type('e');
    const name = page.getByRole('textbox', { name: 'Name of your pattern' });
    const was = await strokes(page);
    await name.fill('');
    await name.click();
    await page.keyboard.type('Mad bug, 1 2 3 [x]?');
    assert.deepEqual([await name.inputValue(), await strokes(page)], ['Mad bug, 1 2 3 [x]?', was]);
    await page.type('Escape');
    assert.ok(await page.evaluate(() => document.activeElement === document.body && window.vamp.screen.state.edit));
    const here = () => page.evaluate(() => document.activeElement.textContent.trim());
    for (let i = 0; i < 60 && (await here()) !== 'Swing'; i++) {
      await page.keyboard.press('Tab');
    }
    await page.type('Enter');
    assert.equal(await page.evaluate(() => window.vamp.screen.state.pattern.swing), true);
    await page.type('Space');
    assert.deepEqual(
      await page.evaluate(() => [window.vamp.screen.state.pattern.swing, window.vamp.screen.state.playing]),
      [false, false],
      'for them the space bar presses the button too',
    );
  });
});

it('the keys above are all keys of the list', async () => {
  // Every key that the list shows, as Playwright calls it, and where this file presses it.
  const text = SHORTCUTS.flatMap(({ title, items }) =>
    items.map(([keys, what]) => `${title}: ${keys.join(' ')}. ${what}`),
  );
  assert.deepEqual(text, [
    'Play: Space. Play and stop',
    'Play: \u2193 \u2191. Strum it yourself, down and up. D and U do the same.',
    'Play: X. Your own chuck',
    'Play: 1 \u2026 9. Strum a chord of your song: the first, the second and so on',
    'Play: [ ]. Slower or faster by 5',
    'Play: - +. Slower or faster by 1',
    'Play: T. Type the tempo',
    'Play: M. Metronome on or off',
    'Play: H. Hear the strings, muted strings or a voice',
    'Play: \u2190 \u2192. Another pattern',
    'Hand and look: F. Fingers or a pick',
    'Hand and look: I. Guitar or ukulele',
    'Hand and look: V. From your eyes or from the front',
    'Hand and look: N. Lights off or on',
    'Hand and look: B. Black and white',
    'Open, and close again: P. All patterns',
    'Open, and close again: E. Make your own pattern, or change it',
    'Open, and close again: S. Share this pattern',
    'Open, and close again: C. Chords',
    'Open, and close again: K. Capo',
    'Open, and close again: A. About Vamp',
    'Open, and close again: ?. This list',
    'Open, and close again: Esc. Close, or stop',
    'While you make a pattern: D U. Write a down strum or an up strum. The next letter goes to the next stroke.',
    'While you make a pattern: X G R. Write a chuck, a ghost or a rest',
    'While you make a pattern: \u2190 \u2192. Choose a stroke',
    'While you make a pattern: A. Accent',
    'While you make a pattern: S. Staccato: short, with silence after it',
    'While you make a pattern: P. Palm mute',
    'While you make a pattern: B. Brush',
    'While you make a pattern: L M H. Only the bass, the middle or the treble strings',
    'While you make a pattern: \u2191 \u2193. Louder or softer. Right after P, B or S: more or less of that.',
    'While you make a pattern: 0 \u2026 9. Type how much, from 5 to 100. For example 7 0.',
    'While you make a pattern: Enter. Save',
  ]);
  // And the window shows exactly this list.
  const page = await open();
  await page.type('?');
  const shown = await page.locator('.key-sheet dt').evaluateAll((all) =>
    all.map((dt) => {
      const title = dt.closest('div').querySelector('h3').textContent;
      const keys = [...dt.querySelectorAll('kbd')].map((key) => key.textContent.trim()).join(' ');
      return `${title}: ${keys}. ${dt.nextElementSibling.textContent}`;
    }),
  );
  assert.deepEqual(shown, text);
});

it('Tab leads to every button that you see, and the browser shows where you are', async () => {
  await each(
    [{}, { settings: { id: 'chuck', inst: 'ukulele' } }, { width: 844, height: 390, touch: false }],
    async (options) => {
      const page = await open(options);
      for (const key of [null, 'e', 'p', 'c', 'k', 'a', '?']) {
        if (key) {
          await page.type(key);
        }
        const wanted = await page.evaluate(() => {
          const sheet = document.querySelector('.sheet');
          if (!sheet) {
            // From the top. Firefox would go on at the place where somebody has written last.
            document.body.tabIndex = -1;
            document.body.focus();
          }
          const all = [...document.querySelectorAll('.app :is(button, a, input, [tabindex="0"])')];
          window.waiting = new Set(
            all.filter((el) => {
              const box = el.getBoundingClientRect();
              const seen = box.width && box.height && getComputedStyle(el).visibility === 'visible';
              return seen && !el.disabled && el.tabIndex >= 0 && (!sheet || sheet.contains(el));
            }),
          );
          return window.waiting.size;
        });
        // Not further than to the last one, because then it goes on to the buttons of the browser.
        let waiting = wanted;
        for (let i = 0; waiting && i < wanted + 40; i++) {
          await page.keyboard.press('Tab');
          waiting = await page.evaluate(() => {
            const el = document.activeElement;
            if (window.waiting.delete(el)) {
              const { outlineStyle, outlineWidth, boxShadow } = getComputedStyle(el);
              const parts = [el, ...el.querySelectorAll('*')].map((x) => getComputedStyle(x));
              window.unseen = window.unseen || [];
              if (
                (outlineStyle === 'none' || outlineWidth === '0px') &&
                boxShadow === 'none' &&
                !parts.some((x) => x.outlineStyle !== 'none' && x.outlineWidth !== '0px')
              ) {
                window.unseen.push(el.outerHTML.slice(0, 80));
              }
            }
            return window.waiting.size;
          });
        }
        const left = await page.evaluate(() => [...window.waiting].map((el) => el.outerHTML.slice(0, 90)));
        assert.deepEqual(left, [], `after ${key}: ${JSON.stringify(options)}`);
        if (key) {
          await page.evaluate(() => document.activeElement.blur());
          await page.type(key === 'e' ? 'e' : 'Escape');
          await until(page, () => !window.vamp.screen.state.sheet);
        }
      }
      assert.deepEqual(await page.evaluate(() => window.unseen), []);
      await page.context().close();
    },
    // One after the other: only one window at a time has the keyboard.
    1,
  );
});
