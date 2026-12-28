// The song: your chords, typed and tapped, the capo, a guitar or a ukulele, and chord shapes of your own. The hand, the sound and the page
// always have to know the same song.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const SIZES = [
  [390, 844],
  [1440, 900],
];

const HOW = 'Tap a fret to put a finger there. Tap above the nut to mute a string.';

// What is on the page, in short. The notes are worked out here once more, from the open strings, the frets and the capo.
async function look() {
  const { shapeOf } = await import('/js/core/shapes.js');
  const { song, inst, capo, at, shaping } = window.vamp.screen.state;
  const { stage, player, sound } = window.vamp.engine;
  const strings = { guitar: [40, 45, 50, 55, 59, 64], ukulele: [67, 60, 64, 69] }[inst];
  const notes = song.map((c) => shapeOf(inst, c).map((fret, i) => (fret < 0 ? null : strings[i] + fret + capo)));
  const words = (selector) =>
    [...document.querySelectorAll(selector)].map((el) => el.textContent.replace(/\u00a0/g, ' ').trim());
  const text = (shape) => shape.map((fret) => (fret < 0 ? 'x' : fret.toString(36))).join('');
  const sheet = document.querySelector('.sheet');
  return {
    row: words('.chord-name').join('|'),
    chips: words('.chips:not(.yours) .chip:not(.plain)').join('|'),
    yours: words('.yours .chip').join('|'),
    shapes: song.map((c) => text(shapeOf(inst, c))).join(' '),
    pairs: words('.map > div').slice(1).join(' '),
    capo,
    at,
    title: words('.chord-title')[0],
    says: words('.sheet [role=status]')[0],
    sheet: sheet && sheet.getAttribute('aria-label'),
    name: shaping && document.querySelector('.called input').value,
    known: [stage.song, player.song, sound.song].every((x) => JSON.stringify(x) === JSON.stringify(notes)),
  };
}

async function open(options) {
  const page = await vamp.open(options);
  const ready = async () => {
    await page.evaluate(() => window.listen());
    await page.run(0.3);
  };
  page.again = async () => {
    await page.start();
    await ready();
  };
  page.chord = (i) => page.locator('.chord').nth(i).click();
  page.write = async (text) => {
    await page.press('Type');
    await page.getByRole('textbox', { name: /^Type your chords/ }).fill(text);
    await page.keyboard.press('Enter');
  };
  page.count = (name) => page.getByRole('button', { name, exact: true }).count();
  page.notes = () =>
    page.evaluate(() =>
      window.heard
        .splice(0)
        .map((note) => note.note)
        .join(' '),
    );
  await ready();
  return page;
}

async function sees(page, wanted, about) {
  const all = await page.evaluate(look);
  assert.deepEqual(Object.fromEntries(Object.keys(wanted).map((key) => [key, all[key]])), wanted, about);
  assert.ok(all.known, `${about || 'then'}: the hand and the sound know the same song`);
}

