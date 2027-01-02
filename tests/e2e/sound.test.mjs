// What comes out of the speakers. The app plays on a sound card that is only made of numbers, and then the sound is measured:
// every string is in tune and comes at the right moment, the recordings and the strings made in the browser are as loud as each other,
// and nothing is too loud. The last tests listen to a real sound card, in real time.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAME } from '../../tools/browser.mjs';
import { setup, until } from './helpers.mjs';

let vamp;
let page;

before(async () => {
  vamp = await setup();
  page = await vamp.open();
  await page.evaluate(studio);
});

after(() => vamp.close());

// The chords that are strummed: G, D, Em and C on a guitar, C, Am, G and F on a ukulele. A null is a string that is left out.
const CHORDS = {
  guitar: [
    [43, 47, 50, 55, 59, 67],
    [null, null, 50, 57, 62, 66],
    [40, 47, 52, 55, 59, 64],
    [null, 48, 52, 55, 60, 64],
  ],
  ukulele: [
    [67, 60, 64, 72],
    [69, 60, 64, 69],
    [67, 62, 67, 71],
    [69, 60, 65, 69],
  ],
};

const KINDS = ['guitar', 'ukulele'].flatMap((inst) => [
  { inst, made: false, name: `the recordings of the ${inst}` },
  { inst, made: true, name: `the ${inst} that is made in the browser` },
]);

/* ---------- in the page ---------- */

async function studio() {
  const { Sound } = await import('/js/audio/sound.js');
  const RATE = 44100;
  const banks = {};

  // Plays, and gives back both channels of what comes out. made: without the recordings. kind: what you hear, see sounds() in js/engine.js.
  window.record = async ({ inst, made, kind = 'ring', seconds = 1.5 }, play) => {
    const ctx = new OfflineAudioContext(2, seconds * RATE, RATE);
    const sound = new Sound();
    sound.ctx = ctx;
    sound.wire(ctx);
    sound.inst = inst;
    sound.kind = kind;
    for (const id of [...(made ? [] : [inst]), ...(kind === 'voice' ? ['voice'] : [])]) {
      if (!banks[id]) {
        await sound.bring(id).done;
        await sound.banks[id].all; // also the ones for the higher frets, which come later
        banks[id] = sound.banks[id];
      }
      sound.banks[id] = banks[id];
    }
    play(sound);
    const out = await ctx.startRendering();
    const [left, right] = [out.getChannelData(0), out.getChannelData(1)];
    return { left, right, both: left.map((x, i) => (x + right[i]) / 2) };
  };

  // How strong one frequency is. sound: with an eighth of the numbers, see below.
  const strength = (sound, frequency) => {
    const turn = (2 * Math.PI * frequency * 8) / RATE;
    let a = 0;
    let b = 0;
    sound.forEach((x, i) => {
      a += x * Math.cos(turn * i);
      b += x * Math.sin(turn * i);
    });
    return Math.hypot(a, b);
  };

  // How many cents the note is away from where it should be, at most 60. 100 cents are one fret. It looks at three quarters of a second,
  // and for these low notes every eighth number is enough. The ear follows several partials of a string at once: on a real guitar the
  // wood pulls the lowest ones a little away.
  window.centsOff = (sound, from, note) => {
    const long = Math.round((0.75 * RATE) / 8);
    const start = Math.round(from * RATE);
    const few = Array.from({ length: long }, (_, i) => {
      const x = sound.subarray(start + i * 8, start + i * 8 + 8).reduce((a, b) => a + b);
      return x * (1 - Math.cos((2 * Math.PI * i) / long));
    });
    const frequency = 440 * 2 ** ((note - 69) / 12);
    const fit = (cents) => [1, 2, 3, 4].reduce((all, k) => all + strength(few, k * frequency * 2 ** (cents / 1200)), 0);
    let best = 0;
    for (const [step, most] of [
      [12, 5],
      [4, 2],
      [1, 3],
    ]) {
      const near = Array.from({ length: 2 * most + 1 }, (_, i) => best + (i - most) * step);
      const found = near.map(fit);
      best = near[found.indexOf(Math.max(...found))];
    }
    return best;
  };

  // How loud the lowest tone of a note is, in decibels, in the half second after a moment.
  window.tone = (sound, from, note) => {
    const start = Math.round(from * RATE);
    const few = Array.from({ length: Math.round((0.5 * RATE) / 8) }, (_, i) =>
      sound.subarray(start + i * 8, start + i * 8 + 8).reduce((a, b) => a + b),
    );
    return 20 * Math.log10(strength(few, 440 * 2 ** ((note - 69) / 12)) + 1e-9);
  };

  // How many milliseconds after a moment the sound begins: when it has a seventh of its first peak.
  window.lateBy = (sound, at) => {
    const from = Math.round((at - 0.05) * RATE);
    const near = sound.subarray(from, from + 0.15 * RATE).map(Math.abs);
    const top = Math.max(...near) / 7;
    return near.findIndex((x) => x > top) / 44.1 - 50;
  };

  // How loud it is, in decibels. The filter takes away what the ear hardly hears.
  window.loudness = async (sound, from, long) => {
    const ctx = new OfflineAudioContext(1, long * RATE, RATE);
    const src = ctx.createBufferSource();
    const copy = ctx.createBuffer(1, sound.length, RATE);
    copy.copyToChannel(sound, 0);
    src.buffer = copy;
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 500;
    low.Q.value = -3;
    src.connect(low);
    low.connect(ctx.destination);
    src.start(0, from);
    const heard = (await ctx.startRendering()).getChannelData(0);
    return 10 * Math.log10(heard.reduce((all, x) => all + x * x, 0) / heard.length + 1e-12);
  };

  // A strum, down (-1) or up (1), one string after the other.
  window.strum = (sound, chord, at, power, way = -1, how = {}) => {
    const strings = chord.map((_, i) => i).filter((i) => chord[i] !== null);
    (way < 0 ? strings : strings.reverse()).forEach((i, n) => sound.play(i, at + n * 0.01, power, way, chord[i], how));
  };
}

