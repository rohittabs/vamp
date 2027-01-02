// Playing: what is heard is what is written, the picture and the sound are together, and stop means stop.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../../js/core/presets.js';
import { each, playBars, setup, until } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

const modeOf = (page) => page.evaluate(() => window.vamp.engine.player.mode);

describe('what is heard is what is written, and what you see', () => {
  for (const inst of ['guitar', 'ukulele']) {
    it(`all ${PRESETS.length} patterns on a ${inst}`, async () => {
      const wrong = [];
      await each(PRESETS, async ({ id, name }) => {
        const page = await vamp.open({ width: 1280, height: 800, settings: { inst, id } });
        const found = await page.evaluate(playBars, 5);
        wrong.push(...found.map((what) => `${name}, ${what}`), ...page.errors);
        await page.context().close();
      });
      assert.deepEqual(wrong, []);
    });
  }

  for (const [hear, inst] of [
    ['muted', 'guitar'],
    ['voice', 'ukulele'],
  ]) {
    it(`all ${PRESETS.length} patterns, and you hear ${hear === 'voice' ? 'a voice' : 'muted strings'}`, async () => {
      const wrong = [];
      await each(PRESETS, async ({ id, name, bpm }) => {
        const page = await vamp.open({ settings: { inst, id, hear, bpm: bpm * 1.5 } });
        const found = await page.evaluate(playBars, 2);
        wrong.push(...found.map((what) => `${name}, ${what}`), ...page.errors);
        await page.context().close();
      });
      assert.deepEqual(wrong, []);
    });
  }

  it('slowly and fast, with swing, with a capo, and with everything a stroke can have', async () => {
    const all = ['>', 'm:80', '30', '', '>m', 'b:20', '', 'm'];
    // Some of the strings lie to one side, and still they fall on the count, for the ear and for the eye.
    const part = ['L', 'H', 'b:100L', 'M', '>H', 'b:100H', 'bL', 'mM'];
    const short = ['s', '', '>s:80', 's:20', '', '', '', 'm:60s'];
    const page = await vamp.open({ width: 1280, height: 800 });
    for (const [bpm, inst, pers, swing, capo, marks = all] of [
      [40, 'guitar', [2, 2, 2, 2], false, 0, part],
      [40, 'ukulele', [2, 2, 2, 2], false, 0, part],
      [70, 'guitar', [3, 4, 2, 4], true, 3, part],
      [30, 'guitar', [2, 4, 3, 2], true, 0],
      [240, 'guitar', [2, 2, 2, 2], false, 5],
      [240, 'ukulele', [2, 3], false, 0],
      [180, 'ukulele', [2, 2, 2], true, 7],
      [120, 'guitar', [6, 2, 6, 2], false, 9],
      [90, 'guitar', [8, 8, 4, 2, 2, 3], false, 2],
      // With rests and staccatos.
      [70, 'guitar', [2, 4, 3, 2], false, 0, short],
      [100, 'ukulele', [3, 2, 4], true, 2, short],
      [50, 'guitar', [8, 6, 2], false, 0, short],
    ]) {
      const some = marks === short ? [1, 3, 1, 1, 3, 2, 0, 1, 3, 3] : [1, 1, 2, 1, 0, 1, 1];
      const steps = Array.from({ length: pers.reduce((a, b) => a + b) }, (_, i) => some[i % some.length]);
      const pattern = { pers, swing, steps, marks };
      await page.evaluate((s) => localStorage.setItem('vamp.settings', JSON.stringify({ ...s, chords: 'G D Em' })), {
        bpm,
        inst,
        capo,
        pattern,
      });
      await page.start();
      assert.deepEqual(await page.evaluate(playBars, 4), [], `${pers} at ${bpm} on a ${inst}`);
    }
    assert.deepEqual(page.errors, []);
  });
});

