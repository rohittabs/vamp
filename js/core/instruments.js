// What a guitar and a ukulele do not have in common: the strings, the wood around them, and the hand's way through them.
// One unit is 10.5 mm, the space between two guitar strings. x runs along the strings to the bridge, y across them to the floor.

// strings: the one nearest to the player's eyes first. y: where it lies, r: how thick, kind: 0 plain steel, 1 wound with bronze, 2 nylon,
// rel: how far the pick takes it along before it slips off, tau: how long the picture of it rings.
// reach: how far the hand travels each way. spot: where along the strings the pick lands. cross: where a chuck is marked. heel: where the heel of the hand rests for palm mutes, by the bridge: along the strings, and across them with a pick and without one. up: the strings an up strum brushes.
// feel: how many strings in a row make a strum, down and up. zoom: a ukulele is held a little closer.
// wood: the hole's radius; the nut and the bridge; half the neck; the bridge (middle, half its width, half its length, half the saddle);
// the edge of the body (its height at the waist, how much more to the right, from where, over how long, and the same to the left), and that edge seen from the front; frets with dots, the third one has two.
export const INSTRUMENTS = {
  guitar: {
    id: 'guitar',
    name: 'Guitar',
    tuning: 'E A D G B E',
    most: 9,
    reach: 4.35,
    edge: 2.7,
    spot: 1.75,
    cross: -3.65,
    heel: [14.3, 1.2, -2.2],
    up: [5, 4, 3, 2],
    feel: [4, 3],
    zoom: 1,
    strings: [
      { y: -2.5, r: 0.082, kind: 1, rel: 0.4, tau: 0.62 },
      { y: -1.5, r: 0.066, kind: 1, rel: 0.4, tau: 0.58 },
      { y: -0.5, r: 0.053, kind: 1, rel: 0.38, tau: 0.52 },
      { y: 0.5, r: 0.041, kind: 1, rel: 0.36, tau: 0.48 },
      { y: 1.5, r: 0.03, kind: 0, rel: 0.33, tau: 0.44 },
      { y: 2.5, r: 0.024, kind: 0, rel: 0.3, tau: 0.4 },
    ],
    wood: {
      hole: 4.75,
      nut: -46.4,
      end: 15.5,
      neck: 3.05,
      bridge: [17.1, 1.75, 7.6, 3.3],
      rim: [12.4, 6.6, -2, 24, 2.3, -2, 13],
      ahead: [11.6, 3.6, -2, 22, 1.8, -2, 13],
      dots: [17, 15, 12, 9],
    },
    feet: [
      { x: -6.7, y: 10.4, turn: 0.1, side: 1 },
      { x: -0.9, y: 10.0, turn: -0.09, side: -1 },
    ],
    aside: 2.6,
  },
  ukulele: {
    id: 'ukulele',
    name: 'Ukulele',
    tuning: 'G C E A',
    most: 7,
    reach: 3.55,
    edge: 1.95,
    spot: 1.45,
    cross: -2.2,
    heel: [8.2, 0.8, -1.6],
    up: [3, 2, 1],
    feel: [3, 2],
    zoom: 1.15,
    strings: [
      { y: -1.74, r: 0.036, kind: 2, rel: 0.36, tau: 0.34 },
      { y: -0.58, r: 0.05, kind: 2, rel: 0.38, tau: 0.4 },
      { y: 0.58, r: 0.043, kind: 2, rel: 0.36, tau: 0.36 },
      { y: 1.74, r: 0.034, kind: 2, rel: 0.34, tau: 0.32 },
    ],
    wood: {
      hole: 3.05,
      nut: -32.5,
      end: 8.6,
      neck: 2.2,
      bridge: [9.5, 1.0, 4.2, 2.35],
      rim: [7.0, 3.8, 1, 12, 1.0, -1, 6],
      ahead: [6.6, 2.0, 0, 11, 0.9, -1, 6],
      dots: [15, 10, 12, 7],
    },
    feet: [
      { x: -6.3, y: 5.2, turn: 0.1, side: 1 },
      { x: -0.6, y: 4.7, turn: -0.09, side: -1 },
    ],
    aside: 3.4,
  },
};

// Where fret n is, along the strings.
export function fretAt(wood, n) {
  return wood.end - (wood.end - wood.nut) * Math.pow(2, -n / 12);
}

// feet: where the shoes stand, and which way they point. aside: how much further to the neck they are drawn from the front, where the hand would hide them.
// On the way from one body to another.
export function blendWood(a, b, t) {
  const out = {};
  const mix = (x, y) => x + (y - x) * t;
  let k;
  for (k in a) {
    out[k] = Array.isArray(a[k]) ? a[k].map((v, i) => mix(v, b[k][i])) : mix(a[k], b[k]);
  }
  out.dots = (t < 0.5 ? a : b).dots;
  return out;
}