/* ---------- the tests ---------- */

describe('every string', () => {
  for (const { name, ...kind } of KINDS) {
    it(`is in tune and on time: ${name}`, async () => {
      const wrong = await page.evaluate(async (o) => {
        const { OPEN_STRINGS } = await import('/js/core/shapes.js');
        const found = [];
        for (let i = 0; i < OPEN_STRINGS[o.inst].length; i++) {
          for (const fret of [0, 1, 2, 3, 5, 8, 12]) {
            const note = OPEN_STRINGS[o.inst][i] + fret;
            // Twice, because the recordings take turns, and hard and soft are not the same.
            for (const power of [0.6, 0.95]) {
              const { both } = await window.record(o, (sound) => sound.play(i, 0.4, power, 1, note, {}));
              const [cents, late] = [window.centsOff(both, 0.6, note), window.lateBy(both, 0.4)];
              if (Math.abs(cents) > 12 || late < -3 || late > 14) {
                found.push(`string ${i}, fret ${fret}, power ${power}: ${cents} cents off, ${late.toFixed(1)} ms late`);
              }
            }
          }
        }
        return found;
      }, kind);
      assert.deepEqual(wrong, []);
    });
  }
});

describe('a stroke', () => {
  for (const { name, ...kind } of KINDS) {
    it(`is as loud and as long as it should be: ${name}`, async () => {
      const got = await page.evaluate(
        async ({ o, chord }) => {
          const { record, loudness, lateBy, strum } = window;
          const out = { strums: [], palms: [] };
          for (const power of [0.05, 0.3, 0.6, 0.85, 1.2]) {
            const { both } = await record(o, (sound) => strum(sound, chord, 0.4, power));
            out.strums.push(await loudness(both, 0.4, 0.3));
          }
          // What is left a quarter of a second later, without a palm mute, with hardly any, with a usual one and with a heavy one.
          // Four times, because no two strums are the same.
          for (const palm of [0, 0.05, 0.5, 1]) {
            let left = 0;
            for (let n = 0; n < 4; n++) {
              const { both } = await record(o, (sound) => strum(sound, chord, 0.4, 0.8, -1, { palm }));
              left += ((await loudness(both, 0.65, 0.1)) - (await loudness(both, 0.4, 0.1))) / 4;
            }
            out.palms.push(left);
          }
          const chuck = (await record(o, (sound) => sound.chuck(0.4, 0.8, 1))).both;
          out.chuck = {
            late: lateBy(chuck, 0.4),
            loud: await loudness(chuck, 0.38, 0.15),
            left: await loudness(chuck, 0.7, 0.2),
          };
          return out;
        },
        { o: kind, chord: CHORDS[kind.inst][0] },
      );
      const { strums, palms, chuck } = got;
      const text = JSON.stringify(got);
      assert.ok(
        strums.every((x, i) => !i || x > strums[i - 1] + 2),
        `the louder it is written, the louder it is: ${text}`,
      );
      assert.ok(
        palms.every((x, i) => !i || x < palms[i - 1] - 2),
        `the heavier the palm, the shorter it is: ${text}`,
      );
      assert.ok(Math.abs(chuck.late) < 14, `a chuck is on time: ${text}`);
      assert.ok(chuck.left < chuck.loud - 25, `a chuck is short: ${text}`);
      assert.ok(Math.abs(chuck.loud - strums[3]) < 8, `a chuck is about as loud as a strum: ${text}`);
    });
  }

  for (const { name, ...kind } of KINDS) {
    it(`is short when the other hand lies on the strings: ${name}`, async () => {
      const got = await page.evaluate(
        async ({ o, chord }) => {
          const { both } = await window.record({ ...o, kind: 'muted' }, (sound) =>
            window.strum(sound, chord, 0.4, 0.8),
          );
          const [hit, left] = [await window.loudness(both, 0.4, 0.12), await window.loudness(both, 0.7, 0.2)];
          const ring = (await window.record(o, (sound) => window.strum(sound, chord, 0.4, 0.8))).both;
          return { late: window.lateBy(both, 0.4), hit, left, ring: await window.loudness(ring, 0.4, 0.12) };
        },
        { o: kind, chord: CHORDS[kind.inst][0] },
      );
      const text = JSON.stringify(got);
      assert.ok(Math.abs(got.late) < 14, `on time: ${text}`);
      assert.ok(got.left < got.hit - 30, `nothing rings: ${text}`);
      assert.ok(Math.abs(got.hit - got.ring) < 9, `about as loud as strings that ring: ${text}`);
    });
  }

  it('is a word when a voice says it: on the beat, as loud as a strum, and then comes the next one', async () => {
    const got = await page.evaluate(async (chord) => {
      const { record, loudness, strum } = window;
      const ring = (await record({ inst: 'guitar' }, (sound) => strum(sound, chord, 0.4, 0.8))).both;
      const strummed = await loudness(ring, 0.4, 0.13);
      const words = [];
      for (const word of ['down', 'up', 'chuck']) {
        for (const [next, room] of [
          ['', 0],
          ['down', 0.19],
          ['up', 0.25],
          ['chuck', 0.4],
        ]) {
          const { both } = await record({ inst: 'guitar', kind: 'voice' }, (sound) => {
            sound.say(next ? { word, after: next, room, strong: true, place: 0 } : { word }, 0.4, 0.8);
            if (next) {
              sound.say({ word: next, strong: false, place: 0.5 }, 0.4 + room, 0.8);
            }
          });
          words.push({
            about: `${word} ${next} ${room}`,
            ahead: await loudness(both, 0.2, 0.1),
            hits: [await loudness(both, 0.4, 0.13), await loudness(both, 0.4 + room, 0.13)],
            left: await loudness(both, 0.9 + room, 0.1),
          });
        }
      }
      return { strummed, words };
    }, CHORDS.guitar[0]);
    got.words.forEach(({ about, ahead, hits, left }) => {
      const text = `${about}: ${[ahead, ...hits, left].map(Math.round)} dB, and a strum has ${Math.round(got.strummed)}`;
      assert.ok(ahead < hits[0] - 30, `it does not begin too early: ${text}`);
      assert.ok(Math.abs(hits[0] - got.strummed) < 8, `it is as loud as a strum: ${text}`);
      assert.ok(
        about.includes('  ') || (hits[1] < hits[0] && hits[1] > hits[0] - 14),
        `the next one is softer: ${text}`,
      );
      assert.ok(left < hits[1] - 20, `it is over: ${text}`);
    });
  });

  it('is as loud before the recordings have arrived as after', async () => {
    for (const inst of ['guitar', 'ukulele']) {
      const by = await page.evaluate(
        async ({ inst: id, chords }) => {
          const loud = { true: 0, false: 0 };
          for (const made of [true, false]) {
            for (const chord of chords) {
              const { both } = await window.record({ inst: id, made }, (sound) => window.strum(sound, chord, 0.4, 0.8));
              loud[made] += (await window.loudness(both, 0.4, 0.3)) / chords.length;
            }
          }
          return loud.true - loud.false;
        },
        { inst, chords: CHORDS[inst] },
      );
      assert.ok(Math.abs(by) < 3, `${inst}: ${by.toFixed(1)} dB`);
    }
  });

  it('is never too loud, however hard and fast somebody plays', async () => {
    for (const { name, ...kind } of KINDS) {
      const top = await page.evaluate(
        async ({ o, chords }) => {
          const { left, right } = await window.record({ ...o, seconds: 5 }, (sound) => {
            for (let k = 0; k < 36; k++) {
              window.strum(sound, chords[Math.floor(k / 9)], 0.1 + k * 0.125, 1.22, k % 2 ? 1 : -1);
              if (k % 4 === 0) {
                sound.knock(0.1 + k * 0.125, k % 16 === 0);
              }
            }
          });
          return [left, right].map((x) => x.reduce((most, y) => Math.max(most, Math.abs(y)), 0));
        },
        { o: kind, chords: CHORDS[kind.inst] },
      );
      assert.ok(Math.max(...top) <= 1 && Math.max(...top) > 0.4, `${name}: ${top}`);
    }
  });
});

