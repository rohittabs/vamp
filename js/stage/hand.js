// The hand as the stage needs it. The packed net is smoothed once (one round of Catmull and Clark), given a sleeve, and then shared by every stage.
// Units are string spacings (10.5 mm). The wrist is at 0, 0, 0 in every shape, and the back of the hand always looks the same way. x runs along the strings to the bridge, y to the floor, z out of the guitar.
// Shapes: grip, chuck and open belong to the hand with a pick, down0 to down3, thumb and slap to the one without. A shape is worked out when somebody first asks for it.

import { HAND_DATA } from './hand-data.js';
import { cross, unit } from './math.js';

let made = null;

function bytes(s) {
  const b = atob(s);
  const a = new Uint8Array(b.length);

  for (let i = 0; i < a.length; i++) {
    a[i] = b.charCodeAt(i);
  }
  return a;
}

// How finely the sleeve is made: rings along the arm, and steps around it.
const RINGS = 26;

const SEGS = 30;

// Which way each point faces, added up over the triangles around it.
function normals(P, T, count) {
  const N = new Float32Array(count * 3);

  for (let i = 0; i < T.length; i += 3) {
    const a = T[i] * 3;
    const b = T[i + 1] * 3;
    const c = T[i + 2] * 3;
    const ux = P[b] - P[a];
    const uy = P[b + 1] - P[a + 1];
    const uz = P[b + 2] - P[a + 2];
    const vx = P[c] - P[a];
    const vy = P[c + 1] - P[a + 1];
    const vz = P[c + 2] - P[a + 2];
    const x = uy * vz - uz * vy;
    const y = uz * vx - ux * vz;
    const z = ux * vy - uy * vx;
    [a, b, c].forEach((k) => {
      N[k] += x;
      N[k + 1] += y;
      N[k + 2] += z;
    });
  }
  for (let i = 0; i < N.length; i += 3) {
    const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1;
    N[i] /= l;
    N[i + 1] /= l;
    N[i + 2] /= l;
  }
  return N;
}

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
  const N = normals(pos, T, pos.length / 3);
  for (let i = 0; i < path.length; i++) {
    const a = i * (segs + 1) * 3;
    const b = a + segs * 3;
    for (let j = 0; j < 3; j++) {
      N[a + j] = N[b + j] = (N[a + j] + N[b + j]) / 2;
    }
  } // where the tube closes
  return { pos, nor: N, along, round, shade, tri: T };
}

