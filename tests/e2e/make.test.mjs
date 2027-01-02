// Making a pattern the way a person would: with every button, on a phone and on a computer. Saving it, coming back for it another day, changing it
// and throwing it away.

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
  [1280, 800],
];

const CLOSE = 'Close. Your pattern stays';
const KINDS = {
  8: 'Every beat: 8th notes, 1 plus',
  '8s': 'Every beat: 8th swing, 1 L',
  16: 'Every beat: 16th notes, 1 e plus a',
  '16s': 'Every beat: 16th swing, 1 e plus a',
  T: 'Every beat: 8th note triplets, 1 T L',
  TT: 'Every beat: 16th note triplets, 1 T L plus T L',
  32: 'Every beat: 32nd notes, 1 o e o plus o a o',
};

// What is on the page, in short.
function look() {
  const { pattern, edit } = window.vamp.screen.state;
  const { stage, player } = window.vamp.engine;
  const words = (selector) => [...document.querySelectorAll(selector)].map((el) => el.textContent.trim());
  const title = document.querySelector('.title');
  const same = [stage.p, player.p].every((p) => JSON.stringify(p) === JSON.stringify(pattern));
  return {
    name: title.value ?? title.textContent,
    says: words('.hint')[0],
    counts: words('.counts > span').join(' '),
    kinds: words(edit ? '.recount .kind' : '.strip .kind'),
    steps: pattern.steps.join(''),
    dirs: pattern.dirs.join(''),
    marks: pattern.marks.join('|'),
    button: words('.make-own')[0],
    followed: same, // the hand and the sound have the same pattern as the page
  };
}

async function open(options) {
  const page = await vamp.open(options);
  page.look = () => page.evaluate(look);
  page.tap = async (...strokes) => {
    for (const i of strokes) {
      await page.locator('.step').nth(i).click();
    }
  };
  page.choose = async (name) => {
    await page.press('Choose another pattern');
    await page.locator('.sheet .pattern', { hasText: name }).click();
    if (await page.locator('.sheet').count()) {
      await page.press('Done');
    }
  };
  page.kept = () => page.evaluate(() => JSON.parse(localStorage.getItem('vamp.patterns') || '[]'));
  const start = page.start;
  page.start = async () => {
    await start();
    await page.evaluate(() => window.listen());
    await page.run(0.3);
  };
  await page.evaluate(() => window.listen());
  await page.run(0.3);
  return page;
}

// Looks at the page and compares some of what is there.
async function sees(page, wanted, about) {
  const all = await page.look();
  assert.deepEqual(Object.fromEntries(Object.keys(wanted).map((key) => [key, all[key]])), wanted, about);
  assert.ok(all.followed, `${about || 'then'}: the hand and the sound follow`);
}

