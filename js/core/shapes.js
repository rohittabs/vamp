// How chords are held on a guitar and on a ukulele, and which notes come out.

import { kindOf } from './chords.js';

// Where the fingers go, from C up to B, thick string first (on a ukulele: the g string first). x is a string that stays quiet. a is fret 10, b is 11, and so on.
const GUITAR = {
  '': 'x32010 x46664 xx0232 x68886 022100 133211 244322 320003 466544 x02220 x13331 x24442',
  m: 'x35543 x46654 xx0231 x68876 022000 133111 244222 355333 466444 x02210 x13321 x24432',
  7: 'x32310 x46464 xx0212 x68686 020100 131211 242322 320001 464544 x02020 x13131 x21202',
  m7: 'x35343 x46454 xx0211 x68676 022033 131111 242222 353333 464444 x02010 x13121 x20202',
  maj7: 'x32000 x46564 xx0222 x68786 021100 xx3210 243322 320002 465544 x02120 x13231 x24342',
  sus2: 'x30013 x46644 xx0230 x68866 024400 xx3011 x9bb99 300033 xbddbb x02200 x13311 x24422',
  sus4: 'x33011 x46674 xx0233 x68896 022200 133311 244422 330013 466644 x02230 x13341 x24452',
  add9: 'x32033 x43141 x54252 x65363 022102 xx3213 xx4324 320203 xx6546 x02420 x10311 x21422',
  6: 'x32210 x46666 xx0202 xx1313 022120 xx3535 xx4646 320000 xx6868 x02222 x13333 x24444',
  9: 'x32333 x43444 x54555 x65666 020102 131213 242324 320201 464546 x02423 x10111 x21222',
  dim: 'x3454x x4565x xx0131 xx1242 xx2353 xx3464 xx4575 xx5686 xx6797 x0121x x1232x x2343x',
  aug: 'x32110 x43221 xx0332 xx1003 032110 xx3221 xx4332 321003 xx6554 x03221 x10332 x21003',
};

const UKULELE = {
  '': '0003 1114 2220 0331 1402 2010 3121 0232 1343 2100 3211 4322',
  m: '0333 1444 2210 3321 0432 1013 2120 0231 1342 2000 3111 4222',
  7: '0001 1112 2223 3334 1202 2313 3424 0212 1323 0100 1211 2322',
  m7: '3333 1102 2213 3324 0202 1313 2424 0211 1322 0000 1111 2222',
  maj7: '0002 1113 2224 3335 1302 2413 3524 0222 1333 1100 3210 4321',
  sus2: '0233 1344 2200 3311 4422 0013 1124 0230 1341 2452 3011 4122',
  sus4: '0013 1124 0230 1341 2452 3011 4122 0233 1344 2200 3311 4422',
  add9: '0203 1314 2425 0311 1422 0010 1121 2232 3343 2102 3213 4324',
  6: '0000 1111 2222 3333 1102 2213 3324 0202 1313 2424 0211 1322',
  9: '0201 1312 2423 0111 1222 2333 1101 2212 3323 0102 1213 2324',
  dim: '5323 0104 7545 2320 0401 4542 2020 0131 1242 2353 3101 4212',
  aug: '1003 2110 3221 0332 1003 2110 3221 0332 1003 2110 3221 0332',
};

const BOOK = { guitar: GUITAR, ukulele: UKULELE };

export const LAST_FRET = 12;

export const OPEN_STRINGS = { guitar: [40, 45, 50, 55, 59, 64], ukulele: [67, 60, 64, 69] };

export function cleanName(text) {
  return String(text || '')
    .replace(/[\s,|]+/g, ' ')
    .trim()
    .slice(0, 12)
    .trim();
}

export function checkShape(o) {
  if (
    !o ||
    typeof o !== 'object' ||
    !Object.prototype.hasOwnProperty.call(BOOK, o.inst) ||
    !Array.isArray(o.shape) ||
    o.shape.length !== OPEN_STRINGS[o.inst].length
  ) {
    return null;
  }
  const shape = o.shape.map((f) => {
    f = Math.round(+f);
    return f >= 0 && f <= LAST_FRET ? f : -1;
  });
  const name = cleanName(o.name);
  return name && shape.some((f) => f >= 0) && reachOf(shape).frets < 6 ? { name, inst: o.inst, shape } : null;
}

// The shape and the name of a chord of your own, as long as it is where you made it: on that instrument, and not moved by a capo. Otherwise the usual ones.
export function ownShapeOn(c, inst) {
  return c.own && !c.up && c.own.inst === inst ? c.own : null;
}

/* ---------- shapes and notes ---------- */
const shapeCache = {};

