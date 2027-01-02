// Patterns: how every beat is counted, when each stroke falls, which way the hand goes, and how each stroke is played.

// A step is 0 for a miss (a ghost), 1 for a strum, 2 for a chuck, 3 for a rest. A direction is 0 for down, 1 for up.
// After a ghost the strings ring on, and at a rest they are silent.
// pers says how each beat is cut up: 2 is "1 +", 3 is "1 T L", 4 is "1 e + a", 6 is "1 T L + T L", 8 is "1 o e o + o a o". One pattern can hold all five.
const WORDS = {
  2: ['', '+'],
  3: ['', 'T', 'L'],
  4: ['', 'e', '+', 'a'],
  6: ['', 'T', 'L', '+', 'T', 'L'],
  8: ['', 'o', 'e', 'o', '+', 'o', 'a', 'o'],
};

// The ways to cut a beat, and how many beats a bar can have.
export const WAYS = [2, 3, 4, 6, 8];

export const FEWEST = 2;

export const MOST = 6;

// With swing the + of a 1 + falls on the L of a triplet, and that is what you say: "1 L". Sixteenths that swing are still counted 1 e + a.
const LATE = { 2: ['', 'L'] };

// What musicians call them. The part in the middle can be left out where there is little room.
const NAMES = {
  2: ['8th', '', ' notes'],
  3: ['8th', ' note', ' triplets'],
  4: ['16th', '', ' notes'],
  6: ['16th', ' note', ' triplets'],
  8: ['32nd', '', ' notes'],
};

const SWUNG = { 2: ['8th', '', ' swing'], 4: ['16th', '', ' swing'] };

function limit(x, a, b) {
  return Math.max(a, Math.min(b, x));
}

function sum(pers) {
  return pers.reduce((a, b) => a + b, 0);
}

// Only 8th and 16th notes can swing.
function swings(per) {
  return per === 2 || per === 4;
}

// Which way the hand goes when nobody says otherwise. It never stops. Where there are 16th or 32nd notes, it keeps the speed of the small strokes
// all the way through, so that both halves of a 1 + are on the way down. In a mix every number is a down.
function handWays(pers) {
  const mixed = pers.some((p) => p !== pers[0]);
  const fine = pers.indexOf(4) >= 0 || pers.indexOf(8) >= 0;
  const out = [];
  pers.forEach((per, b) => {
    for (let i = 0; i < per; i++) {
      out.push(mixed ? (per === 2 && fine ? 0 : i % 2) : (b * per + i) % 2);
    }
  });
  return out;
}

// When each stroke falls, in beats, and where the bar ends. With swing the + comes late. Where there is a 1 e + a, the e and the a come late, and every + stays in the middle.
function strokeTimes(pers, swing) {
  const fine = pers.indexOf(4) >= 0;
  const out = [];
  pers.forEach((per, b) => {
    for (let i = 0; i < per; i++) {
      out.push(
        b + (!swing || !swings(per) ? i / per : per === 2 ? (fine ? i / 2 : (i * 2) / 3) : [0, 1 / 3, 1 / 2, 5 / 6][i]),
      );
    }
  });
  out.push(pers.length);
  return out;
}

// The hand swings like a pendulum, and between two strokes the same way it needs a whole swing instead of half of one.
// f counts those halves. Through all the strokes goes one smooth line that never turns back: the hand is on time at every stroke, and changes its speed gently.
function swingLine(t, dirs) {
  const n = dirs.length;
  const f = [0];
  const d = [];
  const m = [];

  for (let i = 0; i < n; i++) {
    f.push(f[i] + (dirs[i] === dirs[(i + 1) % n] ? 2 : 1));
  }
  for (let i = 0; i < n; i++) {
    d.push((f[i + 1] - f[i]) / (t[i + 1] - t[i]));
  }
  for (let i = 0; i <= n; i++) {
    const a = d[(i + n - 1) % n];
    const b = d[i % n];
    m.push((2 * a * b) / (a + b));
  }
  return { t, f, m };
}

function share(c, i, s) {
  const h = c.t[i + 1] - c.t[i];
  const span = c.f[i + 1] - c.f[i];
  const s2 = s * s;
  const s3 = s2 * s;
  return ((s3 - 2 * s2 + s) * h * c.m[i] + (3 * s2 - 2 * s3) * span + (s3 - s2) * h * c.m[i + 1]) / span;
}

