// Patterns of your own: the tools that make them, and the clothes they wear.

import { BRAND } from './brand.js';
import { packChords, readChords } from './chords.js';
import { makePattern, patternWords, restAt } from './pattern.js';
import { READY, fitTempo } from './presets.js';
import { RESTS } from './rests.js';

// The tools of the maker, what they say on a phone, and what they say where there is room.
export const TOOLS = [
  ['strum', 'Tap a pick: strum, chuck, ghost.', 'Tap a pick: strum, chuck, ghost. Tap a count: mix it.'],
  ['rest', 'Tap a pick: silence. Again: a strum.', 'Tap a pick, and there is silence. Tap it again for a strum.'],
  ['turn', 'Tap a pick to turn it around.', 'Tap a pick to turn it around.'],
  ['accent', 'Tap a pick to make it stand out.', 'Tap a pick to make it stand out.'],
  ['staccato', 'How short? Drag, or tap a number.', 'Short, or very short. Drag a bar, or click its number and type.'],
  ['palm', 'Light to heavy. Drag, or tap a number.', 'Light to heavy. Drag a bar, or click its number and type.'],
  ['part', 'Tap a pick: bass, middle, treble, all.', 'Tap a pick: bass strings, middle, treble, or all of them.'],
  [
    'brush',
    'A little or a lot. Drag, or tap a number.',
    'A little or a lot. Drag a bar, or click its number and type.',
  ],
  ['loud', 'Soft to loud. Drag, or tap a number.', 'Soft to loud. Drag a bar, or click its number and type.'],
];

// What is written above a pick, in full, and shorter where the picks stand close together. 1 are the bass strings, 2 the treble strings, 3 the middle ones.
export const LABELS = {
  palm: ['P.M.', 'P.M.', 'PM'],
  brush: ['brush', 'bru.', 'bru'],
  1: ['bass', 'bass', 'bas'],
  2: ['treble', 'treb.', 'tre'],
  3: ['mid', 'mid', 'mid'],
};

// A pattern of your own, dressed like one of ours. look: whose colours it borrows. It remembers its speed, and its chords and capo if it has any.
export function ownPreset(o) {
  const look = READY[+o.look] ? +o.look : 0;
  const l = READY[look];
  const p = makePattern(o);
  return {
    id: String(o.id || `own${Date.now().toString(36)}`),
    own: true,
    name: String(o.name || 'My pattern').slice(0, 24),
    look,
    bpm: fitTempo(o.bpm, 70),
    gauge: '',
    steps: p.steps,
    pattern: p,
    chords:
      (typeof o.chords === 'string' || Array.isArray(o.chords)) && o.chords.length
        ? packChords(readChords(o.chords))
        : '',
    capo: Math.max(0, Math.min(9, Math.round(+o.capo) || 0)),
    hint: `${patternWords(p)}.`,
    pick: { mat: 2, a: '#fbf7ee', b: '#fbf7ee', c: '#ffffff', flex: 0.1, foil: l.theme.ink },
    theme: l.theme,
  };
}

// A name that nothing in this list has yet: My pattern, My pattern 2, and so on.
export function freeName(list, name) {
  let free = name;
  for (let n = 2; list.some((l) => l.name === free); n++) {
    free = `${name} ${n}`;
  }
  return free;
}

// A whole pattern in one small picture, for lists: picks for strums, crosses for chucks, empty picks for ghosts, and the signs of the rests.
export function miniPicture(p, colour) {
  let x = 0;
  let out = '';
  const pick = BRAND.pick;
  p.steps.forEach((k, i) => {
    if (i && p.beat[i] !== p.beat[i - 1]) {
      x += 34;
    }
    out +=
      k === 2
        ? `<path d="M${x - 26}-26l52 52M${x + 26}-26l-52 52" stroke-width="17"/>`
        : k === 3
          ? `<path d="${RESTS[restAt(p, i)]}" transform="translate(${x} 0)" fill="${colour}" stroke="none"/>`
          : `<use href="#p" transform="translate(${x} 0)${p.dirs[i] ? ' rotate(180)' : ''}"${k ? ` fill="${colour}"` : ''}/>`;
    x += 80;
  });
  const W = x + 8;
  return {
    src: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-44 -56 ${W} 112"><g fill="none" stroke="${colour}" stroke-linecap="round" stroke-linejoin="round"><defs><path id="p" stroke-width="8" d="${pick}"/></defs>${out}</g></svg>`)}")`,
    ratio: W / 112,
  };
}
