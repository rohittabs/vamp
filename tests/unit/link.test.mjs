// A pattern as a link: what goes in comes out again, and what comes from somebody else is never trusted.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CHORD_KINDS, readChord, readChords } from '../../js/core/chords.js';
import { isLink, readLink, writeLink } from '../../js/core/link.js';
import { WAYS, makePattern } from '../../js/core/pattern.js';
import { PRESETS } from '../../js/core/presets.js';

const REST = { bpm: 84, inst: 'guitar', capo: 2, song: readChords('G D Em C') };
const PATTERN = makePattern({
  pers: [2, 4, 3, 6, 8],
  swing: true,
  steps: [1, 0, 1, 1, 2, 1, 1, 0, 1, 1, 1, 2, 0, 1, 1, 1, 0, 0, 1, 2, 1, 1, 1],
  dirs: [0, 1, 0, 0, 1, 1, 1, 0],
  marks: ['>m:80L70', '', 'b:20', 'H', '>40', 'M', 'mb100', '5'],
});
const MINE = { name: 'Sunday morning', look: 5, pattern: PATTERN, ...REST };
const SHORT = makePattern({
  pers: [2, 4, 3],
  steps: [1, 3, 1, 1, 3, 2, 0, 1, 3],
  marks: ['s', '', '>s:80L', 'm:30b:20s:100 70'],
});
const SPIKY = { ...MINE, name: 'Short and spiky', pattern: SHORT };
const SHAPE = { ...readChord('G'), own: { name: 'Sunny G', inst: 'guitar', shape: [9, 0, 12, 0, 12, -1] }, up: -3 };

// The same numbers on every computer.
function dice(seed) {
  let x = seed;
  return (n) => {
    x = (x * 48271) % 2147483647;
    return x % n;
  };
}

function anyPattern(roll) {
  const pers = Array.from({ length: 2 + roll(5) }, () => WAYS[roll(5)]);
  const strokes = pers.reduce((a, b) => a + b);
  const each = (make) => Array.from({ length: strokes }, make);
  const much = (sign) => `${sign}:${5 + roll(96)}`;
  const signs = () => ['', '>', much('m'), much('b'), much('s'), 'LMH'[roll(3)], ` ${5 + roll(96)}`];
  return makePattern({
    pers,
    swing: roll(2) === 1,
    steps: each(() => roll(4)),
    dirs: each(() => roll(2)),
    marks: each(() => signs()[roll(7)] + signs()[roll(7)]),
  });
}

test('everything arrives, for one of ours and for one of yours', () => {
  assert.deepEqual(readLink(writeLink(MINE)), MINE);
  assert.deepEqual(readLink(writeLink(SPIKY)), SPIKY);
  PRESETS.forEach(({ id }) => {
    const ours = { ready: id, ...REST };
    assert.deepEqual(readLink(writeLink(ours)), ours);
  });
});

test('a thousand patterns that nobody chose', () => {
  const roll = dice(7);
  for (let i = 0; i < 1000; i++) {
    const kinds = CHORD_KINDS.map(({ id }) => id);
    const what = {
      name: `No ${i}`,
      look: roll(PRESETS.length),
      pattern: anyPattern(roll),
      bpm: 30 + roll(211),
      inst: ['guitar', 'ukulele'][roll(2)],
      capo: roll(10),
      song: Array.from({ length: 1 + roll(12) }, () => ({ root: roll(12), kind: kinds[roll(12)] })),
    };
    assert.deepEqual(readLink(writeLink(what)), what);
  }
});

test('chords of your own come along, on both instruments', () => {
  const small = { root: 0, kind: '', own: { name: 'Moon C', inst: 'ukulele', shape: [0, 0, 0, 3] }, up: 0 };
  const song = [SHAPE, small, readChord('Bbmaj7')];
  assert.deepEqual(readLink(writeLink({ ...MINE, song })).song, song);
});

test('names in every language, without signs that nobody can see', () => {
  const nameOf = (name) => readLink(writeLink({ ...MINE, name })).name;
  ['रविवार की सुबह', 'क्‍ष', 'Чай', '日曜日', 'Été 🎸', '<b>"&'].forEach((name) => assert.equal(nameOf(name), name));
  assert.equal(nameOf('  a\u202e\n b\u0000  '), 'a b');
  assert.equal(nameOf('12345678901234567890 and more'), '12345678901234567890');
  assert.equal(nameOf('1234567890123456789🎸'), '1234567890123456789');
});

test('short, and only letters and digits', () => {
  const ours = writeLink({ ready: 'campfire', ...REST });
  assert.ok(ours.length < 20, ours);
  assert.ok(writeLink(MINE).length < 90, writeLink(MINE));
  // As much as there can be: 48 strokes with everything, twelve chords of your own, the longest names in Hindi.
  const pers = Array(6).fill(8);
  const pattern = makePattern({ pers, steps: Array(48).fill(1), marks: Array(48).fill('>m:80b:30s:70L45') });
  const song = Array(12).fill({ ...SHAPE, own: { ...SHAPE.own, name: 'रविवार की सु' } });
  const full = writeLink({ ...MINE, name: 'रविवार की सुबह का गी', pattern, song });
  assert.ok(full.length < 1500, String(full.length));
  assert.equal(readLink(full).song.length, 12);
  assert.match(ours, /^1[0-9A-Za-z]+$/);
  assert.match(full, /^2[0-9A-Za-z]+$/);
});