/* ---------- how a stroke is played ---------- */

// Can somebody hear this step? A ghost and a rest have no sound of their own.
export const sounds = (step) => step === 1 || step === 2;

// What can be written at a stroke, in a short text that is easy to keep and to compare: > an accent, m a palm mute, b a brush, s a staccato,
// L only the bass strings, M only the middle ones, H only the treble strings, and a number from 5 to 100 for how loud.
// How much of a palm mute, a brush or a staccato follows after a colon, from 5 to 100. Without one it is a half. '>m:80L70' is an accent on the bass strings with a strong palm mute, at 70.
// Only a strum can have all of them. A chuck can be louder or softer, and a ghost or a rest keeps what it had until it is a strum again.
function amount(x) {
  return x === true ? 50 : limit(Math.round(+x) || 50, 5, 100);
}

// The number somebody asks for, made to fit. loud: a volume is at least 5. A palm mute, a brush or a staccato can also be 0, and then there is none.
export function fitAmount(n, loud) {
  n = Math.round(+n) || 0;
  return n < 1 && !loud ? 0 : limit(n, 5, 100);
}

export function readMark(text) {
  const m = { accent: false, palm: 0, brush: 0, staccato: 0, part: 0, loud: null };
  const sign = /([>mbsLMH])(?::(\d+))?|(\d+)/g;
  let x;
  text = typeof text === 'string' ? text : '';
  while ((x = sign.exec(text))) {
    if (x[3]) {
      m.loud = limit(+x[3], 5, 100);
    } else if (x[1] === '>') {
      m.accent = true;
    } else if (x[1] === 'm') {
      m.palm = amount(x[2]);
    } else if (x[1] === 'b') {
      m.brush = amount(x[2]);
    } else if (x[1] === 's') {
      m.staccato = amount(x[2]);
    } else {
      m.part = 'LHM'.indexOf(x[1]) + 1;
    }
  }
  return m;
}

export function writeMark(m) {
  const much = (sign, x) => (!x ? '' : amount(x) === 50 ? sign : `${sign}:${amount(x)}`);
  const signs = [m.accent ? '>' : '', much('m', m.palm), much('b', m.brush), much('s', m.staccato)];
  const out = signs.join('') + ['', 'L', 'H', 'M'][m.part || 0];
  return m.loud === null || m.loud === undefined ? out : out + (/\d$/.test(out) ? ' ' : '') + Math.round(m.loud);
}

// How loud a stroke is when nobody says so, the way people play: the 1 most of all, then the other numbers, then the +, and the small ones in between less, and the smallest the least. A chuck has to be heard, and a brush is softer the more of it there is.
export function naturalVolume(p, i) {
  const b = p.beat[i];
  const j = i - p.first[b];
  const n = !i ? 85 : !j || p.steps[i] === 2 ? 80 : j * 2 === p.pers[b] ? 70 : p.pers[b] === 8 && j % 2 ? 52 : 60;
  return p.steps[i] === 1 ? Math.round(n * (1 - readMark(p.marks[i]).brush / 400)) : n;
}

// How loud it is, from 0 to 1, and a little more for an accent.
export function strokePower(p, i) {
  const m = readMark(p.marks[i]);
  return ((m.loud === null ? naturalVolume(p, i) : m.loud) + (m.accent ? 22 : 0)) / 100;
}

// How long a strum sounds, as a share of the time until the next stroke. A staccato of 50 takes half of it away, and then the strings are silent.
// 0: nobody stops them, so they ring on.
export function lengthOf(m) {
  return m.staccato ? Math.max(0.08, 1 - m.staccato / 100) : 0;
}

// Part of a chord. 1 the bass strings and 2 the treble strings: the thick half and the thin half of the strings that ring. 3 the middle ones: all that ring but the lowest and the highest.
// Never just one string. all: how many strings there are.
export function stringsOf(all, notes, part) {
  const ring = [];

  for (let i = 0; i < all; i++) {
    if (!part || !notes || notes[i] !== null) {
      ring.push(i);
    }
  }
  if (!part) {
    return ring;
  }
  if (part === 3) {
    return ring.length > 3 ? ring.slice(1, -1) : ring.slice(0, 2);
  }
  if (part === 2) {
    ring.reverse();
  }
  return ring.filter((i, k) => k < 2 || (part === 1 ? i < all / 2 : i >= all / 2)).sort();
}

