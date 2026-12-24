// The patterns that come with the app, the ones you make yourself, and the colours that go with them. Every pattern has its own pick, and the pick sets the colour of the app.

import { makePattern } from './pattern.js';

export const READY = [
  {
    id: 'down',
    name: 'Just down',
    bpm: 60,
    gauge: '.38',
    per: 2,
    steps: [1, 0, 1, 0, 1, 0, 1, 0],
    hint: 'Four downs. Your hand floats back up by itself.',
    pick: { mat: 3, a: '#a30d26', b: '#ff4d5e', c: '#ffffff', flex: 0.165, foil: '#ffe1e4' },
    theme: { body: '#c9baf6', hole: '#2b1a5c', ink: '#22124a', inlay: '#ff626c', line: '#ffffff' },
  },
  {
    id: 'both',
    name: 'Down and up',
    bpm: 60,
    gauge: '.46',
    per: 2,
    steps: [1, 1, 1, 1, 1, 1, 1, 1],
    hint: 'Touch the strings on the way back too.',
    pick: { mat: 2, a: '#ffcb1f', b: '#ffcb1f', c: '#ffffff', flex: 0.14, foil: '#0a3b35' },
    theme: { body: '#8fd6b8', hole: '#0f3f3a', ink: '#0a2e2a', inlay: '#ffd02e', line: '#ffffff' },
  },
  {
    id: 'miss',
    name: 'Miss one',
    bpm: 66,
    gauge: '.60',
    per: 2,
    steps: [1, 0, 1, 1, 1, 0, 1, 1],
    hint: 'Leave one out on purpose. Your hand still goes there.',
    pick: { mat: 1, a: '#ffffff', b: '#dde3f1', c: '#ffe6d9', flex: 0.115, foil: '#7c2140' },
    theme: { body: '#ff9f8f', hole: '#5a1230', ink: '#430d22', inlay: '#ffe3a8', line: '#ffffff' },
  },
  {
    id: 'campfire',
    name: 'The campfire',
    bpm: 70,
    gauge: '.73',
    per: 2,
    steps: [1, 0, 1, 1, 0, 1, 1, 1],
    hint: 'The sing-along one. Two ghosts, six strums.',
    pick: { mat: 0, a: '#ffb545', b: '#b8480f', c: '#48170a', flex: 0.095, foil: '#fffaf0' },
    theme: { body: '#8ccdea', hole: '#142c55', ink: '#0f2347', inlay: '#f9b13c', line: '#ffffff' },
  },
  {
    id: 'chuck',
    name: 'The chuck',
    bpm: 72,
    gauge: '.81',
    per: 2,
    steps: [1, 0, 2, 1, 0, 1, 2, 1],
    hint: 'On 2 and 4 your hand lands on the strings. Chk.',
    pick: { mat: 2, a: '#2b2430', b: '#2b2430', c: '#ffffff', flex: 0.085, foil: '#ffc2dc' },
    theme: { body: '#f9aecb', hole: '#4a1140', ink: '#380c31', inlay: '#fff0a6', line: '#ffffff' },
  },
  {
    id: 'off',
    name: 'Off the beat',
    bpm: 84,
    gauge: '.88',
    per: 2,
    steps: [0, 1, 0, 1, 0, 1, 0, 1],
    hint: 'Every down is a ghost. Only the ups sing.',
    pick: { mat: 1, a: '#8fe3ff', b: '#1c5fc4', c: '#d9f7ff', flex: 0.07, foil: '#ffffff' },
    theme: { body: '#ffb27a', hole: '#1b2f66', ink: '#17224d', inlay: '#6cb2ff', line: '#ffffff' },
  },
  {
    id: 'shuffle',
    name: 'The shuffle',
    bpm: 88,
    gauge: '.96',
    per: 2,
    swing: true,
    steps: [1, 1, 2, 1, 1, 1, 2, 1],
    hint: 'Swing: 1 L 2 L. The number is long, the L is short.',
    pick: { mat: 0, a: '#ff7a5c', b: '#8f1f1d', c: '#3a0b12', flex: 0.06, foil: '#ffe9c9' },
    theme: { body: '#e9cf9b', hole: '#44210f', ink: '#36190a', inlay: '#e2543b', line: '#ffffff' },
  },
  {
    id: 'threes',
    name: 'Rolling threes',
    bpm: 60,
    gauge: '1.0',
    per: 3,
    steps: [1, 0, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1],
    marks: ['', '', '', '>', '', '', '', '', '', '>', '', ''],
    hint: 'Triplets. Three strokes in every beat: 1 T L.',
    pick: { mat: 3, a: '#7a1fa8', b: '#e85bd0', c: '#ffffff', flex: 0.055, foil: '#ffe3fb' },
    theme: { body: '#c6dd7a', hole: '#1f3d1c', ink: '#172f15', inlay: '#c546c0', line: '#ffffff' },
  },
  {
    id: 'sixteens',
    name: 'Sixteens',
    bpm: 60,
    gauge: '1.14',
    per: 4,
    steps: [1, 0, 1, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 1, 1],
    hint: 'The same hand, four strokes in a beat: 1 e + a.',
    pick: { mat: 2, a: '#262a33', b: '#262a33', c: '#ffffff', flex: 0.045, foil: '#ff6a4a' },
    theme: { body: '#eceff2', hole: '#23262e', ink: '#1b1e25', inlay: '#ff6a4a', line: '#1b1e25' },
  },
  {
    id: 'sorts',
    name: 'All sorts',
    bpm: 60,
    gauge: '1.5',
    pers: [2, 4, 3, 2],
    steps: [1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0],
    marks: ['', '', '>', '', '', '', '', '', '', 'b', ''],
    hint: 'Eighths, sixteenths and triplets in one bar.',
    pick: { mat: 0, a: '#ffe08a', b: '#ff5d8f', c: '#5b1fb0', flex: 0.04, foil: '#fffaf0' },
    theme: { body: '#6fcfd0', hole: '#0c3b4a', ink: '#082d39', inlay: '#ffd84d', line: '#ffffff' },
  },
  {
    id: 'lazy',
    name: 'Lazy sixteens',
    bpm: 62,
    gauge: '2.0',
    per: 4,
    swing: true,
    steps: [1, 0, 1, 1, 2, 1, 0, 1, 0, 1, 1, 1, 2, 1, 0, 1],
    hint: 'Sixteens that swing. Still 1 e + a. Lean back.',
    pick: { mat: 2, a: '#4b5fe8', b: '#4b5fe8', c: '#ffffff', flex: 0.032, foil: '#ffe7a3' },
    theme: { body: '#ffd45e', hole: '#3f2208', ink: '#301a05', inlay: '#4b5fe8', line: '#ffffff' },
  },
  {
    id: 'quick',
    name: 'Quick threes',
    bpm: 50,
    gauge: '3.0',
    per: 6,
    steps: [1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1],
    hint: 'Two triplets in every beat: 1 T L + T L.',
    pick: { mat: 3, a: '#d9480f', b: '#ffb13d', c: '#ffffff', flex: 0.024, foil: '#fff3dc' },
    theme: { body: '#aebbff', hole: '#1d1f5e', ink: '#15164a', inlay: '#ff8f1f', line: '#ffffff' },
  },
  {
    id: 'flutter',
    name: 'The flutter',
    bpm: 42,
    gauge: '5.0',
    per: 8,
    steps: [1, 0, 0, 0, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1],
    marks: ['', '', '', '', '', '', '', '', '>'],
    hint: '32nd notes: 1 o e o + o a o. Tiny moves, loose wrist.',
    pick: { mat: 1, a: '#9ff0d4', b: '#2b6fd6', c: '#ffe0fb', flex: 0.018, foil: '#ffffff' },
    theme: { body: '#e3aef0', hole: '#3b1150', ink: '#2c0b3d', inlay: '#18b394', line: '#ffffff' },
  },
];

