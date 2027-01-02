// Joins the stage, the sound and the clock, and runs the frames. There is one engine for the whole page: the screens take turns in using it.

import { Player } from './audio/player.js';
import { Sound } from './audio/sound.js';
import { readChords } from './core/chords.js';
import { countOf, samePattern } from './core/pattern.js';
import { PRESETS, SKIN_TONES } from './core/presets.js';
import { notesOf } from './core/shapes.js';
import { clamp, rgb } from './stage/math.js';
import { Stage } from './stage/stage.js';

// How far to each side of the strings the hand goes when it waits there, as a part of its reach.
const EDGE = 0.98;

export class Engine {
  constructor(canvas) {
    this.canvas = canvas;
    this.screen = { place: () => ({ w: 0, h: 0 }) };
    this.seen = true;
    this.caught = 0;
    this.run = 0;
    this.free = 0;
    this.inst = 'guitar';
    this.chordList = readChords('G');
    this.capoAt = 0;
    this.bare = this.front = this.left = false;

    this.sound = new Sound();
    const s = (this.stage = new Stage(canvas));
    this.player = new Player(s, this.sound);
    this.still = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
    s.calm = this.still.matches;
    s.onStep = (i, k) => this.stepped(i, k);
    s.onPluck = (i, power, dir, rings) => this.plucked(i, power, dir, rings);
    s.onGone = () => this.fellIn();
    this.sound.tune(this.inst);
    this.level(PRESETS[0]);
  }

  // Everything at once, for a screen that opens. level: one of PRESETS, or a pattern of your own; pattern and bpm: how it was
  // left the last time; inst: 'guitar' or 'ukulele'; chords: a list, one for each bar; capo; bare: no pick, the fingers strum;
  // hear: see sounds(); click: the metronome; dark: lights off; mono: black and white; front: seen from the front; left: a left-handed player; tone: the skin.
  set(o) {
    this.fingers(!!o.bare);
    this.plain(!!o.mono);
    this.sounds(o.hear || 'ring');
    this.click(o.click !== false);
    this.view(!!o.front);
    this.dark(!!o.dark);
    this.hand(!!o.left, o.tone || SKIN_TONES[2]);
    this.instrument(o.inst || 'guitar');
    this.chords(o.chords || readChords('G'), o.capo || 0, true);
    this.level(o.level, o.pattern, o.bpm);
    // Nobody has seen anything yet, so nothing has to glide there.
    if (this.last === undefined) {
      this.stage.settle();
    }
  }

  /* ---------- the screen that is open ---------- */

  // place() says how big the page is and where the guitar goes: { w, h, cx, cy, R, front, roof }, see Stage.layout.
  // watch: the parts of the page whose size matters for that.
  // step(i, bar): the hand is at stroke i, and the bars are counted from the start. say(text), playing(yes or no).
  // lesson(name): only the first lesson has this. It hears what the hand does, and the strings wait until it says so.
  show(screen) {
    this.screen = screen;
    this.stage.ring = screen.lesson ? 0.6 : true;
    this.home = 0;
    this.miss = this.slip = false;
    if (this.sizes) {
      this.sizes.disconnect();
      [this.canvas, ...(screen.watch || [])].forEach((el) => this.sizes.observe(el));
    }
    this.fit();
  }

  fit() {
    const p = this.screen.place();
    if (p.w > 1 && p.h > 1) {
      this.stage.layout(p.w, p.h, p.cx, p.cy, p.R, 0, p.front);
      this.stage.roof = p.roof || 0;
      this.dirty = true;
    }
  }

  say(text) {
    if (this.screen.say) {
      this.screen.say(text);
    }
  }

  playing(on) {
    if (this.screen.playing) {
      this.screen.playing(on);
    }
  }

  step(i, bar) {
    if (this.screen.step) {
      this.screen.step(i, bar);
    }
  }

  tell(name) {
    if (this.screen.lesson) {
      this.screen.lesson(name);
    }
  }

  /* ---------- begin and end ---------- */

