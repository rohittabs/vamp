// How the whole arm is placed: with a pick or with bare fingers, free over the strings or with the heel of the hand on the bridge.
// Without a pick the nails of the middle and the ring finger go down through the strings and open like a fan. Then the hand turns, and the nail of the thumb leads the way back up.

import { getHand } from './hand.js';
import {
  clamp,
  cross,
  ease,
  mix,
  multiply,
  rotate,
  rotateBack,
  rotation,
  rotationTowards,
  smooth,
  unit,
} from './math.js';

// Where the elbow is, from the spot where the pick meets the strings. It hardly moves.
const ELBOW = [23.3, -17.7, 4.6];

function blend(a, b, t) {
  return [mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)];
}

function add(a, b) {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}

function less(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

// Three directions that belong to each other, as a turn: along the hand, out of its back, and to the side of the little finger.
function frame(ahead, back) {
  const a = unit(ahead);
  const d = a[0] * back[0] + a[1] * back[1] + a[2] * back[2];
  const b = unit([back[0] - a[0] * d, back[1] - a[1] * d, back[2] - a[2] * d]);
  return a.concat(b, cross(a, b));
}

function across(M) {
  return [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
}

// A share of the smallest turn that brings direction a to direction b.
function part(a, b, share) {
  const x = cross(a, b);
  const s = Math.hypot(x[0], x[1], x[2]);
  return s < 1e-5
    ? [1, 0, 0, 0, 1, 0, 0, 0, 1]
    : rotation([x[0] / s, x[1] / s, x[2] / s], Math.atan2(s, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) * share);
}

// A line through a few places: [[at, value], ...], straight in between.
function along(list, x) {
  let i = 1;
  while (i < list.length - 1 && x > list[i][0]) {
    i++;
  }
  const a = list[i - 1];
  const b = list[i];
  const t = clamp((x - a[0]) / (b[0] - a[0]), 0, 1);
  return a[1] + (b[1] - a[1]) * t;
}

// How far the fingers have opened on their way down, from 0 (a loose fist over the strings) to 3 (spread out, past the last one).
const OPENS = [
  [-1, 0],
  [-0.55, 0.85],
  [0.55, 2],
  [0.88, 3],
];

export const STILL = { x: 0, y: 0, v: 0, lift: 0, chuck: 0, palm: 0, press: 0.5, thumb: 0 };

export const pose = {
  // Everything below gives back: along and back, which way the hand points; at, where its tip meets the strings; and w, how much of which shape.
  withPick(q) {
    const H = getHand();
    const k = q.y / this.A;
    const float = Math.max(0, q.lift);
    const calm = this.home;
    const v = q.v;
    const c = q.chuck;
    const open = 1 - this.grip;
    const w = {};
    const turn = -(0.27 + 0.1 * calm) * k + 0.09 * v * (1 - c * 0.6);
    const tilt = mix(0.17 * k - 0.2 * v * (1 - c), 0.05 * k - 0.1 * v - 0.1, float * 0.7);
    const over = 0.05 * v - 0.07 * float + 0.05 * k;
    const R = multiply(rotation([0, 0, 1], turn), multiply(rotation([1, 0, 0], tilt), rotation([0, 1, 0], over)));
    const z = mix(mix(-0.5, -0.56, c), 2.0, float) + 0.42 * k * k;
    if (open > 0.02) {
      w.grip = 1 - open;
      w.open = open;
    } else {
      w.chuck = clamp(Math.max(c, 0.07 + 0.05 * v), 0, 1);
      w.grip = 1 - w.chuck;
    }
    return {
      along: rotate(R, H.stand.along),
      back: rotate(R, H.stand.back),
      at: [this.inst.spot + q.x + (0.2 * q.y + 0.35 * k * k) * (1 - calm), q.y, z],
      w,
    };
  },

  withFingers(q) {
    const k = clamp(q.y / this.A, -1, 1);
    const float = clamp(q.lift, 0, 1.1);
    const m = ease(q.thumb);
    const c = ease(q.chuck);
    const low = Math.max(0, k);
    let past = smooth(0.6, 1, k);
    const before = smooth(0.6, 1, -k);
    const far = this.A / 4.35;
    const w = {};

    // on a ghost the fingers hardly open: the hand only passes by
    let f = mix(along(OPENS, k), 1.35, clamp(float * 0.75, 0, 0.75));
    f = Math.max(f, 0.6 * this.home);
    const i = Math.min(2, Math.floor(f));
    past *= 1 - 0.55 * Math.min(1, float);
    const down = {
      along: blend([-0.56, 0.79, -0.25], [-0.54, 0.83, -0.14], past),
      back: blend([-0.08, 0.24, 0.95], [-0.1, 0.12, 0.98], past),
      at: [0.45 - 0.55 * k - 1.1 * past, q.y + 6.4 * past * far, -0.38 + 2.0 * before + 5.3 * past],
    };
    const up = {
      along: blend([-0.54, 0.83, -0.08], [-0.54, 0.83, -0.12], (k + 1) / 2),
      back: blend([0, 0.12, 0.98], [-0.4, -0.05, 0.92], (k + 1) / 2),
      at: [-4.3 + 0.95 * k, q.y, -0.38 + 1.2 * before + 0.5 * smooth(0.6, 1, low)],
    };
    let o = { along: blend(down.along, up.along, m), back: blend(down.back, up.back, m), at: blend(down.at, up.at, m) };
    o.at[2] += 3.6 * m * (1 - m) * (1 - c) + 2.5 * float;
    // flat on the strings: the open hand comes down on the count
    if (c > 0) {
      const land = Math.abs(q.y) / this.A;
      o = {
        along: blend(o.along, [-0.6, 0.8, 0.02], c),
        back: blend(o.back, [0, -0.02, 1], c),
        at: blend(
          o.at,
          [-1.35, 5.4 * far + (q.y - 0.16 * this.A * (q.v < 0 ? -1 : 1)) * 0.55, 0.76 + 3.4 * Math.max(0, land - 0.16)],
          c,
        ),
      };
    }
    w[`down${i}`] = (1 - m) * (1 - c) * (i + 1 - f);
    w[`down${i + 1}`] = (1 - m) * (1 - c) * (f - i);
    w.thumb = m * (1 - c);
    w.slap = c;
    o.at[0] += this.inst.spot + q.x;
    o.w = w;
    return o;
  },

  // Where a pattern has palm mutes, the hand lives at the bridge. Its heel stays in one place, and the wrist and the fingers do the work: nothing moves to the left or the right.
  // For a stroke that rings, only the heel comes up a little.
  planted(o, Q, tip, heel, q, how) {
    const P = this.inst.heel;
    const edge = this.inst.edge;
    let y = o.at[1];
    const a = Math.abs(y);
    const palm = Math.max(q.palm, ease(q.chuck));
    const float = Math.max(0, q.lift);
    const v = rotate(Q, less(tip, heel));
    const L = Math.hypot(v[0], v[1], v[2]);
    if (a > edge) {
      y = (y < 0 ? -1 : 1) * (edge + (a - edge) * 0.35);
    }
    const p = [
      P[0],
      mix(P[1], P[2], ease(this.bare)) + 0.16 * y * (1 - palm),
      mix(1.5, mix(0.14, -0.1, q.press), palm) + 0.9 * float * (1 - palm),
    ];
    const dz = o.at[2] - p[2];
    const dy = clamp(y - p[1], -0.9 * L, 0.9 * L);
    const g = [-Math.sqrt(Math.max(0.05, L * L - dy * dy - dz * dz)), dy, dz];
    return { Q: multiply(part(unit(v), unit(g), how), Q), at: blend(o.at, add(p, g), how) };
  },

  // The pose of the whole arm. q: x, and y: where the tip meets the strings. v: speed, + to the floor. lift: 0 touching, 1 floating. chuck: 0 to 1.
  // palm: 1 when the heel lies on the strings, press: how hard. thumb: 0 the way down, 1 the way up.
  pose(q) {
    const H = getHand();
    const b = ease(this.bare);
    const a = b < 1 ? this.withPick(q) : null;
    const f = b > 0 ? this.withFingers(q) : null;
    let o = a || f;
    const how = ease(this.home);
    const HOME = this.stood || (this.stood = across(frame(H.along, H.back)));
    const float = Math.max(0, q.lift);
    let k;
    if (a && f) {
      const w = {};
      for (k in a.w) {
        w[k] = a.w[k] * (1 - b);
      }
      for (k in f.w) {
        w[k] = (w[k] || 0) + f.w[k] * b;
      }
      o = { along: blend(a.along, f.along, b), back: blend(a.back, f.back, b), at: blend(a.at, f.at, b), w };
    }
    const three = Object.keys(o.w)
      .map((n) => [n, o.w[n]])
      .filter((s) => s[1] > 0.0005)
      .sort((x, y) => y[1] - x[1])
      .slice(0, 3);
    const sum = three.reduce((s, x) => s + x[1], 0);
    let tip = [0, 0, 0];
    three.forEach((s) => {
      s[1] /= sum;
      tip = add(
        tip,
        H.tip[s[0]].map((v) => v * s[1]),
      );
    });
    // Seen from the front the arm comes from a little higher up, so that it does not hide the chords.
    const up = -0.2 * ease(this.view) * (1 - how);
    let Q = multiply(rotation([0, 0, 1], up), multiply(frame(o.along, o.back), HOME));
    let at = o.at;
    if (how > 0) {
      const p = this.planted(o, Q, tip, blend(H.heel.pick, H.heel.bare, b), q, how);
      Q = p.Q;
      at = p.at;
    }
    // the elbow stays where it is; the arm points at it from wherever the wrist has gone
    const wrist = less(at, rotate(Q, tip));
    const far = rotate(rotation([0, 0, 1], up), ELBOW);
    const S0 = this.inst.spot;
    const elbow = [
      S0 + q.x * 0.7 + far[0] + 0.05 * q.y + 5.5 * how,
      far[1] + 0.1 * q.y + 3.2 * how,
      far[2] + float * 0.9,
    ];
    const arm = rotationTowards(
      unit(blend(H.elbow.pick, H.elbow.bare, b)),
      unit(rotateBack(Q, less(elbow, wrist))),
      0.62,
    );
    return {
      R: Q,
      at: wrist,
      arm,
      lift: q.lift,
      tip: at,
      contact: at[0],
      shapes: three,
      pick: b < 0.98 ? this.held(Q, add(wrist, rotate(Q, H.tip.grip)), 1 - b) : null,
    };
  },

  // The pick, where the fingers have it. A new pick turns over once. size: less than 1 while it is being put away.
  held(R, tip, size) {
    const K = getHand().pick;
    const w = K.wide;
    const t = K.tip;
    const f = K.face;
    let m = multiply(R, [w[0], w[1], w[2], -t[0], -t[1], -t[2], f[0], f[1], f[2]]);
    if (this.spin < 1) {
      m = multiply(m, rotation([0, 1, 0], ease(this.spin) * 2 * Math.PI));
    }
    return { m, tip, L: K.size * size, bend: 0, dark: 0, alpha: 1, alone: false }; // its print would only peep out from under the thumb
  },
};
