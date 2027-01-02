// The strokes of the pattern: a pick for each of them, the labels above it, and what you count below it.
// A tap on a pick changes it. While somebody makes a pattern, the volume, the palm mute, the brush and the staccato have a bar and a number for every stroke.

import {
  changePattern,
  countOf,
  countingOf,
  fitAmount,
  naturalVolume,
  noteNameOf,
  patternNoteName,
  readMark,
  recount,
  sounds,
  writeMark,
} from '../core/pattern.js';
import { TOOLS } from '../core/own.js';
import { selectAll } from './fields.js';
import { isMarked, labelsOf, linesOf, lookOf, marksOf, paintedOn, strokeName } from './strokes.js';

// The tools with a bar for every stroke.
const AMOUNTS = { loud: 'Volume of ', palm: 'Palm mute of ', brush: 'Brush of ', staccato: 'Staccato of ' };

// How much there is of something when nobody has said it yet.
const SOME = 50;

// What a tap on a count changes it to.
const NEXT_COUNT = { 2: 3, 3: 4, 4: 6, 6: 8, 8: 2 };

export const stripPart = {
  /* ---------- a tap on a pick ---------- */

  // What it does is up to the tool. A ghost or a rest that gets a mark becomes a strum again, and so does a chuck if only a strum can have the mark.
  tap(i) {
    const { pattern, edit } = this.state;
    const tool = edit ? this.state.tool : 'strum';
    const kind = pattern.steps[i];
    const steps = pattern.steps.slice();
    const dirs = pattern.dirs.slice();
    const marks = pattern.marks.slice();
    if (tool === 'strum') {
      steps[i] = [1, 2, 0, 1][kind];
    } else if (tool === 'rest') {
      steps[i] = kind === 3 ? 1 : 3;
    } else if (tool === 'turn') {
      dirs[i] = 1 - dirs[i];
    } else {
      const m = readMark(marks[i]);
      const fresh = !sounds(kind) || (kind === 2 && tool !== 'accent');
      if (fresh) {
        steps[i] = 1;
      }
      if (tool === 'part') {
        m.part = fresh ? m.part || 1 : [1, 3, 0, 2][m.part];
      } else if (tool === 'accent') {
        m.accent = fresh || !m.accent;
      } else {
        m[tool] = m[tool] || this.given || SOME;
      }
      marks[i] = writeMark(m);
    }
    this.wrote = true;
    this.aim = '';
    this.setState({ cursor: i });
    this.change(changePattern(pattern, { steps, dirs, marks }), i);
  },

  /* ---------- a bar and a number for every stroke ---------- */

  hasBars() {
    return !!this.state.edit && this.state.tool in AMOUNTS;
  },

  // How much: a number for these strokes. null, for the volume: as loud as people play it when nobody says so.
  // heard: one of them, to play it once.
  give(strokes, amount, heard) {
    const { pattern, tool } = this.state;
    const marks = pattern.marks.slice();
    if (amount) {
      this.given = amount;
    }
    strokes.forEach((i) => {
      const m = readMark(marks[i]);
      m[tool] = amount === null ? null : fitAmount(amount, tool === 'loud');
      marks[i] = writeMark(m);
    });
    if (String(marks) !== String(pattern.marks)) {
      this.change(changePattern(pattern, { marks }), heard);
    } else if (heard !== undefined) {
      this.engine.taste(heard);
    }
  },

  // Press or drag a bar, or draw across a whole row of them. A press on a number chooses it, so that you can type. It is a drag as soon as you move.
  pressBar(e) {
    const bar = this.hasBars() && e.target.closest('.level');
    if (!bar) {
      return;
    }
    if (e.target.closest('.number')) {
      this.pressed = { x: e.clientX, y: e.clientY, bar };
    } else {
      this.beginRow(e, bar);
    }
  },

  // row: the bars that stand next to this one, and where they are.
  beginRow(e, bar) {
    const track = (el) => el.querySelector('.track').getBoundingClientRect();
    const here = track(bar);
    this.row = [...e.currentTarget.querySelectorAll('.level')]
      .map((el) => {
        const { left, right, top, bottom } = track(el);
        return { i: +el.dataset.stroke, x: (left + right) / 2, top, bottom };
      })
      .filter((b) => Math.abs(b.top - here.top) < here.height / 2);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (x) {}
    bar.querySelector('.fader').focus({ preventScroll: true });
    this.drawRow(e);
  },

  drawRow(e) {
    const near = this.row.reduce((a, b) => (Math.abs(b.x - e.clientX) < Math.abs(a.x - e.clientX) ? b : a));
    const least = this.state.tool === 'loud' ? 5 : 0;
    const down = Math.max(0, Math.min(1, (e.clientY - near.top) / (near.bottom - near.top)));
    this.drawn = near.i;
    this.give([near.i], Math.round((100 - (100 - least) * down) / 5) * 5);
  },

  moveBar(e) {
    const from = this.pressed;
    if (from && Math.hypot(e.clientX - from.x, e.clientY - from.y) > 5) {
      this.pressed = null;
      this.beginRow(e, from.bar);
    } else if (this.row) {
      this.drawRow(e);
    }
  },

  leaveBar() {
    if (this.row) {
      this.engine.taste(this.drawn);
    }
    this.row = this.pressed = null;
  },

  // The number follows your keys. As soon as it makes sense, the stroke follows too.
  typeAmount(i, typed) {
    const text = typed.replace(/\D/g, '').slice(0, 3);
    const n = +text;
    this.setState({ number: { i, text } });
    if (text && n <= 100 && (n >= 5 || (!n && this.state.tool !== 'loud'))) {
      this.give([i], n);
    }
  },

  typedAmount(i) {
    const { number } = this.state;
    if (!number || number.i !== i) {
      return;
    }
    this.setState({ number: null });
    if (number.text) {
      this.give([i], +number.text, i);
    }
  },

  // From one bar to the next, or from one number to the next. by: 1 or -1. Says whether there was one.
  focusNext(element, by) {
    const all = [...this.refs.strip.querySelectorAll(`.${element.className}`)];
    const next = all[all.indexOf(element) + by];
    if (next) {
      next.focus({ preventScroll: true });
    }
    return !!next;
  },

  // The keys belong to this stroke from now on.
  point(i) {
    this.wrote = false;
    this.aim = '';
    this.setState({ cursor: i });
  },

  /* ---------- the values for the page ---------- */

  // What is written at the strokes, how they are laid out, and how high the labels stand.
  // heap: the most labels above one pick, with room for the one that the next tap would make. The dot of a staccato is half as high as the others.
  strokeValues() {
    const { pattern, edit, tool, perLine, tight } = this.state;
    const marks = marksOf(pattern);
    const marked = marks.some(isMarked);
    const labels = labelsOf(pattern, marks, perLine, tight);
    const makes = edit && ['accent', 'staccato', 'palm', 'part', 'brush'].includes(tool);
    const heap = Math.max(
      ...labels.map((list, i) => {
        const room = makes && pattern.steps[i] === 1 && !marks[i][tool];
        const height = (name) => (name === 'staccato' ? 0.5 : 1);
        return list.length + (marks[i].accent ? 1 : 0) + (marks[i].staccato ? 0.5 : 0) + (room ? height(tool) : 0);
      }),
    );
    return { marks, marked, labels, heap, ...linesOf(pattern, !!edit || marked) };
  },

  // The words at .app that the style sheets go by, see css/app.css.
  statesOf({ marked, heap, slim, broad }) {
    const { edit, left, mono } = this.state;
    const states = {
      'left-handed': left,
      mono,
      editing: edit,
      lots: edit && slim[1] > 2,
      tags: edit && heap > 1,
      faders: this.hasBars(),
      tall: !edit && slim[1] > 2,
      marked: !edit && marked,
      heaps: heap > 2,
      'two-rows': broad[1] > 1,
    };
    return Object.keys(states)
      .filter((name) => states[name])
      .join(' ');
  },

  stripValues({ marks, labels, heap, slim, broad, low }) {
    const { pattern, edit, tool } = this.state;
    const p = pattern;
    const same = p.per;
    const tip = edit ? TOOLS.find(([id]) => id === tool)[2] : 'Press a pick for a strum, a chuck or a ghost.';
    return {
      label: `The pattern, ${same ? this.spokenCounting(same) : 'every beat counted its own way'}. ${tip}`,
      size: [
        `--labels: ${edit ? Math.max(1, heap) : heap}`,
        `--caption: ${!edit && !same ? 15 : 0}px`,
        `--fine: ${p.fine}`,
        `--slim: ${slim[0]}; --slim-lines: ${slim[1]}`,
        `--broad: ${broad[0]}; --broad-lines: ${broad[1]}`,
        `--low: ${low[0]}; --low-lines: ${low[1]}`,
      ].join('; '),
      notes: !edit && same ? patternNoteName(p) : '',
      press: (e) => this.pressBar(e),
      move: (e) => this.moveBar(e),
      leave: () => this.leaveBar(),
      beats: p.pers.map((per, b) => ({
        per,
        still: !edit,
        notes: edit || !same ? patternNoteName(p, b, true) : '',
        recount: edit && {
          label: `Beat ${b + 1}, ${this.spokenCounting(per)}. Change it to ${this.spokenCounting(NEXT_COUNT[per])}`,
          press: () => this.change(recount(p, NEXT_COUNT[per], b)),
        },
        strokes: Array.from({ length: per }, (_, j) => {
          const i = p.first[b] + j;
          return this.oneStroke(i, marks[i], labels[i]);
        }),
      })),
    };
  },

  // How a beat is counted, in words. With swing, as long as it can be heard: next to a 1 e + a the + of a 1 + stays where it is.
  spokenCounting(per) {
    const { swing, pers } = this.state.pattern;
    const swings = swing && (per !== 2 || !pers.includes(4));
    return `${noteNameOf(per, swings).join('')}, ${countingOf(per, swings).replace('+', 'plus')}`;
  },

  oneStroke(i, m, labels) {
    const { pattern, edit, tool, now, cursor, keyed } = this.state;
    const kind = pattern.steps[i];
    const bar = this.hasBars() && (kind === 1 || (kind === 2 && tool === 'loud'));
    return {
      i,
      count: countOf(pattern, i),
      quiet: sounds(kind) || i === now ? '' : 'quiet',
      look: lookOf(pattern, i, i === now),
      // The stroke that the keys write next.
      here: !!edit && keyed && i === Math.min(cursor, pattern.steps.length - 1),
      accent: m.accent,
      dot: !!m.staccato,
      labels,
      pick: !bar && {
        ...paintedOn(pattern, i, m),
        label: strokeName(pattern, i, m),
        loud: m.loud === null ? 1 : (0.6 + m.loud * 0.005).toFixed(3),
        brush: (4 + m.brush * 0.06).toFixed(1),
        still: !!edit && tool === 'loud',
        tap: () => this.tap(i),
      },
      bar: bar && this.barValues(i, m),
    };
  },

  barValues(i, m) {
    const { pattern, tool, number } = this.state;
    const much = tool === 'loud' ? (m.loud ?? naturalVolume(pattern, i)) : m[tool];
    const label = AMOUNTS[tool] + strokeName(pattern, i);
    return {
      much,
      least: tool === 'loud' ? 5 : 0,
      label,
      exact: `${label}, type a number`,
      number: number && number.i === i ? number.text : String(much),
      focus: () => this.point(i),
      nudge: (e) => {
        const by = { ArrowUp: 5, ArrowDown: -5, PageUp: 20, PageDown: -20, Home: -100, End: 100 }[e.key];
        const to = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (by) {
          this.give([i], much + by);
        } else if (to) {
          this.focusNext(e.currentTarget, to);
        } else {
          return;
        }
        e.preventDefault();
      },
      select: (e) => {
        selectAll(e);
        this.point(i);
      },
      type: (e) => this.typeAmount(i, e.target.value),
      typed: () => this.typedAmount(i),
      key: (e) => {
        const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (by) {
          this.setState({ number: null });
          this.give([i], much + by);
        } else if (e.key !== 'Enter') {
          return;
        } else if (!this.focusNext(e.target, e.shiftKey ? -1 : 1)) {
          e.target.blur();
        }
        e.preventDefault();
      },
    };
  },
};
