// The path of the hand over the strings, as a picture: up and down, with a pick wherever it met them, a cross where it
// stopped them, a ghost where it did not touch them, and the sign of a rest where they were silent.

import { BRAND } from './brand.js';
import { countOf, restAt, strokesAtBeat } from './pattern.js';
import { RESTS } from './rests.js';

// The picture is as wide as a phone. LINE is where the strings are, SWING how far the hand goes, LEFT where the first stroke is, and
// LONG how much room all strokes have together.
const WIDE = 390;
const HIGH = 200;
const LINE = 92;
const SWING = 58;
const LEFT = 34;
const LONG = 368;

// More strokes than this cannot be told apart, nor strokes that are closer together than this. Then it is only the first beats of the bar.
const MOST = 12;
const CLOSEST = 22;

const CROSS = 'M-14-14l28 28M14-14l-28 28';
const FACE =
  '<ellipse cx="-12" cy="-4" rx="5.4" ry="8.4"/><ellipse cx="12" cy="-4" rx="5.4" ry="8.4"/><ellipse cx="0" cy="14" rx="4" ry="5"/>';

// When every stroke comes, counted in beats. The last number is the end of the bar.
const timesOf = (p) => (p.swing ? p.late : p.flat).t;

// The shortest way in the picture from one stroke to the next, when it shows so many beats.
function closest(p, beats, strokes) {
  const t = timesOf(p);
  const gaps = Array.from({ length: strokes }, (_, i) => t[i + 1] - t[i]);
  return (Math.min(...gaps) / beats) * LONG;
}

// How much of a pattern the picture shows.
export function partInTrail(p) {
  const strokesIn = (beats) => (beats < p.beats ? p.first[beats] : p.steps.length);
  let beats = p.beats;
  while (beats > 1 && (strokesIn(beats) > MOST || closest(p, beats, strokesIn(beats)) < CLOSEST)) {
    beats--;
  }
  return { beats, strokes: strokesIn(beats) };
}

// How high the hand is at b beats: 0 is on the strings, 1 is past the last one.
function heightAt(p, b) {
  const n = p.steps.length;
  const e = strokesAtBeat(p, b, p.swing);
  const k = Math.floor(e);
  const at = (i) => p.dirs[((i % n) + n) % n];
  return Math.sin((e - k) * Math.PI * (at(k) === at(k + 1) ? 2 : 1)) * (at(k) ? -1 : 1);
}

// A word in the letters of the logo, around this place.
function letters(word, x, y, size, colour) {
  const all = [...word].map((letter) => BRAND.digits[letter]);
  const scale = size / 1000;
  let left = x - (all.reduce((sum, [, width]) => sum + width, 0) * scale) / 2;
  return all
    .map(([shape, width]) => {
      const at = left;
      left += width * scale;
      return `<path d="${shape}" fill="${colour}" transform="translate(${at.toFixed(1)} ${y}) scale(${scale})"/>`;
    })
    .join('');
}

// colours: see coloursOf() in ui/dress.js. Gives back a picture for a style sheet, and how much wider than high it is.
export function drawTrail(p, colours) {
  const { beats, strokes } = partInTrail(p);
  const times = timesOf(p);
  const x = (b) => LEFT + (b / beats) * LONG;
  const line = [];
  for (let at = -10; at <= WIDE + 10; at += 2) {
    line.push(`${at} ${(LINE + SWING * heightAt(p, ((at - LEFT) / LONG) * beats)).toFixed(1)}`);
  }
  const scale = Math.min(0.5, closest(p, beats, strokes) / 92).toFixed(3);
  const looks = [
    { fill: colours.ghost, edge: colours['ghost-edge'], sign: `<g fill="${colours['ghost-mark']}">${FACE}</g>` },
    { fill: colours.pick, edge: colours.ink, sign: '' },
    {
      fill: colours.chuck,
      edge: colours['chuck-edge'],
      sign: `<path d="${CROSS}" fill="none" stroke="${colours['chuck-mark']}" stroke-width="10" stroke-linecap="round"/>`,
    },
  ];
  const picks = Array.from({ length: strokes }, (_, i) => {
    const up = p.dirs[i];
    const count = letters(countOf(p, i), x(times[i]), 190, p.first.includes(i) ? 22 : 19, colours.fg);
    const place = `transform="translate(${x(times[i]).toFixed(1)} ${LINE}) scale(${scale})"`;
    if (p.steps[i] === 3) {
      // The line goes past behind it.
      const sign = `<path d="${RESTS[restAt(p, i)]}"`;
      return `<g ${place}>${sign} fill="${colours.body}" stroke="${colours.body}" stroke-width="26" stroke-linejoin="round"/>${sign} fill="${colours.fg}"/></g>${count}`;
    }
    const { fill, edge, sign } = looks[p.steps[i]];
    // What lies behind a ghost would shine through it.
    return `<g ${place}>
      <g${up ? ' transform="rotate(180)"' : ''} stroke-width="6"><path d="${BRAND.pick}" fill="${colours.body}"/><path d="${BRAND.pick}" fill="${fill}" stroke="${edge}"/></g>
      <g transform="translate(0 ${up ? 15 : -15})">${sign}</g></g>
      ${count}`;
  });
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDE} ${HIGH}">
    <polyline points="${line.join(' ')}" fill="none" stroke="${colours.trail}" stroke-width="4" stroke-linecap="round"/>${picks.join('')}</svg>`;
  return { src: `url("data:image/svg+xml,${encodeURIComponent(svg)}")`, ratio: WIDE / HIGH };
}
