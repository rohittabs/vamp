// The sound of the app: recordings of a real guitar and a real ukulele, the same strings under a hand that lies on them, or a voice
// that says the strokes. The recordings are only fetched when somebody is about to play. Until they are here, and wherever they
// cannot come, strings made in the browser play instead.

import { OPEN_STRINGS } from '../core/shapes.js';
import { KIT } from './kit.js';
import { hz, pluck, random } from './pluck.js';
import { fetchSounds, keepSounds, unpackSounds } from './recordings.js';
import { space } from './space.js';

// Words that are further apart than this, in seconds, do not run into each other.
const APART = 0.4;

// Up to 0.8 nothing changes, and it never becomes more than 1.
function rounded(x) {
  const far = Math.abs(x);
  return Math.sign(x) * (far < 0.8 ? far : 0.8 + 0.2 * Math.tanh((far - 0.8) / 0.2));
}

export class Sound {
  constructor() {
    this.banks = {};
    this.last = {}; // the recording that every string played last
    this.ctx = null;
    this.kind = 'ring'; // or 'muted': a hand lies on the strings, or 'voice': somebody says the strokes
    this.inst = 'guitar';
    this.volume = 0.9;
    this.cache = {};
    this.ringing = [];
    this.short = []; // what ends by itself: chucks, muted strings and words
    this.word = null; // what the voice says at the moment
    this.said = {}; // how it said each word the last time
    this.song = [];
  }

