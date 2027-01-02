// The same stage without 3D, for the few browsers that cannot do it. Everything is placed with the same camera and drawn flat.
// The hand is worked out once, point by point, kept as a picture, and moved around.

import { fretAt } from '../core/instruments.js';
import { getHand } from './hand.js';
import { clamp, mix, multiply, rgb, rotate, smooth, unit } from './math.js';
import { PICK, pickMesh } from './pick-mesh.js';
import { pickPoints } from './pick-shape.js';
import { SHOE, TOP } from './places.js';
import { STILL } from './pose.js';

const TAU = Math.PI * 2;

const P = pickPoints(72, PICK).map((p) => [p.x / 30.2, p.y / 30.2]);

const BLOTS = [
  [-0.16, 0.2, 0.17, 0.1, 0.5],
  [0.17, 0.27, 0.15, 0.08, -0.4],
  [0.08, 0.02, 0.18, 0.09, 0.8],
  [-0.1, -0.12, 0.1, 0.15, 0.2],
  [0.27, 0.1, 0.07, 0.13, 0.1],
  [0.03, -0.33, 0.08, 0.09, 0],
];

function css(c, a) {
  return `rgba(${c.map((v) => Math.round(clamp(v, 0, 1) * 255)).join(',')},${a === undefined ? 1 : a})`;
}

/* ---------- the hand as a picture ---------- */

// Light on skin and on cloth, the way the 3D version does it, but once for every point instead of once for every pixel.
function colours(tone, body, cloth, cuff, dark) {
  const L = unit([-0.6, -0.34, 0.72]);
  return function (n, ao, nail, along) {
    const nl = n[0] * L[0] + n[1] * L[1] + n[2] * L[2];
    const up = n[2] * 0.5 + 0.5;
    const u = smooth(0.12, 0.8, up);
    const fold = [Math.pow(ao, 0.7), Math.pow(ao, 1.05), Math.pow(ao, 1.2)];
    const out = [];

    for (let i = 0; i < 3; i++) {
      let c;
      const b2 = body[i] * body[i];
      if (along >= 0) {
        let b = mix(cuff[i], cloth[i], along > 3.2 ? 1 : 0);
        b *= b;
        c = b * (clamp((nl + 0.25) / 1.25, 0, 1) * 1.25 + ao * mix(b2 * 0.45, 0.45, up)) * mix(0.55, 1, ao);
      } else {
        let t = mix(tone[i], [0.98, 0.8, 0.76][i] * Math.max(tone[0], 0.45) * 1.12, nail * 0.42);
        const w = [0.44, 0.22, 0.15][i];
        const d = clamp((nl + w) / (1 + w), 0, 1);
        t *= t;
        c = t * (d * d * 1.3 * mix(1, fold[i], 0.5) + fold[i] * 0.92 * mix(b2 * 0.62 + 0.02, 0.42, u));
      }
      c *= (1 + c * 0.12) / (1 + c * 0.42);
      out.push(Math.sqrt(Math.max(0, c)) * (dark ? [0.44, 0.5, 0.66][i] : 1) * 255);
    }
    return out;
  };
}

// The colour of a pick at one place, with this much light on it.
function paintAt(k, x, y, light, dark) {
  const a = rgb(k.a);
  const b = rgb(k.b);
  const d = rgb(k.c);
  let spot = 0;
  if (k.mat < 2) {
    BLOTS.forEach((o, j) => {
      const u = x - o[0];
      const v = y - o[1];
      const c = Math.cos(o[4]);
      const s = Math.sin(o[4]);
      const e = Math.hypot((u * c + v * s) / o[2], (v * c - u * s) / o[3]);
      if (e < 1.15) {
        spot = Math.max(spot, 1 - smooth(0.8, 1.15, e)) * (k.mat && j % 2 ? 0.5 : 1);
      }
    });
  }
  return [0, 1, 2].map((i) => {
    const base =
      k.mat === 0
        ? mix(mix(a[i], b[i], 0.35), d[i], spot * 0.92)
        : k.mat === 1
          ? mix(a[i], b[i], spot * 0.7)
          : k.mat === 3
            ? mix(a[i], b[i], smooth(-0.5, 0.55, y))
            : a[i];
    return (base * (0.6 + 0.46 * light) + 0.1 * Math.pow(light, 6)) * (dark ? 0.6 : 1) * 255;
  });
}