for (const [width, height] of SIZES) {
  // A phone has room for the short name only.
  const ukulele = width < 700 ? 'Uke' : 'Ukulele';

  describe(`your chords on ${width} x ${height}`, () => {
    it('are changed with a tap', async () => {
      const page = await open({ width, height });
      await sees(page, { row: 'G|D|Em|C' });
      await page.chord(1);
      await sees(page, { sheet: 'Your chords', title: 'D' });
      await page.press('A');
      await page.press('minor seven');
      await sees(page, { chips: 'G|Am7|Em|C', row: 'G|Am7|Em|C', title: 'Am7' });
      const kinds = page.getByRole('group', { name: 'Which kind' }).getByRole('button');
      const roots = page.getByRole('group', { name: 'Which note' }).getByRole('button');
      assert.deepEqual([await kinds.count(), await roots.count()], [12, 12]);
      for (const all of [kinds, roots]) {
        for (let i = 0; i < 12; i++) {
          await all.nth(i).click();
          await sees(page, {}, await page.locator('.chord-title').textContent());
        }
      }
      await page.press('B');
      await page.press('minor seven');
      await page.notes();
      await page.press('Hear it');
      assert.equal(await page.notes(), '47 50 57 59 66');

      await page.press('Add a chord');
      await sees(page, { chips: 'G|Bm7|Bm7|Em|C', at: 2 });
      await page.press('D');
      await page.press('seven');
      await sees(page, { chips: 'G|Bm7|D7|Em|C', row: 'G|Bm7|D7|Em' });
      assert.equal(await page.locator('.more').textContent(), '5 bars');
      await page.press('Take this chord out');
      await sees(page, { chips: 'G|Bm7|Em|C' });
      for (let i = 0; i < 8; i++) {
        await page.press('Add a chord');
      }
      assert.equal(await page.count('Add a chord'), 0, 'twelve at most');
      for (let i = 0; i < 11; i++) {
        await page.press('Take this chord out');
      }
      assert.equal(await page.count('Take this chord out'), 0, 'and at least one');
      assert.deepEqual(page.errors, []);
    });

    it('can be typed, or taken from the list', async () => {
      const page = await open({ width, height });
      await page.chord(0);
      for (const [typed, chips] of [
        ['Am F  C, G', 'Am|F|C|G'],
        ['bb | gm | Eb | f7', 'Bb|Gm|Eb|F7'],
        ['C\u266fm A F\u266f Dsus4', 'C#m|A|F#|Dsus4'],
        ['', 'C#m|A|F#|Dsus4'],
        ['G '.repeat(40), Array(12).fill('G').join('|')],
      ]) {
        await page.write(typed);
        await sees(page, { chips }, `"${typed}"`);
      }
      await page.write('G Hm <b>');
      await sees(page, { says: 'I do not know Hm, <b> yet. Try G, Em7 or Bb.' });
      const field = page.getByRole('textbox', { name: /^Type your chords/ });
      assert.deepEqual([await field.inputValue(), await page.locator('.show b').count()], ['G Hm <b>', 0]);
      await page.keyboard.press('Escape');
      assert.deepEqual(
        [await field.count(), await page.getByRole('dialog').count()],
        [0, 1],
        'Esc leaves the line first',
      );
      await page.locator('.tune', { hasText: 'Twelve bar blues' }).click();
      await sees(page, { chips: 'A7|D7|A7|A7|D7|D7|A7|A7|E7|D7|A7|E7' });
      await page.keyboard.press('Escape');
      assert.equal(await page.getByRole('dialog').count(), 0);
      assert.deepEqual(page.errors, []);
    });

    it('go up with the capo, or stay where they are', async () => {
      const page = await open({ width, height });
      const capo = page.locator('.capo');
      await capo.click();
      assert.equal(await page.locator('.fret').count(), 10, 'off, and nine frets');
      await page.notes();
      await page.press('Capo on fret 3');
      await sees(page, { row: 'G|D|Em|C', pairs: 'GBb DF EmGm CEb', capo: 3 });
      assert.equal(await page.notes(), '46 50 53 58 62 70', 'you hear it at once');
      assert.equal(await page.evaluate(() => window.vamp.engine.stage.capo), 3, 'and you see it');
      await page.press('The sound');
      await page.press('Capo on fret 5');
      await sees(page, { pairs: 'FBb CF DmGm BbEb', row: 'F|C|Dm|Bb' });
      await page.press('No capo');
      await sees(page, { row: 'Bb|F|Gm|Eb' });
      await page.press('My shapes');
      await page.press('Capo on fret 9');
      await page.press('Done');
      assert.equal(await capo.locator('b').textContent(), '9');

      // A ukulele is shorter.
      await page.press(ukulele);
      await sees(page, { capo: 7, row: 'Bb|F|Gm|Eb' });
      await capo.click();
      assert.equal(await page.locator('.fret').count(), 8);
      await page.press('Done');
      await page.notes();
      await page.press('Play');
      await page.run(9);
      const strings = await page.evaluate(() => [...new Set(window.heard.map((note) => note.string))].sort().join(''));
      assert.equal(strings, '0123');

      // Another instrument, another capo and another chord while it plays.
      await page.press('Guitar');
      await capo.click();
      await page.press('Capo on fret 2');
      await page.press('Done');
      await page.chord(2);
      await page.press('A');
      await page.press('Done');
      await sees(page, { row: 'Bb|F|Am|Eb', capo: 2 });
      await page.run(1);
      await page.notes();
      await page.run(9);
      const right = await page.evaluate(() => {
        const { player, stage } = window.vamp.engine;
        const known = window.heard.every(({ string, note }) => stage.song.some((chord) => chord[string] === note));
        return [player.mode, window.heard.length > 30, known];
      });
      assert.deepEqual(right, ['play', true, true]);
      assert.deepEqual(page.errors, []);
    });

    it('stay with a pattern of your own, and are there another day', async () => {
      const page = await open({ width, height, settings: { chords: 'C Am D G7', capo: 2, inst: 'ukulele', bpm: 111 } });
      const choose = async (name) => {
        await page.press('Choose another pattern');
        await page.locator('.sheet .pattern', { hasText: name }).click();
        if (await page.locator('.sheet').count()) {
          await page.press('Done');
        }
      };
      await page.press('Make your own');
      await page.getByRole('textbox', { name: 'Name of your pattern' }).fill('With chords');
      await page.press('Save');
      await page.chord(0);
      await page.write('E A');
      await page.press('Done');
      await page.locator('.capo').click();
      await page.press('No capo');
      await page.press('Done');
      await choose('The chuck');
      await sees(page, { row: 'E|A', capo: 0 }, 'one of ours leaves your chords alone');
      assert.equal(await page.state('bpm'), 72);
      await choose('With chords');
      await sees(page, { row: 'C|Am|D|G7', capo: 2 }, 'your own brings them back');
      assert.equal(await page.state('bpm'), 111);
      await page.again();
      await sees(page, { row: 'C|Am|D|G7', capo: 2 });
      assert.deepEqual(await page.evaluate(() => [window.vamp.screen.state.inst, window.vamp.engine.stage.inst.id]), [
        'ukulele',
        'ukulele',
      ]);
      assert.deepEqual(page.errors, []);
    });
  });

  describe(`a chord of your own on ${width} x ${height}`, () => {
    const openShape = async (page, chords, i) => {
      await page.chord(0);
      await page.write(chords);
      await page.locator('.chips:not(.yours) .chip').nth(i).click();
      await page.press('Change the shape');
    };
    const called = (page) => page.getByRole('textbox', { name: 'The name of your chord' });

    it('is made on the neck, finger by finger', async () => {
      const page = await open({ width, height });
      await openShape(page, 'G D Em D', 1);
      await sees(page, { sheet: 'A chord of your own', name: 'D', says: HOW });
      const only = (shape) => ({ shapes: `320003 ${shape} 022000 ${shape}` });
      await page.notes();
      for (const [button, shape, about] of [
        ['String 6, fret 2, F#', '2x0232', 'a finger on the thick string, for every D of the song'],
        ['String 5 is muted. Let it ring', '200232', 'a string that rings'],
        ['String 5 is open. Mute it', '2x0232', 'and is quiet'],
        ['String 6, fret 2, F#', '0x0232', 'the same fret again takes the finger off'],
        ['String 1, fret 2. Take the finger off', '0x0230', 'and so does the ring above it'],
        ['String 1, fret 5, A', '0x0235', 'another fret'],
        ['Usual shape', 'xx0232', 'back to the usual one'],
        ['One fret up', 'xx0343', 'the open string stays open'],
        ['One fret down', 'xx0232', 'and back'],
        ['One fret down', 'xx0232', 'not off the neck'],
      ]) {
        await page.press(button);
        await sees(page, only(shape), `${button}: ${about}`);
        const rings = shape.replace(/x/g, '').length;
        if (button !== 'One fret down' || about === 'and back') {
          assert.equal((await page.notes()).split(' ').length, rings, `${button}: you hear ${rings} strings`);
        }
      }
      await page.press('String 6, fret 2, F#');
      await sees(page, { name: 'D/F#', says: 'These notes make D/F#.', row: 'G|D/F#|Em|D/F#' });
      await page.press('Usual shape');

      // All the other ways to play a D, and round again.
      const ways = [];
      do {
        await page.getByRole('button', { name: /^Another way/ }).click();
        ways.push((await page.evaluate(look)).shapes.split(' ')[1]);
        await sees(page, { ...only(ways.at(-1)), name: 'D' });
      } while (ways.at(-1) !== 'xx0232' && ways.length < 20);
      assert.deepEqual([ways.length, new Set(ways).size, ways.includes('x57775')], [5, 5, true]);

      // Only in one bar, or everywhere.
      await page.press('String 2, fret 3, D');
      await page.press('Only bar 2');
      await sees(page, { shapes: '320003 xx0202 022000 xx0232' });
      await page.press('Every D');
      await sees(page, only('xx0202'));
      await page.press('Cancel');
      await sees(page, { ...only('xx0232'), yours: '', sheet: 'Your chords' }, 'as if nothing had happened');
      assert.deepEqual(page.errors, []);
    });

    it('has a name, and can be found and typed again', async () => {
      const page = await open({ width, height });
      await openShape(page, 'G D Em D', 1);
      await page.press('String 2, fret 3, D');
      await page.press('Only bar 2');
      await called(page).fill(' Sunny   D ');
      await sees(page, { row: 'G|Sunny D|Em|D', says: 'These notes make D6.' });
      await page.press('Keep it');
      await sees(page, { chips: 'G|Sunny D|Em|D', yours: 'Sunny D', says: 'Kept. It is one of yours now.' });
      await page.locator('.chips:not(.yours) .chip').nth(2).click();
      await page.locator('.yours .chip').first().click();
      await sees(
        page,
        { chips: 'G|Sunny D|Sunny D|D', says: 'Your own shape of D6' },
        'one tap puts it in another bar',
      );
      await page.write('g sunny d, Em | SUNNY D');
      await sees(page, { chips: 'G|Sunny D|Em|Sunny D', shapes: '320003 xx0202 022000 xx0202' }, 'you can type it');

      // Two of the same name would be confusing.
      await page.press('Change the shape');
      await page.press('String 2, fret 3, D');
      await called(page).fill('sunny D');
      await page.press('Keep it');
      await sees(page, {
        says: 'You already have a sunny D. Give this one another name.',
        sheet: 'A chord of your own',
      });
      await called(page).fill('My G');
      await page.press('Keep it');
      await sees(page, { yours: 'Sunny D|My G', chips: 'My G|Sunny D|Em|Sunny D' });

      // Changed again, and another day, and thrown away.
      await page.locator('.chips:not(.yours) .chip').nth(1).click();
      await page.press('Change the shape');
      await page.press('String 5 is muted. Let it ring');
      await called(page).fill('Sunnier');
      await page.press('Keep it');
      await sees(page, { yours: 'Sunnier|My G', shapes: '320033 x00202 022000 x00202' }, 'changed in every bar');
      await page.again();
      await sees(page, { row: 'My G|Sunnier|Em|Sunnier', shapes: '320033 x00202 022000 x00202' });
      await page.chord(1);
      await sees(page, { yours: 'Sunnier|My G' });
      await page.press('Change the shape');
      await page.press('Delete');
      assert.equal(await page.count('Sure?'), 1);
      await page.press('Sure?');
      await sees(page, { yours: 'My G', chips: 'My G|D6|Em|D6', says: 'Gone. This is the usual one.' });
      assert.deepEqual(page.errors, []);
    });

    it('goes along with the music, the capo, the other instrument and your left hand', async () => {
      const page = await open({ width, height });
      await openShape(page, 'G D', 0);
      await page.keyboard.press('Space');
      await page.run(6);
      await page.press('String 6, fret 3. Take the finger off');
      await page.press('String 6 is open. Mute it');
      await page.run(0.4);
      await page.notes();
      await page.run(12);
      const heard = (await page.notes()).split(' ');
      assert.ok(heard.length > 30 && !heard.includes('43'), 'the music takes the new shape at once');
      await page.keyboard.press('Space');
      await called(page).fill('Mine');
      await page.press('Keep it');
      await page.press('Done');
      await page.locator('.capo').click();
      await page.press('Capo on fret 2');
      await sees(page, { pairs: 'MineA/C# DE', shapes: 'x20003 xx0232' });
      await page.press('The sound');
      await page.press('Capo on fret 4');
      await sees(page, { row: 'F|C' }, 'another sound needs a usual shape');
      await page.press('Capo on fret 2');
      await sees(page, { row: 'Mine|D' }, 'and back where it was it is yours again');
      await page.press('Done');

      await page.press(ukulele);
      await sees(page, { row: 'G|D', shapes: '0232 2220' }, 'a ukulele has shapes of its own');
      await page.chord(0);
      await page.press('Change the shape');
      assert.equal(await page.locator('.cell').count(), 24);
      await page.press('String 4, fret 4, B');
      await called(page).fill('Uke G');
      await page.press('Keep it');
      await sees(page, { yours: 'Uke G', row: 'Uke G|D' });
      await page.press('Done');
      await page.press('Guitar');
      await sees(page, { row: 'G|D' });

      await page.press('Your hand and your view');
      await page.press('Left');
      await page.press('Done');
      await page.chord(1);
      await page.press('Change the shape');
      const left = (name) =>
        page
          .getByRole('button', { name })
          .boundingBox()
          .then((box) => box.x);
      assert.ok(
        (await left(/^String 6, fret 1,/)) > (await left(/^String 1, fret 1,/)),
        'the thick string is on the right',
      );
      await page.press('String 6, fret 2, F#');
      assert.match((await page.evaluate(look)).shapes, /2x0232$/);
      await page.press('Cancel');
      assert.deepEqual(page.errors, []);
    });
  });
}

