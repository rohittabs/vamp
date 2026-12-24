// Chords: their names, how to hold them on a guitar and on a ukulele, which notes come out, and what a capo does to all of that.

import { checkShape, ownShapeOn } from './shapes.js';

// A chord is a root (0 is C, 1 is C#, and so on) and a kind. A kind is the notes above the root.
export const CHORD_KINDS = [
  { id: '', word: 'major', spoken: 'major', has: [0, 4, 7] },
  { id: 'm', word: 'm', spoken: 'minor', has: [0, 3, 7] },
  { id: '7', word: '7', spoken: 'seven', has: [0, 4, 7, 10] },
  { id: 'm7', word: 'm7', spoken: 'minor seven', has: [0, 3, 7, 10] },
  { id: 'maj7', word: 'maj7', spoken: 'major seven', has: [0, 4, 7, 11] },
  { id: 'sus2', word: 'sus2', spoken: 'sus two', has: [0, 2, 7] },
  { id: 'sus4', word: 'sus4', spoken: 'sus four', has: [0, 5, 7] },
  { id: 'add9', word: 'add9', spoken: 'add nine', has: [0, 2, 4, 7] },
  { id: '6', word: '6', spoken: 'six', has: [0, 4, 7, 9] },
  { id: '9', word: '9', spoken: 'nine', has: [0, 2, 4, 7, 10] },
  { id: 'dim', word: 'dim', spoken: 'diminished', has: [0, 3, 6] },
  { id: 'aug', word: 'aug', spoken: 'augmented', has: [0, 4, 8] },
];

/* ---------- names ---------- */
const ROOTS = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

// The names of the seven steps of every key. A chord from outside the key is a lowered step (Bb in G), or a raised one if it is minor or diminished (G#dim in C).
const KEYS = [
  'C D E F G A B',
  'Db Eb F Gb Ab Bb C',
  'D E F# G A B C#',
  'Eb F G Ab Bb C D',
  'E F# G# A B C# D#',
  'F G A Bb C D E',
  'F# G# A# B C# D# F',
  'G A B C D E F#',
  'Ab Bb C Db Eb F G',
  'A B C# D E F# G#',
  'Bb C D Eb F G A',
  'B C# D# E F# G# A#',
].map((s) => s.split(' '));

const LETTER = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

const SPELLINGS = {
  maj: '',
  major: '',
  M: '',
  min: 'm',
  minor: 'm',
  '-': 'm',
  min7: 'm7',
  '-7': 'm7',
  M7: 'maj7',
  major7: 'maj7',
  sus: 'sus4',
  2: 'sus2',
  add2: 'add9',
  4: 'sus4',
  o: 'dim',
  '\u00b0': 'dim',
  '+': 'aug',
  dom7: '7',
  maj6: '6',
};

export function kindOf(id) {
  for (let i = 0; i < CHORD_KINDS.length; i++) {
    if (CHORD_KINDS[i].id === id) {
      return CHORD_KINDS[i];
    }
  }
  return null;
}

