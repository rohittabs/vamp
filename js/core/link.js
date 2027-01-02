// A pattern as a link. Everything that somebody needs to play it stands in the link itself, behind the #, and no browser sends that part to a
// website. So there is no list of patterns anywhere, and whoever has the link has the pattern.
//
//   https://rohittabs.github.io/vamp/#1kZ3v...
//
// The first digit says how the rest is written. Links live for years in chats and on sheets of paper: whoever changes anything below, or the order
// of the ready patterns or the kinds of chords, gives new links another digit and goes on reading the old ones.
//   1: the first links. 2: a pattern with rests or staccatos. Without them it is still a 1, so that a Vamp from before can open it as well.

import { CHORD_KINDS, readChord } from './chords.js';
import { FEWEST, MOST, WAYS, makePattern, readMark, writeMark } from './pattern.js';
import { PRESETS, fitTempo } from './presets.js';
import { LAST_FRET, OPEN_STRINGS } from './shapes.js';

// Only letters and digits. Anything else can end a link too early, or become bold or cursive on the way.
const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

// A longer one cannot be ours.
const LONGEST = 4000;

const LONGEST_NAME = 20;
const LONGEST_CHORD_NAME = 12;
const MOST_CHORDS = 12;
const INSTRUMENTS = ['guitar', 'ukulele'];

/* ---------- letters ---------- */

// Two letters at the end that belong to all the others, so that a link that lost a piece is noticed.
function sealOf(text) {
  let sum = 7;
  for (const letter of text) {
    sum = (sum * 31 + letter.charCodeAt(0)) % 1000003;
  }
  const n = LETTERS.length;
  return LETTERS[sum % n] + LETTERS[Math.floor(sum / n) % n];
}

// A list of numbers becomes one very large number, and that is written with letters. Every number says how many there could be: [2, 5] is a 2, and
// it could be 0 to 4. So nothing takes more room than it needs.
function pack(numbers) {
  const base = BigInt(LETTERS.length);
  // The 1 in front keeps zeros at the end from getting lost.
  let all = numbers.reduceRight((sum, [n, size]) => sum * BigInt(size) + BigInt(n), 1n);
  let text = '';
  while (all) {
    text += LETTERS[Number(all % base)];
    all /= base;
  }
  return text;
}

// Gives the numbers back one after the other, to whoever knows how many there could be.
function unpack(text) {
  const base = BigInt(LETTERS.length);
  let all = [...text].reduceRight((sum, letter) => sum * base + BigInt(LETTERS.indexOf(letter)), 0n);
  const next = (size) => {
    const n = Number(all % BigInt(size));
    all /= BigInt(size);
    return n;
  };
  return { next, empty: () => all === 1n };
}

/* ---------- the parts of a pattern ---------- */

// Each part knows how to write itself into a list of numbers, and how to read itself from there.

const yes = (x) => [x ? 1 : 0, 2];
const times = (n, read) => Array.from({ length: n }, read);

// Signs that nobody can see, or that turn the words around them. A link may come from anybody, so they do not get in.
const HIDDEN = /[\p{Cc}\u061c\u200b\u200e\u200f\u2028-\u202e\u2060-\u206f\ufeff]/gu;

// A name can be in every language. It is cut between two letters, never in the middle of one.
function cleanName(name, longest) {
  const clean = String(name).replace(/\s+/g, ' ').replace(HIDDEN, '').trim();
  let short = '';
  for (const letter of clean) {
    if (short.length + letter.length > longest) {
      break;
    }
    short += letter;
  }
  return short.trim();
}

function writeName(name, longest) {
  const bytes = [...new TextEncoder().encode(cleanName(name, longest))];
  return [[bytes.length, 128], ...bytes.map((byte) => [byte, 256])];
}

function readName(next, longest) {
  const bytes = times(next(128), () => next(256));
  return cleanName(new TextDecoder().decode(new Uint8Array(bytes)), longest);
}

const AMOUNTS = 101;

// By the first digit: how many kinds of strokes there are, and how many amounts of a staccato. Where there is only one, nothing is written.
const SIZES = { 1: [3, 1], 2: [4, AMOUNTS] };
const formatOf = (p) => (p.steps.includes(3) || p.marks.some((mark) => readMark(mark).staccato) ? '2' : '1');

// How a stroke is played. Most of them have nothing special.
function writeStroke(p, i, [kinds, shorts]) {
  const { accent, palm, brush, part, loud, staccato } = readMark(p.marks[i]);
  const plain = !p.marks[i];
  const more = [yes(accent), [palm, AMOUNTS], [brush, AMOUNTS], [part, 4], [loud ?? 0, AMOUNTS], [staccato, shorts]];
  return [[p.steps[i], kinds], yes(p.dirs[i] !== p.own[i]), yes(!plain), ...(plain ? [] : more)];
}

