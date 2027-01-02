// The Stage: the guitar, the strings and the hand over them. This file sets it up and knows where everything is on the page.
// How the hand and the strings move is in motion.js, how the arm is held in pose.js, and how a frame is drawn in drawing.js, or in drawing-2d.js where there is no WebGL.

import { BRAND } from '../core/brand.js';
import { INSTRUMENTS } from '../core/instruments.js';
import { makePattern, readMark } from '../core/pattern.js';
import { PRESETS, SKIN_TONES } from '../core/presets.js';
import { WINDOW, drawing } from './drawing.js';
import { drawing2d } from './drawing-2d.js';
import { getHand } from './hand.js';
import { DEG, PI, camera, clamp, ease, mix, multiply, rgb, rotation } from './math.js';
import { STRUM, motion } from './motion.js';
import { pickMesh } from './pick-mesh.js';
import { HOLE } from './places.js';
import { pose } from './pose.js';
import {
  FS_BLUR,
  FS_BODY,
  FS_FOOT,
  FS_HAND,
  FS_PICK,
  FS_PLAIN,
  FS_STRING,
  VS_BODY,
  VS_FOOT,
  VS_FULL,
  VS_HAND,
  VS_PICK,
  VS_STRING,
  program,
} from './shaders.js';
import { drawShoe } from './shoe.js';

// The skin is one small picture, shared by every stage on the page.
let skinImg = null;

function skinPicture(done) {
  if (!skinImg) {
    skinImg = new Image();
    // Otherwise the hand gets no skin where Vamp stands in a frame that has no address of its own.
    skinImg.crossOrigin = 'anonymous';
    skinImg.src = new URL('../../assets/hand-skin.jpg', import.meta.url).href;
  }
  if (skinImg.complete && skinImg.naturalWidth) {
    done(skinImg);
  } else {
    skinImg.addEventListener('load', () => {
      done(skinImg);
    });
  }
}

const GLIDES = ['cx', 'cy', 'R', 'tilt', 'under', 'aside'];

// So long drawing one picture may take, in milliseconds. Then every screen can show 60 of them a second.
const GOOD_TIME = 10;

export class Stage {
  // keep: the picture stays on the canvas, so that somebody can take a copy of it.
  constructor(canvas, { keep = false } = {}) {
    this.canvas = canvas;
    this.W = 300;
    this.H = 300;
    this.dpr = 1;
    this.thrift = 1; // less than 1: so much of the sharpness is left, see pace()
    this.slow = 0;
    this.pause = 0;
    this.times = null;
    this.capo = 0;
    this.song = null;
    this.bar = 0;
    this.setInstrument('guitar', true);
    this.setPattern(makePattern({ per: 2, beats: 4, steps: [1, 0, 1, 1, 0, 1, 1, 1] }));
    this.e = 0;
    this.mode = 'rest'; // 'swing', 'rest', 'drag', 'drop', 'gone', 'out'
    this.night = 0;
    this.nightTo = 0;
    this.grey = this.greyTo = 0;
    this.ring = true;
    this.dead = false; // the other hand lies flat on all the strings
    this.calm = false;
    this.view = this.viewTo = 0;
    this.flip = 1;
    this.tone = rgb(SKIN_TONES[2]);
    this.ground = 1; // view 0: your own eyes, 1: from the front
    this.bend = 0;
    this.bendV = 0;
    this.time = 0;
    this.spin = 1;
    this.fall = 0;
    this.jolt = 0;
    this.tap = 0;
    this.markX = 0;
    this.hand = { x: 0, y: 0, vy: 0 };
    this.ghost = 0;
    this.ghostTo = 0;
    this.lift = 0.5;
    this.join = 0;
    this.grip = 1;
    this.chuck = this.palm = this.thumb = 0;
    this.press = 0.5; // ghost: 1 while the hand passes over the strings
    this.bare = this.bareTo = 0;
    this.home = 0; // bare: 1 for a hand without a pick. home: 1 while the hand lives at the bridge, because the pattern has palm mutes
    this.prev = null;
    this.lastStep = null;
    this.onStep = null;
    this.onPluck = null;
    this.onGone = null;
    this.setLevel(PRESETS[0], true);
    this.layout(300, 300, 150, 170, 80);
    try {
      this.initGL(keep);
    } catch (err) {
      this.gl = null;
      console.warn('Vamp: drawing without WebGL.', err && err.message);
    }
    if (!this.gl) {
      this.ctx = canvas.getContext('2d');
    }
    this.imprint();
  }

