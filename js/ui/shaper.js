// A chord of your own: any shape, on the neck, with a name that you give it.

import { chordNames, keyOf, nameNotes, sameChord, spellNote } from '../core/chords.js';
import { saveChords } from '../core/storage.js';
import { LAST_FRET, OPEN_STRINGS, cleanName, findBarre, otherShapes, reachOf, shapeOf } from '../core/shapes.js';
import { selectAll } from './fields.js';

// How many frets can be seen at a time.
const FRETS = 5;

export const shaperPart = {
  // The song as it was before somebody began to change a shape. Whatever is saved goes by this one, until you say Keep it.
  settledSong() {
    const { shaping, song } = this.state;
    return shaping ? shaping.was : song;
  },

  // The chords that somebody made for this instrument.
  ownChords() {
    return this.state.chords.filter((c) => c.own.inst === this.state.inst);
  },

  // Begins with the chord of this bar, as it is.
  // was: the song before. from: the usual chord it is made from, which has other shapes to offer. old: a chord of your own that is changed again.
  // low: the first fret in the picture. every: the same chord changes in all other bars as well. sure: Delete was pressed once.
  shape(bar) {
    const { song, inst } = this.state;
    const c = song[bar];
    const old = c.own && !c.up && c.own.inst === inst ? c : null;
    const shape = shapeOf(inst, c);
    this.setState({
      answer: '',
      shaping: {
        was: song,
        bar,
        from: { root: c.root, kind: c.kind },
        old,
        shape,
        low: this.lowestFret(shape),
        name: old && old.own.name,
        every: true,
        sure: false,
      },
    });
  },

  lowestFret(shape) {
    const top = Math.max(...shape);
    return top <= FRETS ? 1 : Math.min(LAST_FRET - FRETS + 1, ...shape.filter((f) => f > 0));
  },

  /* ---------- what the shape is ---------- */

  // What is in your hand now, as a chord. As long as you do not write a name it is called after its notes,
  // and if you have one of that name already, it is yours.
  shaped({ was, bar, from, old, shape, name: written } = this.state.shaping) {
    const { inst } = this.state;
    const key = keyOf(was);
    const notes = shape.map((f, i) => (f < 0 ? null : OPEN_STRINGS[inst][i] + f));
    const is = nameNotes(notes, { from, key, uke: inst === 'ukulele' });
    const sound = is ? is.name : '';
    const taken = (name) =>
      this.ownChords().some(
        ({ own }) => own.name.toLowerCase() === name.toLowerCase() && !(old && old.own.name === own.name),
      );
    let auto = sound || 'My chord';
    const first = sound ? `My ${sound}` : auto;
    for (let n = 2; taken(auto); n++) {
      auto = cleanName(first).slice(0, 10).trim() + (n > 2 || !sound ? ` ${n}` : '');
    }
    const name = cleanName(written) || auto;
    const moved = String(shape) !== String(shapeOf(inst, from));
    // Nothing is different: then it is still the usual chord.
    const usual = !moved && name === chordNames(was.map((c, i) => (i === bar ? from : c)))[bar];
    const { root, kind } = is || from;
    return {
      auto,
      sound,
      name,
      moved,
      usual,
      key,
      taken: taken(name),
      chord: usual ? from : { root, kind, own: { name, inst, shape }, up: 0 },
    };
  },

  // The song with this chord in it.
  songWith(shaping) {
    const { was, bar, every } = shaping;
    const { chord } = this.shaped(shaping);
    return was.map((c, i) => (i === bar || (every && sameChord(c, was[bar])) ? chord : c));
  },

  otherWays({ from } = this.state.shaping) {
    const { inst } = this.state;
    return [shapeOf(inst, from), ...otherShapes(inst, from)];
  },

  /* ---------- changing it ---------- */

  // It counts at once, also while the music plays.
  reshape(change, quiet) {
    const shaping = { ...this.state.shaping, sure: false, ...change };
    const song = this.songWith(shaping);
    this.setState({ shaping, song, answer: '' }, () => {
      if (change.name !== undefined) {
        return;
      }
      this.engine.chords(song, this.state.capo);
      if (!quiet) {
        this.engine.hear(song[shaping.bar]);
      }
    });
  },

  // A tap on a fret puts the finger there, or takes it away. A tap above the nut opens or mutes the string: fret 0.
  press(string, fret) {
    const shape = this.state.shaping.shape.slice();
    const was = shape[string];
    shape[string] = fret ? (was === fret ? 0 : fret) : was ? 0 : -1;
    if (shape.some((f) => f >= 0)) {
      this.reshape({ shape });
    }
  },

  // The whole hand one fret up or down. Strings that nobody presses stay as they are.
  slide(by) {
    const { shape, low } = this.state.shaping;
    const next = shape.map((f) => (f > 0 ? f + by : f));
    const fits = next.every((f, i) => shape[i] <= 0 || (f >= 1 && f <= LAST_FRET));
    if (fits && low + by >= 1 && low + by <= LAST_FRET - FRETS + 1) {
      this.reshape({ shape: next, low: low + by });
    }
  },

  takeShape(shape) {
    this.reshape({ shape, low: this.lowestFret(shape) });
  },

  // From fret to fret with the arrow keys.
  walkFrets(e) {
    const { shaping, left } = this.state;
    const strings = shaping.shape.length;
    const side = left ? -1 : 1;
    const by = { ArrowRight: side, ArrowLeft: -side, ArrowDown: strings, ArrowUp: -strings }[e.key];
    if (!by) {
      return;
    }
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll('.cell')];
    const at = all.indexOf(document.activeElement);
    const to = at + by;
    const sameRow = Math.floor(at / strings) === Math.floor(to / strings);
    if (at >= 0 && all[to] && (Math.abs(by) === strings || sameRow)) {
      all[to].focus();
    }
  },

  /* ---------- keep it, or not ---------- */

  keepShape() {
    const { shaping, chords, inst } = this.state;
    const is = this.shaped();
    const song = this.songWith(shaping);
    if (is.usual) {
      return this.dropShape(song);
    }
    if (is.taken) {
      return this.setState({ answer: `You already have a ${is.name}. Give this one another name.` });
    }
    const { old } = shaping;
    const at = old ? chords.findIndex(({ own }) => own.inst === inst && own.name === old.own.name) : -1;
    const all = chords.slice();
    all.splice(at < 0 ? all.length : at, 1, is.chord);
    this.setState({ chords: saveChords(all) });
    this.dropShape(song, 'Kept. It is one of yours now.');
  },

  // Back to the window with the chords, with this song.
  dropShape(song, answer = '') {
    this.setState({ shaping: null, song, answer }, () => {
      this.engine.chords(song, this.state.capo);
      this.keep();
      this.stayInside();
    });
  },

  // The first press only asks.
  forgetShape() {
    const { shaping, chords, inst } = this.state;
    const { was, old, from, sure } = shaping;
    if (!sure) {
      return this.setState({ shaping: { ...shaping, sure: true } });
    }
    const others = chords.filter(({ own }) => own.inst !== inst || own.name !== old.own.name);
    this.setState({ chords: saveChords(others) });
    this.dropShape(
      was.map((c) => (sameChord(c, old) ? from : c)),
      'Gone. This is the usual one.',
    );
  },

  /* ---------- the values for the page ---------- */

  shapeValues() {
    const { shaping, song, inst, left } = this.state;
    const { was, bar, old, shape, low, name, every, sure } = shaping;
    const is = this.shaped();
    const n = shape.length;
    const open = OPEN_STRINGS[inst];
    const note = (pitch) => spellNote(is.key, pitch % 12);
    const barre = findBarre(shape);
    const ways = this.otherWays();
    const way = ways.findIndex((w) => String(w) === String(shape)) + 1;
    return {
      cancel: () => this.dropShape(was),
      keep: () => this.keepShape(),
      walk: (e) => this.walkFrets(e),
      label: `Where your fingers go. Thick string first, from fret ${low} to fret ${low + FRETS - 1}`,
      size: `direction: ${left ? 'rtl' : 'ltr'}; --strings: ${n}; --nut: ${low === 1 ? 6 : 2}px`,
      // Above the nut: a circle for an open string, a cross for a muted one.
      tops: shape.map((f, i) => ({
        sign: f < 0 ? '\u00d7' : '\u25cb',
        look: f > 0 ? 'pressed' : '',
        on: f === 0,
        label: `String ${n - i}${f < 0 ? ' is muted. Let it ring' : f ? `, fret ${f}. Take the finger off` : ' is open. Mute it'}`,
        press: () => this.press(i, 0),
      })),
      rows: Array.from({ length: FRETS }, (_, r) => ({
        fret: low + r,
        cells: shape.map((f, i) => ({
          on: f === low + r,
          stop: f === low + r ? 0 : -1,
          thick: `${n === 6 ? (4 - i * 0.4).toFixed(1) : 2.6}px`,
          label: `String ${n - i}, fret ${low + r}, ${note(open[i] + low + r)}`,
          press: () => this.press(i, low + r),
        })),
      })),
      notes: shape.map((f, i) => (f < 0 ? '' : note(open[i] + f))),
      barre: barre && `--at: ${barre.fret - low}; --from: ${barre.from}; --across: ${barre.to - barre.from}`,
      name: name ?? is.auto,
      auto: is.auto,
      select: selectAll,
      rename: (e) => this.reshape({ name: e.target.value }),
      key: (e) => e.key === 'Enter' && this.keepShape(),
      words: this.wordsForShape(is),
      hear: () => this.engine.hear(song[bar]),
      another: ways.length > 1 && {
        label: `Another way to play it${way ? `, this is ${way} of ${ways.length}` : ''}`,
        which: way ? `${way} of ${ways.length}` : '',
        press: () => this.takeShape(ways[way % ways.length]),
      },
      down: () => this.slide(-1),
      up: () => this.slide(1),
      // The same chord comes more than once: change all of them, or only this one.
      where: was.filter((c) => sameChord(c, was[bar])).length > 1 && {
        every,
        once: !every,
        everyWord: `Every ${chordNames(was, inst)[bar]}`,
        onceWord: `Only bar ${bar + 1}`,
        takeEvery: () => this.reshape({ every: true }, true),
        takeOnce: () => this.reshape({ every: false }, true),
      },
      usual: is.moved && (() => this.takeShape(shapeOf(inst, shaping.from))),
      forget: old && (() => this.forgetShape()),
      forgetWord: sure ? 'Sure?' : 'Delete',
    };
  },

  wordsForShape({ moved, sound }) {
    const { answer, shaping } = this.state;
    if (answer) {
      return answer;
    }
    if (!moved && !shaping.old) {
      return 'Tap a fret to put a finger there. Tap above the nut to mute a string.';
    }
    const { fingers, frets } = reachOf(shaping.shape);
    return (
      (sound ? `These notes make ${sound}.` : 'These notes have no common name. Make one up.') +
      (fingers > 4 ? ` It takes ${fingers} fingers!` : frets > 4 ? ' That is a long stretch.' : '')
    );
  },
};