  start() {
    this.player.rest();
    this.stage.hand.y = -this.stage.A * EDGE;
    this.tick = (t) => {
      this.raf = requestAnimationFrame(this.tick);
      this.frame(t);
    };
    this.raf = requestAnimationFrame(this.tick);
    this.early = setTimeout(() => this.sound.soon(), 600);
    if (window.ResizeObserver) {
      this.sizes = new ResizeObserver(() => this.fit());
      [this.canvas, ...(this.screen.watch || [])].forEach((el) => this.sizes.observe(el));
    } else {
      window.addEventListener('resize', () => this.fit());
    }
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => this.fit());
    }
    if (window.IntersectionObserver) {
      this.inView = new IntersectionObserver((l) => {
        this.seen = l[l.length - 1].isIntersecting;
      });
      this.inView.observe(this.canvas);
    }
    if (this.still.addEventListener) {
      this.still.addEventListener('change', () => {
        this.stage.calm = this.still.matches;
      });
    }
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.player.mode === 'play') {
        this.stop();
      }
    });
  }

  /* ---------- what the stage reports ---------- */

  // The hand has reached stroke k. i: which one of the pattern that is.
  stepped(i, k) {
    if (this.player.mode !== 'play') {
      return;
    }
    // A bar is as long as the pattern: with three beats, a new chord comes after three beats. While it counts in, it is bar -1.
    const p = this.p;
    const s = this.stage;
    const bar = k < 0 ? -1 : Math.floor(k / p.steps.length);
    this.turnTo(Math.max(0, bar));
    s.count(countOf(p, i), (k < 0 ? 1 : 0.62) * (p.first[p.beat[i]] === i ? 1 : 0.72));
    this.step(i, bar);
  }

  // Your finger pulled string i. In a quick strum one frame catches several strings: they still sound one after the other. free: when
  // the last one leaves room for the next.
  plucked(i, power, dir, rings) {
    if (this.player.mode !== 'hold') {
      return;
    }
    const { sound, stage } = this;
    if (rings && sound.ctx && !sound.speaks()) {
      const note = stage.song[stage.bar % stage.song.length][i];
      const now = sound.ctx.currentTime;
      const at = clamp(this.free, now, now + 0.03);
      this.free = at + 0.005;
      sound.play(i, at, power, dir > 0 ? -1 : 1, note);
    }
    this.felt(dir);
    if (this.run === 1 && sound.ctx && sound.speaks()) {
      sound.say({ word: dir > 0 ? 'down' : 'up' }, sound.ctx.currentTime, power);
    }
  }

  fellIn() {
    if (this.sound.ctx) {
      this.sound.rattle();
    }
    this.say('It fell in. That happens to everyone. Tap the hole.');
    this.tell('gone');
  }

  // The notes of every chord on this instrument, with the capo where it is now. The picture, the clock and the sound all get the same list.
  song() {
    const notes = this.chordList.map((c) => notesOf(this.inst, c, this.capoAt));
    this.stage.song = notes;
    this.stage.capo = this.capoAt;
    this.stage.bar = Math.min(this.stage.bar, notes.length - 1);
    this.player.song = notes;
    this.sound.learn(notes);
  }

  /* ---------- the frames ---------- */

  frame(t) {
    const dt = this.last === undefined ? 0 : (t - this.last) / 1000;
    this.last = t;
    if (this.player.mode === 'play' && !this.seen) {
      this.player.schedule();
    }
    if (!this.seen) {
      return;
    }
    if (this.act) {
      this.acting(t);
    }
    if (this.stroke) {
      this.striking(t);
    }
    if (this.behind) {
      this.following(t);
    }
    if (this.idle && t > this.idle) {
      this.idle = 0;
      if (this.player.mode === 'rest') {
        this.say('');
      }
    }
    if (!this.dirty && !this.stage.busy()) {
      return;
    }
    this.dirty = false;
    this.stage.pace(dt);
    this.player.frame(Math.min(dt, 0.05));
    if (this.screen.lesson) {
      this.crossed();
    }
  }

  // The hand plays the pattern without a sound: for a page that nobody has touched yet.
  mime() {
    this.player.mime();
    this.dirty = true;
  }

  /* ---------- the buttons ---------- */

  play() {
    this.idle = 0;
    if (!this.player.play()) {
      return;
    }
    this.say('Hand first. The strings come in on 1.');
    this.playing(true);
    this.player.onCount = (c) => {
      if (c === null) {
        this.say('');
      }
    };
    this.player.onDeaf = () => {
      this.say('No sound here yet. Your hand can still follow.');
    };
  }

  // Everything stops at once: the sound, the count and the hand.
  stop() {
    this.player.stop();
    this.stage.bar = 0;
    this.say('');
    this.step(-1, 0);
    this.playing(false);
  }

  // Another pattern with its own pick and colours. p and bpm: how it was left the last time.
  // The same strokes under another name or in another colour go on playing. Other ones start from the top.
  level(l, p, bpm) {
    const same = p && samePattern(this.p, p);
    this.lvl = l;
    this.p = p || l.pattern;
    this.bpm = bpm || l.bpm;
    this.stage.setLevel(l);
    this.dirty = true;
    if (same) {
      return this.player.tempo(this.bpm);
    }
    this.player.bpm = this.bpm;
    this.player.p = null;
    this.player.pattern(this.p);
    this.step(-1, 0);
  }

  pattern(p) {
    this.p = p;
    this.player.pattern(p);
    this.dirty = true;
  }

  // Another instrument, other chords, another place for the capo. All of it can change while it plays.
  instrument(id) {
    if (id === this.inst) {
      return;
    }
    this.inst = id;
    this.sound.tune(id);
    this.sound.soon();
    this.stage.setInstrument(id);
    this.song();
    this.fit();
    this.dirty = true;
  }

  // top: other chords altogether, so the music starts again from the first one.
  chords(list, capo, top) {
    this.chordList = list;
    this.capoAt = capo;
    this.song();
    if (top) {
      this.player.top();
    }
    this.dirty = true;
  }

  // Lets you hear one chord, slowly enough to hear every string.
  hear(c) {
    if (this.player.mode === 'play' || !this.sound.wake() || !this.sound.ctx) {
      return;
    }
    const at = this.sound.ctx.currentTime + 0.03;
    let n = 0;
    notesOf(this.inst, c, this.capoAt).forEach((m, i) => {
      if (m === null) {
        this.sound.damp(i, at);
      } else {
        this.sound.play(i, at + n++ * 0.045, 0.85, -1, m, { free: 1 });
        this.stage.ringString(i, 0.7, this.stage.inst.spot);
      }
    });
    this.dirty = true;
  }

  // One stroke of the pattern, on the first chord: that is how you hear what you just changed. Not while the music plays.
  taste(i) {
    if (this.player.mode === 'play' || !this.sound.wake() || !this.sound.ctx) {
      return;
    }
    const s = this.stage;
    const q = s.stroke(i);
    const t = this.p.flat.t;
    const at = this.sound.ctx.currentTime + 0.12;
    const long = this.player.beatTime() * (t[i + 1] - t[i]);
    const notes = s.song[0];
    this.sound.hush(0.03);
    this.player.strike(i, at, notes, (x) => at + x * long);
    if (q.quiet) {
      s.still();
    } else if (q.kind === 2) {
      s.mute();
    } else {
      q.hits.forEach((j) => {
        if (notes[j] !== null || s.dead) {
          s.ringString(j, q.power * (q.palm || q.short ? 0.4 : 1), s.inst.spot);
        }
      });
    }
    this.dirty = true;
  }

  // From the front, or from your own eyes.
  view(front) {
    this.front = front;
    this.stage.viewTo = front ? 1 : 0;
    this.dirty = true;
  }

  // Which hand, and its skin.
  hand(left, tone) {
    const other = left !== this.left;
    this.left = left;
    this.stage.flip = left ? -1 : 1;
    this.stage.tone = rgb(tone);
    if (other) {
      this.stage.at0 = null;
      this.fit();
    }
    this.dirty = true;
  }

  // With a pick, or without one. If the pick lies in the guitar at that moment, it can stay there.
  fingers(on) {
    this.bare = on;
    const s = this.stage;
    if (/drop|out|gone/.test(s.mode)) {
      s.mode = 'rest';
      s.from = null;
      s.fall = 0;
      s.grip = 1;
      this.player.rest();
      this.say('');
    }
    s.fingers(on);
    this.dirty = true;
  }

  // Black and white, or in colour. The colours of the pattern come with level().
  plain(on) {
    this.stage.greyTo = on ? 1 : 0;
    this.canvas.style.filter = on && !this.stage.gl ? 'grayscale(1)' : '';
    this.dirty = true;
  }

  tempo(b) {
    this.bpm = b;
    this.player.tempo(b);
  }

  // Lights off or on.
  dark(d) {
    this.say(d ? 'Lights off. Strum like nobody is listening.' : '');
    this.stage.nightTo = d ? 1 : 0;
    this.dirty = true;
  }

  // The knock on every beat.
  click(on) {
    this.player.beat = on;
  }

  // What you hear: 'ring' for strings that ring, 'muted' for a hand that lies on all of them, 'voice' for somebody who says the strokes.
  sounds(kind) {
    this.sound.hear(kind);
    this.stage.dead = kind === 'muted';
  }

  /* ---------- your finger on the pick ---------- */

  // The place over the strings that your finger points at.
  spot(e) {
    const b = this.canvas.getBoundingClientRect();
    const s = this.stage;
    const k = s.W / b.width;
    return s.over((e.clientX - b.left) * k - s.cx, s.cy - (e.clientY - b.top) * k, 1.5);
  }

  // You can take hold of the hand anywhere. It keeps its place under your finger, and goes a little further than you do.
  // At the end of its reach it waits, and comes back as soon as you turn around.
  led(e) {
    const p = this.spot(e);
    const h = this.from;
    const A = this.stage.A;
    const x = clamp(h.x + (p.x - h.px) * 0.8, -4, 4);
    const y = clamp(h.y + (p.y - h.py) * 1.15, -A * 1.25, A * 1.25);
    h.px = p.x - (x - h.x) / 0.8;
    h.py = p.y - (y - h.y) / 1.15;
    return { x, y };
  }

  grab(e) {
    this.sound.wake();
    const s = this.stage;
    if (s.mode === 'gone') {
      return this.shake();
    }
    if (s.mode === 'drop' || s.mode === 'out') {
      return;
    }
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (x) {}
    const was = this.player.mode === 'play';
    this.act = null;
    this.player.hold();
    this.idle = 0;
    s.ghostTo = this.miss ? 1 : 0;
    const at = this.spot(e);
    this.from = { x: s.hand.x, y: s.hand.y, px: at.x, py: at.y };
    s.target = { x: s.hand.x, y: s.hand.y };
    this.held = true;
    this.caught = 0;
    this.anew();
    this.step(-1, s.bar);
    if (was) {
      this.playing(false);
    }
    this.say(
      s.hand.y > 2.4
        ? 'Go on. Bring it back, through the strings.'
        : this.front
          ? 'Go on. Drag down, through the strings.'
          : 'Go on. Push away from you, through the strings.',
    );
  }

  move(e) {
    if (this.held) {
      this.stage.target = this.led(e);
    }
  }

  letGo() {
    if (!this.held) {
      return;
    }
    this.held = false;
    const near = Math.abs(this.stage.target.y) < this.stage.A * 0.9;
    if (this.slip || (!this.screen.lesson && this.caught > 5 && !this.dropped && near && !this.bare)) {
      return this.drop();
    }
    this.behind = this.last;
    if (!this.screen.lesson) {
      this.idle = this.last + 3500;
    }
  }

  // The hand is always a little behind your finger. After a quick flick it goes on to where the finger left it, through every string on the way, and only then back to its place.
  following(t) {
    const { hand, target, A } = this.stage;
    if (this.held || this.act || this.player.mode !== 'hold') {
      this.behind = 0;
    } else if (Math.abs(target.y - hand.y) < A * 0.05 || t - this.behind > 300) {
      this.behind = 0;
      this.park();
    }
  }

  // The next step of the lesson. home: where the hand waits, 1 next to the thick string, ready to go down, and -1 past the thin one.
  // miss: it stays off the strings. slip: the pick falls as soon as you let go.
  lead({ home, miss = false, slip = false }) {
    this.home = home;
    this.miss = miss;
    this.slip = slip;
    this.stage.ghostTo = miss ? 1 : 0;
    if (!this.held && !this.act) {
      this.stage.target = { x: 0, y: -home * this.stage.A * EDGE };
    }
  }

  // The hand goes back to where it waits. In the lesson that is where your own hand has left it.
  park() {
    this.player.rest(this.home ? { x: 0, y: -this.home * this.stage.A * EDGE } : null);
  }

  drop() {
    this.dropped = true;
    this.slip = false;
    this.player.mode = 'rest';
    this.stage.drop();
    this.say('Oops.');
    this.tell('drop');
  }

  shake() {
    if (this.stage.mode !== 'gone') {
      return;
    }
    if (this.sound.wake()) {
      this.sound.rattle();
    }
    this.stage.ghost = this.stage.ghostTo = 0;
    this.stage.shakeOut();
    this.player.mode = 'rest';
    this.say('There it is. Off you go.');
    if (!this.screen.lesson) {
      this.idle = this.last + 4000;
    }
    this.tell('out');
  }

  // A few strings in a row, all the same way, is a strum. Somebody who is careful may need more than one touch for them.
  felt(dir) {
    this.caught++;
    if (this.way !== dir) {
      this.way = dir;
      this.run = 0;
    }
    this.run++;
    if (this.run !== this.enough()) {
      return;
    }
    this.say(dir > 0 ? 'That was a strum. Now bring it back.' : 'And that was an up strum. Easy.');
    this.tell(dir > 0 ? 'down' : 'up');
  }

  enough() {
    return this.stage.inst.feel[this.way > 0 ? 0 : 1];
  }

  // The hand sets off again. The last strum has been counted, and this can be another one, also the same way.
  anew() {
    if (this.run >= this.enough()) {
      this.run = 0;
    }
    this.side = this.sideNow();
  }

  // Next to the thick string this is 1, past the thin one -1, and over the strings 0.
  sideNow() {
    const { hand, inst } = this.stage;
    return hand.y < -inst.edge ? 1 : hand.y > inst.edge ? -1 : 0;
  }

  // For the lesson: the hand went past every string without a sound.
  crossed() {
    const side = this.sideNow();
    if (side && side !== this.side) {
      if (this.side === 1 && this.stage.ghost > 0.6) {
        this.tell('miss');
      }
      this.side = side;
    }
  }

  // "Show me": the pick makes the move by itself.
  showMe(to) {
    this.sound.wake();
    if (/drop|out|gone/.test(this.stage.mode)) {
      return;
    }
    this.player.hold();
    this.stage.ghostTo = this.miss ? 1 : 0;
    this.act = { from: this.stage.hand.y, to: -to * this.stage.A * EDGE, t: this.last || performance.now() };
    this.anew();
  }

  acting(t) {
    const a = this.act;
    const k = clamp((t - a.t) / 420, 0, 1);
    const q = k * k * (3 - 2 * k);
    this.stage.target = { x: 0, y: a.from + (a.to - a.from) * q };
    if (t - a.t > 700) {
      this.act = null;
      this.park();
    }
  }

  /* ---------- your own strokes, from the keyboard ---------- */

  // One stroke, down or up, or a chuck. You hear it at once, and the hand does the same. It needs a moment more when it is on the wrong side of the strings.
  strum(up, chuck) {
    const s = this.stage;
    if (!this.sound.wake() || !this.sound.ctx || /drop|out|gone/.test(s.mode)) {
      return;
    }
    const at = this.sound.ctx.currentTime + 0.004;
    const notes = s.song[s.bar % s.song.length];
    let n = 0;
    const how = { palm: 0, soft: this.bare ? 0.35 : 0 };
    const side = up ? 1 : -1;
    const y = s.hand.y;
    if (this.player.mode === 'play') {
      this.player.stop();
      this.playing(false);
    }
    this.step(-1, s.bar);
    if (this.sound.speaks()) {
      this.sound.say({ word: chuck ? 'chuck' : up ? 'up' : 'down' }, at, 0.8);
    } else if (chuck) {
      this.sound.chuck(at, 0.8, up ? 1 : -1);
    } else {
      (up ? s.inst.up : s.inst.strings.map((q, i) => i)).forEach((i) => {
        if (notes[i] !== null || s.dead) {
          this.sound.play(i, at + n * 0.008, 0.8 - n * 0.025, up ? 1 : -1, notes[i], how);
          n++;
        }
      });
    }
    this.player.mode = 'rest';
    s.stays = false;
    s.mode = 'drag';
    s.ghostTo = 0;
    s.clap = 0;
    this.idle = 0;
    this.held = false;
    this.say('');
    this.act = null;
    this.stroke = {
      from: y,
      start: side * s.A * EDGE,
      back: y * side > s.inst.edge * 0.8 ? 0 : 75,
      to: chuck ? -side * 0.16 * s.A : -side * s.A * EDGE,
      chuck,
      t: this.last || performance.now(),
    };
    this.dirty = true;
  }

  striking(t) {
    const a = this.stroke;
    const s = this.stage;
    let k = t - a.t;
    if (this.held || this.player.mode === 'play') {
      this.stroke = null;
      s.clap = 0;
      return;
    }
    if (k < a.back) {
      s.ghostTo = s.ghost = 1;
      s.target = { x: 0, y: a.from + ((a.start - a.from) * k) / a.back };
      return;
    }
    if (!a.gone) {
      a.gone = true;
      s.ghostTo = s.ghost = 0;
      if (a.back) {
        s.hand.y = a.start;
        s.prev = null;
      } else {
        a.start = s.hand.y;
      }
      if (a.chuck) {
        s.clap = 1;
      }
    }
    k = clamp((k - a.back) / 110, 0, 1);
    k = 1 - (1 - k) * (1 - k);
    s.target = { x: 0, y: a.start + (a.to - a.start) * k };
    if (a.chuck && !a.hit && k > 0.6) {
      a.hit = true;
      s.mute();
    }
    if (a.chuck && t - a.t > 260) {
      s.clap = 0;
      s.ghostTo = 1;
      s.target = { x: 0, y: (a.to / 0.16) * EDGE };
    }
    // it waits where it is, in case there is more to come
    if (t - a.t > 1800) {
      this.stroke = null;
      this.park();
      s.ghostTo = 0;
    }
  }

  // The chord that your own strokes play.
  turnTo(i) {
    const s = this.stage;
    const all = s.song;
    i %= all.length;
    if (i !== s.bar) {
      s.change(all[s.bar], all[i]);
      s.bar = i;
    }
  }
}
