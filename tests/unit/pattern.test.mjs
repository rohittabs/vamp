// Patterns: how they are counted, which way the hand goes, when each stroke falls, and what can be written at a stroke.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  beatAtStroke,
  changePattern,
  countingOf,
  countOf,
  fitAmount,
  lengthOf,
  makePattern,
  naturalVolume,
  patternCounting,
  patternNoteName,
  patternWords,
  readMark,
  recount,
  restAt,
  samePattern,
  setBeats,
  sounds,
  spokenCount,
  stringsOf,
  strokePower,
  strokesAtBeat,
  strokeWord,
  surprisePattern,
  wordsIn,
  writeMark,
} from '../../js/core/pattern.js';
import { PRESETS } from '../../js/core/presets.js';

const PERS = [2, 3, 4, 6, 8];
const counts = (p) => p.steps.map((_, i) => countOf(p, i)).join(' ');
const ways = (p) => p.dirs.map((d) => 'du'[d]).join('');
const near = (a, b, about) => assert.ok(Math.abs(a - b) < 1e-6, `${about}: ${a} should be ${b}`);

// Every way to count two or three beats, with swing and without.
const MIXES = PERS.flatMap((a) => PERS.flatMap((b) => [[a, b], ...PERS.map((c) => [a, b, c])]));

test('every way of counting has its own words', () => {
  const four = (per, swing) => counts(makePattern({ per, beats: 2, swing }));
  assert.equal(four(2), '1 + 2 +');
  assert.equal(four(3), '1 T L 2 T L');
  assert.equal(four(4), '1 e + a 2 e + a');
  assert.equal(four(6), '1 T L + T L 2 T L + T L');
  assert.equal(four(8), '1 o e o + o a o 2 o e o + o a o');
  assert.equal(four(2, true), '1 L 2 L', '8th notes with swing');
  assert.equal(four(4, true), '1 e + a 2 e + a', '16th notes are counted the same with swing');
  assert.equal(countingOf(4), '1 e + a');
  assert.equal(countingOf(2, true), '1 L');
  assert.equal(spokenCount(makePattern({ per: 2 }), 1), 'plus');
});

test('the words below the counts say what they are', () => {
  const name = (per, swing, short) => patternNoteName(makePattern({ per, swing }), undefined, short);
  assert.deepEqual(
    PERS.map((per) => name(per)),
    ['8th notes', '8th note triplets', '16th notes', '16th note triplets', '32nd notes'],
  );
  assert.equal(name(2, true), '8th swing');
  assert.equal(name(4, true), '16th swing');
  assert.equal(name(6, false, true), '16th triplets');
  const mix = makePattern({ pers: [2, 4, 3] });
  assert.equal(patternCounting(mix), 'a mix');
  assert.equal(patternNoteName(mix), '');
  assert.deepEqual(
    [0, 1, 2].map((b) => patternNoteName(mix, b)),
    ['8th notes', '16th notes', '8th note triplets'],
  );
});

test('the hand never stops: down and up take turns', () => {
  assert.equal(ways(makePattern({ per: 2, beats: 2 })), 'dudu');
  assert.equal(ways(makePattern({ per: 3, beats: 2 })), 'dududu');
  assert.equal(ways(makePattern({ per: 4, beats: 2 })), 'dudududu');
  // In a mix every number is a down, and a 1 + next to a 1 e + a keeps the speed of the small strokes.
  const mix = makePattern({ pers: [2, 4, 3] });
  assert.equal(ways(mix), 'dd' + 'dudu' + 'dud');
  for (const pers of MIXES) {
    const p = makePattern({ pers });
    if (!p.per) {
      p.first.forEach((i) => assert.equal(p.dirs[i], 0, `${pers}: a number has to be a down`));
    }
  }
});

test('strokes fall where they belong in the beat', () => {
  const at = (o, swing) => {
    const p = makePattern(o);
    return (swing ? p.late : p.flat).t.slice(0, p.pers[0]);
  };
  assert.deepEqual(at({ per: 2 }), [0, 0.5]);
  assert.deepEqual(at({ per: 3 }), [0, 1 / 3, 2 / 3]);
  assert.deepEqual(
    at({ per: 8 }),
    [0, 1, 2, 3, 4, 5, 6, 7].map((i) => i / 8),
  );
  near(at({ per: 2 }, true)[1], 2 / 3, 'the + of an 8th swing falls on the L of a triplet');
  [0, 1 / 3, 1 / 2, 5 / 6].forEach((t, i) => near(at({ per: 4 }, true)[i], t, `16th swing, stroke ${i}`));
  // Next to a 1 e + a the + of a 1 + stays in the middle.
  near(at({ pers: [2, 4] }, true)[1], 0.5, 'a + next to 16th notes');
  // Triplets do not swing.
  assert.deepEqual(at({ per: 3 }, true), at({ per: 3 }));
  assert.equal(makePattern({ per: 3, swing: true }).swing, false);
});

