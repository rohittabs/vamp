// How the hand moves over the strings, and how the strings answer when it catches them. All of this is about numbers, nothing is drawn here.
// These are methods of the Stage: see the end of stage.js.

import { blendWood } from '../core/instruments.js';
import { beatAtStroke, lengthOf, readMark, sounds, stringsOf, strokePower } from '../core/pattern.js';
import { getHand } from './hand.js';
import { PI, clamp, ease, mix, multiply, rotation, smooth, unit } from './math.js';
import { TOP } from './places.js';
import { STILL } from './pose.js';

const MISS = 0;

export const STRUM = 1;

const CHUCK = 2;

const REST = 3;

// The hand goes through the strings faster than it turns around. How much faster depends on the stroke: a strum snaps, an accent snaps more, and a brush takes its time.
// The ear likes a strum a little closer together than the eye does: tight says by how much. The two are never further apart than you can notice.
const SNAP = { strum: 1.7, accent: 2.6 };

const TIGHT = { strum: 0.65, accent: 0.55 };

// A brush, from 1 (hardly any) over 50 (the hand goes at one speed) to 100 (it lingers on the strings, for three quarters of the stroke).
function snapOf(m) {
  const b = m.brush / 50;
  return !b ? (m.accent ? SNAP.accent : SNAP.strum) : b < 1 ? mix(SNAP.strum, 0, b) : mix(0, -2.6, b - 1);
}

function tightOf(m) {
  return !m.brush ? (m.accent ? TIGHT.accent : TIGHT.strum) : mix(TIGHT.strum, 1, Math.min(1, m.brush / 50));
}

// From the middle of the strings outward: how far the hand has come, s being how far it would have come without any snap. Below zero it is slowest in the middle.
function squash(s, snap) {
  return Math.abs(snap) < 0.02
    ? s
    : snap > 0
      ? Math.tanh(snap * s) / Math.tanh(snap)
      : Math.atanh(s * Math.tanh(-snap)) / -snap;
}

function unsquash(y, snap) {
  return Math.abs(snap) < 0.02
    ? y
    : snap > 0
      ? Math.atanh(y * Math.tanh(snap)) / snap
      : Math.tanh(y * -snap) / Math.tanh(-snap);
}

// From one stroke to the next is half a swing. Two strokes the same way need a whole one. How fast it goes is up to the pattern: see strokesAtBeat.
function phase(u, same) {
  return (same ? 2 : 1) * PI * u;
}

function unphase(p, same) {
  return p / (same ? 2 : 1) / PI;
}

// When the hand has left the last string behind, in strokes from the count. edge: where that string is, as a share of the way.
function clearOf(snap, edge) {
  return unphase(Math.asin(clamp(unsquash(edge, snap), 0, 1)));
}

// A few strings lie to one side, so the hand would come to them too early or too late. Around the count it waits or hurries as much as that,
// and then it is the middle of those strings that falls on the count. at: from half a stroke before the count to half a stroke after it.
function hurry(at, lean) {
  return at + lean * (1 - smooth(0, 0.5, Math.abs(at)));
}

function unhurry(to, lean) {
  let from = -0.5;
  let step = 0.5;
  for (let i = 0; lean && i < 16; i++) {
    from += hurry(from + step, lean) < to ? step : 0;
    step /= 2;
  }
  return lean ? from : to;
}

// The path of a chuck, from one end (-1) to the other (1): down onto the strings on the count, a moment's rest there, and on.
function slap(t) {
  return t < 0
    ? -1 + 1.16 * (1 - Math.cos((PI / 2) * (t + 1)))
    : t < 0.42
      ? 0.16 + 0.05 * Math.sin((PI * t) / 0.42)
      : 0.16 + 0.84 * ease((t - 0.42) / 0.58);
}

