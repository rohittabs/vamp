// Keeps time: tells the stage where the hand is, and tells the strings when to sound, a little ahead of time.

import { beatAtStroke, sounds, strokesAtBeat, wordsIn } from '../core/pattern.js';
import { fitTempo } from '../core/presets.js';

const AHEAD = 0.14;

export class Player {
  constructor(stage, sound) {
    this.stage = stage;
    this.sound = sound;
    this.bpm = 70;
    this.p = stage.p;
    this.sw = 0;
    this.song = []; // one list of notes for each chord, one chord for each bar, however many beats a bar has
    this.mode = 'rest'; // 'play', 'hold': your finger has the pick, 'rest': the hand does not move
    this.beat = true;
    this.anchor = null;
    this.next = 0;
    this.onCount = null;
    this.count = null;
  }

  beatTime() {
    return 60 / this.bpm;
  }

  lag() {
    const c = this.sound.ctx;
    return c ? Math.min(0.35, c.outputLatency || c.baseLatency || 0) : 0;
  }

  // Two clocks: the sound card's when there is sound, the page's when there is not.
  // Some places keep the sound card asleep: then the page's clock is used for playing too, so that the hand still moves.
  wall() {
    return this.fake === undefined ? performance.now() / 1000 : this.fake;
  }

  clock() {
    return this.mode === 'play' && !this.deaf ? this.sound.ctx.currentTime : this.wall();
  }

  listen() {
    if (this.mute) {
      return;
    }
    const going = this.sound.ctx.currentTime > this.began.c + 0.02;
    if (this.deaf && going) {
      this.play();
    } else if (!this.deaf && !going && this.wall() - this.began.w > 0.8) {
      this.deaf = true;
      this.from(this.wall(), this.anchor.g);
      if (this.onDeaf) {
        this.onDeaf();
      }
    }
  }

  // Places are counted in beats (g). The hand is somewhere in between two strokes (e): see strokesAtBeat.
  // An anchor says: at time t it was beat g, and a beat takes d seconds. After a change of speed the one before it
  // still counts until its last stroke, which the speakers already have, has been seen as well as heard.
  from(t, g, before) {
    this.anchor = { t, g, d: this.beatTime(), before: before || null };
  }

  place() {
    let a = this.anchor;
    const t = this.clock() - (this.mode === 'play' ? this.lag() : 0);
    if (t >= a.t) {
      a.before = null;
    }
    while (t < a.t && a.before) {
      a = a.before;
    }
    return a.g + (t - a.t) / a.d;
  }

  hand(g) {
    const a = strokesAtBeat(this.p, g, false);
    return this.sw > 0.001 ? a + (strokesAtBeat(this.p, g, true) - a) * this.sw : a;
  }

  when(e) {
    return beatAtStroke(this.p, e, this.p.swing);
  }

  // One bar of ghost strokes first, or two if they are short: the hand starts moving before the strings do.
  lead() {
    return this.p.beats < 3 ? 2 : 1;
  }

  play() {
    if (!this.sound.wake()) {
      return false;
    }
    this.mode = 'play';
    this.deaf = this.mute = false;
    this.sw = +this.p.swing;
    this.began = { c: this.sound.ctx.currentTime, w: this.wall() };
    this.stage.swing(0.36);
    this.stage.lead = true;
    this.count = 0;
    const lead = this.lead();
    this.from(this.sound.ctx.currentTime + 0.12, -lead * this.p.beats);
    this.next = -lead * this.p.steps.length;
    return true;
  }

  // Only the hand, without a sound and without counting in.
  mime() {
    this.mode = 'play';
    this.deaf = this.mute = true;
    this.sw = +this.p.swing;
    this.stage.swing(0.36);
    this.stage.lead = false;
    this.count = null;
    this.from(this.wall() + 0.3, 0);
    this.next = 0;
  }

  // Stop means stop: the hand stays exactly where it is.
  stop() {
    this.sound.hush(0.09);
    this.mode = 'rest';
    this.stage.stay();
    this.count = null;
  }

  hold() {
    this.sound.hush(0.2);
    this.mode = 'hold';
    this.stage.stays = false;
    this.stage.mode = 'drag';
    this.count = null;
  }

  rest(target) {
    this.mode = 'rest';
    this.stage.wait(target);
    this.count = null;
  }

  tempo(bpm) {
    this.bpm = fitTempo(bpm, this.bpm);
    if (this.mode !== 'play') {
      return;
    }
    // the new speed starts right after the last stroke already sent to the speakers
    const was = this.anchor;
    const t = this.clock();
    const k = Math.max(was.g + (t - was.t) / was.d, this.when(this.next - 0.5));
    const at = was.t + (k - was.g) * was.d;
    this.from(at, k, at > was.t ? was : was.before);
  }

