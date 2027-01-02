// How the strokes of a pattern are written down: a pick for each of them, the labels above it, and how many beats have room in a line.

import { LABELS } from '../core/own.js';
import { readMark, restAt, sounds, spokenCount } from '../core/pattern.js';

const KINDS = ['ghost', 'strum', 'chuck', 'rest'];
const PARTS = ['', 'bass', 'treble', 'middle'];

// What is written at every stroke, as far as it counts: only a strum can have all of it, and a ghost or a rest has nothing.
export function marksOf(p) {
  return p.marks.map((text, i) => {
    const m = readMark(text);
    const strum = p.steps[i] === 1;
    return {
      accent: sounds(p.steps[i]) && m.accent,
      staccato: strum ? m.staccato : 0,
      palm: strum ? m.palm : 0,
      part: strum ? m.part : 0,
      brush: strum ? m.brush : 0,
      loud: sounds(p.steps[i]) ? m.loud : null,
    };
  });
}

export const isMarked = (m) => !!(m.accent || m.staccato || m.palm || m.part || m.brush);

// The classes of a stroke, see css/app.css. now: the hand is there at this moment.
export function lookOf(p, i, now) {
  return [KINDS[p.steps[i]], p.dirs[i] ? 'up' : 'down', now ? 'now' : ''].join(' ').trim();
}

// What is painted on a pick. A brush is a wavy line, and a shorter one if there is a clef above it. At a rest there is no pick, only its sign.
export function paintedOn(p, i, m) {
  return {
    chuck: p.steps[i] === 2,
    ghost: !p.steps[i],
    rest: p.steps[i] === 3 && `rest-${restAt(p, i)}`,
    clef: PARTS[m.part],
    wave: !!m.brush && !m.part,
    wavelet: !!m.brush && !!m.part,
  };
}

// For people who listen to the page. With marks: everything that is written at the stroke as well.
export function strokeName(p, i, m) {
  const kind = KINDS[p.steps[i]];
  const name = `${spokenCount(p, i)}, ${kind === 'rest' ? restAt(p, i) : p.dirs[i] ? 'up' : 'down'} ${kind}`;
  const more = m
    ? [
        m.accent && 'accent',
        m.staccato && `staccato ${m.staccato}`,
        m.palm && `palm mute ${m.palm}`,
        m.part && `${PARTS[m.part]} strings`,
        m.brush && `brush ${m.brush}`,
        m.loud !== null && `volume ${m.loud}`,
      ].filter(Boolean)
    : [];
  return [name, ...more].join(', ');
}

// The labels above every pick, from top to bottom: the palm mute stands next to the pick. The signs are not among them: an accent comes on top,
// and the dot of a staccato goes right above the pick.
// A label is written out where it begins, at the start of a line, and wherever a stroke has more than one. In between a dashed
// line says that it goes on, also past a ghost or a rest: P.M. - - -
// perLine: how many beats stand in a line. tight: how short the words have to be, from 0 to 2.
export function labelsOf(p, marks, perLine, tight) {
  const lineOf = (i) => (perLine ? Math.floor(p.beat[i] / perLine) : 0);
  // The next strum in the same line, or the one before.
  const strumFrom = (i, by) => {
    for (let j = i + by; j >= 0 && j < p.steps.length && lineOf(j) === lineOf(i); j += by) {
      if (p.steps[j] === 1) {
        return marks[j];
      }
    }
    return {};
  };
  const labelOf = (i, name) => {
    const strum = p.steps[i] === 1;
    const value = strum ? marks[i][name] : strumFrom(i, -1)[name];
    const alike = (m) => !!value && (name === 'part' ? m.part === value : !!m[name]);
    const goesOn = alike(strumFrom(i, 1));
    if (!value || (!strum && !goesOn)) {
      return null;
    }
    const alone = ['accent', 'staccato', 'palm', 'part', 'brush'].filter((k) => marks[i][k]).length < 2;
    const begins = strum && !(alike(strumFrom(i, -1)) && alone);
    const last = p.first[p.beat[i]] + p.pers[p.beat[i]] - 1 === i;
    return {
      word: begins ? LABELS[name === 'part' ? value : name][tight] : '',
      line: goesOn || !begins,
      look: [begins && 'begins', goesOn && 'goes-on', last && 'last'].filter(Boolean).join(' '),
    };
  };
  return p.steps.map((_, i) => ['brush', 'part', 'palm'].map((name) => labelOf(i, name)).filter(Boolean));
}

// How many beats stand in a line and how many lines that makes, as [beats, lines]: slim for a phone, broad for a wide page, and
// low for a low one. It depends on the finest beat. open: the pattern is being made, or there are marks at it, so the picks need more room.
export function linesOf(p, open) {
  const fit = (most) => {
    const lines = Math.ceil(p.beats / most);
    return [Math.ceil(p.beats / lines), lines];
  };
  const long = p.beats > 4;
  const slim = fit({ 2: 4, 3: 3, 4: long ? 3 : 2, 6: 2, 8: p.beats > 2 ? 2 : 1 }[p.fine]);
  const broad = fit({ 2: 6, 3: 6, 4: 4, 6: !open ? 4 : long ? 3 : 2, 8: long ? 3 : 2 }[p.fine]);
  return { slim, broad, low: slim[1] > 2 ? [Math.ceil(p.beats / 2), 2] : slim };
}