// How far the hand is off the strings at y: all the way for a ghost, and out of reach of the strings that a strum leaves alone. It begins to rise before the last string that it plays, so it never hops.
function off(q, y) {
  const a = Math.max(q.lo - y, y - q.hi);
  return q.kind === MISS ? 1 : q.part ? 0.85 * smooth(-0.8, 2.2, a) : 0.62 * smooth(-1.6, 3.6, a);
}

// A loud stroke swings further out on both sides than a soft one. The strings are nearer than FAR, as a share of the way, so they sound when they should.
const FAR = 0.68;

function reachOf(kind, power) {
  return kind === STRUM ? clamp((power - 0.7) * 0.6, -0.16, 0.24) : kind === CHUCK ? -0.1 : 0;
}

export const motion = {
  /* ---------- how the hand moves ---------- */
  stepOf(k) {
    const n = this.steps.length;
    return ((k % n) + n) % n;
  },

  kind(k) {
    return k < 0 && this.lead ? MISS : this.steps[this.stepOf(k)];
  },

  up(k) {
    return this.dirs[this.stepOf(k)];
  }, // 0 down, 1 up

  // All about stroke k. hits: the strings it plays, in that order. The bass or the treble strings depend on the chord, and so on the bar. lo, hi: outside of these the hand is off the strings.
  // An up strum only brushes the thin strings, then the hand leaves. A brush takes its time for all of them. clear: so long after the count, and before it, the hand has nothing to do with the strings.
  // quiet: a rest. The hand comes down on the strings as it does for a chuck, only softly, and they are silent. If they are silent already, it swings past them like a ghost.
  // short: a staccato. So long after the count the strings stop, if there is time for that: see endOf.
  stroke(k) {
    const l = this.song;
    const i = this.stepOf(k);
    const quiet = this.kind(k) === REST;
    const kind = !quiet ? this.kind(k) : this.ringsBefore(i) ? CHUCK : MISS;
    const bar = l && l.length ? this.barOf(k) % l.length : 0;
    const key = `${quiet ? REST : kind}:${i}:${bar}`;
    if (this.known !== l) {
      this.known = l;
      this.cross = {};
    }
    if (this.cross[key]) {
      return this.cross[key];
    }
    const m = readMark(this.p.marks[i]);
    const strings = this.inst.strings;
    const all = strings.length;
    const up = this.dirs[i];
    const strum = kind === STRUM;
    let hits = [];

    if (strum) {
      hits = up && !m.part && !m.brush ? this.inst.up : stringsOf(all, l && l[bar], m.part);
    }
    if (up && (m.part || m.brush)) {
      hits.reverse();
    }
    const y = hits.map((j) => strings[j].y);
    const palm = kind === MISS ? this.between(i) : strum && m.palm;
    return (this.cross[key] = {
      kind,
      quiet,
      short: strum ? lengthOf(m) : 0,
      up,
      hits,
      part: m.part,
      palm: palm ? 1 : 0,
      press: (palm || 50) / 100,
      brush: strum ? m.brush : 0,
      snap: strum ? snapOf(m) : SNAP.strum,
      tight: strum ? tightOf(m) : TIGHT.strum,
      clear: kind === CHUCK ? 0.3 : clearOf(strum ? snapOf(m) : SNAP.strum, this.inst.edge / this.A),
      power: strokePower(this.p, i),
      reach: reachOf(kind, strokePower(this.p, i)),
      lo: hits.indexOf(0) < 0 && hits.length ? Math.min.apply(null, y) : -99,
      hi: hits.indexOf(all - 1) < 0 && hits.length ? Math.max.apply(null, y) : 99,
    });
  },

  // Does anything still ring when stroke i comes? After a strum, until something stops it.
  ringsBefore(i) {
    for (let j = 1; j < this.steps.length; j++) {
      const k = this.stepOf(i - j);
      if (this.steps[k]) {
        return this.steps[k] === STRUM && !readMark(this.p.marks[k]).staccato;
      }
    }
    return false;
  },

  // A ghost between two palm mutes: the heel of the hand stays where it is. How hard it presses, or 0.
  between(i) {
    const n = this.steps.length;
    const near = (by) => {
      for (let j = 1; j < n; j++) {
        const k = this.stepOf(i + j * by);
        if (sounds(this.steps[k])) {
          return this.steps[k] === STRUM ? readMark(this.p.marks[k]).palm : 0;
        }
      }
      return 0;
    };
    const a = near(-1);
    const b = near(1);
    return a && b ? (a + b) / 2 : 0;
  },

  // From here on the hand follows the beat. It gets there smoothly from wherever it is, in so many seconds.
  swing(seconds) {
    this.mode = 'swing';
    this.stays = false;
    this.prev = null;
    this.landed = null;
    this.stilled = null;
    this.join = this.calm ? 0 : 1;
    this.joins = seconds || 0.16;
  },

  // Stop, right there: hand, foot and strings. Nothing moves again until somebody presses play or takes the hand.
  stay() {
    this.mode = 'rest';
    this.stays = true;
    this.target = null;
    this.str.forEach((s) => {
      s.a = Math.min(s.a, 0.012);
      s.hook = 0;
    });
  },

  // Waiting above the strings, or wherever target says.
  wait(target) {
    this.mode = 'rest';
    this.stays = false;
    this.target = target || null;
  },

  // Another chord: the strings that belong to the old one stop.
  change(from, to) {
    this.str.forEach((q, i) => {
      if (from && from[i] !== null && from[i] !== to[i]) {
        q.a = Math.min(q.a, 0.03);
      }
    });
  },

  // Everything about the hand at place e in the pattern: x (+ to the bridge), y (+ to the floor), v (speed), and from 0 to 1: lift, ghost, chuck, palm, press and thumb (1 on the way up).
  at(e) {
    const A = this.A;
    const count = Math.round(e);
    e = count + hurry(e - count, this.lean(count));
    const k = Math.floor(e);
    const u = e - k;
    const a = this.stroke(k);
    const b = this.stroke(k + 1);
    const same = a.up === b.up;
    const s0 = a.up ? -1 : 1;
    const s1 = b.up ? -1 : 1;
    const p = phase(u, same);
    let y;
    let v = Math.cos(p) * s0;
    const half = same ? PI * 1.5 : PI / 2;
    v *= 0.45 + 0.55 * Math.abs(v);
    if (p < PI / 2) {
      y = a.kind === CHUCK ? s0 * slap(p / (PI / 2)) : squash(Math.sin(p), a.snap) * s0;
    } else if (p > half) {
      const t = (p - (same ? 2 * PI : PI)) / (PI / 2);
      y = b.kind === CHUCK ? s1 * slap(t) : squash(Math.sin((t * PI) / 2), b.snap) * s1;
    } else {
      y = squash(Math.sin(p), SNAP.strum) * s0;
    }
    y *= A * (1 + mix(a.reach, b.reach, smooth(0.3, 0.95, u)) * smooth(FAR, 1, Math.abs(y)));
    const turn = smooth(Math.max(0.2, a.clear), 1 - Math.max(0.2, b.clear), u);
    let lift = mix(off(a, y), off(b, y), turn);
    const palm = mix(a.palm, b.palm, smooth(0.26, 0.74, u));
    if (same) {
      lift = Math.max(lift, smooth(a.clear / 2, 0.4, u) * (1 - smooth(0.6, 1 - b.clear / 2, u)) * 0.8);
    }
    const gone = a.kind === CHUCK ? smooth(0.2, 0.68, u * (same ? 2 : 1)) : 1;
    const comes = b.kind === CHUCK ? smooth(0.46, 0.94, same ? 2 * u - 1 : u) : 0;
    return {
      x: 0,
      y,
      v,
      lift,
      ghost: mix(+(a.kind === MISS), +(b.kind === MISS), turn),
      chuck: 1 - gone * (1 - comes),
      palm,
      press: mix(a.palm || a.kind === CHUCK ? a.press : b.press, b.palm || b.kind === CHUCK ? b.press : a.press, turn),
      thumb: mix(a.up, b.up, smooth(a.clear, 1 - b.clear, u)),
    };
  },

  // When each string sounds in stroke k, in strokes from the count.
  crossings(k) {
    const q = this.stroke(k);
    if (q.times) {
      return q.times;
    }
    const A = this.A;
    const strings = this.inst.strings;
    const before = this.up(k - 1) === q.up;
    const after = this.up(k + 1) === q.up;
    const list = q.hits.map((i) => {
      const y = strings[i].y * (q.up ? -1 : 1) + strings[i].rel * 0.8;
      const p = Math.asin(clamp(unsquash(clamp(y / A, -0.99, 0.99), q.snap), -1, 1));
      return p >= 0 ? unphase(p, after) : unphase((before ? 2 * PI : PI) + p, before) - 1;
    });
    q.lean = q.part && list.length ? list.reduce((a, b) => a + b) / list.length : 0;
    return (q.times = list.map((at, n) => ({ string: q.hits[n], at: q.tight * unhurry(at, q.lean), n })));
  },

  // When the staccato of stroke k ends, in strokes from the count. As early as it is written, but not before every string has been heard, and not
  // after the next stroke has come to the strings. least: nobody is quicker than that. 0: no staccato.
  endOf(k, least = 0) {
    const { short } = this.stroke(k);
    const last = short ? this.crossings(k).slice(-1)[0] : null;
    const next = this.crossings(k + 1)[0];
    return last ? Math.min(Math.max(short, least, last.at + 0.12), 0.94 + (next ? next.at : 0)) : 0;
  },

  // How long after the count the swing brings the hand to the middle of the strings of stroke k, in strokes. Less than nothing: before the count.
  lean(k) {
    this.crossings(k);
    return this.stroke(k).lean;
  },

  // Slipping out of the fingers and into the guitar, along your line of sight, so that it goes down in the middle of the hole.
  falling(t) {
    const from = this.from;
    const c = this.cam;
    const q = ease(t);
    const L = getHand().pick.size;
    const deep = mix(0, 13, Math.pow(t, 1.8));
    const hop = Math.sin(Math.min(1, t * 2.4) * PI) * 1.5;
    const m = multiply(rotation(unit([0.5, 0.35, 0.8]), q * 4.9), from.m);
    const mid = [0, 1, 2].map((i) => mix(from.mid[i], [0.3, 0.2, TOP][i] - c.e[i] * deep, q) + (i === 2 ? hop : 0));
    const s = L * mix(1, 0.62, t);
    return {
      m,
      tip: [0, 1, 2].map((i) => mid[i] - m[3 + i] * s * 0.5),
      L: s,
      bend: 0,
      dark: smooth(0.45, 1, t) * 0.92,
      alpha: 1 - smooth(0.88, 1, t),
      under: mid[2] < 0.2 && t > 0.3,
    };
  },

  ringString(i, power, x) {
    const q = this.str[i];
    q.a = Math.max(q.a, q.s.rel * 0.46 * power);
    q.flash = Math.max(q.flash, 0.9 * power);
    q.d = 0;
    q.hook = 0;
    if (x !== undefined) {
      q.x = x;
    }
  },

  // All strings stop: at a rest, or at the end of a staccato.
  still() {
    this.str.forEach((q) => {
      q.a = Math.min(q.a, 0.05);
      q.d = 0;
      q.hook = 0;
    });
  },

  // The hand lands on the strings: they stop, and each one gets its cross.
  mute(x) {
    this.markX = x === undefined ? this.inst.cross : x;
    this.still();
    this.str.forEach((q) => {
      q.mark = 1;
      q.flash = Math.max(q.flash, 0.18);
    });
  },

  drop() {
    const p = this.now.pick;
    this.stays = false;
    this.from = { m: p.m, mid: [0, 1, 2].map((i) => p.tip[i] + p.m[3 + i] * p.L * 0.5) };
    this.fall = 0;
    this.mode = 'drop';
  },

  shakeOut() {
    const A = this.A;
    this.fall = 1;
    this.mode = 'out';
    this.jolt = 1;
    this.hand.x = 0;
    this.hand.y = -A * 0.98;
    const p = this.pose({ ...STILL, y: -A * 0.98, lift: 0.5 }).pick;
    this.from = { m: p.m, mid: [0, 1, 2].map((i) => p.tip[i] + p.m[3 + i] * p.L * 0.5) };
    this.str.forEach((q) => {
      q.a = Math.max(q.a, 0.05);
    });
  },

  // Move everything on by dt seconds. e: where we are in the pattern, in strokes.
  advance(dt, e) {
    const A = this.A;
    const all = this.str.length;

    let q;
    let y;
    let v;
    let lift;
    let x = 0;
    let k;
    let c = 0;
    let m = 0;
    let press = this.press;
    let thumb = this.thumb;
    const near = (rate) => 1 - Math.exp(-dt * rate);
    this.time += dt;
    this.night += (this.nightTo - this.night) * near(6);
    this.grey += (this.greyTo - this.grey) * near(6);
    if (Math.abs(this.greyTo - this.grey) < 0.004) {
      this.grey = this.greyTo;
    }
    this.jolt = this.calm ? 0 : this.jolt * Math.exp(-dt * 5.5);
    if (this.view !== this.viewTo) {
      const go = this.calm ? 1 : dt / 0.95;
      this.view =
        this.viewTo > this.view ? Math.min(this.viewTo, this.view + go) : Math.max(this.viewTo, this.view - go);
    }
    if (this.turn < 1) {
      // from one instrument to the other
      this.turn = this.calm ? 1 : Math.min(1, this.turn + dt / 0.6);
      const was0 = this.old;
      const w1 = this.inst;
      const how = ease(this.turn);
      this.wood = this.turn < 1 ? blendWood(was0.wood, w1.wood, how) : w1.wood;
      this.zoom = mix(was0.zoom, w1.zoom, how);
      this.floor = w1.feet.map((f, j) => ({
        x: mix(was0.feet[j].x, f.x, how),
        y: mix(was0.feet[j].y, f.y, how),
        turn: f.turn,
        side: f.side,
      }));
    }
    if (this.gliding()) {
      this.glide(near(9));
    }
    if (this.bare !== this.bareTo) {
      const by = this.calm ? 1 : dt / 0.45;
      this.bare = this.bareTo > this.bare ? Math.min(1, this.bare + by) : Math.max(0, this.bare - by);
    }
    // to the bridge and back again: once for a pattern, not for every stroke
    const bridge = this.palms && !/drag|drop|gone|out/.test(this.mode) ? 1 : 0;
    if (this.home !== bridge && !this.stays) {
      const go1 = this.calm ? 1 : dt / 0.5;
      this.home = bridge > this.home ? Math.min(1, this.home + go1) : Math.max(0, this.home - go1);
    }
    const f = near(7);
    for (k in this.to) {
      for (let i = 0; i < 3; i++) {
        this.col[k][i] += (this.to[k][i] - this.col[k][i]) * f;
      }
    }
    if (this.spin < 1) {
      this.spin = Math.min(1, this.spin + dt / 0.55);
      if (this.next && this.spin > 0.42) {
        this.level = this.next;
        this.pick = this.next.pick;
        this.next = null;
        this.imprint();
        this.shoe();
      }
    }
    this.aim();
    this.stand(this.feet === undefined || this.calm ? undefined : near(9));

    if (this.mode === 'swing') {
      this.e = e;
      q = this.at(e);
      x = q.x;
      y = q.y;
      v = q.v;
      lift = q.lift;
      c = q.chuck;
      m = q.palm;
      press = q.press;
      thumb = q.thumb;
      this.ghost = q.ghost;
      if (this.join > 0) {
        k = ease(this.join);
        this.join = Math.max(0, this.join - dt / this.joins);
        x = mix(x, this.hand.x, k);
        y = mix(y, this.hand.y, k);
        lift = mix(lift, this.lift, k);
        v = mix(v, this.hand.vy, k);
        c = mix(c, this.chuck, k);
        m = mix(m, this.palm, k);
        press = mix(press, this.press, k);
        thumb = mix(thumb, this.thumb, k);
        this.prev = null;
      }
      this.hand.x = x;
      this.hand.y = y;
      this.hand.vy = v;
      this.lift = lift;
      k = Math.round(e);
      if (k !== this.lastStep) {
        this.lastStep = k;
        if (this.onStep) {
          this.onStep(this.stepOf(k), k);
        }
      }
      // your foot comes down on every beat
      const b = this.linear === undefined ? beatAtStroke(this.p, e, this.p.swing) : this.linear;
      const u = b - Math.floor(b);
      this.tap = u < 0.12 ? 1 - ease(u / 0.12) : u > 0.42 ? ease((u - 0.42) / 0.5) : 0;
    } else if (this.mode === 'drop' || this.mode === 'out') {
      this.fall += dt / (this.mode === 'drop' ? 0.62 : -0.55);
      if (this.fall >= 1 && this.mode === 'drop') {
        this.fall = 1;
        this.mode = 'gone';
        if (this.onGone) {
          this.onGone();
        }
      }
      if (this.fall <= 0 && this.mode === 'out') {
        this.fall = 0;
        this.mode = 'rest';
        this.hand.x = 0;
        this.hand.y = -A * 0.98;
        this.prev = null;
      }
      y = this.hand.y;
      v = 0;
      lift = this.lift = 1;
      this.ghost *= Math.exp(-dt * 12);
    } else if (this.mode === 'gone') {
      this.hand.y += (-A * 0.98 - this.hand.y) * near(5);
      this.hand.x += (1.4 - this.hand.x) * near(5);
      y = this.hand.y;
      x = this.hand.x;
      v = 0;
      lift = this.lift = 1.1;
    } else if (this.stays) {
      y = this.hand.y;
      v = this.hand.vy;
      x = this.hand.x;
      lift = this.lift;
      c = this.chuck;
      m = this.palm;
    } else {
      // a finger leads the hand, or it waits: it goes to its place and then it does not move at all
      const to = this.target || { x: 0, y: -A * 0.98 };
      const drag = this.mode === 'drag';
      const stiff = drag ? 34 : 13;
      const py = this.hand.y;
      this.hand.y += (to.y - this.hand.y) * near(stiff);
      this.hand.x += (to.x - this.hand.x) * near(stiff);
      if (!drag && Math.abs(to.y - this.hand.y) < 0.01 && Math.abs(to.x - this.hand.x) < 0.01) {
        this.hand.y = to.y;
        this.hand.x = to.x;
      }
      const sp = dt > 0 ? (this.hand.y - py) / dt / (A * 6) : 0;
      this.hand.vy += (clamp(sp, -1, 1) - this.hand.vy) * near(22);
      this.ghost += (this.ghostTo - this.ghost) * near(12);
      lift = Math.max(this.ghost, drag ? 0 : 0.5);
      this.lift += (lift - this.lift) * near(drag ? 80 : 18); // under your finger it lands at once, or a quick flick would miss the first strings
      y = this.hand.y;
      v = this.hand.vy;
      x = this.hand.x;
      lift = this.lift;
      c = this.chuck + ((this.clap ? 1 : 0) - this.chuck) * near(this.clap ? 45 : 18);
      m = this.palm * (1 - near(12));
      // your finger leads the hand: on the way up the thumb is in front. Waiting under the last string it is ready to go up
      const lead = drag ? (this.hand.vy < -0.05 ? 1 : this.hand.vy > 0.05 ? 0 : thumb > 0.5 ? 1 : 0) : y > 0 ? 1 : 0;
      thumb += (lead - thumb) * near(drag ? 16 : 9);
      if (Math.abs(lead - thumb) < 0.004) {
        thumb = lead;
      }
    }
    if (this.mode !== 'swing' && !this.stays) {
      this.tap *= Math.exp(-dt * 8);
    }
    const free = this.mode === 'drop' || this.mode === 'gone' || (this.mode === 'out' && this.fall > 0.25);
    this.grip += ((free ? 0 : 1) - this.grip) * near(free ? 11 : 16);
    this.chuck = c;
    this.palm = m;
    this.press = press;
    this.thumb = thumb;

    // strings: caught by the tip, pulled, let go
    const falling = this.mode === 'drop' || this.mode === 'out' || this.mode === 'gone';
    const was = this.prev === null ? y : this.prev;
    let pull = 0;
    const pose = this.pose({ x, y, v, lift, chuck: c, palm: m, press, thumb });
    const now = this.mode === 'swing' ? this.stroke(Math.round(e)) : null;
    if (falling) {
      pose.pick = this.from ? this.falling(this.fall) : null;
    }
    const muted = now && now.kind === CHUCK;
    if (muted) {
      const land = Math.round(e);
      if (e >= land && this.landed !== land) {
        this.landed = land;
        if (now.quiet) {
          this.still();
        } else {
          this.mute();
        }
      }
    } else if (this.landed !== null && this.mode === 'swing') {
      this.landed = null;
    }
    // The end of a staccato, as soon as the pick has let go of the last string.
    if (this.mode === 'swing') {
      const last = Math.floor(e);
      const ends = this.stroke(last).short && e - last >= this.endOf(last) && !this.str.some((s) => s.hook);
      if (ends && this.stilled !== last) {
        this.stilled = last;
        this.still();
      }
    }
    // While it plays, a jump over more than half of the way is no stroke. A finger can be that quick.
    const touches =
      this.mode === 'swing' ? this.ghost < 0.3 && Math.abs(y - was) < A * 1.5 : this.mode === 'drag' && lift < 0.3;
    if (!muted && touches) {
      const down = y > was;
      const back = now && down === (now.up === 1); // floating back for another one the same way
      if (!back) {
        for (let n = 0; n < all; n++) {
          // One frame of a quick strum catches several strings, in the order in which the hand comes to them.
          const i = down ? n : all - 1 - n;
          q = this.str[i];
          const sy = q.s.y;
          const give = q.s.rel;
          const rings = this.rings(i);
          if (now && now.hits.indexOf(i) < 0) {
            continue;
          } // the hand passes over this one
          if (!q.hook && (down ? was <= sy && y > sy : was >= sy && y < sy)) {
            q.hook = down ? 1 : -1;
            q.x = pose.contact;
            if (rings) {
              q.a *= 0.25;
            }
          }
          if (q.hook) {
            q.d = y - sy;
            q.x = pose.contact;
            if (q.d * q.hook < 0) {
              q.hook = 0;
              q.d = 0;
            } else if (Math.abs(q.d) >= give) {
              const dir = q.hook;
              const power = now
                ? Math.min(1.25, now.power / 0.8) * (dir > 0 ? 1 : 0.9 - 0.06 * now.hits.indexOf(i))
                : clamp(0.35 + Math.abs(this.hand.vy) * 1.1, 0.35, 1);
              if (rings) {
                this.ringString(i, power, pose.contact);
              } else {
                q.a = Math.max(q.a, 0.05);
                q.d = 0;
                q.hook = 0;
              } // a string that belongs to no finger of this chord only trembles
              if (this.onPluck) {
                this.onPluck(i, power, dir, rings);
              }
            } else {
              pull = Math.max(pull, Math.abs(q.d) / give);
            }
          }
        }
      }
      if (back) {
        for (let i = 0; i < all; i++) {
          if (this.str[i].hook) {
            this.str[i].hook = 0;
            this.str[i].d = 0;
          }
        }
      }
    } else {
      for (let i = 0; i < all; i++) {
        if (this.str[i].hook) {
          this.str[i].hook = 0;
          this.str[i].d = 0;
        }
      }
    }
    this.prev = y;
    // under the palm every string stops soon, and sooner the harder it presses, and at once under the other hand
    const dull = (1 - mix(0.76, 0.96, press) * m * clamp(1 - 2 * lift, 0, 1)) * (this.dead ? 0.055 : 1);
    for (let i = 0; i < all; i++) {
      q = this.str[i];
      q.a *= Math.exp(-dt / (q.s.tau * dull));
      q.flash *= Math.exp(-dt / 0.11);
      q.mark *= Math.exp(-dt / 0.13);
      if (!q.hook) {
        q.d *= Math.exp(-dt / 0.02);
      }
    }

    // the pick bends while it pushes, then springs back
    const aim = pull > 0 ? (v >= 0 ? 1 : -1) * this.pick.flex * (0.45 + 0.75 * pull) : 0;
    const n = Math.max(1, Math.ceil(dt / 0.002));
    const h = dt / n;
    const w = 2 * PI * (pull > 0 ? 26 : 13);
    const zeta = pull > 0 ? 0.7 : 0.2;
    for (let i = 0; i < n; i++) {
      this.bendV += ((aim - this.bend) * w * w - 2 * zeta * w * this.bendV) * h;
      this.bend += this.bendV * h;
    }
    if (pose.pick && !falling) {
      pose.pick.bend = this.bend;
    }

    if (this.numA > 0) {
      this.numA *= Math.exp(-dt / 0.42);
    }
    this.now = pose;
  },

  // Is there anything to draw that differs from the last frame? While the hand rests and the strings are quiet there is not.
  busy() {
    if (this.fresh) {
      this.fresh = false;
      return true;
    }
    if (this.mode !== 'gone' && this.mode !== 'rest') {
      return true;
    }
    if (this.mode === 'rest' && !this.stays) {
      const to = this.target || { x: 0, y: -this.A * 0.98 };
      if (
        this.hand.y !== to.y ||
        this.hand.x !== to.x ||
        Math.abs(this.hand.vy) > 0.002 ||
        Math.abs(this.ghost - this.ghostTo) > 0.004 ||
        Math.abs(this.lift - Math.max(this.ghost, 0.5)) > 0.004 ||
        this.thumb !== (this.hand.y > 0 ? 1 : 0) ||
        Math.abs(this.bend) + Math.abs(this.bendV) * 0.01 > 0.0008 ||
        this.chuck > 0.004 ||
        this.grip < 0.99
      ) {
        return true;
      }
    }
    return (
      this.spin < 1 ||
      this.turn < 1 ||
      this.bare !== this.bareTo ||
      (!this.stays && this.home !== (this.palms && this.mode === 'rest' ? 1 : 0)) ||
      this.view !== this.viewTo ||
      this.gliding() ||
      this.jolt > 0.02 ||
      (this.tap > 0.01 && !this.stays) ||
      Math.abs(this.bend) + Math.abs(this.bendV) * 0.01 > 0.0008 ||
      this.numA > 0.01 ||
      Math.abs(this.night - this.nightTo) > 0.004 ||
      this.grey !== this.greyTo ||
      (this.grip > 0.01 && this.mode === 'gone') ||
      this.tinting() ||
      this.str.some((q) => q.a > 0.005 || q.flash > 0.02 || q.mark > 0.02 || Math.abs(q.d) > 0.002)
    );
  },

  tinting() {
    for (const k in this.to) {
      for (let i = 0; i < 3; i++) {
        if (Math.abs(this.to[k][i] - this.col[k][i]) > 0.003) {
          return true;
        }
      }
    }
    return false;
  },
};