for (const [width, height] of SIZES) {
  describe(`a pattern of your own on ${width} x ${height}`, () => {
    it('begins with any pattern that you change', async () => {
      const page = await open({ width, height });
      await sees(page, { name: 'The campfire', steps: '10110111', counts: '1 + 2 + 3 + 4 +', button: 'Make your own' });
      await page.tap(0);
      await sees(page, { steps: '20110111' }, 'a strum becomes a chuck');
      await page.tap(0);
      await sees(page, { steps: '00110111' }, 'a chuck becomes a ghost');
      await page.tap(0);
      await sees(page, { steps: '10110111' }, 'and a ghost becomes a strum');
      await page.tap(1, 2);
      await sees(page, { steps: '11210111', button: 'Keep this one' });
      await page.press('Keep this one');
      await sees(page, { name: 'My pattern', steps: '11210111' });
      await page.press(CLOSE);
      await page.choose('The chuck');
      await page.press('Make your own');
      await page.press(CLOSE);
      await sees(page, { name: 'The chuck', button: 'Make your own' }, 'opened and closed, and nothing has happened');
      assert.deepEqual(page.errors, []);
    });

    it('can be counted in every way, and every beat in its own', async () => {
      const page = await open({ width, height });
      const four = (text) => [1, 2, 3, 4].map((n) => text.replace('1', n)).join(' ');
      const swing = page.getByRole('button', { name: 'Swing', exact: true });
      await page.press('Make your own');
      for (const [kind, counting, name, strokes, swings] of [
        ['T', '1 T L', '8th triplets', 12, false],
        [16, '1 e + a', '16th notes', 16, true],
        ['TT', '1 T L + T L', '16th triplets', 24, false],
        [32, '1 o e o + o a o', '32nd notes', 32, false],
        [8, '1 +', '8th notes', 8, true],
      ]) {
        await page.press(KINDS[kind]);
        await sees(page, { counts: four(counting), kinds: Array(4).fill(name), dirs: '01'.repeat(strokes / 2) }, name);
        assert.equal(await swing.isEnabled(), swings, `${name}, swing`);
      }
      await sees(page, { steps: '10110111' }, 'there and back again');
      await page.press('Swing');
      await sees(page, { counts: '1 L 2 L 3 L 4 L', kinds: Array(4).fill('8th swing') });
      await page.press(KINDS['16s']);
      await sees(page, { counts: four('1 e + a'), kinds: Array(4).fill('16th swing') });
      await page.press(KINDS['8s']);
      await page.press('Swing');
      await sees(page, { counts: '1 + 2 + 3 + 4 +', steps: '10110111' });

      // How many beats.
      for (let i = 0; i < 4; i++) {
        await page.press('One beat more');
      }
      await sees(page, { counts: '1 + 2 + 3 + 4 + 5 + 6 +' }, 'no more than six');
      for (let i = 0; i < 6; i++) {
        await page.press('One beat less');
      }
      await sees(page, { counts: '1 + 2 +', steps: '1011' }, 'no fewer than two');
      await page.press('One beat more');
      await page.press('One beat more');

      // One beat after the other.
      const recount = (beat) => page.locator('.recount').nth(beat).click();
      await recount(0);
      await recount(1);
      await recount(1);
      await sees(page, { counts: '1 T L 2 e + a 3 + 4 +' });
      assert.equal(await page.locator('.count [aria-pressed=true]').count(), 0, 'no button for all beats is lit');
      await page.press('Swing');
      await sees(page, { counts: '1 T L 2 e + a 3 + 4 +' }, 'a mix can swing too');
      await page.press('Swing');
      await recount(1);
      await sees(page, { counts: '1 T L 2 T L + T L 3 + 4 +' });
      await recount(1);
      await recount(1);
      await sees(page, { counts: '1 T L 2 + 3 + 4 +' });
      assert.deepEqual(page.errors, []);
    });

    it('can be turned, cleared and made up, also while it plays', async () => {
      const page = await open({ width, height });
      await page.press('Make your own');
      await page.press('Turn down or up');
      await page.tap(1);
      await sees(page, { dirs: '00010101', steps: '10110111' });
      await page.press('Strum, chuck or ghost');
      await page.press('Clear');
      await sees(page, { steps: '00000000' });
      const all = new Set();
      for (let i = 0; i < 12; i++) {
        await page.press('Surprise me');
        const { steps } = await page.look();
        assert.equal(steps[0], '1', 'a surprise begins with a strum');
        all.add(steps);
      }
      assert.ok(all.size >= 4, 'and it is another one every time');

      await page.press('Clear');
      await page.tap(0, 2, 3, 3, 4);
      await sees(page, { steps: '10121000' });
      await page.press('Play');
      await page.run(9);
      const next = () => page.evaluate(() => [window.vamp.engine.player.mode, window.vamp.engine.player.next]);
      const [, was] = await next();
      assert.ok(await page.evaluate(() => window.heard.length > 10 && window.chucks.length > 1));
      await page.tap(3);
      await page.run(2);
      const [mode, now] = await next();
      assert.ok(mode === 'play' && now > was, 'a tap does not stop it, and does not start it over');
      await page.press(KINDS[16]);
      await page.run(3);
      assert.equal((await next())[0], 'play');
      await sees(page, { counts: '1 e + a 2 e + a 3 e + a 4 e + a' });
      await page.press('Stop');
      assert.equal((await next())[0], 'rest');
      assert.deepEqual(page.errors, []);
    });

    it('is still there another day, until you throw it away', async () => {
      const page = await open({ width, height });
      const name = page.getByRole('textbox', { name: 'Name of your pattern' });
      const colour = () =>
        page.evaluate(
          () =>
            window.vamp.engine.stage.level.id && document.body.style.cssText + document.documentElement.style.cssText,
        );
      await page.press('Make your own');
      await name.fill('Rohit <b>&"waltz\'');
      assert.equal(await name.inputValue(), 'Rohit <b>&"waltz\'');
      await name.fill('');
      await name.pressSequentially('A name that is much too long for this');
      assert.equal((await name.inputValue()).length, 20);
      await name.fill('Monsoon waltz');
      await page.press('One beat less');
      const first = await colour();
      await page.press('Another colour');
      await page.run(0.5);
      assert.notEqual(await colour(), first);
      const dress = await colour();
      await page.press('Save');
      const saved = { name: 'Monsoon waltz', steps: '101101', counts: '1 + 2 + 3 +' };
      await sees(page, { ...saved, says: 'Saved, with its chords and its speed.', button: 'Change it' });

      await page.start();
      await sees(page, saved, 'it opens the way you left it');
      await page.choose('The chuck');
      await page.choose('Monsoon waltz');
      await page.run(0.6);
      await sees(page, saved);
      assert.equal(await colour(), dress);

      // Changed, and not saved.
      await page.press('Change it');
      await page.press(CLOSE);
      await sees(page, { ...saved, button: 'Change it' }, 'closed at once, and nothing has happened');
      await page.press('Change it');
      await page.tap(1);
      await name.fill('Something else');
      await page.press(CLOSE);
      const half = { name: 'Something else', steps: '111101', button: 'Keep this one' };
      await sees(page, { ...half, says: 'Not saved yet. It stays until you pick another one.' });
      assert.deepEqual(
        (await page.kept()).map((p) => p.name),
        ['Monsoon waltz'],
      );
      await page.start();
      await sees(page, half, 'even that is still there another day');
      await page.press('Keep this one');
      assert.equal(await page.getByRole('button', { name: 'Delete', exact: true }).count(), 1);
      await page.press(CLOSE);
      await page.choose('Monsoon waltz');
      await sees(page, saved, 'until you choose another one');

      // Changed, and saved: still one pattern. And then a second one.
      await page.press('Change it');
      await page.tap(5);
      await page.press('Save');
      await sees(page, { steps: '101102' });
      await page.choose('Make your own');
      await sees(page, { name: 'My pattern', steps: '10101010' });
      await page.press('Save');
      assert.deepEqual(
        (await page.kept()).map((p) => p.name),
        ['Monsoon waltz', 'My pattern'],
      );
      await page.choose('Make your own');
      await sees(page, { name: 'My pattern 2' });
      await page.press(CLOSE);

      await page.choose('Monsoon waltz');
      await page.press('Change it');
      await page.press('Delete');
      assert.equal((await page.kept()).length, 2, 'it asks first');
      await page.press('Sure?');
      await sees(page, { name: 'The campfire', says: 'Gone. Even the ghosts.' });
      assert.deepEqual(
        (await page.kept()).map((p) => p.name),
        ['My pattern'],
      );
      assert.deepEqual(page.errors, []);
    });
  });
}

