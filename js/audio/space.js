// The room around the guitar: what two microphones in front of it hear besides the guitar itself. Each one hears it a little
// differently, and that makes the sound wide and real instead of coming out of one point.

import { random } from './pluck.js';

// A small room with curtains, in metres. The guitar, and the two microphones, as [across, along, up].
const ROOM = [4.4, 5.6, 2.6];
const GUITAR = [2.05, 2.3, 1.02];
const EARS = [
  [1.78, 3.12, 1.16],
  [2.4, 3.05, 1.1],
];
const SPEED = 343; // of sound, in metres a second
const LONG = 0.5; // seconds
const WALL = 0.62; // what a wall gives back

// Takes the high notes out of a row of numbers, n times. k: 1 takes nothing.
function dull(d, k, n) {
  for (; n > 0; n--) {
    let y = 0;
    for (let i = 0; i < d.length; i++) {
      y += (d[i] - y) * k;
      d[i] = y;
    }
  }
}

// Every wall is a mirror, and behind it stands another guitar, and behind that another one. Each of them is heard a little later,
// softer and duller. Gives back one row of numbers for each ear. What comes straight from the guitar is not in it: that would be a 1 at the beginning.
export function space(fs) {
  const n = Math.floor(fs * LONG);
  const rnd = random(23);
  return EARS.map((ear, side) => {
    const out = new Float32Array(n);
    const rows = [1, 2, 3, 4].map(() => new Float32Array(n)); // by how many walls the sound has met
    const straight = Math.hypot(...ear.map((x, i) => x - GUITAR[i]));
    for (let code = 0; code < 5 * 5 * 5 * 8; code++) {
      const cell = [code % 5, Math.floor(code / 5) % 5, Math.floor(code / 25) % 5].map((c) => c - 2);
      const turn = Math.floor(code / 125);
      let walls = 0;
      const far = Math.hypot(
        ...cell.map((c, i) => {
          const q = (turn >> i) & 1;
          walls += Math.abs(c - q) + Math.abs(c);
          return (1 - 2 * q) * GUITAR[i] + 2 * c * ROOM[i] - ear[i];
        }),
      );
      const at = ((far - straight) / SPEED) * fs;
      const k = Math.floor(at);
      if (walls && k + 1 < n) {
        const loud = (WALL ** walls * straight) / far;
        const row = rows[Math.min(4, walls) - 1];
        row[k] += loud * (1 - at + k);
        row[k + 1] += loud * (at - k);
      }
    }
    rows.forEach((row, i) => {
      dull(row, 0.62 - 0.1 * i, i + 1);
      row.forEach((x, j) => (out[j] += x));
    });
    // After a while there are so many echoes that nobody can tell them apart.
    let soft = 0;
    for (let i = 0; i < n; i++) {
      const t = i / fs;
      soft += (rnd() - soft) * (0.16 + 0.34 * Math.exp(-t / 0.08));
      out[i] += soft * 0.034 * Math.min(1, t / 0.03) * Math.exp(-t / 0.062);
    }
    // The wood is not the same everywhere: what one side hears a little more of, the other one hears a little less of.
    const same = random(7);
    for (let i = 0; i < 16; i++) {
      const t = 0.0006 + 0.0011 * (i + 0.5 + same() * 0.45);
      const k = Math.round(t * fs);
      out[k] += (same() > 0 ? 1 : -1) * (side ? -1 : 1) * 0.34 * Math.exp(-t / 0.0075);
    }
    // No rumble, and a quiet end.
    let low = 0;
    const slow = 1 - Math.exp((-2 * Math.PI * 190) / fs);
    for (let i = 0; i < n; i++) {
      low += (out[i] - low) * slow;
      out[i] = (out[i] - low) * Math.min(1, ((n - i) / fs) * 12);
    }
    return out;
  });
}