// A Vamp from before rests and staccatos opens every link that begins with a 1, and for a 2 it says that it has to be updated.
test('a pattern without rests and staccatos is written as ever', () => {
  assert.match(writeLink(MINE), /^1/);
  assert.match(writeLink(SPIKY), /^2/);
  const only = (more) =>
    writeLink({ ...MINE, pattern: makePattern({ pers: [2, 2], steps: [1, 0, 1, 1], ...more }) })[0];
  assert.equal(only({}), '1');
  assert.equal(only({ steps: [1, 0, 1, 3] }), '2');
  assert.equal(only({ marks: ['', '', 's'] }), '2');
  // one that waits at a ghost until it is a strum again
  assert.equal(only({ marks: ['', 's:20'] }), '2');
});

// These have been sent already. They must open the same pattern forever, whatever changes in Vamp.
test('links from the first day still open', () => {
  assert.deepEqual(readLink('1p0hD5QEiAx6K3'), {
    ready: 'campfire',
    bpm: 70,
    inst: 'guitar',
    capo: 0,
    song: readChords('G D Em C'),
  });
  const moon = { root: 5, kind: '', own: { name: 'Moon F', inst: 'ukulele', shape: [2, 0, 1, 3] }, up: 0 };
  assert.deepEqual(readLink('1mdrsSCEl16uOCUTrRGOhc4x50NVea1u6DEChci0LxipibNG0BoEHRtuBIWVy54j1'), {
    name: 'Sunday morning',
    look: 3,
    pattern: makePattern({
      pers: [2, 2, 4, 2],
      steps: [1, 0, 1, 1, 2, 0, 1, 1, 0, 1],
      marks: ['>', '', 'b:30', '', '', '', 'L'],
    }),
    bpm: 92,
    inst: 'ukulele',
    capo: 2,
    song: [...readChords('C Am'), moon],
  });
  // The first with rests and staccatos.
  assert.deepEqual(readLink('2efVE8pJToetLQIRwypMIRzcFqYzcQIPoG3oQdjEWRodjQHnfWpJ3k5'), {
    name: 'Short and sweet',
    look: 1,
    pattern: makePattern({
      pers: [2, 4, 3],
      steps: [1, 3, 1, 1, 2, 3, 0, 1, 3],
      marks: ['>s', '', 's:80L', 'm:30 70'],
    }),
    bpm: 90,
    inst: 'guitar',
    capo: 0,
    song: readChords('Em Am'),
  });
  // Every ready pattern and every kind of chord has its place.
  const places = PRESETS.map(({ id }) => id).join(' ');
  assert.match(places, /^down both miss campfire chuck off shuffle threes sixteens sorts lazy quick flutter/);
  assert.match(CHORD_KINDS.map(({ id }) => id).join(' '), /^ m 7 m7 maj7 sus2 sus4 add9 6 9 dim aug/);
});

test('what stands around a link in a message does no harm', () => {
  const code = writeLink(MINE);
  [`#${code}`, `${code}.`, `${code})`, `${code}*`, `${code}%20`].forEach((text) =>
    assert.deepEqual(readLink(text), MINE),
  );
});

test('a link that lost a piece, or that somebody changed', () => {
  const code = writeLink(MINE);
  for (let i = 1; i < code.length; i++) {
    assert.deepEqual(readLink(code.slice(0, i)), { problem: 'broken' }, `only ${i} letters`);
    const other = code[i] === 'a' ? 'b' : 'a';
    assert.equal(readLink(code.slice(0, i) + other + code.slice(i + 1)).problem, 'broken', `letter ${i}`);
  }
  ['1', '#1', '1abc', `1${'z'.repeat(100000)}`].forEach((text) => assert.equal(readLink(text).problem, 'broken'));
});

test('a link from a later Vamp says so', () => {
  assert.deepEqual(readLink(seal('3abcdef')), { problem: 'newer' });
});

// Somebody can make the last two letters fit and write anything in between. It is a pattern that Vamp can play, or it is broken.
test('nonsense that is sealed correctly', () => {
  const roll = dice(11);
  const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  for (let i = 0; i < 3000; i++) {
    const got = readLink(
      seal(`${1 + (i % 2)}${Array.from({ length: 2 + roll(80) }, () => letters[roll(62)]).join('')}`),
    );
    if (!got.problem) {
      assert.ok(got.ready || got.pattern.steps.length >= 4);
      assert.ok(got.bpm >= 30 && got.bpm <= 240 && got.capo < 16);
      assert.ok(got.song.length > 0 && got.song.length <= 12 && got.song.every((chord) => readChord(chord)));
      assert.deepEqual(readLink(writeLink(got)), got);
    }
  }
});

test('other ends of an address are not for us', () => {
  ['', '#', '#main', '#a1'].forEach((hash) => assert.equal(isLink(hash), false, hash));
  assert.equal(isLink(`#${writeLink(MINE)}`), true);
});

// The two letters at the end, worked out once more on their own.
function seal(text) {
  const letters = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
  const sum = [...text].reduce((n, letter) => (n * 31 + letter.charCodeAt(0)) % 1000003, 7);
  return text + letters[sum % 62] + letters[Math.floor(sum / 62) % 62];
}
