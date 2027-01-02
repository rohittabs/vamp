// The hand as the stage needs it: a net of points that bends where a real hand bends. Every point follows the bones around it, then the net is smoothed once (one round of Catmull and Clark).
// Units are string spacings (10.5 mm). The hand at rest lies in its own directions: x along the hand, y out of its back, z to the side of the little finger. The wrist is at 0, 0, 0.
// Out on the stage x runs along the strings to the bridge, y to the floor, z out of the guitar.

import { HAND_DATA } from './hand-data.js';
import { cross, multiply, rotate, rotation, rotationTowards, unit } from './math.js';
import { SHAPES } from './hand-shapes.js';

const DEG = Math.PI / 180;

const FINGERS = ['thumb', 'index', 'middle', 'ring', 'little'];

// The bones: the arm at the elbow, the arm at the wrist, the palm, and three for every finger.
const PALM = 2;

const BONES = PALM + 1 + FINGERS.length * 3;

// How finely the sleeve is made: rings along the arm, and steps around it.
const RINGS = 26;

const SEGS = 30;

// The numbers of a point for the graphics card: where it is, which way it faces, how much light gets there.
export const WIDE = 7;

let made = null;

function bytes(s) {
  const b = atob(s);
  const a = new Uint8Array(b.length);

  for (let i = 0; i < a.length; i++) {
    a[i] = b.charCodeAt(i);
  }
  return a;
}

/* ---------- bending ---------- */

// The bends of a shape as one list, so that shapes can be mixed: six for the thumb, then five for every finger.
function listOf(shape) {
  return FINGERS.flatMap((f) => shape[f]);
}

const LISTS = Object.fromEntries(Object.keys(SHAPES).map((k) => [k, listOf(SHAPES[k])]));

// Something between a few shapes. how: so much of which, { curl: 0.3, flick: 0.7 }.
export function mixBends(how) {
  const out = new Array(LISTS.pinch.length).fill(0);
  for (const k in how) {
    LISTS[k].forEach((v, i) => {
      out[i] += v * how[k];
    });
  }
  return out;
}

// Where the finger bones are when the hand is bent like this: for each of them a turn and a shift, in the directions of the hand.
export function fingerBones(bends) {
  const out = [];
  let at = 0;
  FINGERS.forEach((name, f) => {
    const q = bends.slice(at, (at += f ? 5 : 6));
    const each = f ? [[q[0], q[1], q[2]], [q[3]], [q[4]]] : [[q[0], q[1], q[2]], [q[3], q[4]], [q[5]]];
    let R = [1, 0, 0, 0, 1, 0, 0, 0, 1];
    let T = [0, 0, 0];
    each.forEach((b, k) => {
      const J = HAND_DATA.joints[f * 3 + k];
      const head = rotate(R, J.at).map((v, i) => v + T[i]);
      let L = rotation(J.flex, b[0] * DEG);
      if (b[2]) {
        L = multiply(L, rotation(J.along, b[2] * DEG));
      }
      if (b[1]) {
        L = multiply(rotation(J.side, b[1] * DEG), L);
      }
      R = multiply(R, L);
      const o = rotate(R, J.at);
      T = head.map((v, i) => v - o[i]);
      out.push({ R, T });
    });
  });
  return out;
}

// The point of a nail, which touches the strings, in the directions of the hand.
export function nailAt(bones, finger) {
  const b = bones[FINGERS.indexOf(finger) * 3 + 2];
  return rotate(b.R, HAND_DATA.nails[finger]).map((v, i) => v + b.T[i]);
}

/* ---------- the sleeve ---------- */