// The moments of a swing that get a picture. y: where the hand is, from -1 at the top to 1 at the bottom, v: how fast it goes and which way, thumb: 1 on the way up, chuck: 1 when it lies on the strings.
const MOMENTS = {
  pick: [
    { y: -1, v: 0, thumb: 0, chuck: 0 },
    { y: 0, v: 1, thumb: 0, chuck: 0 },
    { y: 0, v: -1, thumb: 1, chuck: 0 },
    { y: 1, v: 0, thumb: 1, chuck: 0 },
    { y: 0.16, v: 1, thumb: 0, chuck: 1 },
  ],
  fingers: [
    { y: -1, v: 0, thumb: 0.5, chuck: 0 },
    { y: -0.4, v: 1, thumb: 0, chuck: 0 },
    { y: 0.4, v: 1, thumb: 0, chuck: 0 },
    { y: 1, v: 0, thumb: 0.5, chuck: 0 },
    { y: 0.4, v: -1, thumb: 1, chuck: 0 },
    { y: -0.4, v: -1, thumb: 1, chuck: 0 },
    { y: 0.16, v: 1, thumb: 0, chuck: 1 },
  ],
  open: [{ y: 0, v: 0, thumb: 0, chuck: 0 }], // the pick has slipped out
};

// The number of the moment that is most like the hand right now.
function nearest(moments, now) {
  const far = moments.map((o) =>
    Math.hypot(o.y - now.y, 0.5 * (o.v - now.v), 0.7 * (o.thumb - now.thumb), 3 * (o.chuck - now.chuck)),
  );
  return far.indexOf(Math.min(...far));
}

function across(M) {
  return [M[0], M[3], M[6], M[1], M[4], M[7], M[2], M[5], M[8]];
}