describe('what a stroke can be', () => {
  const LOUD = 'Volume of every stroke';
  const PART = 'Bass, middle or treble strings';

  // The labels above every pick, as you see them. A line behind P.M. is a dash, and the dot of a staccato is a dot.
  const labels = (page) =>
    page.evaluate(() =>
      [...document.querySelectorAll('.labels')].map((el) =>
        [...el.children]
          .filter((x) => x.getBoundingClientRect().height)
          .map((x) =>
            x.tagName === 'svg'
              ? x.classList.contains('dot')
                ? '.'
                : '>'
              : x.textContent + (x.querySelector('i') ? '-' : ''),
          )
          .join(' '),
      ),
    );

  for (const [width, height] of SIZES) {
    it(`with every tool on ${width} x ${height}`, async () => {
      const page = await open({ width, height });
      const spoken = (i) => page.locator('.step').nth(i).getAttribute('aria-label');
      const number = (i) => page.locator(`.level[data-stroke="${i}"] .number`);
      const press = (i) => page.locator(`.level[data-stroke="${i}"] .fader`).focus();
      await page.choose('Make your own');

      await page.press('Accent');
      await page.evaluate(() => window.heard.splice(0));
      await page.tap(0);
      assert.ok(await page.evaluate(() => window.heard.length > 3), 'you hear it at once');
      assert.equal(await spoken(0), '1, down strum, accent');
      await page.tap(0);
      assert.equal(await spoken(0), '1, down strum');
      await page.tap(0);

      // P.M. and a line that goes on, also past a ghost. Another number begins a new one.
      await page.press('Palm mute');
      for (const i of [0, 2, 4]) {
        await number(i).fill('50');
        await number(i).press('Enter');
      }
      await sees(page, { marks: '>m||m||m|||' });
      assert.deepEqual((await labels(page)).slice(0, 5), ['> P.M.-', '-', '-', '-', '-']);
      await number(2).fill('0');
      await number(2).press('Enter');
      assert.deepEqual((await labels(page)).slice(0, 5), ['> P.M.', '', '', '', 'P.M.']);
      await number(2).fill('80');
      await number(2).press('Enter');
      await page.press('Strum, chuck or ghost');
      assert.equal(await spoken(2), '2, down strum, palm mute 80');

      // A chuck can be louder, and that is all.
      await page.tap(5, 5);
      await page.press('Accent');
      await page.tap(5);
      assert.equal(await spoken(5), 'plus, up chuck, accent');
      await page.press(PART);
      await page.tap(5);
      assert.equal(await spoken(5), 'plus, up strum, accent, bass strings', 'only a strum can have strings of its own');

      for (const part of ['bass', 'middle', 'treble']) {
        await page.tap(6);
        assert.equal(await spoken(6), `4, down strum, ${part} strings`);
      }
      await page.tap(6);
      assert.equal(await spoken(6), '4, down strum');
      await page.tap(6);

      // All at once, each with its own name, one above the other, and none of them on the pick.
      await page.press('Accent');
      await page.tap(6);
      for (const [tool, typed] of [
        ['Palm mute', '80'],
        ['Brush', '30'],
        ['Staccato', '40'],
        [LOUD, '95'],
      ]) {
        await page.press(tool);
        await number(6).fill(typed);
        await number(6).press('Enter');
      }
      await page.press('Turn down or up');
      await page.tap(6);
      assert.equal(
        await spoken(6),
        '4, up strum, accent, staccato 40, palm mute 80, bass strings, brush 30, volume 95',
      );
      assert.equal((await labels(page))[6], '> brush bass P.M. .');
      const overlaps = await page.evaluate(() => {
        const step = document.querySelectorAll('.step')[6];
        const boxes = [...step.querySelectorAll('.labels > *'), step.querySelector('.pick')].map((el) =>
          el.getBoundingClientRect(),
        );
        return boxes
          .slice(1)
          .filter((box, i) => box.top < boxes[i].bottom - (i === boxes.length - 2 ? box.height * 0.2 : 1)).length;
      });
      assert.equal(overlaps, 0);

      // The bars, with the keys and with a finger or the mouse.
      await page.press(LOUD);
      const value = (i) => number(i).inputValue().then(Number);
      const natural = await value(0);
      assert.ok(natural > (await value(2)) && natural <= 90, 'the first beat is the loudest');
      await press(0);
      for (const [key, want] of [
        ['ArrowUp', natural + 5],
        ['ArrowDown', natural],
        ['PageDown', natural - 20],
        ['Home', 5],
        ['ArrowDown', 5],
        ['End', 100],
        ['ArrowUp', 100],
      ]) {
        await page.keyboard.press(key);
        assert.equal(await value(0), want, key);
      }
      const places = await page.locator('.track').evaluateAll((all) =>
        all.map((el) => {
          const { left, width: wide, top, height: high } = el.getBoundingClientRect();
          return { x: left + wide / 2, top, high };
        }),
      );
      const row = places.filter((place) => Math.abs(place.top - places[0].top) < 5);
      const at = ({ x, top, high }, much) => [x, top + high * (1 - much)];
      await page.mouse.move(...at(row[0], 0.95));
      await page.mouse.down();
      await page.mouse.move(...at(row.at(-1), 0.15), { steps: 40 });
      await page.mouse.up();
      const line = await Promise.all(row.map((_, i) => page.locator('.number').nth(i).inputValue().then(Number)));
      assert.ok(
        line.every((much, i) => !i || much < line[i - 1]) && line[0] > 80 && line.at(-1) < 35,
        `a line: ${line}`,
      );
      await page.press('Even');
      assert.deepEqual(
        new Set(await page.locator('.number').evaluateAll((all) => all.map((el) => el.value))),
        new Set(['75']),
      );
      await page.press('Natural');
      assert.equal(await value(0), natural);
      await page.press('Palm mute');
      await page.press('Same for all');
      assert.ok((await page.look()).marks.split('|').filter((mark) => /m/.test(mark)).length >= 5);
      await page.press('None');
      assert.ok(!/m/.test((await page.look()).marks));
      assert.deepEqual(page.errors, []);
    });
  }

  it('a rest, with the sign of its note, until it is a strum again', async () => {
    const page = await open();
    const spoken = (i) => page.locator('.step').nth(i).getAttribute('aria-label');
    const signs = () =>
      page.locator('.step .sign').evaluateAll((all) => all.map((el) => el.getAttribute('href').slice(1)));
    await page.choose('Make your own');
    await page.press('Rest: no sound here');
    await page.evaluate(() => window.heard.splice(0));
    await page.tap(0);
    assert.equal(await page.evaluate(() => window.heard.length), 0, 'nothing sounds');
    for (const [count, note] of [
      [8, '8th'],
      ['T', '8th'],
      [16, '16th'],
      ['TT', '16th'],
      [32, '32nd'],
    ]) {
      await page.press(KINDS[count]);
      assert.equal(await spoken(0), `1, ${note} rest`);
      assert.deepEqual(await signs(), [`rest-${note}`]);
    }
    await page.press(KINDS[8]);
    await page.tap(0);
    assert.equal(await spoken(0), '1, down strum');
    await page.tap(0);
    await page.press('Strum, chuck or ghost');
    await page.tap(0);
    assert.equal(await spoken(0), '1, down strum', 'the other tool makes it a strum as well');
    assert.deepEqual(page.errors, []);
  });

  it('and you hear it: loud and soft, bass, middle and treble, brushes, palm mutes and staccatos', async () => {
    for (const inst of ['guitar', 'ukulele']) {
      const page = await open({ settings: { inst } });
      // Plays every mark once, with the strings of a strum down.
      const played = await page.evaluate(async () => {
        const { makePattern } = await import('/js/core/pattern.js');
        const { engine, screen } = window.vamp;
        const brushes = ['b:10 60', 'b:100 60', 'b:100s:100 60'];
        const marks = ['60', '20', '>60', 'L60', 'M60', 'H60', ...brushes, 'm:10 60', 'm:100 60', 's60', 's:100 60'];
        const all = {};
        for (const mark of marks) {
          screen.change(makePattern({ per: 2, beats: 2, steps: [1, 0, 0, 0], marks: [mark] }));
          await window.run(0.1);
          window.heard.splice(0);
          window.rests.splice(0);
          engine.player.strike(0, 0, engine.stage.song[0], (at) => at * 0.4);
          const notes = window.heard.splice(0).sort((a, b) => a.at - b.at);
          all[mark] = {
            strings: notes.map((note) => note.string).join(''),
            loud: Math.max(...notes.map((note) => note.power)),
            long: notes.at(-1).at - notes[0].at,
            palm: notes[0].palm,
            last: notes.at(-1).at,
            silent: window.rests.splice(0),
          };
        }
        return all;
      });
      const plain = played['60'];
      const all = plain.strings;
      const half = Math.ceil(all.length / 2);
      const { loud, long } = plain;
      assert.ok(played['20'].loud < loud * 0.5, 'softer');
      assert.ok(played['>60'].loud > loud * 1.2, 'an accent is louder');
      assert.equal(played.L60.strings, all.slice(0, half));
      assert.equal(played.H60.strings, all.slice(-half));
      assert.equal(played.M60.strings.length, 2 + (all.length > 5 ? 2 : 0) + (all.length === 5 ? 1 : 0));
      assert.ok(
        played['b:10 60'].long > long * 1.02 && played['b:100 60'].long > played['b:10 60'].long * 1.6,
        'a brush takes its time',
      );
      assert.equal(played['b:100 60'].strings, all);
      assert.deepEqual([played['m:10 60'].palm, played['m:100 60'].palm, plain.palm], [0.1, 1, 0]);
      assert.deepEqual(plain.silent, [], 'the strings ring on');
      assert.deepEqual(
        played.s60.silent.map((at) => at.toFixed(3)),
        ['0.200'],
        'half of the time until the next one',
      );
      for (const mark of ['s:100 60', 'b:100s:100 60']) {
        const { last, silent } = played[mark];
        assert.ok(silent.length === 1 && silent[0] > last + 0.03 && silent[0] < 0.25, `${mark}: short, but all of it`);
      }
      await page.context().close();
    }
  });

  it('and it stays with its stroke when you count another way', async () => {
    const pattern = {
      pers: [2, 2, 2, 2],
      steps: [1, 0, 1, 1, 1, 0, 2, 1],
      marks: ['>90', '', 'm', 'H', 'b', '', '>', 'L40'],
    };
    const page = await open({ settings: { pattern } });
    const marks = pattern.marks.join('|');
    await page.press('Keep this one');
    await sees(page, { marks });
    await page.press(KINDS[16]);
    await sees(page, { marks: '>90||||m||H||b||||>||L40|' });
    await page.press(KINDS[8]);
    await sees(page, { marks });
    await page.press('One beat less');
    await page.press('Swing');
    await sees(page, { marks: '>90||m|H|b|' });
    await page.press('Save');
    assert.deepEqual((await page.kept())[0].marks, ['>90', '', 'm', 'H', 'b', '']);
    await page.start();
    await sees(page, { marks: '>90||m|H|b|', name: 'My pattern' });
  });
});