// A sleeve, rolled up once. Its shape follows the arm underneath: a circle with two waves in it, at a few places along the arm.
// S: where it begins and ends, and how it follows the arm. elbow: the direction of the arm. rings, segs: how finely it is made.
function makeSleeve(S, elbow, rings, segs) {
  const ax = unit(elbow);
  const sd = unit(cross(ax, [0, 0, 1]));
  const up = cross(sd, ax);
  const pos = [];
  const along = [];
  const round = [];
  const shade = [];
  const T = [];

  function radius(s, a) {
    const k = Math.min(1, Math.max(0, (s - S.from) / (S.to - S.from))) * (S.fit.length - 1);
    const i = Math.min(S.fit.length - 2, Math.floor(k));
    const f = k - i;
    const m = S.fit[i].map((v, j) => v + (S.fit[i + 1][j] - v) * f);
    return m[0] + m[1] * Math.cos(a) + m[2] * Math.sin(a) + m[3] * Math.cos(2 * a) + m[4] * Math.sin(2 * a);
  }
  // from inside the cuff, round its lip, along the cuff, and up the arm
  const path = [
    [0.9, -0.02, 0.35],
    [0.35, 0.03, 0.5],
    [0.08, 0.12, 0.72],
    [0, 0.24, 0.9],
    [0.07, 0.36, 1],
    [0.3, 0.44, 1],
    [0.8, 0.47, 1],
    [1.5, 0.48, 1],
    [2.3, 0.48, 1],
    [2.9, 0.46, 1],
    [3.15, 0.4, 0.9],
    [3.22, 0.3, 0.62],
    [3.3, 0.26, 0.55],
    [3.6, 0.36, 0.8],
  ];
  while (path.length < rings) {
    const l = path[path.length - 1][0];
    path.push([l + (l < 9 ? 0.9 : 4.5), 0.42, 1]);
  }
  path.forEach((p, i) => {
    const s = S.start + p[0];
    const grow = Math.max(0, s - S.to) * 0.05;
    for (let j = 0; j <= segs; j++) {
      const a = (j / segs) * Math.PI * 2;
      let r = radius(s, a) + p[1] + grow;
      if (p[0] > 3.5) {
        r +=
          0.1 * Math.sin(s * 1.9 + Math.sin(a * 2 + 0.6) * 1.7) * Math.min(1, (p[0] - 3.5) / 1.5) +
          0.05 * Math.sin(a * 3 + s * 1.1);
      } else if (p[0] > 0.2) {
        r += 0.03 * Math.sin(a * 5 + 1) + 0.03 * Math.sin(a * 2 + p[0]);
      }
      for (let c = 0; c < 3; c++) {
        pos.push(ax[c] * s + (sd[c] * Math.cos(a) + up[c] * Math.sin(a)) * r);
      }
      along.push(p[0]);
      round.push(j / segs);
      shade.push(p[2]);
      if (i && j) {
        const b = i * (segs + 1) + j;
        T.push(b - 1, b, b - segs - 1, b - 1, b - segs - 1, b - segs - 2);
      }
    }
  });
  const nor = new Float32Array(pos.length);
  for (let i = 0; i < T.length; i += 3) {
    const [a, b, c] = [T[i] * 3, T[i + 1] * 3, T[i + 2] * 3];
    const n = cross(
      [0, 1, 2].map((j) => pos[b + j] - pos[a + j]),
      [0, 1, 2].map((j) => pos[c + j] - pos[a + j]),
    );
    [a, b, c].forEach((k) => n.forEach((v, j) => (nor[k + j] += v)));
  }
  for (let i = 0; i < path.length; i++) {
    const a = i * (segs + 1) * 3;
    const b = a + segs * 3;
    for (let j = 0; j < 3; j++) {
      nor[a + j] = nor[b + j] = nor[a + j] + nor[b + j];
    }
  } // where the tube closes
  for (let i = 0; i < nor.length; i += 3) {
    nor.set(unit(nor.slice(i, i + 3)), i);
  }
  return { pos, nor, along, round, shade, tri: T };
}

/* ---------- the net ---------- */

// The corners of all faces. Each number is written as the step from the one before it.
function unpackFaces(D) {
  const raw = bytes(D.quads);
  const Q = new Uint16Array(D.faces * 4);
  let at = 0;
  let last = 0;
  for (let i = 0; i < Q.length; i++) {
    let z = 0;
    let sh = 0;
    let b;
    do {
      b = raw[at++];
      z |= (b & 127) << sh;
      sh += 7;
    } while (b & 128);
    last += z & 1 ? -((z + 1) >> 1) : z >> 1;
    Q[i] = last;
  }
  return Q;
}