// Bass strings on one beat and treble strings on the next: the bass may not stop.
describe('a string that nobody stops', () => {
  for (const { name, ...kind } of KINDS) {
    it(`rings on while others are played, until a hand stops it: ${name}`, async () => {
      const got = await page.evaluate(
        async ({ o, chord }) => {
          const { record, loudness, strum, tone } = window;
          const part = (low) => chord.map((note, i) => (i < chord.length / 2 === low ? note : null));
          const chance = Math.random;
          const play = async (more) => {
            // No two strums are the same. These are.
            let seed = 7;
            Math.random = () => {
              seed = (seed * 16807) % 2147483647;
              return seed / 2147483647;
            };
            const { both } = await record({ ...o, seconds: 5 }, (sound) => {
              strum(sound, part(true), 0.4, 0.85);
              more(sound);
            });
            Math.random = chance;
            return both;
          };
          const alone = await play(() => {});
          const under = await play((sound) => strum(sound, part(false), 1.2, 0.8));
          const stopped = await play((sound) => chord.forEach((_, i) => sound.damp(i, 3.2)));
          const hit = await loudness(alone, 0.4, 0.3);
          const left = [];
          for (const later of [0.8, 1.6, 2.4, 3.2, 4]) {
            left.push((await loudness(alone, 0.4 + later, 0.3)) - hit);
          }
          const low = Math.min(...part(true).filter((note) => note !== null));
          return {
            left,
            lost: tone(alone, 2.4, low) - tone(under, 2.4, low),
            after: (await loudness(stopped, 3.5, 0.3)) - hit,
          };
        },
        { o: kind, chord: CHORDS[kind.inst][0] },
      );
      const text = JSON.stringify(got);
      if (!kind.made) {
        // At most so many dB a second, as on a real guitar and a real ukulele. And yet it dies away.
        const fall = kind.inst === 'guitar' ? 7.5 : 11;
        got.left.forEach((x, i) => assert.ok(x > -4 - fall * 0.8 * (i + 1), `it still rings: ${text}`));
        got.left.forEach((x, i) => assert.ok(x < (i ? got.left[i - 1] : 0) - 1, `it gets softer: ${text}`));
      }
      assert.ok(Math.abs(got.lost) < 1.5, `the strings after it take nothing away from it: ${text}`);
      assert.ok(got.after < -60, `and it stops when it should: ${text}`);
    });
  }
});