// A count stays on one line: 1 o e o + o a o.
function whole(text) {
  let was;
  do {
    was = text;
    text = text.replace(/(^|[ :\u00a0])([\dTLeao+]) ([\dTLeao+])(?=[ .,:\u00a0]|$)/g, '$1$2\u00a0$3');
  } while (text !== was);
  return text;
}

export const PRESETS = READY.map((l) => {
  l.pattern = makePattern(l);
  l.hint = whole(l.hint);
  return l;
});

// What to write with on this colour: the ink of the pattern if it can be read there, otherwise white or black.
function light(hex) {
  const c = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}

export function readableOn(on, ink) {
  const a = light(on);
  const far = (hex) => {
    const b = light(hex);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  };
  return far(ink) >= 4.5 ? ink : far('#ffffff') >= 4.5 ? '#ffffff' : '#000000';
}

export const NIGHT_COLOURS = { body: '#101a33', ink: '#eaf4ff', ghost: '#b8ffc6', paper: '#1c2a4d', word: '#8ccdea' };

// Black and white. Every pick keeps its pattern and only loses its colour.
export const PLAIN_COLOURS = {
  theme: { body: '#f1f1f1', hole: '#161616', ink: '#111111', inlay: '#828282', line: '#111111' },
  night: { body: '#121212', ink: '#ffffff', ghost: '#ffffff', paper: '#262626', word: '#ffffff' },
};

// The colours a hand can have.
export const SKIN_TONES = ['#efc6a8', '#dca983', '#c48d68', '#a26d4b', '#784b33', '#523325'];

export const SLOWEST = 30;

export const FASTEST = 240;

export function fitTempo(x, otherwise) {
  x = Math.round(+x);
  return x > 0 ? Math.max(SLOWEST, Math.min(FASTEST, x)) : otherwise;
}