// Fills in whatever is left out. o: pers, or per and beats; swing, steps, dirs, marks.
export function makePattern(o) {
  const pers = Array.isArray(o.pers) ? o.pers.map((x) => (WORDS[x] ? +x : 2)).slice(0, MOST) : [];
  const per = WORDS[o.per] ? +o.per : 2;

  const steps = [];
  const given = o.steps || [];
  const marks = [];
  const notes = Array.isArray(o.marks) ? o.marks : [];
  if (!pers.length) {
    for (let i = limit(Math.round(+o.beats) || Math.ceil(given.length / per) || 4, FEWEST, MOST); i > 0; i--) {
      pers.push(per);
    }
  }
  while (pers.length < FEWEST) {
    pers.push(pers[pers.length - 1]);
  }
  const n = sum(pers);
  const own = handWays(pers);
  const dirs = own.slice();
  const first = [];
  const beat = [];
  const swing = !!o.swing && pers.some(swings);
  for (let i = 0; i < n; i++) {
    const s = given[i];
    const d = o.dirs ? o.dirs[i] : undefined;
    steps.push([1, 2, 3].includes(s) ? s : 0);
    marks.push(writeMark(readMark(notes[i])));
    if (d === 0 || d === 1) {
      dirs[i] = d;
    }
  }
  pers.forEach((x, b) => {
    first.push(beat.length);
    for (let j = 0; j < x; j++) {
      beat.push(b);
    }
  });
  return {
    pers,
    beats: pers.length,
    per: pers.every((x) => x === pers[0]) ? pers[0] : 0,
    fine: Math.max.apply(null, pers),
    swing,
    steps,
    dirs,
    marks,
    own,
    first,
    beat,
    flat: swingLine(strokeTimes(pers, false), dirs),
    late: swingLine(strokeTimes(pers, true), dirs),
  };
}

// The same pattern with something changed.
export function changePattern(p, o) {
  return makePattern({
    pers: o.pers || p.pers,
    swing: o.swing === undefined ? p.swing : o.swing,
    steps: o.steps || p.steps,
    dirs: o.dirs || p.dirs,
    marks: o.marks || p.marks,
  });
}

export function samePattern(p, q) {
  return ['pers', 'swing', 'steps', 'dirs', 'marks'].every((k) => String(p[k]) === String(q[k]));
}

// How far the hand is, in strokes, at b beats. And back: at which beat it is at stroke e. swing: with the late strokes late, whatever the pattern itself says.
export function strokesAtBeat(p, b, swing) {
  const c = swing ? p.late : p.flat;
  const n = p.steps.length;
  const bar = Math.floor(b / p.beats);
  const x = b - bar * p.beats;
  let i = 0;
  while (i < n - 1 && x >= c.t[i + 1]) {
    i++;
  }
  return bar * n + i + share(c, i, (x - c.t[i]) / (c.t[i + 1] - c.t[i]));
}

export function beatAtStroke(p, e, swing) {
  const c = swing ? p.late : p.flat;
  const n = p.steps.length;
  const k = Math.floor(e);
  const bar = Math.floor(k / n);
  const i = k - bar * n;
  const want = e - k;
  let lo = 0;
  let hi = 1;
  let at = bar * p.beats + c.t[i];
  if (want > 0) {
    for (let j = 0; j < 30; j++) {
      const m = (lo + hi) / 2;
      if (share(c, i, m) < want) {
        lo = m;
      } else {
        hi = m;
      }
    }
    at += ((lo + hi) / 2) * (c.t[i + 1] - c.t[i]);
  }
  return at;
}

// Is beat b swung? Triplets never are, and next to a 1 e + a the + of a 1 + stays where it is.
function isLate(p, b) {
  return p.swing && (p.pers[b] === 4 || (p.pers[b] === 2 && p.pers.indexOf(4) < 0));
}

