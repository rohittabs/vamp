// What the app knows when it opens, and what is kept of it for the next time.

import { packChords, readChords } from '../core/chords.js';
import { INSTRUMENTS } from '../core/instruments.js';
import { makePattern } from '../core/pattern.js';
import { PRESETS, SKIN_TONES, fitTempo } from '../core/presets.js';

// How everybody begins.
const FIRST = PRESETS.find((preset) => preset.id === 'campfire');
export const FIRST_SONG = { guitar: 'G D Em C', ukulele: 'C Am F G7' };

export const NAME = 'My pattern';

// saved: what toKeep() gave the last time. It may be old or broken, so everything in it is checked.
// patterns and chords: the ones that somebody made.
export function recall(saved, patterns = [], chords = []) {
  const yes = (name, otherwise) => (typeof saved[name] === 'boolean' ? saved[name] : otherwise);
  const list = PRESETS.concat(patterns);
  const preset = list.find((l) => l.id === saved.id) || FIRST;
  const pattern = saved.pattern && Array.isArray(saved.pattern.pers) ? makePattern(saved.pattern) : preset.pattern;
  const inst = saved.inst === 'ukulele' ? 'ukulele' : 'guitar';
  const draft = saved.draft && typeof saved.draft === 'object' ? saved.draft : null;
  const dark = yes('dark', false);
  return {
    // All patterns, and the one in hand. pattern: its strokes, which can be different by now.
    list,
    id: preset.id,
    pattern,
    bpm: fitTempo(saved.bpm, preset.bpm),
    // Where the music is. picked: you strum for yourself, so the chord lights up as well.
    playing: false,
    now: -1,
    bar: 0,
    picked: false,
    // A pattern that is being made: { id, name, look }. draft: one that was changed and not saved. It stays in your hands until you pick another one.
    // sent: somebody else has made it, see share.js.
    edit: null,
    draft: draft && {
      id: patterns.some((l) => l.id === draft.id) ? draft.id : null,
      name: String(draft.name || NAME).slice(0, 20),
      look: PRESETS[+draft.look] ? +draft.look : 0,
      sent: draft.sent === true,
    },
    // The tool that is chosen, the stroke that the keys write (keyed: somebody uses them), and a number that is being typed: { i, text }. sure: Delete was pressed once.
    tool: 'strum',
    cursor: 0,
    keyed: false,
    number: null,
    sure: false,
    // The song: one chord for a bar. at: the bar in the window of the chords. keep: what stays when the capo moves, 'shape' or 'sound'.
    inst,
    song: readChords(saved.chords || FIRST_SONG[inst]),
    capo: Math.max(0, Math.min(INSTRUMENTS[inst].most, Math.round(+saved.capo) || 0)),
    keep: saved.keep === 'sound' ? 'sound' : 'shape',
    at: 0,
    // Chords of your own, and one whose shape is being changed, see shaper.js.
    chords,
    shaping: null,
    // The hand, and how it all looks. bare: no pick. mono: black and white. front: seen from the front.
    left: yes('left', false),
    tone: SKIN_TONES[+saved.tone] ? +saved.tone : 2,
    bare: yes('bare', false),
    front: yes('front', false),
    dark,
    mono: yes('mono', false),
    click: yes('click', true),
    // What you hear, see HEARING in header.js.
    hear: ['muted', 'voice'].includes(saved.hear) ? saved.hear : 'ring',
    // The window that is open, what is being typed in it, and what it answers. digits: what is being typed as a tempo.
    sheet: '',
    typing: null,
    answer: '',
    digits: null,
    // One line for you, below the name.
    say: dark ? 'Lights off. Strum like nobody is listening.' : '',
    // What the page looks like now: how many beats stand in a line, and how short the labels have to be. See measure() in app.js.
    perLine: 0,
    tight: 0,
    // What you played, for the window after you stop. See after.js.
    played: null,
  };
}

// colours: of the page, for the moment before the app has started. See the first script in index.html.
export function toKeep(state, song, colours) {
  const { pers, swing, steps, dirs, marks } = state.pattern;
  const kept = ['inst', 'capo', 'keep', 'id', 'bpm', 'left', 'tone', 'bare', 'front', 'dark', 'mono', 'click', 'hear'];
  return {
    ...Object.fromEntries(kept.map((name) => [name, state[name]])),
    chords: packChords(song),
    draft: state.edit || state.draft,
    pattern: { pers, swing, steps, dirs, marks },
    colours,
  };
}
