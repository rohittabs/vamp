// How the arm moves: with a pick or with bare fingers, free over the strings or with the heel of the hand on the bridge.
// It was worked out from a film of a real hand that strums. Down and up are one loose swing: the elbow stays where it is, the forearm swings and rolls a little, the wrist follows,
// and bare fingers flick open at the bottom and curl up again on the way back. The hand never turns around in between.

import { armTo, fingerBones, getHand, mixBends, nailAt } from './hand.js';
import { LEAD } from './hand-shapes.js';
import { DEG, clamp, cross, ease, mix, multiply, rotate, rotation, smooth, unit } from './math.js';

// How the hand stands, in degrees. heading: 0 along the strings to the neck, 90 straight to the floor. rise: how much further from the guitar the knuckles are than the wrist.
// roll: how much the back of the hand looks up to the ceiling. Every list is: in the middle of the strings, what the place of the hand adds (all of it at the bottom, less than nothing at the top),
// what its speed adds on the way down and takes away on the way up, and both together. The last two let the hand trail behind the arm a little, as everything does that hangs loose.
// With these numbers the wrist hardly has to move, and never suddenly.
const SWING = {
  pick: { heading: [32.4, 7.9, -2.8, 0.7], rise: [10.6, 3.5, -0.7, 0], roll: [-4, 14.6, -4.7, -1.6] },
  bare: { heading: [30.9, 11, -3, -1.9], rise: [13.2, 0.6, -1.4, 0], roll: [8.6, 13.4, -9.6, -1] },
};

// Where the elbow is. The arm lies over the edge of the guitar there, and it does not turn.
const ELBOW = [32, -14.5, 2.4];

const CALM = stand(30, 10, -5);

function blend(a, b, t) {
  return a.map((v, i) => mix(v, b[i], t));
}