function wordsOf(p, b) {
  return (isLate(p, b) && LATE[p.pers[b]]) || WORDS[p.pers[b]];
}

// What you say on stroke i: 1, e, +, a, T, L, o. And the same for people who listen to the screen.
export function countOf(p, i) {
  const b = p.beat[i];
  return wordsOf(p, b)[i - p.first[b]] || String(b + 1);
}

export function spokenCount(p, i) {
  const c = countOf(p, i);
  return c === '+' ? 'plus' : c;
}

// How a beat is counted, 1 e + a, and what that is called, 16th notes. For one way of counting, or for a whole pattern.
export function countingOf(per, swing) {
  return `1 ${((swing && LATE[per]) || WORDS[per]).slice(1).join(' ')}`;
}

export function noteNameOf(per, swing) {
  return (swing && SWUNG[per]) || NAMES[per];
}

export function patternCounting(p) {
  return p.per ? countingOf(p.per, isLate(p, 0)) : 'a mix';
}

export function patternNoteName(p, b, short) {
  if (b === undefined && !p.per) {
    return '';
  }
  const n = noteNameOf(p.pers[b || 0], isLate(p, b || 0));
  return n[0] + (short ? '' : n[1]) + n[2];
}

// The rest that stands here in sheet music: an 8th, a 16th or a 32nd. In triplets it looks the same as in the notes that they come from.
export function restAt(p, i) {
  return { 2: '8th', 3: '8th', 4: '16th', 6: '16th', 8: '32nd' }[p.pers[p.beat[i]]];
}

// The way a teacher says it while playing: down, up and chuck, and nothing else. An accent, a brush or a palm mute has its sign above the pick.
export function strokeWord(p, i) {
  return ['', p.dirs[i] ? 'up' : 'down', 'chuck', ''][p.steps[i]];
}

// How fast a person can say these words, in seconds: how long it takes at least from one to the next, and from the first to the fifth. Measured
// in the recording of a guitar teacher. Whatever is faster sounds like a machine.
const WORD = 0.19;
const FIVE = 0.82;

// Can somebody say the strokes of this list? t: when each stroke comes, end: when the bar is over and begins again.
function canSay(list, t, end) {
  const n = list.length;
  const until = (k, more) => t[list[(k + more) % n]] + end * Math.floor((k + more) / n) - t[list[k]] + 1e-6;
  return list.every((_, k) => until(k, 1) >= WORD && until(k, 4) >= FIVE);
}

// Which strokes a voice says, and what it has to know to say them like somebody who speaks: the word that comes after this one, and its room,
// which is the time until then, in seconds. strong: the first word of a beat, and a + between sixteenths. Like a teacher it says them louder and
// higher than the ones in between. place: where in the bar it is, from 0 to 1. null: no word.
// If there is no time for all of them, it does what people do: only the numbers, then also every +, and then also what lies in between.
// beat: how long a beat is.
export function wordsIn(p, beat) {
  const t = (p.swing ? p.late : p.flat).t.map((b) => b * beat);
  const end = t[p.steps.length];
  const words = p.steps.map(() => null);
  const turnOf = (i) => {
    const part = (i - p.first[p.beat[i]]) / p.pers[p.beat[i]];
    return !part ? 0 : part === 1 / 2 ? 1 : part * 4 === Math.round(part * 4) ? 2 : 3;
  };
  const upTo = (turn) => p.steps.map((_, i) => i).filter((i) => sounds(p.steps[i]) && turnOf(i) <= turn);
  const said = upTo([3, 2, 1].find((turn) => canSay(upTo(turn), t, end)) || 0);
  said.forEach((i, k) => {
    const next = said[k + 1] ?? said[0];
    const room = t[next] - t[i] + (next > i ? 0 : end);
    const strong = !k || p.beat[said[k - 1]] !== p.beat[i] || (turnOf(i) === 1 && p.pers[p.beat[i]] > 3);
    words[i] = { word: strokeWord(p, i), after: strokeWord(p, next), room, strong, place: t[i] / end };
  });
  return words;
}