test('the hand is on time at every stroke, never turns back, and back again gives the same place', () => {
  for (const pers of MIXES) {
    for (const swing of [false, true]) {
      const p = makePattern({ pers });
      const { t } = swing ? p.late : p.flat;
      const n = p.steps.length;
      for (const bar of [0, 3]) {
        t.forEach((b, i) => near(strokesAtBeat(p, bar * p.beats + b, swing), bar * n + i, `${pers} stroke ${i}`));
      }
      let before = -1;
      for (let b = 0; b < p.beats; b += 0.0137) {
        const e = strokesAtBeat(p, b, swing);
        assert.ok(e > before, `${pers}: the hand turns back at beat ${b}`);
        assert.ok(Math.abs(beatAtStroke(p, e, swing) - b) < 1e-6, `${pers}: there and back again at beat ${b}`);
        before = e;
      }
    }
  }
});

test('marks can be written, read and compared', () => {
  const full = readMark('>m:80b:20L70');
  assert.deepEqual(full, { accent: true, palm: 80, brush: 20, staccato: 0, part: 1, loud: 70 });
  assert.equal(readMark('s:30').staccato, 30);
  const samples = [
    '',
    '>',
    'm',
    'm:80',
    'b',
    'b:5',
    's',
    's:20 40',
    'L',
    'M',
    'H',
    '70',
    '>m:80L70',
    'b:20 70',
    '>mbsH',
    'm:100b:5s:9M5',
  ];
  samples.forEach((text) => assert.equal(writeMark(readMark(text)), text));
  // A half is what you get without a number, so nobody has to write it.
  assert.equal(writeMark(readMark('m:50')), 'm');
  // Whatever comes in, something that can be played comes out.
  assert.deepEqual(readMark('m:999'), { accent: false, palm: 100, brush: 0, staccato: 0, part: 0, loud: null });
  assert.equal(readMark('1').loud, 5);
  [null, undefined, 7, {}, [], '???', 'm:', ':80'].forEach((odd) => assert.doesNotThrow(() => readMark(odd)));
});

test('a number that somebody types is made to fit', () => {
  assert.deepEqual(
    [-3, 0, 1, 5, 62.4, 100, 700, 'x'].map((n) => fitAmount(n)),
    [0, 0, 5, 5, 62, 100, 100, 0],
  );
  assert.equal(fitAmount(0, true), 5, 'a volume is never nothing');
});

test('beat 1 is the loudest, then the other numbers, then what lies between', () => {
  const p = makePattern({ per: 4, steps: Array(16).fill(1) });
  const loud = (i) => naturalVolume(p, i);
  assert.ok(loud(0) > loud(4) && loud(4) > loud(2) && loud(2) > loud(1));
  const own = changePattern(p, { marks: ['', '>', '30', '>30'] });
  assert.equal(strokePower(own, 2), 0.3);
  near(strokePower(own, 3), 0.52, 'an accent is louder than the same stroke without one');
  assert.ok(strokePower(own, 1) > strokePower(p, 1));
});