describe('play and stop', () => {
  it('with the button and with the space bar', async () => {
    const page = await vamp.open({ width: 1280, height: 800 });
    await page.evaluate(() => window.listen());
    const hint = page.locator('.play-hint');
    assert.equal((await hint.textContent()).replace(/\s+/g, ' '), 'Press it or the space bar to play and stop');
    assert.ok(await hint.isVisible());
    await page.press('Play');
    assert.equal(await modeOf(page), 'play');
    await page.press('Stop');
    assert.equal(await modeOf(page), 'rest');
    await page.keyboard.press('Space');
    assert.equal(await modeOf(page), 'play', 'the space bar plays');
    await page.keyboard.press('Space');
    assert.equal(await modeOf(page), 'rest', 'and stops');
  });

  it('one bar for the hand alone, then the strings come in', async () => {
    const page = await vamp.open({ settings: { bpm: 60 } });
    await page.evaluate(() => window.listen());
    const hint = page.locator('.hint').first();
    const about = await hint.textContent();
    await page.press('Play');
    const e = [];
    for (let i = 0; i < 4; i++) {
      await page.run(i ? 1 : 0.6);
      assert.equal(await hint.textContent(), 'Hand first. The strings come in on 1.');
      e.push(await page.evaluate(() => window.vamp.engine.stage.e));
    }
    assert.ok(
      e.every((x, i) => !i || x > e[i - 1] + 1),
      `the hand moves: ${e}`,
    );
    assert.equal(await page.evaluate(() => window.heard.length), 0, 'no string sounds yet');
    assert.equal(await page.evaluate(() => window.knocks.length), 4, 'one, two, three, four');
    await page.run(1);
    assert.ok(await page.evaluate(() => window.heard.length > 3), 'and then they do');
    assert.equal(await hint.textContent(), about);
  });

  it('stop means stop: the hand stands still where it is, and nothing sounds', async () => {
    for (const flat of [false, true]) {
      const page = await vamp.open({ settings: { id: 'chuck', bpm: 80 }, flat });
      const wrong = await page.evaluate(async () => {
        const { stage } = window.vamp.engine;
        const { screen } = window.vamp;
        const pose = () => {
          const { R, at, arm, lift } = stage.now;
          return JSON.stringify([R, at, arm, lift, stage.chuck, stage.tap, stage.mode]);
        };
        const found = [];
        window.listen();
        // At ten different places in the bar.
        for (let i = 0; i < 10; i++) {
          screen.playStop();
          await window.run(3.3 + i * 0.37);
          const { at } = stage.now;
          const was = [...at];
          screen.playStop();
          await window.run(1 / 60);
          const stopped = pose();
          const count = window.heard.length;
          if (Math.hypot(...stage.now.at.map((x, j) => x - was[j])) > 0.001) {
            found.push(`stop ${i + 1}: the hand jumps`);
          }
          for (let j = 0; j < 20; j++) {
            await window.run(0.1);
            if (pose() !== stopped) {
              found.push(`stop ${i + 1}: the hand moves on`);
              break;
            }
          }
          if (stage.busy()) {
            found.push(`stop ${i + 1}: it goes on drawing`);
          }
          if (window.heard.length !== count) {
            found.push(`stop ${i + 1}: something sounds`);
          }
        }
        return found;
      });
      assert.deepEqual([...wrong, ...page.errors], [], flat ? 'without 3D' : 'in 3D');
      await page.context().close();
    }
  });
});

describe('the song goes along', () => {
  it('a chord lasts one bar, however many beats there are, also in the twelve bar blues', async () => {
    const chords = 'A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7';
    for (const beats of [2, 3, 4, 5, 6]) {
      const settings = { chords, bpm: 240, pattern: { pers: Array(beats).fill(2), steps: Array(beats * 2).fill(1) } };
      const page = await vamp.open({ settings });
      assert.deepEqual(await page.evaluate(playBars, 13), [], `${beats} beats`);
      // The chord that is lit is the one you hear.
      const lit = await page.evaluate(() => {
        const { state } = window.vamp.screen;
        const chord = document.querySelector('.chord[aria-current=true] .chord-name');
        return [chord && chord.textContent, state.bar % 12];
      });
      assert.equal(lit[0], chords.split(' ')[lit[1]]);
      await page.context().close();
    }
  });

  it('three beats have three dots under a chord', async () => {
    const page = await vamp.open({ settings: { pattern: { pers: [2, 2, 2], steps: [1, 0, 1, 0, 1, 0] } } });
    assert.equal(await page.locator('.chord').first().locator('.dots i').count(), 3);
  });
});

