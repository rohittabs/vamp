// Chords: 288 shapes for two instruments, their names, what a capo does to them, and chords of your own.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CHORD_KINDS,
  SONGS,
  chordNames,
  chordSign,
  nameNotes,
  packChords,
  readChord,
  readChords,
  readSong,
  sameChord,
  spokenChord,
  transpose,
} from '../../js/core/chords.js';
import { drawChart } from '../../js/core/chart.js';
import { INSTRUMENTS } from '../../js/core/instruments.js';
import {
  LAST_FRET,
  OPEN_STRINGS,
  checkShape,
  findBarre,
  notesOf,
  otherShapes,
  reachOf,
  shapeOf,
  spokenShape,
} from '../../js/core/shapes.js';

const INSTS = Object.keys(INSTRUMENTS);
const ALL = CHORD_KINDS.flatMap(({ id }) => Array.from({ length: 12 }, (_, root) => ({ root, kind: id })));
const names = (text) => chordNames(readChords(text)).join(' ');
const above = (note, root) => (((note - root) % 12) + 12) % 12;

// What is wrong with the notes of a shape. A fifth can be left out, and on four strings the root of a ninth chord.
function wrongNotes(inst, chord, shape) {
  const { has } = CHORD_KINDS.find((kind) => kind.id === chord.kind);
  const notes = shape.map((f, i) => (f < 0 ? null : OPEN_STRINGS[inst][i] + f)).filter((n) => n !== null);
  const heard = notes.map((n) => above(n, chord.root));
  const free = (n) => (n === 7 && has.length > 3) || (n === 0 && chord.kind === '9' && inst === 'ukulele');
  return [
    ...heard.filter((n) => !has.includes(n)).map((n) => `a wrong note, ${n} above the root`),
    ...has.filter((n) => !heard.includes(n) && !free(n)).map((n) => `no ${n} above the root`),
    ...(inst === 'guitar' && heard[0] !== 0 ? ['no root in the bass'] : []),
  ];
}

test('all 288 shapes have the right notes and fit in a hand', () => {
  for (const inst of INSTS) {
    for (const chord of ALL) {
      const shape = shapeOf(inst, chord);
      const name = `${inst} ${chordNames([chord])} ${shape}`;
      assert.equal(shape.length, INSTRUMENTS[inst].strings.length, name);
      assert.deepEqual(wrongNotes(inst, chord, shape), [], name);
      const { fingers, frets } = reachOf(shape);
      assert.ok(fingers <= 4, `${name} takes ${fingers} fingers`);
      assert.ok(frets <= 5, `${name} goes over ${frets} frets`);
      assert.equal(spokenShape(inst, chord).split(', ').length, shape.length);
    }
  }
});

test('the other ways to play a chord are right too', () => {
  for (const inst of INSTS) {
    for (const chord of ALL) {
      const usual = String(shapeOf(inst, chord));
      for (const shape of otherShapes(inst, chord)) {
        const name = `${inst} ${chordNames([chord])} ${shape}`;
        assert.notEqual(String(shape), usual, name);
        assert.deepEqual(wrongNotes(inst, chord, shape), [], name);
        assert.ok(reachOf(shape).fingers <= 4 && reachOf(shape).frets <= 4, name);
        assert.ok(Math.max(...shape) <= LAST_FRET, name);
      }
    }
  }
  assert.ok(otherShapes('guitar', readChord('G')).length > 1);
});

test('chords are read the way people write them', () => {
  const same = { 'C#m': 'Dbm', Dmin: 'Dm', DM7: 'Dmaj7', 'E-': 'Em', Gsus: 'Gsus4', Ao: 'Adim', 'F+': 'Faug', g: 'G' };
  Object.entries(same).forEach(([a, b]) => assert.deepEqual(readChord(a), readChord(b), `${a} is ${b}`));
  ['H', '', 'Gfoo', 'C##', '7', 'G/B', null, undefined, 5].forEach((odd) =>
    assert.equal(readChord(odd), null, String(odd)),
  );
  assert.equal(readChords('nothing here').length, 1, 'there is always a chord');
  assert.equal(readChords('C '.repeat(30)).length, 12, 'and never more than twelve');
  const { list, odd } = readSong('G, D | Em  Cadd9 what?', []);
  assert.deepEqual(chordNames(list), ['G', 'D', 'Em', 'Cadd9']);
  assert.deepEqual(odd, ['what?']);
});

test('sharps and flats fit the key', () => {
  assert.equal(names('F Bb C7 Dm'), 'F Bb C7 Dm');
  assert.equal(names('F A# C7 Dm'), 'F Bb C7 Dm');
  assert.equal(names('E B Dbm A'), 'E B C#m A');
  assert.equal(names('G F C'), 'G F C');
  assert.equal(spokenChord('F#m7'), 'F sharp minor seven');
  assert.equal(spokenChord('Bb'), 'B flat major');
  assert.equal(spokenChord('My own'), 'My own');
});