export const drawing2d = {
  // kind: pick, fingers or open. which: the number of the moment.
  handPicture(kind, which, front) {
    const self = this;
    const when = MOMENTS[kind][which];
    const dark = this.night > 0.5;
    const light = this.col.line[0] > 0.5;
    const key = [
      this.gliding() ? 'going' : this.S.toFixed(1),
      this.tone,
      this.level.id,
      this.level.look,
      dark,
      this.W,
    ].join();
    this.hands = this.hands || {};
    const slot = [kind, which, front].join();
    const old = this.hands[slot];
    if (old && (old.key === key || /going/.test(key))) {
      return old;
    }
    const H = getHand();
    const keep = ['view', 'flip', 'jolt', 'spin', 'bare', 'home', 'grip'].map((k) => [k, self[k]]);

    const n = H.n;
    const mesh = kind === 'pick' ? pickMesh() : { v: [], i: [] };
    const np = mesh.v.length / 7;
    const x = new Float32Array(n + np);
    const y = new Float32Array(n + np);
    const z = new Float32Array(n + np);
    const col = new Float32Array((n + np) * 3);
    this.view = front;
    this.flip = 1;
    this.jolt = 0;
    this.spin = 1;
    this.bare = kind === 'fingers' ? 1 : 0;
    this.home = 0;
    this.grip = kind === 'open' ? 0 : 1;
    this.aim();
    const pose = this.pose({ ...STILL, ...when, y: when.y * this.A });
    const V = H.net(pose);
    const m = this.cam.m;
    const at = this.onScreen(pose.at);
    const hole = this.col.hole;
    const tint = (k) => hole.map((v) => mix(v, 1, k));
    const shade = colours(this.tone, this.col.body, tint(light ? 0.16 : 0.3), tint(light ? 0.42 : 0.55), dark);
    let x0 = 1e9;
    let y0 = 1e9;
    let x1 = -1e9;
    let y1 = -1e9;
    function put(i, p) {
      const W = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      x[i] = (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / W + 1) * self.W) / 2 - at.x;
      y[i] = ((1 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / W) * self.H) / 2 - at.y;
      z[i] = (m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]) / W;
    }
    for (let i = 0; i < n; i++) {
      const q = unit([V[i * 7 + 3], V[i * 7 + 4], V[i * 7 + 5]]);
      const along = H.common[i * 3];
      put(i, [V[i * 7], V[i * 7 + 1], V[i * 7 + 2]]);
      col.set(shade(q, V[i * 7 + 6], H.common[i * 3 + 2], along < 0 ? -1 - along : -1), i * 3);
    }
    // the pick goes into the same picture, so that the thumb lies over it and the finger under it
    for (let i = 0; i < np; i++) {
      const o = i * 7;
      const M = mesh.v;
      const K = pose.pick;
      const l = rotate(K.m, [M[o] * K.L, (M[o + 1] + 0.5) * K.L, M[o + 2] * K.L]);
      const q2 = rotate(K.m, [M[o + 3], M[o + 4], M[o + 5]]);
      put(n + i, [l[0] + K.tip[0], l[1] + K.tip[1], l[2] + K.tip[2]]);
      col.set(
        paintAt(this.pick, M[o], M[o + 1], Math.abs(q2[0] * -0.55 + q2[1] * -0.31 + q2[2] * 0.66), dark),
        (n + i) * 3,
      );
    }
    keep.forEach((k) => {
      self[k[0]] = k[1];
    });
    this.aim();
    // only as much of the arm as can ever come into sight
    const more = this.S * 7;
    const here = this.flip > 0 ? at.x : 2 * this.cx - at.x;
    const l0 = (this.flip > 0 ? -here : here - this.W) - more;
    const r0 = (this.flip > 0 ? this.W - here : here) + more;
    const t0 = -at.y - more;
    const b0 = this.H - at.y + more;
    for (let i = 0; i < n + np; i++) {
      x0 = Math.min(x0, Math.max(l0, x[i]));
      x1 = Math.max(x1, Math.min(r0, x[i]));
      y0 = Math.min(y0, Math.max(t0, y[i]));
      y1 = Math.max(y1, Math.min(b0, y[i]));
    }
    x0 -= 2;
    y0 -= 2;
    const k = Math.min(2, 1200 / Math.max(x1 - x0, y1 - y0));
    const w2 = Math.ceil((x1 - x0 + 2) * k) + 2;
    const h2 = Math.ceil((y1 - y0 + 2) * k) + 2;
    const canvas = document.createElement('canvas');
    const depth = new Float32Array(w2 * h2).fill(9);
    const T = new Uint16Array(H.tri.length + mesh.i.length);
    T.set(H.tri);
    for (let i = 0; i < mesh.i.length; i++) {
      T[H.tri.length + i] = mesh.i[i] + n;
    }
    canvas.width = w2;
    canvas.height = h2;
    const ctx = canvas.getContext('2d');
    const img = ctx.createImageData(w2, h2);
    const D = img.data;
    for (let i = 0; i < T.length; i += 3) {
      const A = T[i];
      const B = T[i + 1];
      const C = T[i + 2];
      const ax = (x[A] - x0) * k;
      const ay = (y[A] - y0) * k;
      const bx = (x[B] - x0) * k;
      const by = (y[B] - y0) * k;
      const cx = (x[C] - x0) * k;
      const cy = (y[C] - y0) * k;
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (i < H.tri.length ? area >= 0 : area <= 0) {
        continue;
      } // it faces away
      const l = Math.max(0, Math.floor(Math.min(ax, bx, cx)));
      const r = Math.min(w2 - 1, Math.ceil(Math.max(ax, bx, cx)));
      const t = Math.max(0, Math.floor(Math.min(ay, by, cy)));
      const o = Math.min(h2 - 1, Math.ceil(Math.max(ay, by, cy)));
      for (let Y = t; Y <= o; Y++) {
        for (let X = l; X <= r; X++) {
          const u = ((bx - X) * (cy - Y) - (cx - X) * (by - Y)) / area;
          const v = ((cx - X) * (ay - Y) - (ax - X) * (cy - Y)) / area;
          const s = 1 - u - v;
          if (u < -0.001 || v < -0.001 || s < -0.001) {
            continue;
          }
          const g = Y * w2 + X;
          const d = u * z[A] + v * z[B] + s * z[C];
          if (d >= depth[g]) {
            continue;
          }
          depth[g] = d;
          for (let j = 0; j < 3; j++) {
            D[g * 4 + j] = u * col[A * 3 + j] + v * col[B * 3 + j] + s * col[C * 3 + j];
          }
          D[g * 4 + 3] = 255;
        }
      }
    }
    // soft edges: a point next to the outline takes the middle of its neighbours
    for (let Y2 = 1; Y2 < h2 - 1; Y2++) {
      for (let X2 = 1; X2 < w2 - 1; X2++) {
        const at2 = Y2 * w2 + X2;
        let in_ = 0;
        let R2 = 0;
        let G2 = 0;
        let B2 = 0;
        if (
          depth[at2] < 9 === depth[at2 - 1] < 9 &&
          depth[at2] < 9 === depth[at2 + 1] < 9 &&
          depth[at2] < 9 === depth[at2 - w2] < 9 &&
          depth[at2] < 9 === depth[at2 + w2] < 9
        ) {
          continue;
        }
        for (let j = 0; j < 9; j++) {
          const q3 = at2 + (j % 3) - 1 + (Math.floor(j / 3) - 1) * w2;
          if (depth[q3] < 9) {
            in_++;
            R2 += D[q3 * 4];
            G2 += D[q3 * 4 + 1];
            B2 += D[q3 * 4 + 2];
          }
        }
        if (depth[at2] >= 9) {
          D[at2 * 4] = R2 / in_;
          D[at2 * 4 + 1] = G2 / in_;
          D[at2 * 4 + 2] = B2 / in_;
        }
        D[at2 * 4 + 3] = (255 * in_) / 9;
      }
    }
    ctx.putImageData(img, 0, 0);
    return (this.hands[slot] = { key, solid: canvas, x: x0, y: y0, k, S: this.S, z: pose.at[2], back: across(pose.R) });
  },

  /* ---------- everything else ---------- */
  draw2d() {
    const x = this.ctx;
    const d = this.dpr;
    const c = this.paint();
    const self = this;

    const n = this.steps.length;
    const pose = this.now;
    const wood = this.wood;
    const HOLE = wood.hole;
    const R = this.S * HOLE;
    const edges = this.rim();
    const fret = (f) => fretAt(wood, f);
    if (!x) {
      return;
    }
    function rim(at) {
      const r = edges;
      const a = clamp((at - r[2]) / r[3], 0, 1);
      const b = clamp((r[5] - at) / r[6], 0, 1);
      return r[0] + r[1] * a * a * (3 - 2 * a) + r[4] * b * b * (3 - 2 * b);
    }
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.clearRect(0, 0, this.canvas.width, this.canvas.height);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.lineJoin = x.lineCap = 'round';
    function line(points, close) {
      x.beginPath();
      points.forEach((p, i) => {
        if (i) {
          x.lineTo(p.x, p.y);
        } else {
          x.moveTo(p.x, p.y);
        }
      });
      if (close) {
        x.closePath();
      }
    }
    if (this.solo) {
      const h = this.H * 0.9;
      const W2 = this.W / 2;
      const H2 = this.H / 2;
      paintPick(
        P.map((p) => ({ x: W2 + p[0] * h, y: H2 - p[1] * h })),
        [h, 0, 0, -h, W2, H2],
        1,
      );
      return;
    }
    const see = (a, b, z) => self.onScreen([a, b, z]);
    const around = (r, a0, a1, z) => {
      const o = [];
      const q = Math.max(3, Math.ceil(Math.abs(a1 - a0) * 12));
      for (let j = 0; j <= q; j++) {
        const a = a0 + ((a1 - a0) * j) / q;
        o.push(see(r * Math.sin(a), r * Math.cos(a), z));
      }
      return o;
    };
    const v = clamp(this.view, 0, 1);
    const top = v > 0.5 ? Math.PI : 0;
    const swing = this.mode === 'swing' && !(this.lead && this.e < -0.5);
    const now = swing ? this.stepOf(Math.round(this.e)) : -1;
    const floor = this.ground;

    // the floor, your shoe, and the edge of the guitar
    if (floor > 0.01) {
      const edge = [];
      for (let i = -60; i <= 60; i += 2) {
        edge.push(see(i, rim(i), TOP));
      }
      x.save();
      x.globalAlpha = floor;
      line(edge);
      [60, -60].forEach((i) => {
        const far = see(i, 90, TOP);
        x.lineTo(far.x, far.y);
      });
      x.closePath();
      x.clip();
      x.fillStyle = css(c.floor);
      x.fillRect(-1e4, -1e4, 2e4, 2e4);
      x.strokeStyle = css(c.ink, 0.13);
      x.lineWidth = 1;
      for (let i = -14; i <= 14; i++) {
        line([see(i * 3.85, 8, TOP), see(i * 3.85, 60, TOP)]);
        x.stroke();
      }
      const clear = this.floorSeen();
      if (this.shoeCanvas && clear > 0.01) {
        this.shoes().forEach((f) => {
          const size = SHOE;
          const cs = Math.cos(f.turn);
          const sn = Math.sin(f.turn);
          const foot = (u, w) => {
            const X = (u - 0.5) * size[0] * f.side;
            const Y = w * size[1];
            return see(f.x + X * cs - Y * sn, f.y + X * sn + Y * cs, TOP);
          };
          const a = foot(0, 1);
          const b = foot(1, 1);
          const q = foot(0, 0);
          x.save();
          x.globalAlpha = floor * clear;
          x.transform((b.x - a.x) / 200, (b.y - a.y) / 200, (q.x - a.x) / 480, (q.y - a.y) / 480, a.x, a.y);
          x.drawImage(self.shoeCanvas, 0, 0);
          x.restore();
        });
      }
      x.lineWidth = this.S * 1.6;
      x.strokeStyle = css(c.ink, 0.16);
      line(edge);
      x.stroke();
      x.restore();
      x.globalAlpha = floor;
      x.lineWidth = Math.max(2, this.S * 0.26);
      x.strokeStyle = css(c.line[0] > 0.5 ? [1, 1, 1] : c.body);
      line(edge);
      x.stroke();
      x.globalAlpha = 1;
    }

    // the sound hole, what you count, and one mark for each stroke
    const mid = see(0, 0, TOP);
    const hole = around(HOLE, 0, TAU, TOP);
    const g = x.createLinearGradient(0, mid.y - R * 0.7, 0, mid.y + R * 0.7);
    g.addColorStop(0, css(c.hole.map((k) => k * 0.55)));
    g.addColorStop(1, css(c.hole.map((k) => k * 1.05)));
    line(hole, true);
    x.fillStyle = g;
    x.fill();
    if (this.numA > 0.01 && this.numCanvas) {
      const s = R * 1.04;
      const u = see((top ? -0.4 : -0.46) * HOLE, top ? 0 : 0.1, TOP);
      x.save();
      x.globalAlpha = Math.min(1, this.numA);
      x.drawImage(this.numCanvas, u.x - s / 2, u.y - s / 2, s, s);
      x.restore();
    }
    if (this.ring) {
      if (this.ring >= 0.9) {
        for (let i = 0; i < n; i++) {
          const from = top + this.edges[i] * TAU;
          const to = top + this.edges[i + 1] * TAU;
          const a0 = (from + to) / 2;
          const kind = this.steps[i];
          if (kind === 3) {
            continue;
          }
          const r = HOLE * 1.12;
          const gap = 0.24 / HOLE;
          x.strokeStyle =
            i === now ? css(c.line) : kind === 1 ? css(c.inlay) : css(c.line, c.line[0] > 0.5 ? 0.34 : 0.14);
          x.lineWidth = R * 0.075;
          x.lineCap = 'butt';
          line(around(r, from + gap / 2, to - gap / 2, TOP));
          x.stroke();
          if (kind === 2) {
            const o = see(r * Math.sin(a0), r * Math.cos(a0), TOP);
            const z = R * 0.05;
            x.strokeStyle = css(i === now ? c.line : c.inlay);
            x.lineWidth = R * 0.03;
            x.beginPath();
            x.moveTo(o.x - z, o.y - z);
            x.lineTo(o.x + z, o.y + z);
            x.moveTo(o.x + z, o.y - z);
            x.lineTo(o.x - z, o.y + z);
            x.stroke();
          }
        }
      }
      x.strokeStyle = css(c.line, 0.85);
      x.lineWidth = 1.5;
      [1.045, 1.195].forEach((r) => {
        line(around(HOLE * r, 0, TAU, TOP), true);
        x.stroke();
      });
    }
    // the neck and the bridge
    const dark = css(c.hole.map((k, j) => mix(k, c.ink[j] * 0.55, 0.35)));
    const ex = -HOLE * 1.3;
    const box = (l, r, t, z) => [see(l, -t, z), see(r, -t, z), see(r, t, z), see(l, t, z)];
    x.fillStyle = dark;
    line(box(wood.nut, ex, wood.neck, -0.42), true);
    x.fill();
    line(box(wood.nut - 16, wood.nut, wood.neck + 0.7, -0.42), true);
    x.fill();
    x.strokeStyle = css(c.line[0] > 0.5 ? c.line : [1, 1, 1], 0.5);
    x.lineWidth = Math.max(1, this.S * 0.1);
    for (let i = 1; i < 20; i++) {
      const fx = fret(i);
      if (fx < ex) {
        line([see(fx, -wood.neck, -0.42), see(fx, wood.neck, -0.42)]);
        x.stroke();
      }
    }
    x.strokeStyle = '#fbf6ea';
    x.lineWidth = Math.max(1.5, this.S * 0.34);
    line([see(wood.nut - 0.17, -wood.neck, -0.42), see(wood.nut - 0.17, wood.neck, -0.42)]);
    x.stroke();
    x.fillStyle = dark;
    line(
      box(wood.bridge[0] - wood.bridge[1] * 1.2, wood.bridge[0] + wood.bridge[1] * 1.2, wood.bridge[2], -0.55),
      true,
    );
    x.fill();

    function strings() {
      for (let i = 0; i < self.str.length; i++) {
        const q = self.str[i];
        const y = q.s.y;
        const l = see(wood.nut - 15, y, 0);
        const r = see(wood.end, y, 0);
        const m = see(q.x || 0, y + q.d, 0);
        const thick = Math.max(0.9, q.s.r * 2 * self.S);
        if (q.a > 0.06) {
          x.strokeStyle = ['rgba(226,232,240,.45)', 'rgba(214,160,104,.40)', 'rgba(250,244,228,.45)'][q.s.kind];
          x.lineWidth = thick;
          [-1, -0.5, 0.5, 1].forEach((k) => {
            x.beginPath();
            x.moveTo(l.x, l.y);
            x.quadraticCurveTo(m.x, m.y + q.a * self.S * 1.3 * k, r.x, r.y);
            x.stroke();
          });
        }
        x.strokeStyle = ['#dfe5ec', '#b98450', '#f6efdf'][q.s.kind];
        x.lineWidth = thick;
        line([l, m, r]);
        x.stroke();
        if (q.flash > 0.05) {
          x.strokeStyle = `rgba(255,248,220,${Math.min(1, q.flash)})`;
          x.stroke();
        }
        if (q.mark > 0.03) {
          const o = see(self.markX, y, 0);
          const z = self.S * 0.24;
          x.globalAlpha = Math.min(1, q.mark * 3);
          [
            [css([0.05, 0.06, 0.12]), 0.36],
            [css(c.sign), 0.18],
          ].forEach((s) => {
            x.strokeStyle = s[0];
            x.lineWidth = self.S * s[1];
            x.beginPath();
            x.moveTo(o.x - z, o.y - z);
            x.lineTo(o.x + z, o.y + z);
            x.moveTo(o.x + z, o.y - z);
            x.lineTo(o.x - z, o.y + z);
            x.stroke();
          });
          x.globalAlpha = 1;
        }
      }
    }
    function capo() {
      if (!self.capo) {
        return;
      }
      const k = self.capoAt();
      if (k > ex) {
        return;
      }
      x.lineCap = 'round';
      [
        [css(c.ink, 0.9), 1.15],
        [css(c.inlay), 0.85],
      ].forEach((s) => {
        x.strokeStyle = s[0];
        x.lineWidth = self.S * s[1];
        line([see(k, -wood.neck, 0.4), see(k, wood.neck, 0.4)]);
        x.stroke();
      });
    }
    // a pick, from its outline on the page and the turn that goes with it
    function paintPick(points, t, alpha) {
      const k = self.pick;
      const a = rgb(k.a);
      const b = rgb(k.b);
      x.save();
      x.globalAlpha = alpha;
      line(points, true);
      x.fillStyle = css(a);
      x.fill();
      x.save();
      x.clip();
      x.transform(t[0], t[1], t[2], t[3], t[4], t[5]);
      const f = x.createLinearGradient(-0.3, 0.5, 0.25, -0.5);
      f.addColorStop(0, css(a));
      f.addColorStop(1, css(k.mat === 1 || k.mat === 3 ? b : a.map((shade) => shade * 0.86)));
      x.fillStyle = f;
      x.fillRect(-0.7, -0.7, 1.4, 1.4);
      if (k.mat < 2) {
        BLOTS.forEach((o, j) => {
          x.fillStyle = css(k.mat ? (j % 2 ? rgb(k.c) : b) : rgb(k.c), k.mat ? 0.45 : 0.9);
          x.beginPath();
          x.ellipse(o[0], o[1], o[2], o[3] * (k.mat ? 1.4 : 1), o[4], 0, TAU);
          x.fill();
        });
      }
      x.fillStyle = 'rgba(255,255,255,.20)';
      x.beginPath();
      x.ellipse(-0.14, 0.34, 0.26, 0.1, 0.3, 0, TAU);
      x.fill();
      x.restore();
      line(points, true);
      x.strokeStyle = 'rgba(255,255,255,.45)';
      x.lineWidth = 1.2;
      x.stroke();
      x.restore();
    }
    function pick() {
      const k = pose.pick;
      if (!k) {
        return;
      }
      const spot = (a, b) =>
        self.onScreen([0, 1, 2].map((i) => k.tip[i] + (k.m[i] * a + k.m[3 + i] * (b + 0.5)) * k.L));
      const o = spot(0, 0);
      const a = spot(1, 0);
      const b = spot(0, 1);
      paintPick(
        P.map((p) => spot(p[0], p[1])),
        [a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y],
        k.alpha * (1 - (k.dark || 0) * 0.5),
      );
    }
    function hand() {
      const front = v > 0.5 ? 1 : 0;
      const kind = self.grip < 0.5 ? 'open' : self.bare > 0.5 ? 'fingers' : 'pick';
      const state = { y: self.hand.y / self.A, v: self.hand.vy, thumb: self.thumb, chuck: self.chuck };
      const pic = self.handPicture(kind, nearest(MOMENTS[kind], state), front);
      const at = self.onScreen(pose.at);
      const tip = self.onScreen(pose.tip);
      const under = self.onScreen([pose.tip[0], pose.tip[1], TOP]);
      const low = { x: at.x + under.x - tip.x, y: at.y + under.y - tip.y };
      const k = (((60 - pic.z) / (60 - pose.at[2])) * self.S) / pic.S;
      const by = multiply(pose.R, pic.back);
      const turn = Math.PI * (v - front) + (front ? 1 : -1) * Math.atan2(by[1], by[0]);
      const place = (p, alpha) => {
        x.save();
        x.globalAlpha = alpha;
        x.translate(p.x, p.y);
        x.scale(self.flip, 1);
        x.rotate(turn);
        x.scale(k, k);
        x.drawImage(pic.solid, pic.x, pic.y, pic.solid.width / pic.k, pic.solid.height / pic.k);
        x.restore();
      };
      const far = 1 + clamp(self.lift, 0, 1.1) * 1.4;
      // the shadow lies on the guitar: the higher the hand, the further away and the softer
      x.save();
      x.filter = `brightness(0) blur(${Math.round(self.S * 0.3 * far)}px)`;
      if (x.filter !== 'none') {
        place(
          { x: low.x + self.S * self.flip * 1.2 * far, y: low.y + self.S * (front ? -0.9 : 0.9) * -far },
          0.2 / Math.sqrt(far),
        );
      }
      x.restore();
      place(at, 1);
    }
    if (this.mode === 'drop' || this.mode === 'out') {
      if (pose.pick && pose.pick.under) {
        pick();
        strings();
        capo();
        hand();
      } else {
        strings();
        capo();
        hand();
        pick();
      }
    } else {
      strings();
      capo();
      hand();
    }
  },
};