export function shapeOf(inst, c) {
  if (ownShapeOn(c, inst)) {
    return c.own.shape;
  }
  const key = inst + c.kind;
  if (!shapeCache[key]) {
    shapeCache[key] = BOOK[inst][c.kind]
      .split(' ')
      .map((s) => s.split('').map((f) => (f === 'x' ? -1 : parseInt(f, 36))));
  }
  return shapeCache[key][c.root];
}

// One note for each string, as a piano counts them. null is a string that stays quiet.
export function notesOf(inst, c, capo) {
  const open = OPEN_STRINGS[inst];
  return shapeOf(inst, c).map((f, i) => (f < 0 ? null : open[i] + f + (capo || 0)));
}

// How many fingers a shape takes, and over how many frets.
export function reachOf(shape) {
  const pressed = shape.filter((f) => f > 0);
  const bar = findBarre(shape);
  const under = bar ? shape.filter((f, i) => f === bar.fret && i >= bar.from && i <= bar.to).length - 1 : 0;
  return {
    fingers: pressed.length - under,
    bar: !!bar,
    frets: pressed.length ? Math.max.apply(null, pressed) - Math.min.apply(null, pressed) + 1 : 0,
  };
}

// Other places to play the same chord, from the nut upwards: only shapes that a hand can hold, and for every place the easiest one with open strings and the easiest one without.
export function otherShapes(inst, c) {
  const open = OPEN_STRINGS[inst];
  const n = open.length;
  const uke = n === 4;
  const has = kindOf(c.kind).has.map((m) => (m + c.root) % 12);
  const must = has.filter((m) => has.length < 4 || c.kind === '6' || m !== (c.root + 7) % 12);
  const out = [];

  const usual = BOOK[inst][c.kind].split(' ')[c.root];
  function cost(shape) {
    const r = reachOf(shape);
    return r.fingers > 4 || r.frets > 4
      ? 99
      : r.fingers + shape.filter((f) => f < 0).length * 1.2 + (r.bar ? 1.5 : 0) + r.frets * 0.7;
  }
  for (let low = 1; low <= 9; low++) {
    const found = [];
    const walk = (i, shape) => {
      if (i === n) {
        const ring = shape.filter((f) => f >= 0);
        const pressed = shape.filter((f) => f > 0);
        const notes = shape.map((f, j) => (f < 0 ? -1 : (open[j] + f) % 12));
        if (
          !pressed.length ||
          Math.min.apply(null, pressed) !== low ||
          ring.length < 4 ||
          must.some((m) => notes.indexOf(m) < 0)
        ) {
          return;
        }
        if (!uke && notes.filter((m) => m >= 0)[0] !== c.root) {
          return;
        }
        const bad = cost(shape);
        if (bad < 90) {
          found.push({ shape, bad });
        }
        return;
      }
      if (!uke && shape.every((f) => f < 0) && i < 2) {
        walk(i + 1, shape.concat(-1));
      }
      if (low <= 3 && has.indexOf(open[i] % 12) >= 0) {
        walk(i + 1, shape.concat(0));
      }
      for (let f = low; f < low + 4; f++) {
        if (has.indexOf((open[i] + f) % 12) >= 0) {
          walk(i + 1, shape.concat(f));
        }
      }
    };
    walk(0, []);
    found.sort((a, b) => a.bad - b.bad);
    [false, true].forEach((airy) => {
      const w = found.filter((one) => one.shape.indexOf(0) >= 0 === airy)[0];
      if (w && w.bad < 10) {
        out.push(w.shape);
      }
    });
  }
  return out.filter((s) => s.map((f) => (f < 0 ? 'x' : f.toString(36))).join('') !== usual);
}

// One finger over several strings: with more strings to press than fingers, or with the same fret all the way across.
export function findBarre(shape) {
  const pressed = shape.filter((f) => f > 0);
  const low = Math.min.apply(null, pressed);
  const all = shape.length;
  const a = shape.indexOf(low);
  const b = shape.lastIndexOf(low);

  let run;
  let best = null;
  if (!pressed.length) {
    return null;
  }
  const whole = shape.slice(a, b + 1).every((f) => f >= low);
  const many = pressed.length > (all === 4 ? 3 : 4);
  if (b > a && whole && many) {
    return { fret: low, from: a, to: b };
  }
  for (let i = 0; i < all; i = run) {
    run = i + 1;
    while (run < all && shape[run] === shape[i]) {
      run++;
    }
    if (shape[i] > 0 && run - i >= (many && all > 4 ? 2 : 4) && (!best || run - i > best.to - best.from + 1)) {
      best = { fret: shape[i], from: i, to: run - 1 };
    }
  }
  return best;
}

// The same picture in words, thick string first.
export function spokenShape(inst, c) {
  return shapeOf(inst, c)
    .map((f) => (f < 0 ? 'quiet' : f ? `fret ${f}` : 'open'))
    .join(', ');
}