// One round of smoothing, worked out once: every point of the smooth net is a mix of points of the coarse one.
// After the n points of the coarse net comes one for every face, then one for every edge. corner: which edge follows each corner of a face.
function smoothing(Q, n) {
  const nf = Q.length / 4;
  const ids = new Map();
  const edges = [];
  const corner = new Uint16Array(nf * 4);
  const facesOf = Array.from({ length: n }, () => []);
  const edgesOf = Array.from({ length: n }, () => []);
  for (let i = 0; i < nf * 4; i++) {
    const a = Q[i];
    const b = Q[i % 4 === 3 ? i - 3 : i + 1];
    const key = a < b ? a * 65536 + b : b * 65536 + a;
    if (!ids.has(key)) {
      ids.set(key, edges.length);
      edgesOf[a].push(edges.length);
      edgesOf[b].push(edges.length);
      edges.push({ a, b, f: [] });
    }
    corner[i] = ids.get(key);
    edges[corner[i]].f.push(i >> 2);
    facesOf[a].push(i >> 2);
  }
  const start = [0];
  const from = [];
  const share = [];
  const row = (fill) => {
    const m = new Map();
    const add = (i, w) => m.set(i, (m.get(i) || 0) + w);
    fill(add, (f, w) => [0, 1, 2, 3].forEach((k) => add(Q[f * 4 + k], w / 4)));
    m.forEach((w, i) => {
      from.push(i);
      share.push(w);
    });
    start.push(from.length);
  };
  for (let i = 0; i < n; i++) {
    row((add, face) => {
      const rim = edgesOf[i].map((e) => edges[e]).filter((e) => e.f.length === 1);
      const m = facesOf[i].length;
      if (rim.length === 2) {
        add(i, 0.75);
        rim.forEach((e) => add(e.a === i ? e.b : e.a, 0.125));
        return;
      }
      add(i, (m - 3) / m);
      facesOf[i].forEach((f) => face(f, 1 / m / m));
      edgesOf[i].forEach((e) => {
        add(edges[e].a, 1 / m / edgesOf[i].length);
        add(edges[e].b, 1 / m / edgesOf[i].length);
      });
    });
  }
  for (let f = 0; f < nf; f++) {
    row((add, face) => face(f, 1));
  }
  edges.forEach((e) => {
    row((add, face) => {
      const inside = e.f.length === 2;
      add(e.a, inside ? 0.25 : 0.5);
      add(e.b, inside ? 0.25 : 0.5);
      if (inside) {
        e.f.forEach((f) => face(f, 0.25));
      }
    });
  });
  return {
    total: start.length - 1,
    start: Uint32Array.from(start),
    from: Uint16Array.from(from),
    share: Float32Array.from(share),
    corner,
  };
}