  // Call this from a tap: browsers only allow sound after one.
  wake() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) {
        return null;
      }
      // On an iPhone this is music, not an alert: it plays although the switch at the side says silent.
      if (navigator.audioSession) {
        try {
          navigator.audioSession.type = 'playback';
        } catch (e) {}
      }
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.wire(this.ctx);
      this.learn(this.song);
    }
    if (this.ctx.state !== 'running' && this.ctx.resume) {
      const p = this.ctx.resume();
      if (p && p.catch) {
        p.catch(() => {});
      }
    }
    return this.ctx;
  }

  wire(ctx) {
    this.out = ctx.createGain();
    this.out.gain.value = this.volume;
    const press = ctx.createDynamicsCompressor(); // it holds a loud strum together, but lets the pick through
    press.threshold.value = -16;
    press.knee.value = 18;
    press.ratio.value = 2.2;
    press.attack.value = 0.015;
    press.release.value = 0.2;
    press.channelCountMode = 'explicit'; // always two channels, because Firefox begins with a new one whenever that changes
    this.out.connect(press);
    // The peaks of the loudest strums are more than a speaker can do. It would cut them off, here they are rounded.
    const half = ctx.createGain();
    half.gain.value = 0.5;
    const round = ctx.createWaveShaper();
    round.curve = Float32Array.from({ length: 1025 }, (_, i) => rounded(i / 256 - 2));
    press.connect(half);
    half.connect(round);
    round.connect(ctx.destination);
    // the room
    const room = ctx.createConvolver();
    const wet = ctx.createGain();
    const ears = space(ctx.sampleRate);
    const echo = ctx.createBuffer(2, ears[0].length, ctx.sampleRate);
    ears.forEach((ear, i) => echo.copyToChannel(ear, i));
    wet.gain.value = 0.7;
    room.normalize = false;
    room.buffer = echo;
    room.connect(wet);
    wet.connect(this.out);
    // the wooden body: the air in the box, the top, and a little less fizz
    const tone = (filters) => {
      const first = ctx.createGain();
      let node = first;
      filters.forEach(([type, frequency, q, gain]) => {
        const f = ctx.createBiquadFilter();
        f.type = type;
        f.frequency.value = frequency;
        f.Q.value = q;
        f.gain.value = gain;
        node.connect(f);
        node = f;
      });
      node.connect(this.out);
      node.connect(room);
      return first;
    };
    this.bodies = {};
    for (const id in KIT) {
      this.bodies[id] = tone(KIT[id].body);
      this.bodies[`${id}+`] = tone(KIT[id].real.tone); // a recording has its wood already
      this.bodies[`${id}-`] = tone([...KIT[id].real.tone, ...KIT[id].real.up]);
    }
    this.air = ctx.createGain();
    this.air.connect(this.out);
    this.air.connect(room);
    // the voice is in the same room, but nearer
    const far = ctx.createGain();
    this.mouth = ctx.createGain();
    this.mouth.gain.value = 1.25; // as loud as a strum
    far.gain.value = 0.3;
    this.mouth.connect(this.out);
    this.mouth.connect(far);
    far.connect(room);
    const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    const r = random(5);
    for (let i = 0; i < d.length; i++) {
      d[i] = r();
    }
    this.noise = noise;
    // And a new one makes its first sound much too soft there. So the first one is a second of noise that nobody can hear.
    const first = ctx.createBufferSource();
    const quiet = ctx.createGain();
    first.buffer = noise;
    quiet.gain.value = 0.000001;
    first.connect(quiet);
    quiet.connect(press);
    first.start();
    this.ringing = [null, null, null, null, null, null];
  }

  // The recordings are big. So they set out before anybody presses Play.
  soon() {
    fetchSounds(this.inst).catch(() => {});
    if (this.kind === 'voice') {
      fetchSounds('voice').catch(() => {});
    }
  }

  // What you hear from now on, see kind.
  hear(kind) {
    if (kind === this.kind) {
      return;
    }
    this.hush(0.03);
    this.kind = kind;
    if (this.ctx) {
      this.learn(this.song);
    }
  }

  // Which instrument it is.
  tune(id) {
    if (id === this.inst) {
      return;
    }
    this.hush(0.03);
    this.inst = id;
  }

  // Gets the recordings of one instrument ready to play. done tells when.
  bring(id) {
    const ctx = this.ctx;
    let bank = this.banks[id];
    if (bank && !bank.failed) {
      return bank;
    }
    bank = this.banks[id] = { ready: false };
    bank.done = unpackSounds(ctx, id).then(
      (sounds) => {
        Object.assign(bank, sounds, { ready: true });
        if (id !== 'voice') {
          this.cache = {};
          this.keepOthers(id);
        }
        return true;
      },
      () => {
        bank.failed = true;
        return false;
      },
    );
    return bank;
  }

  // Somebody plays, so the recordings of the other instrument come along, for a day without the internet. And the voice, which is small.
  keepOthers(id) {
    if (navigator.connection && navigator.connection.saveData) {
      return;
    }
    this.bring('voice');
    Object.keys(KIT)
      .filter((other) => other !== id)
      .forEach((other) => keepSounds(other).catch(() => {}));
  }

  // Which notes are coming up. The recordings know them all. If they take too long to arrive, the strings are made here.
  learn(song) {
    this.song = song;
    clearTimeout(this.later);
    if (!this.ctx) {
      return;
    }
    const bank = this.bring(this.inst);
    if (this.kind === 'voice') {
      this.bring('voice');
    }
    if (!bank.ready) {
      this.later = setTimeout(() => {
        if (!bank.ready) {
          this.make();
        }
      }, 600);
    }
  }

  // Makes the strings of a song before they are needed: the first chord at once, the others in between frames. song: a list of notes for every chord.
  // Strings that no chord uses any more are forgotten, so that trying out every capo does not fill the memory.
  make() {
    const song = this.song;
    let todo = [];
    const keep = {};
    song.forEach((notes) => {
      notes.forEach((m, i) => {
        const key = m !== null && this.key(m, i, 'ring');
        if (key && !keep[key]) {
          keep[key] = true;
          todo.push([m, i, 'ring']);
        }
      });
    });
    for (const k in this.cache) {
      if (/^ring/.test(k) && !keep[k]) {
        delete this.cache[k];
      }
    }
    KIT[this.inst].mute.forEach((m, i) => {
      todo.push([m, i, 'chuck'], [m, i, 'muted']);
    });
    todo = todo.filter((t) => !this.cache[this.key(t[0], t[1], t[2])]);
    for (let i = song.length ? song[0].length : 0; i > 0 && todo.length; i--) {
      const t = todo.shift();
      this.string(t[0], t[1], t[2]);
    }
    const more = () => {
      if (!todo.length || !this.ctx) {
        return;
      }
      const t = todo.shift();
      this.string(t[0], t[1], t[2]);
      this.later = setTimeout(more, 4);
    };
    more();
  }

  key(midi, i, kind) {
    return `${kind + this.inst + midi}:${i}`;
  }

  string(midi, i, kind) {
    const key = this.key(midi, i, kind);
    if (this.cache[key]) {
      return this.cache[key];
    }
    const fs = this.ctx.sampleRate;
    const o =
      kind === 'ring'
        ? KIT[this.inst].ring(KIT[this.inst].thin[i])
        : kind === 'chuck'
          ? { seconds: 0.09, t60: 0.034, damp: 0.42, soft: 0.1, pos: 0.31 }
          : { seconds: 0.22, t60: 0.085, damp: 0.5, soft: 0.42, pos: 0.23 };
    o.seed = midi * (kind === 'ring' ? 31 : kind === 'chuck' ? 13 : 17) + i;
    const data = pluck(fs, hz(kind === 'ring' ? midi : midi + 12), o);
    const b = this.ctx.createBuffer(1, data.length, fs);
    b.copyToChannel(data, 0);
    return (this.cache[key] = b);
  }

  // Which recording plays a note: the same string and fret, or a fret next to it, tuned to fit. Never the same one twice in a row, because
  // no two strums are the same either. force: how hard the string is hit. It sounds different then, not only louder.
  near(bank, i, note, force) {
    const one = bank.strings.length === 1;
    const at = one ? note : note - OPEN_STRINGS[this.inst][i];
    const layer = force > 0.72 ? 2 : force > 0.42 ? 1 : 0;
    let best = null;
    let least = Infinity;
    bank.strings[one ? 0 : i].forEach((c) => {
      const off = Math.abs(c.what - at) + (one ? 0 : Math.abs(c.which - layer) * 2.5);
      const cost = off + (c === this.last[i] ? 1.6 : 0) + Math.random() * 1.1;
      if (cost < least) {
        best = c;
        least = cost;
      }
    });
    this.last[i] = best;
    return { ...best, rate: Math.pow(2, (at - best.what - best.cents / 100) / 12) };
  }

  // One of the short recordings of a kind, another one each time.
  take(bank, what, which) {
    const all = bank.more.filter((c) => c.what === what && c.which === which);
    const other = all.filter((c) => c !== this.last[what + which]);
    const c = (other.length ? other : all)[Math.floor(Math.random() * (other.length || all.length))];
    this.last[what + which] = c;
    return c && { ...c, rate: 0.985 + Math.random() * 0.03 };
  }

  // One sound on its way to the speakers. o: a recording, or a string that was made here. front: how much of it comes before the attack. cut: how bright it is.
  send(o, at, front, v, cut, side, to) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    const g = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const t = at - front;
    const late = Math.max(0, ctx.currentTime - t);
    src.buffer = o.b;
    src.playbackRate.value = o.rate || 1;
    lp.type = 'lowpass';
    lp.Q.value = 0.3;
    lp.frequency.value = Math.min(cut, ctx.sampleRate * 0.45);
    g.gain.value = v;
    src.connect(lp);
    lp.connect(g);
    if (pan) {
      pan.pan.value = side;
      g.connect(pan);
      pan.connect(to);
    } else {
      g.connect(to);
    }
    if (o.again) {
      src.loop = true;
      src.loopEnd = o.from + o.long;
      src.loopStart = src.loopEnd - o.again;
      src.start(t + late, o.from + late * o.rate);
    } else if (o.long) {
      src.start(t + late, o.from + late * (o.rate || 1), Math.max(0.01, o.long - late));
    } else {
      src.start(t + late);
    }
    return { src, g, lp };
  }

  // The same for a sound that ends by itself. It is kept in mind only for the case that somebody presses Stop before that.
  brief(o, ...rest) {
    const r = this.send(o, ...rest);
    const end = rest[0] + (o.long || 0.3);
    this.short = this.short.filter((x) => x.end > this.ctx.currentTime);
    this.short.push({ ...r, end });
    return r;
  }

  // Sound string i at a time. power 0 to 1. dir -1 down, +1 up. note: as a piano counts them. how, all from 0 to 1:
  // palm: how hard the side of the hand presses on the strings next to the bridge. A light palm lets them sing for a moment, a heavy one leaves a thump.
  // soft: how much shine is taken away, for a brush and for fingers instead of a pick. free: 1 if the string rings in any case.
  play(i, at, power, dir, note, how) {
    const ctx = this.ctx;
    if (!ctx) {
      return;
    }
    at = Math.max(at === undefined ? ctx.currentTime : at, ctx.currentTime);
    const ring = this.kind !== 'muted' || !!(how && how.free);
    const kit = KIT[this.inst];
    const real = kit.real;
    const bank = this.banks[this.inst];
    const side = (i - (kit.mute.length - 1) / 2) * 0.14;
    const chance = 0.9 + Math.random() * 0.2;
    const palm = (how && how.palm) || 0;
    const soft = (how && how.soft) || 0;
    const less = Math.pow(2, 1 - 2 * palm);
    const shine = (palm ? 0.45 * Math.pow(less, 0.75) : 1) * (1 - 0.5 * soft);
    let v;
    let o;
    this.damp(i, at - 0.008, 0.004); // the pick touches a string a moment before it lets go of it
    if (bank && bank.ready) {
      const to = this.bodies[this.inst + (dir > 0 ? '-' : '+')];
      v = Math.pow(power, 1.5) * chance * real.less[i];
      if (!ring) {
        o = this.take(bank, 'dead', i);
        this.brief(o, at, bank.front, v * o.gain * real.dead, 5000 * Math.pow(2, 2 * power) * shine, side, to);
        return;
      }
      o = this.near(bank, i, note, power - 0.5 * soft);
      o.rate *= Math.pow(2, ((Math.random() - 0.5) * 6) / 1200);
      this.ringing[i] = this.send(
        o,
        at,
        bank.front,
        v * o.gain * real.loud * (1 + 0.5 * palm),
        real.dull * Math.pow(2, real.open * power) * shine * (1 - 0.4 * soft),
        side,
        to,
      );
      this.ringing[i].lp.frequency.setTargetAtTime(real.later * shine, at + 0.03, 0.17); // the shine of a string goes before its voice
      if (!palm && o.again) {
        this.fade(this.ringing[i], at - bank.front + (o.long - o.again) / o.rate, o.fall, shine);
      }
      if (palm) {
        this.stifle(this.ringing[i], at, real.palm[i], power, less);
        o = this.take(bank, 'dead', i);
        this.brief(o, at, bank.front, v * o.gain * real.dead * 0.9 * palm, 2600, side, to);
      }
      return;
    }
    v = (ring ? kit.loud : kit.soft) * Math.pow(power, 1.5) * (dir > 0 ? 0.8 : 1) * chance;
    this.ringing[i] = this.send(
      {
        b: this.string(ring ? note : kit.mute[i], i, ring ? 'ring' : 'muted'),
        rate: Math.pow(2, ((Math.random() - 0.5) * 5) / 1200),
      },
      at,
      0,
      v * (1 + 0.4 * palm),
      (dir > 0 ? 5200 : 4200) * (0.35 + 0.85 * power) * shine,
      side,
      this.bodies[this.inst],
    );
    if (palm) {
      this.stifle(this.ringing[i], at, real.palm[i], power, less);
    }
  }

  // A string rings until it is played again, until the chord changes, or until a hand stops it. Its recording is only a few seconds long.
  // From then on the end of it goes round and round, and gets softer as quickly as the real string did: so many dB in a second.
  fade(r, from, fall, shine) {
    r.g.gain.setTargetAtTime(0, from, 8.7 / fall);
    r.lp.frequency.setTargetAtTime(900 * shine, from, 2.5);
    r.src.stop(from + 60 / fall);
  }

  // Under the palm a string loses its shine at once, and then its voice. less: 1 for a palm mute as most people play it, 2 for hardly any, a half for the heaviest.
  stifle(r, at, tau, power, less) {
    tau *= Math.pow(less, 1.7);
    r.lp.frequency.setTargetAtTime((420 + 500 * power) * less, at + 0.006, 0.03);
    r.g.gain.setTargetAtTime(0.0001, at + 0.012, tau);
    try {
      r.src.stop(at + tau * 9);
    } catch (e) {}
  }

  // A string that is picked again stops its old note first.
  damp(i, at, slow) {
    const r = this.ringing[i];
    if (!r) {
      return;
    }
    r.g.gain.setTargetAtTime(0.0001, at, slow || 0.006);
    try {
      r.src.stop(at + (slow || 0.006) * 9);
    } catch (e) {}
    this.ringing[i] = null;
  }

  // A hand comes down on the strings, softly: at a rest, and at the end of a staccato. They stop, and that is not a sound of its own.
  rest(at) {
    for (let i = 0; i < 6; i++) {
      this.damp(i, at, 0.016);
    }
  }

  hush(slow) {
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (let i = 0; i < 6; i++) {
        this.damp(i, now, slow || 0.05);
      }
      this.short.forEach(({ g }) => g.gain.setTargetAtTime(0.0001, now, slow || 0.05));
      this.short = [];
    }
  }

  // A chuck: the hand lands on all the strings at once. They stop, and what is left is a click with a little wood in it.
  chuck(at, power, dir) {
    const ctx = this.ctx;
    const kit = KIT[this.inst];
    const n = kit.mute.length;
    const f = kit.noise;
    const bank = this.banks[this.inst];

    if (!ctx) {
      return;
    }
    at = Math.max(at === undefined ? ctx.currentTime : at, ctx.currentTime);
    power = Math.pow(power === undefined ? 1 : power, 1.2);
    for (let i = 0; i < 6; i++) {
      this.damp(i, at, 0.004);
    }
    if (bank && bank.ready) {
      const o = this.take(bank, 'chuck', dir > 0 ? 1 : 0) || this.take(bank, 'chuck', 0);
      const cut = 3600 * Math.pow(2, power * 2.6);
      this.brief(o, at, bank.front, power * o.gain * kit.real.chk, cut, 0, this.bodies[`${this.inst}+`]);
      return;
    }
    power *= kit.chk * (this.kind === 'muted' ? 0.65 : 1); // as loud to the ear as the strums around it
    for (let i = 0; i < n; i++) {
      const src = ctx.createBufferSource();
      const g = ctx.createGain();
      src.buffer = this.string(kit.mute[i], i, 'chuck');
      g.gain.value = (0.3 + 0.05 * i) * power * (0.9 + Math.random() * 0.2);
      src.connect(g);
      g.connect(this.bodies[this.inst]);
      src.start(at + (dir > 0 ? n - 1 - i : i) * 0.0026);
    }
    this.puff(at, 0.03, f[0], f[1], 0.62 * power, 0.75);
    this.puff(at + 0.002, 0.055, f[2], f[3], 0.4 * power, 1.1);
    this.tick(at, kit.thump, 0.2 * power);
  }

  // Is there a voice that says the strokes? If it is wanted but not here yet, the strings ring.
  speaks() {
    return this.kind === 'voice' && !!this.banks.voice && !!this.banks.voice.ready;
  }

  // Says a stroke: 'down', 'up' or 'chuck', with the vowel on the beat. after: the word that follows, and room: how much time there is until
  // then. Without them nobody knows what comes next. strong: the first word of a beat, and place: where in the bar it is.
  // In real speech every word runs into the next one. So the voice has said each of them between every two others, strong and soft, from slow to
  // fast, and here comes the one that was said between the same words and about as quickly. There are two of each, and they take turns.
  say({ word, after, room = 9, strong = true, place = 0.3 }, at, power) {
    const since = at - (this.word ? this.word.at : -9);
    const before = since > 0.05 && since < APART ? this.word.what[0] : '-';
    const next = after && room < APART ? after[0] : '-';
    let o;
    let least = Infinity;
    this.banks.voice.more.forEach((c) => {
      if (c.what !== word) {
        return;
      }
      const pace = parseInt(c.which.slice(1), 10) / 1000;
      const first = c.which[0];
      const last = c.which.slice(-1);
      const cost =
        (first === before ? 0 : first === '*' ? 0.3 : first === '-' || before === '-' ? 2 : 1) +
        (last === next ? 0 : 1.5) +
        (pace > room ? 12 * (pace / room - 1) : last === '-' ? 0 : 3 * (Math.min(room, APART) / pace - 1)) +
        (c.which.includes('!') === strong ? 0 : 0.8) +
        (c === this.said[word] ? 0.5 : 0);
      if (cost < least) {
        least = cost;
        o = c;
      }
    });
    this.said[word] = o;
    // The melody of a bar: it falls a little from the first word to the last, and an accent is higher. In cents.
    const wish = 60 - 140 * place + 300 * Math.max(0, power - 0.85) + (Math.random() - 0.5) * 30;
    const rate = Math.max(0.955, Math.min(1.05, Math.pow(2, wish / 1200)));
    // What lies in between is softer, and the faster somebody speaks, the more.
    const calm = Math.max(0, Math.min(1, (Math.min(room, since) - 0.2) / 0.2));
    const soft = strong ? 1 : Math.pow(10, (-8 + 4 * calm) / 20);
    const lead = o.lead / rate;
    at = Math.max(at, this.ctx.currentTime + lead);
    // nobody says two words at once
    if (this.word) {
      this.word.g.gain.setTargetAtTime(0.0001, Math.max(this.ctx.currentTime, at - lead), 0.012);
    }
    this.word = this.brief({ ...o, rate }, at, lead, o.gain * soft * (0.4 + 0.6 * power), 20000, 0, this.mouth);
    Object.assign(this.word, { at, what: word });
  }

  // A knuckle on the wood, for the beat.
  knock(at, strong) {
    const ctx = this.ctx;
    if (!ctx) {
      return;
    }
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const v = strong ? 0.34 : 0.2;
    const f = KIT[this.inst].knock;
    o.frequency.setValueAtTime(strong ? f[0] : f[1], at);
    o.frequency.exponentialRampToValueAtTime(f[2], at + 0.05);
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(v, at + 0.002);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.13);
    o.connect(g);
    g.connect(this.air);
    o.start(at);
    o.stop(at + 0.15);
    this.puff(at, 0.02, 1500, 1100, v * 0.5, 0.8);
  }

  // The air of a ghost stroke: it moves, but it is not a note.
  whoosh(at, len) {
    this.puff(at - len * 0.5, len, 420, 980, 0.03, 1.3, true);
  }

  puff(at, len, f0, f1, v, q, round) {
    const ctx = this.ctx;
    at = Math.max(at, ctx.currentTime);
    const s = ctx.createBufferSource();
    const f = ctx.createBiquadFilter();
    const g = ctx.createGain();
    s.buffer = this.noise;
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, at);
    f.frequency.linearRampToValueAtTime(f1, at + len * 0.5);
    f.frequency.linearRampToValueAtTime(f0, at + len);
    g.gain.value = 0.0001;
    g.gain.setValueAtTime(0.0001, at);
    g.gain.linearRampToValueAtTime(v, at + (round ? len * 0.5 : 0.001));
    g.gain.linearRampToValueAtTime(0.0001, at + len);
    s.connect(f);
    f.connect(g);
    g.connect(this.air);
    s.start(at, Math.random() * 0.4);
    s.stop(at + len + 0.02);
  }

  // The pick bouncing about inside the guitar.
  rattle(at) {
    let t = at || this.ctx.currentTime;
    let gap = 0.11;
    let v = 0.26;
    for (let i = 0; i < 6; i++) {
      this.puff(t, 0.016, 2300 - i * 130, 1700, v, 2.2);
      this.tick(t, 330 - i * 14, v * 0.6);
      t += gap;
      gap *= 0.74;
      v *= 0.72;
    }
  }

  tick(at, f, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f, at);
    g.gain.setValueAtTime(v, at);
    g.gain.exponentialRampToValueAtTime(0.0001, at + 0.05);
    o.connect(g);
    g.connect(this.air);
    o.start(at);
    o.stop(at + 0.06);
  }
}