describe('how fast', () => {
  it('the tempo can be typed, also while it plays', async () => {
    const page = await vamp.open({ width: 1280, height: 800 });
    const field = page.getByRole('textbox', { name: /^Beats a minute/ });
    const bpm = () => page.evaluate(() => [window.vamp.screen.state.bpm, window.vamp.engine.player.bpm]);
    await page.evaluate(() => window.listen());
    await field.click();
    await page.keyboard.type('93');
    assert.deepEqual(await bpm(), [93, 93]);
    for (const [typed, want] of [
      ['12', 30],
      ['999', 240],
      ['abc', 240],
      ['', 240],
      ['7x7', 77],
    ]) {
      await field.fill(typed);
      await field.blur();
      assert.deepEqual([await field.inputValue(), ...(await bpm())], [String(want), want, want], `"${typed}"`);
    }
    await page.press('Faster');
    await page.press('Faster');
    await page.press('Slower');
    assert.deepEqual(await bpm(), [82, 82]);
    // The knocks of the metronome come as fast as it says, before and after a change.
    const gaps = () =>
      page.evaluate(() => {
        const last = window.knocks.slice(-4);
        return last.slice(1).map((t, i) => Math.round((60 / (t - last[i])) * 10) / 10);
      });
    await page.press('Play');
    await page.run(6);
    assert.deepEqual(await gaps(), [82, 82, 82]);
    await field.fill('150');
    await page.run(4);
    assert.deepEqual(await gaps(), [150, 150, 150]);
    assert.equal(await modeOf(page), 'play');
    // Nobody pressed Enter or went anywhere else, and the next time it is still that fast.
    await page.start();
    assert.equal(await page.state('bpm'), 150);
  });

  it('the metronome can be turned off, and nothing else is quiet then', async () => {
    const page = await vamp.open();
    await page.evaluate(() => window.listen());
    const button = page.getByRole('button', { name: 'Metronome', exact: true });
    assert.equal(await button.getAttribute('aria-pressed'), 'true');
    await button.click();
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
    await page.press('Play');
    await page.run(8);
    assert.deepEqual(await page.evaluate(() => [window.knocks.length, window.heard.length > 20]), [0, true]);
    await button.click();
    await page.run(3);
    assert.ok(await page.evaluate(() => window.knocks.length > 2));
    // It is off the next time as well.
    await button.click();
    await page.start();
    assert.equal(await button.getAttribute('aria-pressed'), 'false');
  });
});

describe('what you hear: the strings, muted strings or a voice', () => {
  // The one that is switched on, below the speed.
  const on = (page) => page.locator('.hear button[aria-pressed="true"] .long').textContent();
  const choose = (page, name) => page.locator('.hear button', { hasText: name }).click();
  const kinds = (page) => page.evaluate(() => [window.vamp.engine.sound.kind, window.vamp.engine.stage.dead]);

  it('with the switch and with the key H, for the guitar and the ukulele, and it stays for the next time', async () => {
    const page = await vamp.open({ width: 1280, height: 800 });
    await page.evaluate(() => window.listen());
    assert.deepEqual([await on(page), ...(await kinds(page))], ['Guitar', 'ring', false]);
    await choose(page, 'Muted');
    assert.deepEqual([await on(page), ...(await kinds(page))], ['Muted', 'muted', true]);
    await choose(page, 'Voice');
    assert.deepEqual([await on(page), ...(await kinds(page))], ['Voice', 'voice', false]);
    for (const name of ['Guitar', 'Muted', 'Voice']) {
      await page.keyboard.press('h');
      assert.equal(await on(page), name);
    }
    await page.keyboard.press('i');
    assert.equal(await page.locator('.hear button .long').first().textContent(), 'Ukulele');
    await page.start();
    assert.deepEqual([await on(page), ...(await kinds(page))], ['Voice', 'voice', false]);
    assert.deepEqual(page.errors, []);
  });

  it('it is in the window behind the last button too, also on small phones where there is no other room', async () => {
    for (const [width, height] of [
      [390, 800],
      [320, 568],
      [844, 390],
    ]) {
      const page = await vamp.open({ width, height });
      await page.evaluate(() => window.listen());
      assert.equal(await page.locator('.hear').isVisible(), height === 800, `${width} x ${height}`);
      await page.press('Your hand and your view');
      await page.locator('.sheet').getByRole('button', { name: 'Voice', exact: true }).click();
      assert.deepEqual(await kinds(page), ['voice', false]);
      await page.context().close();
    }
  });

  it('the voice says down, up and chuck on the beat, and the strings are quiet', async () => {
    const page = await vamp.open({ settings: { id: 'chuck', bpm: 90, hear: 'voice' } });
    await page.evaluate(() => window.listen());
    await page.press('Play');
    await page.run(9);
    const { words, other, line, beat, lead } = await page.evaluate(() => ({
      words: window.words,
      other: window.heard.length + window.chucks.length,
      line: window.vamp.screen.state.pattern.steps,
      beat: 60 / window.vamp.screen.state.bpm,
      lead: window.knocks[0],
    }));
    assert.equal(other, 0);
    // One bar for the hand alone, and then every stroke of the pattern has its word at its place.
    const eighth = beat / 2;
    const want = [0, 1].flatMap((bar) =>
      line.flatMap((kind, i) =>
        kind ? [[kind === 2 ? 'chuck' : i % 2 ? 'up' : 'down', 4 * beat * (1 + bar) + i * eighth]] : [],
      ),
    );
    want.forEach(([word, at], i) => {
      assert.equal(words[i].word, word, `word ${i}`);
      assert.ok(Math.abs(words[i].at - lead - at) < 0.02, `word ${i}: at ${words[i].at - lead} and not at ${at}`);
    });
    // And what you strum yourself.
    await page.press('Stop');
    for (const [key, word] of [
      ['d', 'down'],
      ['u', 'up'],
      ['x', 'chuck'],
    ]) {
      await page.evaluate(() => window.words.splice(0));
      await page.keyboard.press(key);
      await page.run(0.4);
      assert.deepEqual(await page.evaluate(() => window.words.map((said) => said.word)), [word]);
    }
  });
});