function readStroke(next, [kinds, shorts]) {
  const kind = next(kinds);
  const turned = next(2) === 1;
  if (!next(2)) {
    return { kind, turned, mark: '' };
  }
  const [accent, palm, brush, part, loud, staccato] = [2, AMOUNTS, AMOUNTS, 4, AMOUNTS, shorts].map((n) => next(n));
  return { kind, turned, mark: writeMark({ accent: accent === 1, palm, brush, part, loud: loud || null, staccato }) };
}

function writePattern(p) {
  return [
    [p.beats - FEWEST, MOST - FEWEST + 1],
    ...p.pers.map((per) => [WAYS.indexOf(per), WAYS.length]),
    yes(p.swing),
    ...p.steps.flatMap((_, i) => writeStroke(p, i, SIZES[formatOf(p)])),
  ];
}

function readPattern(next, sizes) {
  const pers = times(next(MOST - FEWEST + 1) + FEWEST, () => WAYS[next(WAYS.length)]);
  const swing = next(2) === 1;
  const { own } = makePattern({ pers });
  const strokes = own.map(() => readStroke(next, sizes));
  return makePattern({
    pers,
    swing,
    steps: strokes.map(({ kind }) => kind),
    dirs: strokes.map(({ turned }, i) => (turned ? 1 - own[i] : own[i])),
    marks: strokes.map(({ mark }) => mark),
  });
}

// up: how far a capo has moved it, from -11 to 11. A string that stays quiet is a -1.
function writeChord({ root, kind, own, up = 0 }) {
  const mine = own && [
    [up + 11, 23],
    [INSTRUMENTS.indexOf(own.inst), INSTRUMENTS.length],
    ...own.shape.map((fret) => [fret + 1, LAST_FRET + 2]),
    ...writeName(own.name, LONGEST_CHORD_NAME),
  ];
  return [[root, 12], [CHORD_KINDS.findIndex(({ id }) => id === kind), 32], yes(own), ...(mine || [])];
}

function readOneChord(next) {
  const root = next(12);
  const kind = CHORD_KINDS[next(32)]?.id;
  if (!next(2)) {
    return readChord({ root, kind });
  }
  const up = next(23) - 11;
  const inst = INSTRUMENTS[next(INSTRUMENTS.length)];
  const shape = OPEN_STRINGS[inst].map(() => next(LAST_FRET + 2) - 1);
  return readChord({ root, kind, up, own: { inst, shape, name: readName(next, LONGEST_CHORD_NAME) } });
}

/* ---------- the link ---------- */

// what: { ready, name, look, pattern, bpm, inst, capo, song }. ready: the id of a pattern that comes with Vamp, and then name, look and pattern are not
// needed. look: whose colours it borrows. song: the chords.
export function writeLink(what) {
  const { ready, name, look, pattern, bpm, inst, capo, song } = what;
  const at = PRESETS.findIndex(({ id }) => id === ready);
  const code =
    (at >= 0 ? '1' : formatOf(pattern)) +
    pack([
      yes(at >= 0),
      ...(at >= 0 ? [[at, 64]] : [[look, 64], ...writeName(name, LONGEST_NAME), ...writePattern(pattern)]),
      [bpm, 256],
      [INSTRUMENTS.indexOf(inst), INSTRUMENTS.length],
      [capo, 16],
      [song.length, 16],
      ...song.flatMap(writeChord),
    ]);
  return code + sealOf(code);
}

// Is this the end of one of our addresses? Whatever stands there otherwise is not for us.
export const isLink = (hash) => /^#?\d/.test(hash);

// What writeLink() was given, with everything in it checked. Or { problem }: 'newer' if a Vamp that is newer than this one has written it, and
// 'broken' if a part of it is missing.
export function readLink(hash) {
  // A full stop or a bracket from the message around it can hang on to the end.
  const [code] = /^[\dA-Za-z]*/.exec(hash.replace(/^#/, ''));
  const broken = { problem: 'broken' };
  const newer = { problem: 'newer' };
  if (code.length < 4 || code.length > LONGEST) {
    return broken;
  }
  const text = code.slice(0, -2);
  if (sealOf(text) !== code.slice(-2)) {
    return broken;
  }
  const sizes = SIZES[text[0]];
  if (!sizes) {
    return newer;
  }
  const { next, empty } = unpack(text.slice(1));
  const ready = next(2) ? PRESETS[next(64)] : null;
  if (ready === undefined) {
    return newer;
  }
  const own = ready ? { ready: ready.id } : {};
  if (!ready) {
    const look = next(64);
    own.look = PRESETS[look] ? look : 0;
    own.name = readName(next, LONGEST_NAME);
    own.pattern = readPattern(next, sizes);
  }
  const bpm = fitTempo(next(256), 70);
  const inst = INSTRUMENTS[next(INSTRUMENTS.length)];
  const capo = next(16);
  const song = times(next(16), () => readOneChord(next));
  const fine = empty() && song.length > 0 && song.length <= MOST_CHORDS && song.every(Boolean);
  return fine ? { ...own, bpm, inst, capo, song } : broken;
}