// Reads one chord the way people write it: Em7, C#m, Bb, Dsus4. Gives nothing back for something it does not know.
// A chord of your own is a usual one with something on top: own is the name you gave it and where you put your fingers, on one instrument. up is how many frets a capo has moved it since then.
// It may come from anywhere, so everything in it is checked.
export function readChord(text) {
  if (text && typeof text === 'object') {
    const at = Math.round(+text.root);
    const c = at >= 0 && at < 12 && kindOf(text.kind) ? { root: at, kind: kindOf(text.kind).id } : null;
    const own = c && checkShape(text.own);
    if (own) {
      c.own = own;
      c.up = Math.max(-11, Math.min(11, Math.round(+text.up) || 0));
    }
    return c;
  }
  const m = /^([A-Ga-g])(#|b|\u266f|\u266d)?(.*)$/.exec(String(text).trim());
  if (!m) {
    return null;
  }
  const id = Object.prototype.hasOwnProperty.call(SPELLINGS, m[3]) ? SPELLINGS[m[3]] : m[3];
  if (!kindOf(id)) {
    return null;
  }
  return {
    root: (LETTER[m[1].toUpperCase()] + (m[2] === '#' || m[2] === '\u266f' ? 1 : m[2] ? 11 : 0)) % 12,
    kind: id,
  };
}

// To keep: a line of names, or a list if there are chords of your own in it.
export function packChords(list) {
  const l = list.map((c) =>
    c.own ? { root: c.root, kind: c.kind, own: c.own, up: c.up || 0 } : ROOTS[c.root] + c.kind,
  );
  return list.some((c) => c.own) ? l : l.join(' ');
}

// Reads what somebody typed. own: chords of your own, which can have any name, also one with a space in it. odd: the words it does not know.
export function readSong(text, own) {
  const list = [];
  const odd = [];
  let rest = String(text);
  const names = own.slice().sort((a, b) => b.own.name.length - a.own.name.length);
  while ((rest = rest.replace(/^[\s,|]+/, ''))) {
    const hit = names.filter((c) => {
      const n = c.own.name;
      return rest.slice(0, n.length).toLowerCase() === n.toLowerCase() && /^([\s,|]|$)/.test(rest.slice(n.length));
    })[0];
    const word = hit ? rest.slice(0, hit.own.name.length) : /^[^\s,|]+/.exec(rest)[0];
    const c = hit || readChord(word);
    if (c) {
      list.push(c);
    } else {
      odd.push(word);
    }
    rest = rest.slice(word.length);
  }
  return { list: list.slice(0, 12), odd };
}

// Reads a whole line of them. At most twelve, and never none.
export function readChords(text) {
  const l = (Array.isArray(text) ? text : String(text || '').split(/[\s,|]+/))
    .map(readChord)
    .filter(Boolean)
    .slice(0, 12);
  return l.length ? l : [readChord('G')];
}

// C# or Db? That depends on the key. The key is the one in which most of the chords feel at home.
export function keyOf(list) {
  const home = { 0: [0, 4], 2: [2, 3], 4: [4, 3], 5: [5, 4], 7: [7, 4], 9: [9, 3], 11: [11, 3] };
  let best = 0;
  let most = -1;
  for (let key = 0; key < 12; key++) {
    let s = 0;
    list.forEach((c, i) => {
      const step = (c.root - key + 12) % 12;
      const has = kindOf(c.kind).has;
      const h = home[step];
      if (!h) {
        return;
      }
      s += has.indexOf(h[1]) >= 0 || (has.indexOf(3) < 0 && has.indexOf(4) < 0) ? 1 : 0.4;
      if (!i && (step === 0 || (step === 9 && has.indexOf(3) >= 0))) {
        s += 0.5;
      }
    });
    if (s > most + 0.001) {
      most = s;
      best = key;
    }
  }
  return best;
}

// How to write a note in that key. dark: it is the root of a minor or a diminished chord.
export function spellNote(key, note, dark) {
  const step = (note - key + 12) % 12;
  const at = [0, 2, 4, 5, 7, 9, 11].indexOf(step);
  return at >= 0 ? KEYS[key][at] : step === 6 || (step !== 10 && dark) ? SHARP[note] : FLAT[note];
}

// inst: with the names you made up yourself for the chords of this instrument.
export function chordNames(list, inst) {
  const key = keyOf(list);
  return list.map((c) =>
    inst && ownShapeOn(c, inst) ? c.own.name : spellNote(key, c.root, kindOf(c.kind).has.indexOf(3) >= 0) + c.kind,
  );
}

export function sameChord(a, b) {
  return (
    a.root === b.root &&
    a.kind === b.kind &&
    (a.up || 0) === (b.up || 0) &&
    JSON.stringify(a.own || 0) === JSON.stringify(b.own || 0)
  );
}

// A name you made up can be long. It goes on two lines then, cut where they come out even, and gets smaller: row next to others, card on a card of its own. long: the letters on the longest line.
export function chordSign(name) {
  const words = name.split(' ');
  let best = null;
  const hard = '\u00a0';
  if (name.length > 6 && words.length > 1) {
    for (let i = 1; i < words.length; i++) {
      const a = words.slice(0, i).join(hard);
      const b = words.slice(i).join(hard);
      const long = Math.max(a.length, b.length);
      if (!best || long < best.long) {
        best = { text: `${a} ${b}`, long, row: 0.68, card: Math.min(0.82, 6.2 / long) };
      }
    }
  }
  return (
    best || {
      text: words.join(hard),
      long: name.length,
      row: Math.min(1, 8 / name.length),
      card: Math.min(1, 6.4 / name.length),
    }
  );
}

export function spokenChord(name) {
  const m = /^([A-G])(#|b)?(.*)$/.exec(name);
  if (!m || !kindOf(m[3])) {
    return name;
  }
  return `${m[1] + (m[2] === '#' ? ' sharp' : m[2] ? ' flat' : '')} ${kindOf(m[3]).spoken}`;
}

// The same chord, n frets higher. This is what a capo does.
export function transpose(list, n) {
  return list.map((c) => {
    const d = { root: (((c.root + n) % 12) + 12) % 12, kind: c.kind };
    if (c.own) {
      d.own = c.own;
      d.up = (c.up || 0) + n;
    }
    return d;
  });
}

// What do these notes make together? Gives back the name people would write, and the usual chord that comes closest, or nothing.
// The lowest note counts most, but not on a ukulele: its thick string is not the lowest one. o: from (the chord it was made from, which wins if two names are right), key (how to spell it), uke.
const NAMED = [
  ['', [0, 4, 7], ''],
  ['m', [0, 3, 7], 'm'],
  ['7', [0, 4, 7, 10], '7'],
  ['m7', [0, 3, 7, 10], 'm7'],
  ['maj7', [0, 4, 7, 11], 'maj7'],
  ['sus4', [0, 5, 7], 'sus4'],
  ['sus2', [0, 2, 7], 'sus2'],
  ['5', [0, 7], ''],
  ['add9', [0, 2, 4, 7], 'add9'],
  ['6', [0, 4, 7, 9], '6'],
  ['m6', [0, 3, 7, 9], 'm'],
  ['9', [0, 2, 4, 7, 10], '9'],
  ['m9', [0, 2, 3, 7, 10], 'm7'],
  ['maj9', [0, 2, 4, 7, 11], 'maj7'],
  ['madd9', [0, 2, 3, 7], 'm'],
  ['7sus4', [0, 5, 7, 10], 'sus4'],
  ['add11', [0, 4, 5, 7], ''],
  ['6/9', [0, 2, 4, 7, 9], '6'],
  ['dim', [0, 3, 6], 'dim'],
  ['dim7', [0, 3, 6, 9], 'dim'],
  ['m7b5', [0, 3, 6, 10], 'dim'],
  ['aug', [0, 4, 8], 'aug'],
  ['9sus4', [0, 2, 5, 7, 10], 'sus4'],
  ['13', [0, 2, 4, 7, 9, 10], '9'],
  ['13', [0, 4, 7, 9, 10], '7'],
  ['7#9', [0, 3, 4, 7, 10], '7'],
  ['7b9', [0, 1, 4, 7, 10], '7'],
  ['7#5', [0, 4, 8, 10], 'aug'],
  ['maj7#11', [0, 4, 6, 7, 11], 'maj7'],
  ['m11', [0, 2, 3, 5, 7, 10], 'm7'],
  ['mmaj7', [0, 3, 7, 11], 'm'],
  ['m7add11', [0, 3, 5, 7, 10], 'm7'],
  ['madd11', [0, 3, 5, 7], 'm'],
  ['7b5', [0, 4, 6, 10], '7'],
  ['7#11', [0, 4, 6, 7, 10], '7'],
  ['add#11', [0, 4, 6, 7], ''],
];

export function nameNotes(notes, o) {
  o = o || {};
  const ring = notes.filter((m) => m !== null);
  const low = Math.min.apply(null, ring) % 12;
  const has = ring.map((m) => m % 12).filter((m, i, l) => l.indexOf(m) === i);
  let best = null;
  const from = o.from ? o.from.root : -1;
  // the second time without a bass note that belongs to no chord at all: C over D
  [has, o.uke ? [] : has.filter((m) => m !== low)].forEach((set, odd) => {
    (o.uke && from >= 0 && set.indexOf(from) < 0 ? set.concat(from) : set).forEach((r) => {
      const up = set.map((m) => (m - r + 12) % 12);
      NAMED.forEach((k, i) => {
        const gone = k[1].filter((m) => up.indexOf(m) < 0);
        const over = up.some((m) => k[1].indexOf(m) < 0);
        if (
          over ||
          gone.length > 1 ||
          (gone.length && gone[0] !== 7 && (gone[0] || k[0] !== '9')) ||
          (odd && (gone.length || set.length < 3))
        ) {
          return;
        } // four strings leave out the root of a ninth chord
        const bass = r !== low && !o.uke;
        const bad =
          i * 0.04 + (gone.length ? (gone[0] ? 1.1 : 0.4) : 0) + (bass ? 1.6 : 0) + odd * 2 - (r === from ? 0.9 : 0);
        if (!best || bad < best.bad) {
          best = { bad, root: r, kind: k[2], more: k[0], bass };
        }
      });
    });
  });
  if (!best && has.length === 1) {
    best = { root: low, kind: '', more: '' };
  }
  if (!best) {
    return null;
  }
  const key = o.key === undefined ? keyOf([best]) : o.key;
  return {
    root: best.root,
    kind: best.kind,
    name:
      spellNote(
        key,
        best.root,
        (best.more.charAt(0) === 'm' && best.more.charAt(1) !== 'a') || best.more.slice(0, 3) === 'dim',
      ) +
      best.more +
      (best.bass ? `/${spellNote(key, low)}` : ''),
  };
}

/* ---------- a start, for people who do not want to choose ---------- */
export const SONGS = {
  guitar: [
    ['Only one', 'G'],
    ['Two friends', 'G C'],
    ['Four easy ones', 'G Em7 Cadd9 Dsus4'],
    ['Every song ever', 'G D Em C'],
    ['Slow dance', 'C Am F G'],
    ['Rainy day', 'Am F C G'],
    ['Twelve bar blues', 'A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7'],
  ],
  ukulele: [
    ['Only one', 'C'],
    ['Two friends', 'C F'],
    ['Four easy ones', 'C Am F G7'],
    ['Every song ever', 'C G Am F'],
    ['Slow dance', 'G Em C D7'],
    ['Rainy day', 'Am F C G'],
    ['Twelve bar blues', 'A7 D7 A7 A7 D7 D7 A7 A7 E7 D7 A7 E7'],
  ],
};