function add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function less(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

// The three directions of the hand, as a turn: along it, out of its back, and to the side of the little finger.
function stand(heading, rise, roll) {
  const h = heading * DEG;
  const e = rise * DEG;
  const r = roll * DEG;
  const a = [-Math.cos(h) * Math.cos(e), Math.sin(h) * Math.cos(e), Math.sin(e)];
  const up = [-Math.sin(h), -Math.cos(h), 0];
  const out = cross(a, up);
  const back = [0, 1, 2].map((i) => out[i] * Math.cos(r) + up[i] * Math.sin(r));
  return a.concat(back, cross(a, back));
}

// A share of the smallest turn that brings direction a to direction b.
function part(a, b, share) {
  const x = cross(a, b);
  const s = Math.hypot(x[0], x[1], x[2]);
  return s < 1e-5
    ? [1, 0, 0, 0, 1, 0, 0, 0, 1]
    : rotation([x[0] / s, x[1] / s, x[2] / s], Math.atan2(s, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * share);
}

export const STILL = { x: 0, y: 0, v: 0, lift: 0, chuck: 0, palm: 0, press: 0.5, thumb: 0 };

export const pose = {
  // Everything below gives back: heading, rise and roll; how, so much of which shape, and bends, the same as degrees; tip, the point that touches the strings, in the directions of the hand;
  // and wrist, where the hand is.
  swingOf(kind, q) {
    const far = this.A / 4.35; // a ukulele is small, the hand swings less
    const k = clamp(q.y / this.A, -1.4, 1.4);
    return Object.fromEntries(
      Object.entries(SWING[kind]).map(([name, n]) => [name, n[0] + (n[1] * k + n[2] * q.v + n[3] * k * q.v) * far]),
    );
  },

  withPick(q) {
    const k = clamp(q.y / this.A, -1.4, 1.4);
    const c = ease(q.chuck);
    const float = Math.max(0, q.lift);
    const o = this.swingOf('pick', q);
    const grip = this.grip;
    // the other fingers loosen on the way down, and on a chuck they lie down on the strings
    const loose = mix(0.06 + 0.16 * smooth(-0.6, 1, k), 1, c);
    o.heading = mix(o.heading, 36, c);
    o.rise = mix(o.rise, 5, c);
    o.roll = mix(o.roll, -14, c);
    o.how = { pinch: grip * (1 - loose), pat: grip * loose, open: 1 - grip };
    o.bends = mixBends(o.how);
    o.tip = getHand().pick.tip;
    const z = mix(mix(-0.5, -0.56, c), 2, float) + (k < 0 ? 1 : 0.7) * Math.pow(Math.abs(k), 3);
    o.wrist = less([this.inst.spot + q.x + 0.2 * q.y, q.y, z], rotate(stand(o.heading, o.rise, o.roll), o.tip));
    return o;
  },

  withFingers(q) {
    const k = clamp(q.y / this.A, -1.4, 1.4);
    const far = this.A / 4.35;
    const c = ease(q.chuck);
    const m = ease(q.thumb);
    const float = clamp(q.lift, 0, 1.1);
    const o = this.swingOf('bare', q);
    const open = smooth(-0.88, 1.08, k + 0.17 * q.v) * (1 - 0.4 * Math.min(1, float));
    o.how = { curl: (1 - open) * (1 - c), flick: open * (1 - c), flat: c };
    o.bends = mixBends(o.how);
    LEAD.forEach((n, i) => (o.bends[i] = mix(o.bends[i], n, m * (1 - c))));
    o.heading = mix(o.heading, 34, c);
    o.rise = mix(o.rise, 0, c);
    o.roll = mix(o.roll, 0, c);
    // down with the nails of the middle and the ring finger, up with the nail of the thumb
    const bones = fingerBones(o.bends);
    o.tip = blend(blend(nailAt(bones, 'middle'), nailAt(bones, 'ring'), 0.5), nailAt(bones, 'thumb'), m);
    const R = stand(o.heading, o.rise, o.roll);
    const reach = rotate(R, o.tip);
    const z = -0.3 + 2.3 * float + 1.3 * Math.pow(Math.abs(k), 3);
    const free = [10.2 + q.x + 0.4 * k, q.y - reach[1], z - reach[2]];
    // flat on the strings: the open hand comes down on the count
    const land = Math.max(0, Math.abs(k) - 0.16);
    const flat = [10.4 + q.x, -5 * far + (q.y - 0.16 * this.A * clamp(q.v * 3, -1, 1)) * 0.5, 2.1 + 3.4 * land];
    o.wrist = blend(free, flat, c);
    return o;
  },

  // Where a pattern has palm mutes, the hand lives at the bridge. Its heel stays in one place, and the wrist and the fingers do the work: nothing moves to the left or the right.
  // For a stroke that rings, only the heel comes up a little.
  planted(R, o, q, how) {
    const { heel } = getHand();
    const P = this.inst.heel;
    const edge = this.inst.edge;
    const at = add(o.wrist, rotate(R, o.tip));
    let y = at[1];
    const a = Math.abs(y);
    const palm = Math.max(q.palm, ease(q.chuck));
    const float = Math.max(0, q.lift);
    const v = rotate(R, less(o.tip, heel));
    const L = Math.hypot(v[0], v[1], v[2]);
    if (a > edge) {
      y = (y < 0 ? -1 : 1) * (edge + (a - edge) * 0.35);
    }
    const p = [
      P[0],
      mix(P[1], P[2], ease(this.bare)) + 0.16 * y * (1 - palm),
      mix(1.5, mix(0.14, -0.1, q.press), palm) + 0.9 * float * (1 - palm),
    ];
    const dz = at[2] - p[2];
    const dy = clamp(y - p[1], -0.9 * L, 0.9 * L);
    const g = [-Math.sqrt(Math.max(0.05, L * L - dy * dy - dz * dz)), dy, dz];
    const Q = multiply(part(unit(v), unit(g), how), R);
    return { R: Q, wrist: less(blend(at, add(p, g), how), rotate(Q, o.tip)) };
  },

  // The pose of the whole arm. q: x, and y: where the tip meets the strings. v: speed, + to the floor. lift: 0 touching, 1 floating. chuck: 0 to 1.
  // palm: 1 when the heel lies on the strings, press: how hard. thumb: 0 the way down, 1 the way up.
  pose(q) {
    const b = ease(this.bare);
    const held = b < 1 ? this.withPick(q) : null;
    const bare = b > 0 ? this.withFingers(q) : null;
    const how = ease(this.home);
    let o = held || bare;
    if (held && bare) {
      const both = { how: {} };
      ['heading', 'rise', 'roll'].forEach((k) => (both[k] = mix(held[k], bare[k], b)));
      ['bends', 'tip', 'wrist'].forEach((k) => (both[k] = blend(held[k], bare[k], b)));
      [
        [held, 1 - b],
        [bare, b],
      ].forEach(([from, w]) => {
        for (const k in from.how) {
          both.how[k] = from.how[k] * w;
        }
      });
      o = both;
    }
    let R = stand(o.heading, o.rise, o.roll);
    let at = o.wrist;
    if (how > 0) {
      const p = this.planted(R, o, q, how);
      R = p.R;
      at = p.wrist;
    }
    const elbow = add(ELBOW, [q.x * 0.7 + 6 * how, 2 * how, Math.max(0, q.lift) * 0.9]);
    const tip = add(at, rotate(R, o.tip));
    return {
      R,
      at,
      arm: armTo(R, less(elbow, at), CALM),
      bones: fingerBones(o.bends),
      how: o.how,
      lift: q.lift,
      tip,
      contact: tip[0],
      pick: b < 0.98 ? this.held(R, add(at, rotate(R, getHand().pick.tip)), 1 - b) : null,
    };
  },

  // The pick, where the fingers have it. A new pick turns over once. size: less than 1 while it is being put away.
  held(R, tip, size) {
    const K = getHand().pick;
    const w = K.wide;
    const t = K.down;
    const f = K.face;
    let m = multiply(R, [w[0], w[1], w[2], -t[0], -t[1], -t[2], f[0], f[1], f[2]]);
    if (this.spin < 1) {
      m = multiply(m, rotation([0, 1, 0], ease(this.spin) * 2 * Math.PI));
    }
    return { m, tip, L: K.size * size, bend: 0, dark: 0, alpha: 1, alone: false }; // its print would only peep out from under the thumb
  },
};