  initGL(keep) {
    const gl = this.canvas.getContext('webgl', {
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      depth: true,
      preserveDrawingBuffer: keep,
    });
    if (!gl) {
      return;
    }
    this.gl = gl;
    this.canvas.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
      this.lost = true;
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.build();
      this.imprint();
      this.shoe();
      this.lost = false;
    });
    this.build();
  }

  build() {
    const gl = this.gl;
    const hand = getHand();
    const buffer = (kind, data) => {
      const b = gl.createBuffer();
      gl.bindBuffer(kind, b);
      gl.bufferData(kind, data, gl.STATIC_DRAW);
      return b;
    };
    this.pBody = program(gl, VS_BODY, FS_BODY);
    this.pStr = program(gl, VS_STRING, FS_STRING);
    this.pPick = program(gl, VS_PICK, FS_PICK);
    this.pHand = program(gl, VS_HAND, FS_HAND);
    this.pHandShade = program(gl, VS_HAND, FS_PLAIN);
    this.pPickShade = program(gl, VS_PICK, FS_PLAIN);
    this.pBlur = program(gl, VS_FULL, FS_BLUR);
    this.pFoot = program(gl, VS_FOOT, FS_FOOT);
    this.quad = buffer(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]));
    const m = pickMesh();
    this.vb = buffer(gl.ARRAY_BUFFER, m.v);
    this.ib = buffer(gl.ELEMENT_ARRAY_BUFFER, m.i);
    this.corners = m.i.length;
    this.hb = gl.createBuffer();
    this.bent = null;
    this.hc = buffer(gl.ARRAY_BUFFER, hand.common);
    this.hi = buffer(gl.ELEMENT_ARRAY_BUFFER, hand.tri);
    this.handCorners = hand.tri.length;
    this.mark = gl.createTexture();
    this.num = gl.createTexture();
    this.numIs = null;
    this.foot = null;
    this.skin = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, this.skin);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([128, 128, 128, 255]));
    this.params();
    skinPicture((img) => {
      if (!this.gl || this.lost) {
        return;
      }
      gl.bindTexture(gl.TEXTURE_2D, this.skin);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      this.params();
      this.fresh = true;
    });
    // two small pictures for the soft shadow
    this.soft = [0, 1].map(() => {
      const t = gl.createTexture();
      const f = gl.createFramebuffer();
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, WINDOW.px, WINDOW.px, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      this.params();
      gl.bindFramebuffer(gl.FRAMEBUFFER, f);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      return { t, f };
    });
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  params() {
    const gl = this.gl;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  picture(t, canvas) {
    const gl = this.gl;
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, canvas);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    this.params();
  }

  // The name and the thickness, printed on the pick the way real ones are.
  imprint() {
    const B = BRAND;
    const c = document.createElement('canvas');
    c.width = c.height = 512;
    const x = c.getContext('2d');
    if (!x || !window.Path2D) {
      this.markOn = 0;
      return;
    }
    x.fillStyle = '#fff';
    x.textAlign = 'center';
    const wide = 214;
    const k = wide / B.vb[2];
    x.save();
    x.translate(256 - wide / 2, 212);
    x.scale(k, k);
    x.translate(-B.vb[0], 0);
    x.fill(new Path2D(B.amp));
    x.translate(B.at[0], B.at[1]);
    x.scale(B.at[2], B.at[2]);
    x.fill(new Path2D(B.vee));
    x.restore();
    const t = this.level.gauge || '';
    let w = 0;

    for (let i = 0; i < t.length; i++) {
      w += B.digits[t[i]][1];
    }
    const s = 0.052;
    x.save();
    x.translate(256 - (w * s) / 2, 282);
    x.scale(s, s);
    for (let i = 0; i < t.length; i++) {
      x.fill(new Path2D(B.digits[t[i]][0]));
      x.translate(B.digits[t[i]][1], 0);
    }
    x.restore();
    this.markCanvas = c;
    this.markOn = 1;
    if (this.gl) {
      this.picture(this.mark, c);
    }
  }

  // What you count, deep inside the guitar: 1, +, e, a, T, L, o. bright: 0 to 1.
  count(n, bright) {
    n = String(n);
    this.numA = bright;
    if (n === this.numIs) {
      return;
    }
    this.numIs = n;
    const B = BRAND;
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const x = c.getContext('2d');
    if (!x || !window.Path2D) {
      return;
    }
    const g = B.digits[n];
    if (!g) {
      return;
    }
    const low = /[eao]/.test(n);
    const k = low ? 0.36 : 0.316;
    x.fillStyle = '#fff';
    x.translate(128 - (g[1] * k) / 2, low ? 222 : 226);
    x.scale(k, k);
    x.fill(new Path2D(g[0]));
    this.numCanvas = c;
    if (this.gl) {
      this.picture(this.num, c);
    }
  }

  // Your shoe, from above, in the colours of the moment.
  shoe() {
    const c = document.createElement('canvas');
    c.width = 200;
    c.height = 480;
    const x = c.getContext('2d');
    if (!x) {
      return;
    }
    drawShoe(x, this.level.theme);
    this.shoeCanvas = c;
    if (!this.gl) {
      return;
    }
    if (!this.foot) {
      this.foot = this.gl.createTexture();
    }
    this.picture(this.foot, c);
  }

  // A new level brings a new pick and new colours. The pick turns over once and shows its new side.
  setLevel(level, now) {
    const t = level.theme;
    const c = (this.to = {
      body: rgb(t.body),
      hole: rgb(t.hole),
      ink: rgb(t.ink),
      inlay: rgb(t.inlay),
      line: rgb(t.line),
    });
    if (now || !this.col) {
      this.col = {};
      for (const k in c) {
        this.col[k] = c[k].slice();
      }
      this.level = level;
      this.pick = level.pick;
      this.spin = 1;
      this.next = null;
      if (this.canvas && (this.gl || this.ctx)) {
        this.imprint();
        this.shoe();
      }
    } else {
      this.next = level;
      this.spin = 0;
    }
  }

  // Around the hole every stroke has a part of the ring, from halfway to the one before to halfway to the next. At a rest it is empty.
  // edges: where they begin, and where the last one ends.
  setPattern(p) {
    const t = p.flat.t;
    const n = p.steps.length;
    const at = p.steps.map((k, i) => (i ? t[i - 1] + t[i] : t[n - 1] - p.beats) / 2 / p.beats);
    const out = [];
    this.p = p;
    this.steps = p.steps;
    this.dirs = p.dirs;
    this.cross = {};
    for (let i = 0; i < 48; i++) {
      out.push(i < n ? at[i] : 9, i >= n ? 0 : p.steps[i] === 3 ? -1 : p.steps[i]);
    }
    this.parts = out;
    this.edges = at.concat(1 + at[0]);
    this.palms = p.steps.some((k, i) => k === STRUM && readMark(p.marks[i]).palm);
  }

  // A guitar shrinks into a ukulele, and a ukulele grows into a guitar. The strings change at once, so that sound and picture stay together.
  setInstrument(id, now) {
    const to = INSTRUMENTS[id] || INSTRUMENTS.guitar;
    const from = this.inst;
    if (to === from) {
      return;
    }
    this.inst = to;
    this.A = to.reach;
    this.cross = {};
    this.prev = null;
    this.landed = null;
    this.stilled = null;
    this.str = to.strings.map((s) => ({ s, d: 0, x: 0, a: 0, flash: 0, hook: 0, mark: 0 }));
    if (now || !from || this.calm) {
      this.turn = 1;
      this.wood = to.wood;
      this.zoom = to.zoom;
      this.floor = to.feet;
    } else {
      this.turn = 0;
      this.old = { wood: this.wood, zoom: this.zoom, feet: this.floor };
    }
  }

  // The notes of the chord under stroke k, and which strings ring at this moment: a chord can leave some of them out. A hand that lies flat on
  // the strings leaves none out.
  barOf(k) {
    return this.lead ? Math.max(0, Math.floor(k / this.steps.length)) : 0;
  }

  rings(i) {
    const l = this.song;
    return (
      this.dead ||
      !l ||
      !l.length ||
      l[(this.mode === 'swing' ? this.barOf(Math.round(this.e)) : this.bar) % l.length][i] !== null
    );
  }

  // cx, cy: middle of the sound hole. R: its radius. front: { cx, cy, R, tilt } for when it is seen from the front, tilt says how far from above. All in CSS pixels.
  // On a page that stays the same size, a new place is not jumped to: the guitar glides there.
  layout(w, h, cx, cy, R, dpr, front) {
    const a = { cx, cy, R, tilt: 50, under: 0, aside: 0 };
    const b = { ...a, tilt: 20, under: 2.4, aside: this.inst.aside, ...front };
    const stay = this.at0 && this.W === w && this.H === h && this.now && !this.calm;
    this.to0 = a;
    this.to1 = b;
    if (!stay) {
      this.at0 = { ...a };
      this.at1 = { ...b };
    }
    this.W = w;
    this.H = h;
    this.askDpr = dpr;
    let d = Math.min(dpr || window.devicePixelRatio || 1, 2.5);
    while (w * h * d * d > 4.2e6 && d > 1) {
      d *= 0.9;
    }
    this.dpr = d = Math.max(0.75, d * this.thrift);
    const pw = Math.max(2, Math.round(w * d));
    const ph = Math.max(2, Math.round(h * d));
    if (this.canvas.width !== pw || this.canvas.height !== ph) {
      this.canvas.width = pw;
      this.canvas.height = ph;
    }
    this.aim();
  }

  gliding() {
    const a = this.at0;
    const b = this.to0;
    const c = this.at1;
    const d = this.to1;
    return GLIDES.some((k) => a[k] !== b[k] || c[k] !== d[k]);
  }

  glide(f) {
    [
      [this.at0, this.to0],
      [this.at1, this.to1],
    ].forEach((p) => {
      GLIDES.forEach((k) => {
        const d = p[1][k] - p[0][k];
        p[0][k] = Math.abs(d) < 0.2 ? p[1][k] : p[0][k] + d * f;
      });
    });
  }

  // Where the eye is. From your own eyes to the front is a slow half turn of the guitar.
  aim() {
    const v = ease(this.view);
    const a = this.at0;
    const b = this.at1;
    this.cx = mix(a.cx, b.cx, v);
    this.cy = mix(a.cy, b.cy, v);
    this.R = mix(a.R, b.R, v);
    this.S = (this.R / HOLE) * this.zoom;
    this.ox = this.cx - this.W / 2;
    this.oy = this.H / 2 - this.cy;
    const tilt = mix(a.tilt, b.tilt, v) * DEG;
    let roll = PI * v;
    const j = this.jolt;
    const e = [0, -Math.sin(tilt), Math.cos(tilt)];
    const u0 = [0, Math.cos(tilt), Math.sin(tilt)];
    roll += j * 0.05 * Math.sin(this.time * 62);
    const u = [-Math.sin(roll), u0[1] * Math.cos(roll), u0[2] * Math.cos(roll)];
    this.cam = camera(
      e,
      u,
      [j * 0.5 * Math.sin(this.time * 71), j * 0.4 * Math.sin(this.time * 53), 0],
      60,
      this.S,
      this.W,
      this.H,
      this.ox,
      this.oy,
      this.flip,
    );
    return this.cam;
  }

  // A place on the screen, measured from the middle of the hole, as a place over the strings.
  over(X, Y, z) {
    const c = this.cam;

    const d = [];

    X *= c.flip;
    for (let i = 0; i < 3; i++) {
      d.push(-c.e[i] * c.D + (c.r[i] * X) / c.S + (c.u[i] * Y) / c.S);
    }
    const t = ((z || 0) - c.eye[2]) / d[2];
    return { x: c.eye[0] + d[0] * t, y: c.eye[1] + d[1] * t };
  }

  // And back: where a point of the scene is on the page.
  onScreen(p) {
    const m = this.cam.m;
    const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
    return {
      x: (((m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w + 1) * this.W) / 2,
      y: ((1 - (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w) * this.H) / 2,
    };
  }

  // With a pick or without one.
  fingers(on) {
    this.bareTo = on ? 1 : 0;
    if (this.calm) {
      this.bare = this.bareTo;
    }
    this.fresh = true;
  }

  // No gliding: everything is there already.
  settle() {
    this.night = this.nightTo;
    this.view = this.viewTo;
    this.grey = this.greyTo;
    this.bare = this.bareTo;
    this.turn = 1;
    this.wood = this.inst.wood;
    this.zoom = this.inst.zoom;
    this.floor = this.inst.feet;
    this.setLevel(this.next || this.level, true);
    this.fresh = true;
  }

  // Where drawing takes too long, fewer pixels are better than fewer pictures. But pictures can also come slowly for another reason: an
  // iPhone that saves its battery shows only 30 of them a second, whatever there is to draw. So five are timed before anything changes.
  // When there is time again, the pixels come back.
  pace(dt) {
    if (dt <= 0 || dt > 1) {
      return;
    }
    this.slow = this.slow * 0.96 + (dt > 0.024 ? 0.04 : 0);
    this.pause -= 1;
    if (this.times && this.times.length === 5) {
      const best = clamp(this.thrift * Math.sqrt(GOOD_TIME / Math.min(...this.times)), 0.4, 1);
      const change = best / this.thrift;
      this.times = null;
      this.slow = 0;
      this.pause = 300;
      if (change < 0.9 || change > 1.25) {
        this.pause = 0;
        this.thrift = best;
        this.layout(this.W, this.H, this.to0.cx, this.to0.cy, this.to0.R, this.askDpr, this.to1);
      }
    } else if (!this.times && this.pause <= 0 && (this.slow > 0.6 || this.thrift < 1)) {
      this.times = [];
    }
  }

  // Draws one picture, and times it when pace() wants to know. Reading a point of it waits until the graphics card has finished. In 2D
  // that would make everything after it slower, so there it counts as a little too long.
  show() {
    const { gl } = this;
    const began = performance.now();
    this.draw();
    if (this.times && gl) {
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    if (this.times) {
      this.times.push(gl ? performance.now() - began : 1.6 * GOOD_TIME);
    }
  }

  // The pick alone, looking at you, on nothing: tools/pictures.mjs makes the small pictures of all picks with it.
  portrait(w, h, dpr) {
    this.layout(w, h, w / 2, h / 2, 10, dpr);
    this.night = 0;
    const L = 4.2;
    const cam = camera([0, 0, 1], [0, 1, 0], [0, 0, 0], 40, (h * 0.9) / L, w, h, 0, 0, 1);
    const m = multiply(rotation([0, 0, 1], -0.1), multiply(rotation([1, 0, 0], 0.1), rotation([0, 1, 0], -0.22)));
    const k = { m, tip: [-m[3] * L * 0.5, -m[4] * L * 0.5, -m[5] * L * 0.5], L, bend: 0, dark: 0, alpha: 1 };
    const gl = this.gl;
    if (!gl) {
      this.solo = k;
      this.draw2d();
      this.solo = null;
      return;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const on = this.markOn;
    this.markOn = 0;
    this.drawPick(k, 1, cam);
    this.markOn = on;
  }
}

Object.assign(Stage.prototype, motion, pose, drawing, drawing2d);