describe('when something is wrong with what the browser remembers', () => {
  const own = (change) =>
    JSON.stringify([{ root: 7, kind: '', own: { name: 'A', inst: 'guitar', shape: [3, 2, 0, 0, 3, 3], ...change } }]);

  it('spoiled chords do no harm', async () => {
    for (const [spoiled, left] of [
      ['{no', 0],
      ['{"a":1}', 0],
      ['[1,"G",null,[],{}]', 0],
      [own({ inst: '__proto__' }), 0],
      [own({ shape: [1, 2] }), 0],
      [own({ shape: [-1, -1, -1, -1, -1, -1] }), 0],
      [own({ shape: ['a', null, 1e9, 3, 3, 3] }), 1],
      [own({ name: '   ' }), 0],
      [own({ name: { a: 1 } }), 1],
      [own({ name: '<img src=x onerror=alert(1)>' }), 1],
    ]) {
      const page = await open();
      await page.evaluate((text) => {
        let chords = text;
        try {
          chords = JSON.parse(text);
        } catch {}
        localStorage.setItem('vamp.chords', text);
        localStorage.setItem('vamp.settings', JSON.stringify({ chords }));
      }, spoiled);
      await page.again();
      await page.chord(0);
      assert.equal(await page.locator('.yours .chip').count(), left, spoiled);
      assert.equal(await page.locator('.screen img').count(), 0);
      await sees(page, {}, spoiled);
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('spoiled settings do no harm', async () => {
    for (const spoiled of [
      '{no',
      'null',
      '5',
      '[]',
      '{"inst":"piano","chords":5,"capo":"x"}',
      '{"inst":"ukulele","chords":"H X","capo":99}',
      '{"inst":"__proto__","chords":"C","capo":-4}',
      '{"chords":{"a":1},"capo":3.7,"tone":"dark","left":"no"}',
      '{"id":7,"draft":5,"bpm":"fast","pattern":{"pers":[9,"x",null],"steps":{},"dirs":3}}',
      '{"draft":{"id":{},"name":{"a":1},"look":"zz"},"pattern":{"pers":[],"steps":[1]}}',
      '{"draft":{"name":"<img src=x onerror=alert(1)>","look":99},"pattern":{"pers":[6,6,6,6,6,6,6,6,6],"swing":"no"}}',
    ]) {
      const page = await open();
      await page.evaluate((text) => localStorage.setItem('vamp.settings', text), spoiled);
      await page.start();
      await page.evaluate(() => window.listen());
      if (await page.count('Skip')) {
        await page.press('Skip');
      }
      await sees(page, {}, spoiled);
      const { capo } = await page.evaluate(look);
      assert.ok(Number.isInteger(capo) && capo >= 0 && capo <= 9, `${spoiled}: capo ${capo}`);
      await page.press('Play');
      await page.run(6);
      const plays = await page.evaluate(() => {
        const { pattern, playing } = window.vamp.screen.state;
        return playing && window.heard.length > 3 === pattern.steps.includes(1);
      });
      assert.ok(plays, `${spoiled}: it plays`);
      assert.equal(await page.locator('.screen img').count(), 0);
      assert.deepEqual(page.errors, [], spoiled);
      await page.context().close();
    }
  });
});