test('bass, middle and treble strings depend on the chord', () => {
  const C = [null, 48, 52, 55, 60, 64]; // the thick E string of a C stays quiet
  assert.deepEqual(stringsOf(6, C, 0), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(stringsOf(6, C, 1), [1, 2], 'bass');
  assert.deepEqual(stringsOf(6, C, 2), [3, 4, 5], 'treble');
  assert.deepEqual(stringsOf(6, C, 3), [2, 3, 4], 'middle');
  const uke = [67, 60, 64, 72];
  assert.deepEqual(
    [1, 2, 3].map((part) => stringsOf(4, uke, part)),
    [
      [0, 1],
      [2, 3],
      [1, 2],
    ],
  );
});

test('a pattern counted another way keeps its strokes in place', () => {
  const p = makePattern({ per: 2, steps: [1, 1, 0, 2], marks: ['>', '', '', '30'] });
  const four = recount(p, 4);
  assert.deepEqual(four.steps, [1, 0, 1, 0, 0, 0, 2, 0], 'the + of 1 + is the + of 1 e + a');
  assert.equal(four.marks[0], '>');
  assert.equal(four.marks[6], '30');
  assert.ok(samePattern(recount(four, 2), p), 'and back again');
  const one = recount(p, 3, 1);
  assert.deepEqual(one.pers, [2, 3], 'or only one of the beats');
  for (const from of PERS) {
    for (const to of PERS) {
      const all = makePattern({ per: from, steps: Array(from * 2).fill(1) });
      const q = recount(all, to);
      assert.equal(q.steps.length, to * 2);
      assert.equal(q.steps[0], 1, `${from} to ${to} has to keep its 1`);
      assert.ok(q.steps.every((s) => s < 2) && q.steps.some(Boolean));
    }
  }
});

test('a pattern can get longer and shorter, from 2 to 6 beats', () => {
  const p = makePattern({ per: 2, steps: [1, 0, 1, 1] });
  assert.deepEqual(setBeats(p, 3).steps, [1, 0, 1, 1, 1, 1], 'a new beat is like the one before it');
  assert.equal(setBeats(p, 1).beats, 2);
  assert.equal(setBeats(p, 9).beats, 6);
  assert.ok(samePattern(setBeats(setBeats(p, 6), 2), p));
});

test('what a pattern says in words: only down, up and chuck', () => {
  const p = makePattern({ per: 2, steps: [1, 0, 1, 1, 0, 1, 1, 1] });
  assert.equal(patternWords(p), 'Down, down up, up, down up');
  // an accent, a part of the strings, a palm mute, a brush and a volume have their signs above the pick
  const marked = makePattern({ per: 2, steps: [1, 0, 2, 1], marks: ['>L', '', '>', 'mb'] });
  assert.equal(patternWords(marked), 'Down, chuck up');
  assert.equal(strokeWord(marked, 0), 'down');
  assert.equal(strokeWord(marked, 1), '', 'a ghost is not said');
  assert.equal(strokeWord(makePattern({ per: 2, steps: [1, 2] }), 1), 'chuck', 'also on the way up');
  for (const { pattern } of PRESETS) {
    assert.match(patternWords(pattern), /^(down|up|chuck)([ ,]+(down|up|chuck))*$/i);
  }
  assert.equal(patternWords(makePattern({ per: 2, beats: 2 })), 'All ghosts');
});

test('a rest is silence, and its sign goes by the notes around it', () => {
  const p = makePattern({ pers: [2, 3, 4, 6, 8], steps: Array(23).fill(3) });
  assert.deepEqual(p.steps, Array(23).fill(3));
  assert.deepEqual(
    p.pers.map((_, b) => restAt(p, p.first[b])),
    ['8th', '8th', '16th', '16th', '32nd'],
  );
  assert.ok(!p.steps.some(sounds));
  assert.equal(patternWords(p), 'Not a sound');
  assert.deepEqual(wordsIn(p, 1), Array(23).fill(null), 'the voice says nothing');
  const some = makePattern({ per: 2, beats: 2, steps: [1, 3, 2, 1] });
  assert.equal(patternWords(some), 'Down, chuck up', 'and nobody says "rest"');
  assert.deepEqual(makePattern({ per: 2, beats: 2, steps: [4, -1, '3', 3] }).steps, [0, 0, 0, 3]);
});

test('a staccato is shorter, and without one the strings ring on', () => {
  assert.equal(lengthOf(readMark('>')), 0);
  near(lengthOf(readMark('s')), 0.5);
  near(lengthOf(readMark('s:20')), 0.8);
  near(lengthOf(readMark('s:100')), 0.08, 'never nothing at all');
});

test('a voice says every stroke, as long as there is time for the words', () => {
  const rooms = (p, beat) => wordsIn(p, beat).map((said) => (said ? Math.round(said.room * 1000) : 0));
  const p = makePattern({ per: 2, steps: [1, 0, 1, 2, 0, 1, 1, 1] });
  assert.deepEqual(
    rooms(p, 0.6),
    [600, 0, 300, 600, 0, 300, 300, 300],
    'each until the next one, and nothing for a ghost',
  );
  // To say a word like somebody who speaks, a voice has to know which one comes next, and where in the bar they are.
  const { room, ...more } = wordsIn(p, 0.6)[2];
  near(room, 0.3);
  assert.deepEqual(more, { word: 'down', after: 'chuck', strong: true, place: 0.25 });
  assert.equal(wordsIn(p, 0.6)[7].after, 'down', 'after the last one comes the first one again');
  const strong = (q) => wordsIn(q, 1).map((said) => (said ? (said.strong ? 'X' : 'x') : '.'));
  assert.equal(strong(p).join(''), 'X.Xx.XXx', 'the first word of every beat is strong, also when it is an up');
  const fast = makePattern({ per: 4, beats: 2, steps: [1, 1, 1, 1, 1, 1, 1, 1] });
  assert.equal(strong(fast).join(''), 'XxXxXxXx', 'sixteenths');
  assert.deepEqual(rooms(fast, 0.84), Array(8).fill(210), 'as fast as a teacher');
  assert.deepEqual(
    rooms(fast, 0.8),
    [400, 0, 400, 0, 400, 0, 400, 0],
    'nobody says more than five in a second: 1 and +',
  );
  assert.deepEqual(rooms(fast, 0.4), [400, 0, 0, 0, 400, 0, 0, 0], 'and then only the numbers');
  assert.deepEqual(
    rooms(p, 0.4),
    [400, 0, 200, 400, 0, 200, 200, 200],
    'a few words may be quicker, with a rest in between',
  );
  assert.deepEqual(rooms(p, 0.36), [360, 0, 720, 0, 0, 0, 360, 0], 'but not too quick');
  const swung = makePattern({ per: 2, beats: 2, steps: [1, 1, 1, 1], swing: true });
  assert.deepEqual(rooms(swung, 0.6), [400, 200, 400, 200], 'with swing');
  assert.deepEqual(rooms(swung, 0.5), [500, 0, 500, 0], 'the late one is too close to the next number');
  for (const pattern of [...PRESETS.map((preset) => preset.pattern), ...MIXES.map((pers) => makePattern({ pers }))]) {
    for (const beat of [0.25, 0.5, 1, 2]) {
      const all = { ...pattern, steps: pattern.steps.map(() => 1) };
      const said = wordsIn(all, beat);
      assert.ok(
        pattern.first.every((i) => i >= all.steps.length || said[i]),
        'every number is said',
      );
      assert.ok(
        said.every((word) => !word || word.room > 0.189),
        `${pattern.pers}: no word is too short`,
      );
      near(
        said.reduce((a, word) => a + (word ? word.room : 0), 0),
        beat * pattern.beats,
        'one word after the other',
      );
    }
  }
});

test('a surprise always starts with a strum and has something in every beat', () => {
  for (const pers of MIXES) {
    for (const chucks of [false, true]) {
      const p = surprisePattern(makePattern({ pers }), chucks);
      assert.equal(p.steps[0], 1);
      p.first.forEach((at, b) =>
        assert.ok(p.steps.slice(at, at + pers[b]).some(Boolean), `${pers}: beat ${b + 1} is empty`),
      );
      if (chucks) {
        assert.equal(p.steps[p.first[1]], 2, 'a chuck on beat 2');
      }
    }
  }
});

test('whatever is kept or typed, a pattern comes out', () => {
  const odd = [
    {},
    { pers: [] },
    { pers: ['a', 5, null] },
    { pers: [2, 2, 2, 2, 2, 2, 2, 2, 2] },
    { per: 7, beats: 99 },
    { per: 2, beats: -1 },
    { steps: ['x', 4, null, 1] },
    { pers: [4, 4], steps: [1], dirs: [5, 'u', 1], marks: 'no' },
    { pers: [2, 2], marks: [{}, 7, null, '>'] },
  ];
  odd.forEach((o) => {
    const p = makePattern(o);
    const n = p.pers.reduce((a, b) => a + b, 0);
    assert.ok(p.beats >= 2 && p.beats <= 6, JSON.stringify(o));
    ['steps', 'dirs', 'marks', 'beat'].forEach((k) => assert.equal(p[k].length, n, `${k} of ${JSON.stringify(o)}`));
    assert.ok(p.steps.every((s) => [0, 1, 2].includes(s)) && p.dirs.every((d) => d === 0 || d === 1));
    assert.ok(samePattern(makePattern(JSON.parse(JSON.stringify(p))), p), 'and it is the same after it was kept');
  });
});