function make() {
  const D = HAND_DATA;
  const n = D.n;
  const nf = D.faces;
  const Q = unpackFaces(D);
  const S = smoothing(Q, n);
  const rest = Float32Array.from(new Int16Array(bytes(D.rest).buffer), (v) => v / D.unit);
  const bone = bytes(D.bone);
  const share = Float32Array.from(bytes(D.share), (v) => v / 255);

  function smooth(P, w, R) {
    for (let i = 0; i < S.total; i++) {
      for (let c = 0; c < w; c++) {
        let s = 0;
        for (let j = S.start[i]; j < S.start[i + 1]; j++) {
          s += P[S.from[j] * w + c] * S.share[j];
        }
        R[i * w + c] = s;
      }
    }
    return R;
  }

  const one8 = (s) =>
    smooth(
      Float32Array.from(bytes(s), (v) => v / 255),
      1,
      new Float32Array(S.total),
    );

  /* ---------- points as the graphics card wants them: a point on a seam of the picture is there twice ---------- */
  const one = new Uint16Array(bytes(D.uv).buffer);
  const odd = new Uint16Array(bytes(D.odd).buffer);
  const U = new Float32Array(nf * 8);
  for (let i = 0; i < nf * 4; i++) {
    U[i * 2] = one[Q[i] * 2] / 65535;
    U[i * 2 + 1] = one[Q[i] * 2 + 1] / 65535;
  }
  for (let i = 0; i < odd.length; i += 3) {
    U[odd[i] * 2] = odd[i + 1] / 65535;
    U[odd[i] * 2 + 1] = odd[i + 2] / 65535;
  }
  const seen = new Map();
  const from = [];
  const uv = [];
  const tri = [];
  const quads = []; // the faces of the smooth net, by its own points
  function point(id, u, v) {
    const key = (id * 4096 + Math.round(u * 4095)) * 4096 + Math.round(v * 4095);
    let p = seen.get(key);
    if (p === undefined) {
      p = from.length;
      seen.set(key, p);
      from.push(id);
      uv.push(u, v);
    }
    return p;
  }
  for (let f = 0; f < nf; f++) {
    const x = [0, 1, 2, 3].map((k) => [U[(f * 4 + k) * 2], U[(f * 4 + k) * 2 + 1]]);
    const mid = [0, 1].map((c) => (x[0][c] + x[1][c] + x[2][c] + x[3][c]) / 4);
    const mc = point(n + f, mid[0], mid[1]);
    const me = [0, 1, 2, 3].map((k) => {
      const o = x[(k + 1) % 4];
      return point(n + nf + S.corner[f * 4 + k], (x[k][0] + o[0]) / 2, (x[k][1] + o[1]) / 2);
    });
    for (let k = 0; k < 4; k++) {
      const mv = point(Q[f * 4 + k], x[k][0], x[k][1]);
      const p1 = me[k];
      const p3 = me[(k + 3) % 4];
      tri.push(mv, p1, mc, mv, mc, p3);
      quads.push(from[mv], from[p1], from[mc], from[p3]);
    }
  }
  const np = from.length;
  const nail = one8(D.nail);
  const sleeve = makeSleeve(D.sleeve, D.elbow, RINGS, SEGS);
  const all = np + RINGS * (SEGS + 1);
  sleeve.tri.forEach((t) => {
    tri.push(np + t);
  });
  // What never changes: the place in the picture of the skin, and how much of a nail it is. On the sleeve: how far along it and how far around it.
  const common = new Float32Array(all * 3);
  for (let i = 0; i < np; i++) {
    common.set([uv[i * 2], uv[i * 2 + 1], nail[from[i]]], i * 3);
  }
  for (let i = 0; i < all - np; i++) {
    common.set([-1 - sleeve.along[i], sleeve.round[i], 0], (np + i) * 3);
  }
  const shade = Object.fromEntries(Object.keys(D.shade).map((k) => [k, one8(D.shade[k])]));
  const Fine = Uint16Array.from(from);
  const Quads = Uint16Array.from(quads);
  const coarse = new Float32Array(n * 3);
  const P = new Float32Array(S.total * 3);
  const N = new Float32Array(S.total * 3);
  const ao = new Float32Array(S.total);
  const M = new Float32Array(BONES * 12);
  const V = new Float32Array(all * WIDE);

  function put(i, R, T) {
    M.set(R, i * 12);
    M.set(T, i * 12 + 9);
  }

  // All points of the hand in this pose, WIDE numbers each. The list is the same one every time, so use it before you ask for the next.
  // R, at: how the hand stands. bones: see fingerBones. arm: how the arm stands at the elbow and at the wrist. how: so much of which shape, for the shade in the folds.
  function net({ R, at, bones, arm, how }) {
    put(0, arm[0], at);
    put(1, arm[1], at);
    put(PALM, R, at);
    bones.forEach((b, i) => {
      put(
        PALM + 1 + i,
        multiply(R, b.R),
        rotate(R, b.T).map((v, j) => v + at[j]),
      );
    });
    for (let i = 0; i < n; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const z = rest[i * 3 + 2];
      let a = 0;
      let b = 0;
      let c = 0;
      for (let j = i * 4; j < i * 4 + 4 && share[j]; j++) {
        const m = bone[j] * 12;
        const w = share[j];
        a += w * (M[m] * x + M[m + 3] * y + M[m + 6] * z + M[m + 9]);
        b += w * (M[m + 1] * x + M[m + 4] * y + M[m + 7] * z + M[m + 10]);
        c += w * (M[m + 2] * x + M[m + 5] * y + M[m + 8] * z + M[m + 11]);
      }
      coarse[i * 3] = a;
      coarse[i * 3 + 1] = b;
      coarse[i * 3 + 2] = c;
    }
    smooth(coarse, 3, P);
    // which way each point faces, added up over the faces around it
    N.fill(0);
    for (let i = 0; i < Quads.length; i += 4) {
      const a = Quads[i] * 3;
      const b = Quads[i + 1] * 3;
      const c = Quads[i + 2] * 3;
      const d = Quads[i + 3] * 3;
      const ux = P[c] - P[a];
      const uy = P[c + 1] - P[a + 1];
      const uz = P[c + 2] - P[a + 2];
      const vx = P[d] - P[b];
      const vy = P[d + 1] - P[b + 1];
      const vz = P[d + 2] - P[b + 2];
      const x = uy * vz - uz * vy;
      const y = uz * vx - ux * vz;
      const z = ux * vy - uy * vx;
      for (let k = i; k < i + 4; k++) {
        const o = Quads[k] * 3;
        N[o] += x;
        N[o + 1] += y;
        N[o + 2] += z;
      }
    }
    ao.fill(0);
    for (const k in how) {
      if (how[k] > 0) {
        for (let i = 0; i < ao.length; i++) {
          ao[i] += shade[k][i] * how[k];
        }
      }
    }
    for (let i = 0, o = 0; i < np; i++, o += WIDE) {
      const p = Fine[i] * 3;
      const l = 1 / (Math.hypot(N[p], N[p + 1], N[p + 2]) || 1);
      V[o] = P[p];
      V[o + 1] = P[p + 1];
      V[o + 2] = P[p + 2];
      V[o + 3] = N[p] * l;
      V[o + 4] = N[p + 1] * l;
      V[o + 5] = N[p + 2] * l;
      V[o + 6] = ao[Fine[i]];
    }
    const A = arm[0];
    for (let i = 0, o = np * WIDE; i < all - np; i++, o += WIDE) {
      const { pos, nor } = sleeve;
      const j = i * 3;
      for (let c = 0; c < 3; c++) {
        V[o + c] = A[c] * pos[j] + A[c + 3] * pos[j + 1] + A[c + 6] * pos[j + 2] + at[c];
        V[o + 3 + c] = A[c] * nor[j] + A[c + 3] * nor[j + 1] + A[c + 6] * nor[j + 2];
      }
      V[o + 6] = sleeve.shade[i];
    }
    return V;
  }

  return { n: all, common, tri: new Uint16Array(tri), heel: D.heel, pick: D.pick, net };
}

// How the arm stands, at the elbow and at the wrist, when it points at the elbow. The elbow does not turn: what the hand turns more than calm, the arm takes on little by little.
export function armTo(R, towards, calm) {
  const from = unit(HAND_DATA.elbow);
  const a = unit(towards);
  const turned = multiply(rotationTowards(rotate(R, from), a), R);
  const still = multiply(rotationTowards(rotate(calm, from), a), calm);
  const side = unit(cross(from, [0, 1, 0]));
  const p = rotate(turned, side);
  const q = rotate(still, side);
  const x = cross(q, p);
  const by = Math.atan2(x[0] * a[0] + x[1] * a[1] + x[2] * a[2], p[0] * q[0] + p[1] * q[1] + p[2] * q[2]);
  return [still, multiply(rotation(a, by * 0.5), still)];
}

// The hand, unpacked once.
export function getHand() {
  return made || (made = make());
}
