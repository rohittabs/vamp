// The keys. The lists for people are in core/shortcuts.js.
// Where you write a name, chords or a number, the letters are yours. People who walk from button to button with the Tab key
// go on pressing buttons with the space bar and Enter.

import { changePattern, fitAmount, naturalVolume, readMark, sounds, writeMark } from '../core/pattern.js';
import { HEARING } from './header.js';

// Two digits belong together if there is less time in between, in milliseconds.
const TYPING = 900;

const isSpace = (e) => e.key === ' ' || e.code === 'Space';

const isNumber = (element) => element.matches('input[inputmode=numeric]');

// This goes on as long as somebody holds the key.
const again = (act) => Object.assign(act, { again: true });

export const keyboardPart = {
  onKey(e) {
    if (e.type === 'pointerdown') {
      this.tabbed = false;
      if (this.state.keyed) {
        this.setState({ keyed: false });
      }
    } else if (e.type === 'keyup') {
      // A button would be pressed when the space bar comes up.
      if (isSpace(e) && this.spaced) {
        e.preventDefault();
        this.spaced = false;
      }
    } else {
      this.keyDown(e);
    }
  },

  keyDown(e) {
    const on = e.target instanceof Element ? e.target : document.body;
    if (e.key === 'Tab') {
      this.tabbed = true;
    }
    // On some keyboards [ and ] need another key as well.
    if (e.metaKey || e.isComposing || ((e.ctrlKey || e.altKey) && !/^[[\]]$/.test(e.key))) {
      return;
    }
    const writes = on.matches('input, textarea, select, [contenteditable]');
    const act = () => {
      if (e.key === 'Escape') {
        return this.wayOut(on);
      }
      if (isSpace(e)) {
        const presses = this.tabbed && on.closest('button, a');
        return (writes && !isNumber(on)) || presses ? null : () => this.spaceBar(on);
      }
      if (writes || (e.key === 'Enter' && this.tabbed)) {
        return null;
      }
      if (/^Arrow/.test(e.key) && (this.state.sheet || on.closest('[role=slider]'))) {
        return null;
      }
      const key = this.nameOf(e);
      return (this.state.edit && !this.state.sheet && this.keyOfMaker(key)) || this.keyOfApp(key);
    };
    const does = act();
    if (!does) {
      return;
    }
    e.preventDefault();
    this.spaced = this.spaced || isSpace(e);
    // The button that was pressed last does not hold on to the keys.
    if (!this.tabbed && on.closest('button')) {
      on.blur();
    }
    if (!e.repeat || does.again) {
      does();
    }
  },

  // A keyboard with other letters still has them in the same places.
  nameOf(e) {
    if (e.key.length > 1) {
      return e.key;
    }
    return /[^\x00-\x7f]/.test(e.key) && /^Key[A-Z]$/.test(e.code) ? e.code[3].toLowerCase() : e.key.toLowerCase();
  },

  spaceBar(on) {
    if (isNumber(on)) {
      on.blur();
    }
    this.playStop();
  },

  // Esc closes the nearest thing that can be closed, or stops the music.
  wayOut(on) {
    const { typing, shaping, sheet, playing, edit } = this.state;
    if (isNumber(on)) {
      return () => this.setState({ number: null, digits: null }, () => on.blur());
    }
    if (typing !== null) {
      return () => this.setState({ typing: null, answer: '' }, () => this.stayInside());
    }
    if (shaping) {
      return () => this.dropShape(shaping.was);
    }
    if (sheet) {
      return () => this.openSheet('');
    }
    if (on.matches('input')) {
      return () => on.blur();
    }
    return playing ? () => this.playStop() : edit ? () => this.leave() : null;
  },

  // What a key does, or nothing.
  keyOfApp(key) {
    const { bpm, click, hear, shaping, bare, inst, front, dark, mono, edit, song, sheet } = this.state;
    const open = (name) => () => this.openSheet(sheet === name ? '' : name);
    const always = {
      d: () => this.strum(false),
      u: () => this.strum(true),
      ArrowDown: () => this.strum(false),
      ArrowUp: () => this.strum(true),
      x: () => this.strum(false, true),
      m: () => this.setClick(!click),
      t: () => {
        this.refs.tempo.focus();
        this.refs.tempo.select();
      },
      '[': again(() => this.setTempo(bpm - 5)),
      ']': again(() => this.setTempo(bpm + 5)),
      '-': again(() => this.setTempo(bpm - 1)),
      '+': again(() => this.setTempo(bpm + 1)),
      '=': again(() => this.setTempo(bpm + 1)),
    };
    // A shape that is being made stays open until you keep it or cancel it.
    if (always[key] || shaping) {
      return always[key];
    }
    const look = {
      f: () => this.setBare(!bare),
      i: () => this.setInstrument(inst === 'guitar' ? 'ukulele' : 'guitar'),
      h: () => this.setHear(HEARING[(HEARING.indexOf(hear) + 1) % HEARING.length]),
      v: () => this.setFront(!front),
      n: () => this.setDark(!dark),
      b: () => this.setMono(!mono),
      c: open('chords'),
      k: open('capo'),
      a: open('about'),
      '?': open('keys'),
    };
    if (look[key] || edit) {
      return look[key];
    }
    if (/^[1-9]$/.test(key)) {
      return sheet || !song[key - 1] ? null : () => this.strum(false, false, key - 1);
    }
    return {
      p: open('patterns'),
      e: () => this.makeFromThis(),
      s: open('share'),
      ArrowLeft: () => this.chooseNext(-1),
      ArrowRight: () => this.chooseNext(1),
    }[key];
  },

  // Your own stroke. at: which chord of the song, otherwise the one from before, or the one you look at.
  strum(up, chuck, at = this.state.sheet === 'chords' ? this.state.at : undefined) {
    if (at !== undefined) {
      this.engine.turnTo(at);
    }
    this.engine.strum(up, chuck);
    this.setState({ picked: true });
  },

  // The next pattern, or the one before. One that is not saved does not disappear just because a finger slipped.
  chooseNext(by) {
    const { list, id, draft } = this.state;
    if (draft && !this.warned) {
      this.warned = true;
      return this.setState({ say: 'This one is not saved. Press again to leave it, or E to keep it.' });
    }
    const at = list.findIndex((l) => l.id === id);
    this.choose(list[(at + by + list.length) % list.length]);
  },

  /* ---------- while you make a pattern ---------- */

  // The letters write one stroke after the other, and everything else belongs to the stroke that you wrote or chose last.
  keyOfMaker(key) {
    const { pattern } = this.state;
    const n = pattern.steps.length;
    const cursor = Math.min(this.state.cursor, n - 1);
    const go = (by) => again(() => this.setCursor((cursor + by + n) % n));
    const part = (which) => () =>
      this.mark(cursor, (m, was) => {
        m.part = was && m.part === which ? 0 : which;
      });
    const some = (tool) => () =>
      this.mark(cursor, (m, was) => {
        m[tool] = was && m[tool] ? 0 : m[tool] || 50;
        this.aim = m[tool] ? tool : '';
      });
    const more = (by) => again(() => this.setAmount(cursor, this.amountOf(cursor) + by));
    if (/^\d$/.test(key)) {
      return () => this.typeDigit(cursor, key);
    }
    return {
      d: () => this.write(1, 0),
      u: () => this.write(1, 1),
      x: () => this.write(2),
      g: () => this.write(0),
      r: () => this.write(3),
      ArrowLeft: go(-1),
      ArrowRight: go(1),
      a: () =>
        this.mark(
          cursor,
          (m, was) => {
            m.accent = !(was && m.accent);
          },
          { chuck: true },
        ),
      p: some('palm'),
      b: some('brush'),
      s: some('staccato'),
      l: part(1),
      m: part(3),
      h: part(2),
      ArrowUp: more(5),
      ArrowDown: more(-5),
      e: () => this.leave(),
      Enter: () => this.save(),
    }[key];
  },

  setCursor(cursor) {
    this.beginToWrite();
    this.setState({ cursor, keyed: true });
  },

  // kind: 1 a strum, 2 a chuck, 0 a ghost, 3 a rest. The next one goes to the next stroke.
  write(kind, dir) {
    const { pattern, cursor } = this.state;
    const n = pattern.steps.length;
    const at = (Math.min(cursor, n - 1) + (this.wrote ? 1 : 0)) % n;
    const steps = pattern.steps.slice();
    const dirs = pattern.dirs.slice();
    steps[at] = kind;
    dirs[at] = dir ?? dirs[at];
    this.wrote = true;
    this.aim = '';
    this.setState({ cursor: at, keyed: true });
    this.change(changePattern(pattern, { steps, dirs }), sounds(kind) ? at : undefined);
  },

  // One stroke gets a mark or loses it. A ghost or a rest becomes a strum again. So does a chuck, unless it can have the mark as well.
  // edit(m, was): changes the mark. was: it was a strum already, so whatever it has counts. quiet: do not play it.
  mark(i, edit, { chuck = false, quiet = false } = {}) {
    const { pattern } = this.state;
    const kind = pattern.steps[i];
    const steps = pattern.steps.slice();
    const marks = pattern.marks.slice();
    const was = kind === 1 || (chuck && kind === 2);
    const m = readMark(marks[i]);
    if (!was) {
      steps[i] = 1;
    }
    edit(m, was);
    marks[i] = writeMark(m);
    this.wrote = true;
    this.setState({ cursor: i, keyed: true });
    this.change(changePattern(pattern, { steps, marks }), quiet ? undefined : i);
  },

  // What the arrows and the digits are about: the volume, or the palm, the brush or the staccato right after P, B or S, or while their bars are open.
  aimed() {
    const { tool } = this.state;
    return this.aim || (['palm', 'brush', 'staccato'].includes(tool) ? tool : 'loud');
  },

  amountOf(i) {
    const { pattern } = this.state;
    const m = readMark(pattern.marks[i]);
    const tool = this.aimed();
    if (tool === 'loud') {
      return m.loud ?? naturalVolume(pattern, i);
    }
    return pattern.steps[i] === 1 ? m[tool] : 0;
  },

  // Says whether it could be done: a ghost or a rest has no volume.
  setAmount(i, amount, quiet) {
    const tool = this.aimed();
    const loud = tool === 'loud';
    clearTimeout(this.soon);
    if (loud && !sounds(this.state.pattern.steps[i])) {
      return false;
    }
    const edit = (m) => {
      m[tool] = fitAmount(amount, loud);
    };
    this.mark(i, edit, { chuck: loud, quiet });
    return true;
  },

  // Another digit may follow, so the sound waits for a moment.
  typeDigit(i, digit) {
    const now = performance.now();
    const all = (now - (this.typedAt || 0) < TYPING ? this.typed : '') + digit;
    this.typedAt = now;
    this.typed = +all > 100 ? digit : all;
    if (this.setAmount(i, +this.typed, true)) {
      this.soon = setTimeout(() => this.engine.taste(i), 700);
    }
  },
};