test('a capo moves every chord, and back again nothing has changed', () => {
  const song = readChords('G D Em C');
  assert.equal(chordNames(transpose(song, 2)).join(' '), 'A E F#m D');
  for (let n = -12; n <= 12; n++) {
    transpose(transpose(song, n), -n).forEach((c, i) => assert.ok(sameChord(c, song[i])));
  }
  // A G with a capo on 2 sounds like an A.
  const sound = nameNotes(notesOf('guitar', readChord('G'), 2));
  assert.equal(sound.name, 'A');
});

test('the songs to start with can be played', () => {
  for (const inst of INSTS) {
    for (const [title, chords] of SONGS[inst]) {
      const list = readChords(chords);
      assert.equal(packChords(list), chords, `${title}: ${chords}`);
    }
    assert.equal(SONGS[inst].at(-1)[1].split(' ').length, 12, 'twelve bar blues has twelve bars');
  }
});

test('Vamp knows the name of a shape', () => {
  const name = (shape, inst = 'guitar') =>
    nameNotes(
      shape.map((f, i) => (f < 0 ? null : OPEN_STRINGS[inst][i] + f)),
      { uke: inst === 'ukulele' },
    )?.name;
  assert.equal(name([3, 2, 0, 0, 0, 3]), 'G');
  assert.equal(name([3, 2, 0, 0, 3, 3]), 'G');
  assert.equal(name([-1, 3, 2, 0, 3, 3]), 'Cadd9');
  assert.equal(name([2, 0, 0, 2, 3, 2]), 'D/F#');
  assert.equal(name([0, 2, 2, 1, 0, 0]), 'E');
  assert.equal(name([0, 0, 0, 3], 'ukulele'), 'C');
  // Every usual shape is at least a chord with a name.
  INSTS.forEach((inst) => ALL.forEach((c) => assert.ok(name(shapeOf(inst, c), inst), `${inst} ${chordNames([c])}`)));
});

test('a chord of your own keeps its name and its shape, on its own instrument', () => {
  const G = readChord('G');
  const mine = { ...G, own: { name: 'Sunny G', inst: 'guitar', shape: [3, 2, 0, 0, 3, 3] }, up: 0 };
  const [kept] = readChords(JSON.parse(JSON.stringify(packChords([mine, G]))));
  assert.ok(sameChord(kept, mine));
  assert.deepEqual(chordNames([mine], 'guitar'), ['Sunny G']);
  assert.deepEqual(chordNames([mine], 'ukulele'), ['G'], 'a ukulele has four strings, so it plays the usual G');
  assert.deepEqual(shapeOf('ukulele', mine), shapeOf('ukulele', G));
  // When a capo has moved it, it is another chord with the usual shape.
  const [moved] = transpose([mine], 2);
  assert.deepEqual(chordNames([moved], 'guitar'), ['A']);
  assert.ok(sameChord(transpose([moved], -2)[0], mine));
  // A name can have a space in it, also between other chords.
  const { list, odd } = readSong('C sunny g D', [mine]);
  assert.deepEqual(chordNames(list, 'guitar'), ['C', 'Sunny G', 'D']);
  assert.deepEqual(odd, []);
});

test('a broken chord of your own does no harm', () => {
  const good = { name: 'Mine', inst: 'guitar', shape: [3, 2, 0, 0, 3, 3] };
  assert.ok(checkShape(good));
  const broken = [
    null,
    'Mine',
    { ...good, name: '  ' },
    { ...good, inst: 'banjo' },
    { ...good, inst: 'toString' },
    { ...good, shape: [3, 2, 0] },
    { ...good, shape: Array(6).fill(-1) },
    { ...good, shape: [1, 12, 0, 0, 0, 0] },
  ];
  broken.forEach((own) => assert.equal(checkShape(own), null, JSON.stringify(own)));
  assert.deepEqual(readChord({ root: 7, kind: '', own: { inst: 'banjo' } }), { root: 7, kind: '' });
  assert.equal(readChord({ root: 12, kind: '' }), null);
  assert.equal(checkShape({ ...good, name: 'A very long name for it' }).name, 'A very long');
});

test('one finger over several strings', () => {
  assert.deepEqual(findBarre([1, 3, 3, 2, 1, 1]), { fret: 1, from: 0, to: 5 }, 'F');
  assert.equal(findBarre([3, 2, 0, 0, 0, 3]), null, 'G');
  assert.deepEqual(findBarre([2, 2, 2, 2]), { fret: 2, from: 0, to: 3 });
});

test('there is a picture of every chord, and long names fit on it', () => {
  for (const inst of INSTS) {
    for (const chord of ALL) {
      for (const how of [{}, { capo: '#f9b13c' }, { left: true }]) {
        const { src, ratio } = drawChart(inst, chord, { ink: '#000000', dot: '#ff0000', ...how });
        assert.ok(ratio > 0.5 && ratio < 1.6 && !/NaN|undefined/.test(src), `${inst} ${chordNames([chord])}`);
      }
    }
  }
  assert.equal(chordSign('G').card, 1);
  const { text } = chordSign('My very own G');
  assert.equal(text.replace(/\u00a0/g, '_'), 'My_very own_G', 'cut where the two lines come out even');
  assert.ok(chordSign('Wonderwallll').card < 0.6);
});