describe('when something is wrong with what the browser remembers', () => {
  it('nothing can be saved: it says so, and goes on', async () => {
    const page = await open();
    await page.evaluate(() => {
      Storage.prototype.setItem = () => {
        throw new Error('full');
      };
    });
    await page.press('Make your own');
    await page.press('Save');
    await sees(page, { name: 'My pattern', says: 'Kept until you close this page.', button: 'Change it' });
    await page.choose('The chuck');
    await page.choose('My pattern');
    await sees(page, { name: 'My pattern' });
    assert.deepEqual(page.errors, []);
  });

  for (const spoiled of [
    '{not json',
    '{"a":1}',
    '[{"id":"x"},null,5,{"name":"Fine","per":2,"beats":4,"steps":[1,0,1,0,1,0,1,0]}]',
    '[{"id":"z","name":"<img src=x onerror=alert(1)>","per":99,"beats":9999,"steps":"zzz","look":77,"bpm":"fast"}]',
    '[{"id":"z","name":"Odd","per":2,"beats":4,"steps":[1,0,1,1],"marks":["<b>",[1],"L9999","H-5","b0",{},"m:1e9",null]}]',
  ]) {
    it(`spoiled patterns do no harm: ${spoiled.slice(0, 40)}`, async () => {
      const page = await open();
      await page.evaluate((text) => localStorage.setItem('vamp.patterns', text), spoiled);
      await page.start();
      await sees(page, { name: 'The campfire' });
      await page.press('Choose another pattern');
      assert.equal(await page.locator('.sheet img').count(), 0);
      const own = page.locator('.sheet .pattern').nth(1);
      await own.click();
      await page.keyboard.press('Escape');
      await page.press('Play');
      await page.run(6);
      assert.ok(
        await page.evaluate(() => window.heard.every((note) => note.power > 0 && note.power < 1.4 && note.at >= 0)),
      );
      assert.deepEqual(page.errors, []);
      await page.context().close();
    });
  }
});