// A whole pattern in words, with a comma after every beat: "Down, down up, up, down up". A ghost is not said, and neither is a rest.
export function patternWords(p) {
  const s = p.pers
    .map((per, b) =>
      Array.from({ length: per }, (_, j) => strokeWord(p, p.first[b] + j))
        .filter(Boolean)
        .join(' '),
    )
    .filter(Boolean)
    .join(', ');
  return s ? s.charAt(0).toUpperCase() + s.slice(1) : p.steps.includes(3) ? 'Not a sound' : 'All ghosts';
}

/* ---------- changing a pattern ---------- */

// A pattern as a list of beats: per, steps, marks, and which strokes were turned around by hand.
function takeApart(p) {
  return p.pers.map((per, b) => {
    const at = p.first[b];
    const to = at + per;
    return {
      per,
      steps: p.steps.slice(at, to),
      marks: p.marks.slice(at, to),
      turned: p.dirs.slice(at, to).map((d, i) => d !== p.own[at + i]),
    };
  });
}

function putTogether(list, swing) {
  const pers = list.map((x) => x.per);
  const dirs = handWays(pers);
  let steps = [];
  let turned = [];
  let marks = [];
  list.forEach((x) => {
    steps = steps.concat(x.steps);
    turned = turned.concat(x.turned);
    marks = marks.concat(x.marks);
  });
  return makePattern({ pers, swing, steps, dirs: dirs.map((d, i) => (turned[i] ? 1 - d : d)), marks });
}

// Counted another way: the whole pattern, or only beat b. A stroke keeps its place in the beat where it can: the + of 1 + becomes the L of 1 T L, or the + of 1 e + a.
// For every stroke of the new count: which strokes of the old one it can come from, the best one first.
const MOVES = {
  23: [[0], [], [1]],
  24: [[0], [], [1], []],
  26: [[0], [], [], [1], [], []],
  28: [[0], [], [], [], [1], [], [], []],
  32: [[0], [2, 1]],
  34: [[0], [1], [], [2]],
  36: [[0], [], [1], [], [2], []],
  38: [[0], [], [1], [], [], [], [2], []],
  42: [[0], [2, 3]],
  43: [[0], [1], [3, 2]],
  46: [[0], [], [1], [2], [], [3]],
  48: [[0], [], [1], [], [2], [], [3], []],
  62: [[0], [3, 5, 4]],
  63: [[0], [2, 1], [4, 3, 5]],
  64: [[0], [2, 1], [3], [5, 4]],
  68: [[0], [1], [], [2], [3], [4], [], [5]],
  82: [[0], [4, 6, 5, 7]],
  83: [[0], [2, 3, 1], [6, 5, 7, 4]],
  84: [[0], [2, 3, 1], [4, 5], [6, 7]],
  86: [[0], [1], [3, 2], [4], [5], [7, 6]],
};

export function recount(p, per, b) {
  return putTogether(
    takeApart(p).map((x, i) => {
      if (x.per === per || (b !== undefined && i !== b)) {
        return x;
      }
      const from = MOVES[x.per * 10 + per].map((l) => l.filter((j) => x.steps[j]).concat(l)[0]);
      return { per, steps: from.map((j) => x.steps[j] || 0), marks: from.map((j) => x.marks[j] || ''), turned: [] };
    }),
    p.swing,
  );
}

// Longer or shorter. A new beat starts out like the one before it.
export function setBeats(p, beats) {
  let l = takeApart(p);
  beats = limit(beats, FEWEST, MOST);
  l = l.slice(0, beats);
  while (l.length < beats) {
    l.push(l[l.length - 1]);
  }
  return putTogether(l, p.swing);
}

// A pattern nobody chose. It always starts with a strum, and it always has something in every beat.
export function surprisePattern(p, chucks) {
  const r = Math.random;
  const s = [];
  p.pers.forEach((per, b) => {
    const at = s.length;
    let any = false;

    for (let i = 0; i < per; i++) {
      const hit = r() < (per === 2 ? 0.72 : per === 8 ? 0.55 : 0.62) ? 1 : 0;
      s.push(hit);
      any = any || hit;
    }
    if (!b) {
      s[0] = any = 1;
    }
    if (!any) {
      s[at + per - 1] = 1;
    }
    if (chucks && b % 2) {
      s[at] = 2;
    }
  });
  return changePattern(p, { steps: s, dirs: p.own, marks: [] });
}