describe('on a real sound card', () => {
  // How loud the last moment is, from 0 to 1.
  const loud = (p) =>
    p.evaluate(() => {
      const last = new Float32Array(8192);
      window.ear.getFloatTimeDomainData(last);
      return Math.max(...last.map(Math.abs));
    });

  it('it sounds after Play and is quiet after Stop, and nothing comes too late', async (t) => {
    const p = await vamp.open({ real: true, settings: { id: 'miss', bpm: 120 } });
    await p.press('Play');
    if (NAME !== 'chromium') {
      // Without a sound card in the computer nothing moves here. The app says so, and only the hand plays.
      await p.waitForTimeout(3000);
      if (await p.evaluate(() => !window.vamp.engine.sound.ctx.currentTime)) {
        assert.ok(await p.evaluate(() => window.vamp.engine.player.deaf && window.vamp.screen.state.playing));
        t.skip('there is no sound card here');
        return;
      }
    }
    await p.evaluate(() => {
      const { sound } = window.vamp.engine;
      const { play } = sound;
      window.ear = sound.ctx.createAnalyser();
      window.ear.fftSize = 8192;
      sound.out.connect(window.ear);
      window.told = [];
      sound.play = (...stroke) => {
        window.told.push(stroke[1] - sound.ctx.currentTime);
        play.apply(sound, stroke);
      };
    });
    await until(p, () => window.vamp.engine.sound.bring('guitar').done);
    await until(p, () => window.told.length > 40);
    assert.ok((await loud(p)) > 0.01, 'there is sound');
    assert.ok(await p.evaluate(() => Math.min(...window.told) > 0), 'the sound card knows every string in time');
    await p.press('Stop');
    await p.waitForTimeout(900);
    assert.ok((await loud(p)) < 0.002, 'and then there is none');
    assert.deepEqual(p.errors, []);
    await p.context().close();
  });
});