describe('the hand', () => {
  // Three seconds of a pattern. Gives back how far the heel of the hand moves along the strings and across them.
  const heelOf = (page, pattern) =>
    page.evaluate(async (o) => {
      const { engine, screen } = window.vamp;
      const { getHand } = await import('/js/stage/hand.js');
      const { makePattern } = await import('/js/core/pattern.js');
      const { rotate } = await import('/js/stage/math.js');
      const { stage } = engine;
      const heel = getHand().heel;
      screen.change(makePattern(o));
      screen.playStop();
      await window.run(9);
      const places = [];
      for (let i = 0; i < 180; i++) {
        await window.run(1 / 60);
        const { R, at } = stage.now;
        places.push(rotate(R, heel).map((x, j) => x + at[j]));
      }
      screen.playStop();
      const range = (j) => Math.max(...places.map((x) => x[j])) - Math.min(...places.map((x) => x[j]));
      return [range(0), range(1)];
    }, pattern);

  it('palm mutes stay in one place: the hand never moves left and right', async () => {
    for (const settings of [
      {},
      { bare: true },
      { inst: 'ukulele' },
      { inst: 'ukulele', bare: true },
      { front: true },
    ]) {
      const page = await vamp.open({ settings });
      await page.evaluate(() => window.listen());
      const all = await heelOf(page, { pers: [2, 2, 2, 2], steps: Array(8).fill(1), marks: Array(8).fill('m') });
      const about = JSON.stringify(settings);
      assert.ok(all[0] < 0.03 && all[1] < 0.03, `${about}: the heel moves ${all}`);
      const some = await heelOf(page, {
        pers: [2, 2, 2, 2],
        steps: [1, 1, 0, 1, 2, 1, 0, 1],
        marks: ['m', '', '', '>m:80'],
      });
      assert.ok(some[0] < 0.03, `${about}: with other strokes in between it moves ${some[0]} along the strings`);
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('it strums when you drag it, and lets go of the pick when you let go in the middle', async () => {
    for (const front of [false, true]) {
      const page = await vamp.open({ settings: { front } });
      await page.evaluate(() => window.listen());
      await page.run(1);
      const strums = () =>
        page.evaluate(() => {
          const notes = window.heard.splice(0);
          return notes.filter((note, i) => !i || notes[i - 1].up !== note.up).map((note) => (note.up ? 'up' : 'down'));
        });
      await page.hand.take(-0.9);
      await page.hand.go(-0.9, 0.9);
      assert.deepEqual(await strums(), ['down']);
      await page.hand.go(0.9, -0.9);
      assert.deepEqual(await strums(), ['up']);
      await page.hand.letGo();
      await page.run(0.6);
      for (const frames of [1, 2, 4, 8]) {
        await page.hand.flick(-0.9, 0.9, frames);
        assert.deepEqual(await strums(), ['down'], `a quick one in ${frames} frames`);
        assert.equal(await page.locator('.hint').first().textContent(), 'That was a strum. Now bring it back.');
      }
      await page.hand.take(-0.9);
      await page.hand.go(-0.9, 0.9);
      // The hand goes further than the finger, so here it is in the middle.
      await page.hand.go(0.9, 0.3);
      await page.hand.letGo();
      await page.run(1.2);
      assert.match(await page.locator('.hint').first().textContent(), /^It fell in/);
      await page.hand.tap(0);
      await page.run(1.5);
      await page.evaluate(() => window.heard.splice(0));
      await page.press('Play');
      await page.run(8);
      assert.ok(await page.evaluate(() => window.heard.length > 10), 'and you get it back');
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('the strings of a quick strum sound one after the other, on a slow and on a fast screen', async () => {
    for (const [inst, strings] of [
      ['guitar', '0,1,2,3,4,5'],
      ['ukulele', '0,1,2,3'],
    ]) {
      const page = await vamp.open({ settings: { inst } });
      await page.evaluate(() => window.listen());
      for (const hertz of [30, 60, 120]) {
        await page.evaluate((to) => Object.assign(window, { hertz: to }), hertz);
        for (const frames of [1, 2, 3, 6]) {
          await page.hand.take(-0.9);
          for (const down of [true, false]) {
            const about = `${inst}, ${down ? 'down' : 'up'} in ${frames} frames of ${hertz} a second`;
            await page.hand.dash(...(down ? [-0.9, 0.9] : [0.9, -0.9]), frames);
            await page.run(0.4);
            const notes = await page.evaluate(() => window.heard.splice(0));
            const heard = notes.map(({ string }) => string);
            assert.equal(String(down ? heard : heard.reverse()), strings, about);
            const gaps = notes.slice(1).map(({ at }, i) => at - notes[i].at);
            assert.ok(Math.min(...gaps) > 0.004, `${about}: ${gaps}`);
          }
          await page.hand.letGo();
          await page.run(0.6);
        }
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  // An iPhone that saves its battery shows only 30 pictures a second, whatever there is to draw.
  it('the picture has fewer pixels where drawing takes long, but not on every slow screen', async () => {
    for (const [flat, ...cases] of [
      // How long the graphics card needs for one picture with all of its pixels, in milliseconds. And how much of the sharpness is left.
      [false, [4, 1], [20, Math.sqrt(10 / 20)], [200, 0.4], [4, 1]],
      // Without 3D nobody knows how long it takes.
      [true, [4, 0.4]],
    ]) {
      const page = await vamp.open({ scale: 2.5, flat });
      await page.evaluate(() => {
        const { stage } = window.vamp.engine;
        const clock = performance.now;
        let spent = 0;
        performance.now = () => clock() + spent;
        if (stage.gl) {
          stage.gl.readPixels = () => {
            spent += window.takes * stage.thrift ** 2;
          };
        }
        window.hertz = 30;
        window.listen();
      });
      await page.press('Play');
      for (const [takes, left] of cases) {
        await page.evaluate((to) => Object.assign(window, { takes: to }), takes);
        await page.run(30);
        const is = await page.evaluate(() => {
          const { stage } = window.vamp.engine;
          return stage.canvas.width / stage.W / window.devicePixelRatio;
        });
        assert.ok(Math.abs(is - left) < 0.02, `${takes} ms${flat ? ' in 2D' : ''}: ${is} instead of ${left}`);
      }
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('with less movement, and on a device without 3D, everything still plays', async () => {
    for (const options of [
      { calm: true },
      { flat: true },
      { flat: true, settings: { front: true, inst: 'ukulele' } },
    ]) {
      const page = await vamp.open(options);
      assert.deepEqual(await page.evaluate(playBars, 3), [], JSON.stringify(options));
      assert.deepEqual(page.errors, []);
      await page.context().close();
    }
  });

  it('when the sound card sleeps, the hand plays on without it and says so', async () => {
    const page = await vamp.open();
    await page.evaluate(() => {
      window.listen();
      const { ctx } = window.vamp.engine.sound;
      window.awakeSince = Infinity;
      Object.defineProperty(ctx, 'currentTime', { get: () => Math.max(0, window.time() - window.awakeSince) });
    });
    await page.press('Play');
    await page.run(3);
    assert.equal(await page.evaluate(() => window.vamp.engine.player.deaf), true);
    const e = await page.evaluate(() => window.vamp.engine.stage.e);
    await page.run(1);
    assert.ok((await page.evaluate(() => window.vamp.engine.stage.e)) > e, 'the hand moves');
    await page.evaluate(() => {
      window.awakeSince = window.time();
    });
    await page.run(6);
    assert.deepEqual(await page.evaluate(() => [window.vamp.engine.player.deaf, window.heard.length > 5]), [
      false,
      true,
    ]);
    assert.deepEqual(page.errors, []);
  });
});

it('a page that was put away in the middle of a bar stops', async () => {
  const page = await vamp.open();
  await page.evaluate(() => window.listen());
  await page.press('Play');
  await page.run(4);
  await page.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await until(page, () => window.vamp.engine.player.mode === 'rest');
});
