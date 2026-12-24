// The colours of a page. The pattern in hand sets them, and with the lights off or in black and white there are others.

import { NIGHT_COLOURS, PLAIN_COLOURS, readableOn } from '../core/presets.js';

const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const blend = (a, b, share) => parts(a).map((x, i) => Math.round(x * share + parts(b)[i] * (1 - share)));
const hexOf = (rgb) => `#${rgb.map((x) => x.toString(16).padStart(2, '0')).join('')}`;

// The colours of the night, or nothing when the lights are on.
export function nightOf(dark, mono) {
  return dark ? (mono ? PLAIN_COLOURS.night : NIGHT_COLOURS) : null;
}

// How the picks under the name are drawn. chuck: the hand stops the strings. ghost: it goes past them, so the pick is only an outline.
// ghost-now: the hand is there at this moment.
function pickColours(ink, dark, mono) {
  if (mono) {
    const line = dark ? 'rgba(255, 255, 255, 0.62)' : '#777777';
    return {
      chuck: dark ? '#121212' : '#ffffff',
      'chuck-edge': dark ? '#ffffff' : ink,
      'chuck-mark': dark ? '#ffffff' : '#111111',
      ghost: 'transparent',
      'ghost-edge': line,
      'ghost-mark': line,
      'ghost-now': '#ffffff',
      'ghost-mark-now': dark ? '#111111' : line,
    };
  }
  return {
    chuck: dark ? '#050912' : ink,
    'chuck-edge': dark ? 'rgba(234, 244, 255, 0.8)' : ink,
    'chuck-mark': '#ffffff',
    ghost: dark ? 'rgba(184, 255, 198, 0.16)' : 'rgba(255, 255, 255, 0.42)',
    'ghost-edge': dark ? 'rgba(184, 255, 198, 0.75)' : 'rgba(255, 255, 255, 0.95)',
    'ghost-mark': dark ? NIGHT_COLOURS.ghost : ink,
    'ghost-now': dark ? NIGHT_COLOURS.ghost : '#ffffff',
    'ghost-mark-now': dark ? '#0f2347' : ink,
  };
}

// Every colour that the style sheets use. Names that end in -rgb are three numbers, for colours that let something shine through.
export function coloursOf(theme, { dark = false, mono = false } = {}) {
  const night = nightOf(dark, mono);
  const body = night ? night.body : theme.body;
  const fg = night ? night.ink : theme.ink;
  const paper = night ? night.paper : mono ? '#ffffff' : hexOf(blend(theme.body, '#ffffff', 0.3));
  return {
    body,
    ink: theme.ink,
    fg,
    paper,
    pick: !mono ? theme.inlay : dark ? '#f4f4f4' : '#111111',
    'on-pick': !mono ? readableOn(theme.inlay, theme.ink) : dark ? '#111111' : '#ffffff',
    wedge: mono ? 'transparent' : theme.inlay,
    word: night ? night.word : theme.hole,
    trail: night ? '#ffffff' : theme.line,
    'ink-rgb': parts(theme.ink).join(', '),
    'fg-rgb': parts(fg).join(', '),
    'paper-rgb': parts(paper).join(', '),
    'over-rgb': blend(body, fg, 0.86).join(', '),
    ...pickColours(theme.ink, dark, mono),
  };
}

// Puts them on the page, and on the edge of the window where a phone shows the time. Gives them back as well.
export function dress(theme, how) {
  const colours = coloursOf(theme, how);
  const { style } = document.documentElement;
  Object.keys(colours).forEach((name) => style.setProperty(`--${name}`, colours[name]));
  const edge = document.querySelector('meta[name=theme-color]');
  if (edge) {
    edge.content = colours.body;
  }
  return colours;
}