  // Changing a stroke keeps the beat going. A pattern of another length starts from the top, but without counting in again.
  pattern(p) {
    const was = this.p;
    const same = was && was.pers.join() === p.pers.join();
    this.p = p;
    this.stage.setPattern(p);
    if (!same) {
      this.top();
    }
  }

  // From the first beat of the first chord.
  top() {
    if (this.mode !== 'play') {
      return;
    }
    if (this.mute) {
      return this.mime();
    }
    if (this.stage.e < 0) {
      return this.play();
    }
    this.sound.hush(0.05);
    this.sw = +this.p.swing;
    this.stage.swing();
    this.from(this.clock() + 0.16, 0);
    this.next = 0;
  }

  // Send every string that will be hit in the next moment to the sound card.
  schedule() {
    if (this.deaf) {
      this.next = Math.max(this.next, Math.ceil(this.hand(this.place()) + 0.5));
      return;
    }
    const s = this.sound;
    const now = s.ctx.currentTime;
    const a = this.anchor;
    const d = this.beatTime();
    const p = this.p;
    const n = p.steps.length;
    const song = this.song;
    const when = (e) => a.t + (this.when(e) - a.g) * d;
    while (when(this.next - 0.5) < now + AHEAD) {
      const k = this.next++;
      const t = when(k);
      const i = ((k % n) + n) % n;
      const lead = k < 0;
      const bar = Math.floor(k / n);
      const kind = lead ? 0 : p.steps[i];
      const first = p.first[p.beat[i]] === i;
      const chord = lead || !song.length ? null : song[bar % song.length];
      if (t < now - 0.1) {
        continue;
      }
      // A new chord. The other hand lets go of the old one, and those strings stop: only the notes that both chords share ring on.
      if (i === 0 && k > 0) {
        (song[(bar - 1) % song.length] || []).forEach((m, j) => {
          if (m !== null && m !== chord[j]) {
            s.damp(j, Math.max(now, when(k - 0.3)), 0.02);
          }
        });
      }
      if (this.beat && first) {
        s.knock(Math.max(now, t), i === 0);
      }
      if (sounds(kind)) {
        this.strike(k, t, chord, (at) => when(k + at));
      } else if (kind) {
        s.rest(t);
      } else if (!s.speaks()) {
        s.whoosh(t, (when(k + 1) - t) * 0.8);
      }
    }
  }

  // One stroke, with everything that is written at it. Nobody plays two strokes exactly alike: each one comes a tiny bit early or late.
  strike(k, t, chord, when) {
    const s = this.sound;
    const q = this.stage.stroke(k);
    const late = (Math.random() - 0.5) * 0.004;
    const how = { palm: q.palm ? q.press : 0, soft: Math.min(1, q.brush * 0.005 + (this.stage.bareTo ? 0.35 : 0)) };
    if (s.speaks()) {
      const n = this.p.steps.length;
      const word = wordsIn(this.p, this.beatTime())[((k % n) + n) % n];
      return word ? s.say(word, t, q.power) : undefined;
    }
    if (q.quiet) {
      return s.rest(t);
    }
    if (q.kind === 2) {
      return s.chuck(t + late, q.power, q.up ? 1 : -1);
    }
    if (q.palm) {
      for (let i = 0; i < 6; i++) {
        if (q.hits.indexOf(i) < 0) {
          s.damp(i, t - 0.01, 0.02);
        }
      }
    } // the palm lies on all of them
    // A hand that lies on the strings lies on all of them, also on those that the chord leaves out.
    const all = s.kind === 'muted';
    this.stage.crossings(k).forEach((c) => {
      if (chord && (all || chord[c.string] !== null)) {
        s.play(
          c.string,
          when(c.at) + late,
          q.power * (q.up ? 0.96 - c.n * 0.05 : 1 - c.n * 0.03),
          q.up ? 1 : -1,
          chord[c.string],
          how,
        );
      }
    });
    // A staccato: soon after it both hands let the strings go silent.
    if (q.short) {
      s.rest(when(this.stage.endOf(k, 0.06 / (when(1) - when(0)))));
    }
  }

  // Call once a frame.
  frame(dt) {
    let e = 0;
    if (this.mode === 'play') {
      this.listen();
    }
    if (this.mode === 'play') {
      const to = +this.p.swing;
      const g = this.place();
      this.sw += Math.max(-dt * 5, Math.min(dt * 5, to - this.sw));
      e = this.hand(g);
      this.stage.linear = g;
      this.schedule();
      const n = this.p.steps.length;
      const k = Math.round(e);
      const c =
        e < -0.25 ? this.p.beat[((k % n) + n) % n] + (Math.floor(k / n) + this.lead()) * this.p.beats + 1 : null;
      if (c !== this.count) {
        this.count = c;
        if (this.onCount) {
          this.onCount(c);
        }
      }
    } else {
      this.stage.linear = undefined;
    }
    this.stage.advance(dt, e);
    this.stage.show();
  }
}