function make() {
  const D = HAND_DATA;
  const n = D.n;
  const nf = D.faces;

  const raw = bytes(D.quads);
  const Q = new Uint32Array(nf * 4);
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

  /* ---------- which edges there are, and who shares them ---------- */
  const ids = new Map();
  const ea = [];
  const eb = [];
  const ef = [];
  const corner = new Uint32Array(nf * 4);
  const faces = [];
  const edges = [];
  for (let i = 0; i < n; i++) {
    faces.push([]);
    edges.push([]);
  }
  for (let f = 0; f < nf; f++) {
    for (let k = 0; k < 4; k++) {
      const a = Q[f * 4 + k];
      const d = Q[f * 4 + ((k + 1) % 4)];
      const key = a < d ? a * 65536 + d : d * 65536 + a;
      let e = ids.get(key);
      if (e === undefined) {
        e = ea.length;
        ids.set(key, e);
        ea.push(a);
        eb.push(d);
        ef.push([]);
        edges[a].push(e);
        edges[d].push(e);
      }
      ef[e].push(f);
      corner[f * 4 + k] = e;
      faces[a].push(f);
    }
  }
  const ne = ea.length;
  const total = n + nf + ne;

  // One round of smoothing for any list of values, w numbers to a point.
  function smooth(P, w) {
    const R = new Float32Array(total * w);

    let s;
    let l;
    for (let i = 0; i < nf; i++) {
      for (let c = 0; c < w; c++) {
        R[(n + i) * w + c] =
          (P[Q[i * 4] * w + c] + P[Q[i * 4 + 1] * w + c] + P[Q[i * 4 + 2] * w + c] + P[Q[i * 4 + 3] * w + c]) / 4;
      }
    }
    for (let i = 0; i < ne; i++) {
      for (let c = 0; c < w; c++) {
        s = P[ea[i] * w + c] + P[eb[i] * w + c];
        R[(n + nf + i) * w + c] =
          ef[i].length === 2 ? (s + R[(n + ef[i][0]) * w + c] + R[(n + ef[i][1]) * w + c]) / 4 : s / 2;
      }
    }
    for (let i = 0; i < n; i++) {
      const rim = edges[i].filter((e) => ef[e].length === 1);
      const m = faces[i].length;
      for (let c = 0; c < w; c++) {
        if (rim.length === 2) {
          s = 0;
          for (let j = 0; j < 2; j++) {
            s += P[(ea[rim[j]] === i ? eb[rim[j]] : ea[rim[j]]) * w + c];
          }
          R[i * w + c] = P[i * w + c] * 0.75 + s * 0.125;
          continue;
        }
        s = 0;
        for (let j = 0; j < m; j++) {
          s += R[(n + faces[i][j]) * w + c] / m;
        }
        l = 0;
        for (let j = 0; j < edges[i].length; j++) {
          l += (P[ea[edges[i][j]] * w + c] + P[eb[edges[i][j]] * w + c]) / edges[i].length;
        } // two times the middle
        R[i * w + c] = (s + l + (m - 3) * P[i * w + c]) / m;
      }
    }
    return R;
  }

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
      return point(n + nf + corner[f * 4 + k], (x[k][0] + o[0]) / 2, (x[k][1] + o[1]) / 2);
    });
    for (let k = 0; k < 4; k++) {
      const mv = point(Q[f * 4 + k], x[k][0], x[k][1]);
      const p1 = me[k];
      const p3 = me[(k + 3) % 4];
      tri.push(mv, p1, mc, mv, mc, p3);
    }
  }
  const np = from.length;
  const one8 = (s) =>
    smooth(
      Float32Array.from(bytes(s), (v) => v / 255),
      1,
    );
  const fore = one8(D.fore);
  const nail = one8(D.nail);
  const all = np + RINGS * (SEGS + 1);
  const common = new Float32Array(all * 4);
  for (let i = 0; i < np; i++) {
    common[i * 4] = uv[i * 2];
    common[i * 4 + 1] = uv[i * 2 + 1];
    common[i * 4 + 2] = fore[from[i]];
    common[i * 4 + 3] = nail[from[i]];
  }

  const shapes = {};
  const welded = [];
  for (let i = 0; i < tri.length; i++) {
    welded.push(from[tri[i]]);
  }
  const sleeve = makeSleeve(D.sleeve, D.elbow.pick, RINGS, SEGS);
  for (let i = 0; i < sleeve.pos.length / 3; i++) {
    common[(np + i) * 4] = -1 - sleeve.along[i];
    common[(np + i) * 4 + 1] = sleeve.round[i];
    common[(np + i) * 4 + 2] = 1;
  }
  // The points of one shape, seven numbers each: where it is, which way it faces, how much light gets there. Without a pick the arm comes from a little further to the side, and the sleeve with it.
  function shape(name) {
    if (shapes[name]) {
      return shapes[name];
    }
    const I = new Int16Array(bytes(D.pos[name]).buffer);
    const P = new Float32Array(n * 3);

    for (let i = 0; i < P.length; i++) {
      P[i] = I[i] / D.unit;
    }
    const R = smooth(P, 3);
    const N = normals(R, welded, total);
    const shade = one8(D.ao[name]);
    const V = new Float32Array(all * 7);
    const M = /grip|chuck|open/.test(name) ? [1, 0, 0, 0, 1, 0, 0, 0, 1] : D.turn;
    function go(l, i) {
      const x = l[i * 3];
      const y = l[i * 3 + 1];
      const z = l[i * 3 + 2];
      return [M[0] * x + M[3] * y + M[6] * z, M[1] * x + M[4] * y + M[7] * z, M[2] * x + M[5] * y + M[8] * z];
    }
    for (let i = 0; i < np; i++) {
      const o = from[i] * 3;
      V.set([R[o], R[o + 1], R[o + 2], N[o], N[o + 1], N[o + 2], shade[from[i]]], i * 7);
    }
    for (let i = 0; i < sleeve.pos.length / 3; i++) {
      V.set(go(sleeve.pos, i).concat(go(sleeve.nor, i), sleeve.shade[i]), (np + i) * 7);
    }
    return (shapes[name] = V);
  }
  sleeve.tri.forEach((t) => {
    tri.push(np + t);
  });
  return {
    n: all,
    common,
    tri: new Uint16Array(tri),
    tip: D.tip,
    heel: D.heel,
    elbow: D.elbow,
    along: D.along,
    back: D.back,
    stand: D.stand,
    pick: D.pick,
    shape,
    names: Object.keys(D.pos),
  };
}

// The hand, unpacked once.
export function getHand() {
  return made || (made = make());
}
