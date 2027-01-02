// The app: what it knows, and how that reaches the page, the guitar and the memory of this device.
// Every part of the page has a file of its own, with what its buttons do and the values for its markup in index.html:
// header.js, strip.js, maker.js, share.js, chord-book.js, shaper.js, capo.js, after.js, and keyboard.js for the keys.

import { packChords, readChords } from '../core/chords.js';
import { INSTRUMENTS } from '../core/instruments.js';
import { miniPicture, ownPreset } from '../core/own.js';
import { patternCounting, patternNoteName, patternWords, samePattern } from '../core/pattern.js';
import { FASTEST, PLAIN_COLOURS, PRESETS, SKIN_TONES, SLOWEST, fitTempo } from '../core/presets.js';
import { saveSettings } from '../core/storage.js';
import { placeInFront } from '../stage/front-view.js';
import { NECK_BELOW } from '../stage/places.js';
import { afterPart } from './after.js';
import { stayAwake } from './awake.js';
import { capoPart } from './capo.js';
import { chordBookPart } from './chord-book.js';
import { dress } from './dress.js';
import { selectAll } from './fields.js';
import { headerPart } from './header.js';
import { howToInstall, onOffer, takeOffer } from './install.js';
import { keyboardPart } from './keyboard.js';
import { makerPart } from './maker.js';
import { boxesIn, fitName, fitNames, middleOf, setPercents } from './places.js';
import { shaperPart } from './shaper.js';
import { sharePart } from './share.js';
import { toKeep } from './state.js';
import { stripPart } from './strip.js';
import { View } from './view.js';

// From here on there is room for a window next to the guitar.
const WIDE = 700;

// In pixels. When there is too little room for all picks they become smaller, but not smaller than that.
const SMALLEST = 20;

export class App extends View {
  // state: see recall() in state.js. lesson: opens the first minute again.
  constructor(template, engine, state, lesson) {
    super(template);
    this.engine = engine;
    this.state = state;
    this.lesson = lesson;
    this.pictures = {}; // charts that are drawn already
    this.born = null; // the pattern as it was when somebody began to change it
    this.praised = new Set(); // the patterns that somebody has played for a while, see after.js
    this.onKey = this.onKey.bind(this);
    this.open = Object.fromEntries(
      ['patterns', 'you', 'keys', 'about', 'chords', 'capo', 'share'].map((name) => [name, () => this.openSheet(name)]),
    );
    this.dress();
  }

  /* ---------- the page and the guitar ---------- */

  mounted() {
    const { root, stage, song } = this.refs;
    this.engine.show({
      place: () => this.place(),
      watch: [stage, song],
      step: (now, bar) => {
        this.count(now, bar);
        this.setState({ now, bar });
      },
      say: (say) => this.setState({ say }),
      playing: (playing) => this.played(playing),
    });
    this.engine.set(this.setup());
    // That can say something as well, but what there is to say at the beginning is more important.
    this.setState({ say: this.state.say });
    // From now on the app opens instead of the first minute.
    this.keep();
    // The window about Vamp has a button for the home screen as soon as the browser offers it.
    onOffer(() => this.setState({}));
    // A number that is selected is not something to carry away.
    root.addEventListener('dragstart', (e) => e.preventDefault());
    ['keydown', 'keyup', 'pointerdown'].forEach((type) => window.addEventListener(type, this.onKey, true));
  }

  unmount() {
    clearTimeout(this.soon);
    if (this.state.playing) {
      this.engine.stop();
    }
    ['keydown', 'keyup', 'pointerdown'].forEach((type) => window.removeEventListener(type, this.onKey, true));
    super.unmount();
  }

  // Other chords in the first row can have longer names, and so can another pattern.
  flush() {
    const words = () => ['song', 'name'].map((ref) => this.refs[ref] && this.refs[ref].textContent);
    const before = words();
    super.flush();
    if (this.parts && words().join() !== before.join()) {
      this.fitWords();
    }
  }

  fitWords() {
    const { song, name } = this.refs;
    fitNames(song);
    if (name) {
      fitName(name);
    }
  }

  // Everything that the engine has to know, see set() in engine.js.
  setup() {
    const { pattern, bpm, inst, capo, bare, mono, hear, click, dark, front, left, tone } = this.state;
    const chords = this.settledSong();
    const level = this.dressed();
    const look = { bare, mono, dark, front, left, tone: SKIN_TONES[tone] };
    return { level, pattern, bpm, inst, chords, capo, hear, click, ...look };
  }

  // Where the guitar goes. The style sheet keeps a place for the hole, one for each view, and the words and the picks stand around it.
  place() {
    const { root, page, stage, slot, slotFront, top, tools, song, strip } = this.refs;
    const { inst, left, edit } = this.state;
    setPercents(root);
    this.fitWords();
    this.squeeze();
    setPercents(root, stage);
    this.measure();
    // Where things are when nobody has scrolled: the guitar stays where it is.
    const { left: x, top: y, width: w, height: h } = this.engine.canvas.getBoundingClientRect();
    const box = boxesIn({ left: x, top: y - page.scrollTop });
    const shown = tools.offsetHeight > 0;
    const low = box(strip).t;
    // What the hand must not disappear behind: on a wide page the chords stand to the side, so only the first row counts.
    const aside = shown && getComputedStyle(song).position === 'absolute';
    const words = [...root.querySelectorAll('.side .row > *, .extra > *')]
      .map(box)
      .filter((b) => b.r > b.l && b.t > h * 0.25);
    const front = middleOf(box(slotFront));
    const hole = middleOf(box(slot));
    const roof = box(top).b;
    // The neck is as dark as the name of the pattern, so it has to end above it. In the maker the name can stand at the top of the page.
    // Then the ways to count come next, and the neck may go behind them a little, because they have a colour of their own.
    const name = box(root.querySelector('.side .title')).t;
    const floor = name > roof ? name : box(root.querySelector('.count')).t + 12;
    return {
      w,
      h,
      ...hole,
      cy: Math.min(hole.cy, floor - hole.R * NECK_BELOW),
      roof,
      front: placeInFront({
        inst,
        cx: front.cx,
        most: front.R,
        high: box(aside ? tools : top).b,
        brow: box(shown ? tools : top).b,
        low,
        side: {
          l: Math.min(9999, ...words.map((b) => b.l)),
          t: Math.min(low, ...words.map((b) => b.t)),
          r: Math.max(0, ...words.map((b) => b.r)),
        },
        small: words.length && !edit ? box(root.querySelector('.second .hint')) : null,
        wide: w,
        way: left ? -1 : 1,
      }),
    };
  }

  // When a full pattern makes the page too high, the picks become smaller. What is still too much then can be scrolled.
  squeeze() {
    const { root, page, strip } = this.refs;
    root.style.setProperty('--squeeze', 1);
    const over = page.scrollHeight - page.clientHeight;
    if (over > 0) {
      const lines = getComputedStyle(strip).getPropertyValue('--lines');
      const pick = parseFloat(getComputedStyle(strip.querySelector('.pick, .track')).height);
      root.style.setProperty('--squeeze', Math.min(1, Math.max(SMALLEST / pick, 1 - over / (lines * pick))));
    }
  }

  // How many beats stand in a line, and whether there is room for whole words above a pick.
  measure() {
    const { strip } = this.refs;
    const perLine = parseInt(getComputedStyle(strip).getPropertyValue('--in-line'), 10) || 0;
    const cell = strip.querySelector('.line').offsetWidth / this.state.pattern.fine;
    const tight = cell >= 33 ? 0 : cell >= 27 ? 1 : 2;
    if (perLine !== this.state.perLine || tight !== this.state.tight) {
      this.setState({ perLine, tight });
    }
  }

  isWide() {
    return this.refs.root.offsetWidth >= WIDE;
  }

  // Your finger on the strings. A window that is open closes first.
  grab(e) {
    if (this.state.sheet) {
      if (!this.state.shaping) {
        this.openSheet('');
      }
      if (!this.isWide()) {
        return;
      }
    }
    this.engine.grab(e);
  }

  /* ---------- the pattern in hand ---------- */

  // With its name, its pick and its colours: one of the list, or one that is not saved.
  preset() {
    const { list, id, pattern, bpm, capo, edit, draft } = this.state;
    const own = edit || draft;
    if (!own) {
      return list.find((l) => l.id === id);
    }
    const chords = packChords(this.settledSong());
    return ownPreset({ ...pattern, id: own.id || 'new', name: own.name, look: own.look, bpm, chords, capo });
  }

  // The same in black and white: every pick keeps its pattern and only loses its colour.
  dressed() {
    const preset = this.preset();
    return this.state.mono ? { ...preset, theme: PLAIN_COLOURS.theme } : preset;
  }

  dress() {
    this.colours = dress(this.dressed().theme, this.state);
  }

  // For everything that comes with another pattern: its colours, its strokes, its speed, its chords.
  show(change) {
    if (this.state.shaping) {
      change = { shaping: null, song: this.settledSong(), ...change };
    }
    this.setState(change, () => {
      const { pattern, bpm, song, capo } = this.state;
      const engine = this.engine;
      this.dress();
      engine.fit();
      engine.level(this.dressed(), pattern, bpm);
      if (engine.chordList !== song || engine.capoAt !== capo) {
        engine.chords(song, capo);
      }
      this.keep();
    });
  }

  // A pattern of your own brings its chords and its capo along. The others leave yours alone.
  choose(preset) {
    const { inst, capo, sheet } = this.state;
    this.warned = false;
    this.show({
      id: preset.id,
      pattern: preset.pattern,
      bpm: preset.bpm,
      edit: null,
      draft: null,
      say: '',
      digits: null,
      at: 0,
      song: preset.chords ? readChords(preset.chords) : this.settledSong(),
      capo: preset.chords ? Math.min(preset.capo, INSTRUMENTS[inst].most) : capo,
      sheet: sheet === 'patterns' && !this.isWide() ? '' : sheet,
    });
  }

  // Other strokes. heard: one of them to play once, so that you hear what you changed.
  change(pattern, heard) {
    this.setState({ pattern, sure: false }, () => {
      this.engine.pattern(pattern);
      this.engine.fit();
      this.keep();
      if (heard !== undefined) {
        this.engine.taste(heard);
      }
    });
  }

  // Next time the app opens the way you left it.
  keep() {
    const { body, word, wedge } = this.colours;
    saveSettings(toKeep(this.state, this.settledSong(), { body, word, wedge }));
  }

  /* ---------- play, and how fast ---------- */

  playStop() {
    if (this.state.playing) {
      this.engine.stop();
      this.lookBack();
    } else {
      this.engine.play();
    }
  }

  // The music began or ended, for whatever reason: a finger on the strings stops it too.
  played(playing) {
    stayAwake(playing);
    this.setState({ playing, picked: false });
    if (playing) {
      this.beginTally();
      if (this.state.sheet === 'after') {
        this.openSheet('');
      }
    }
  }

  setTempo(x) {
    const bpm = fitTempo(x, this.state.bpm);
    this.setState({ bpm, digits: null }, () => this.keep());
    this.engine.tempo(bpm);
  }

  // The number follows your keys. As soon as it makes sense, the hand follows too.
  typeTempo(text) {
    const digits = text.replace(/\D/g, '').slice(0, 3);
    const bpm = +digits;
    this.setState({ digits });
    if (bpm >= SLOWEST && bpm <= FASTEST) {
      this.setState({ bpm }, () => this.keep());
      this.engine.tempo(bpm);
    }
  }

  /* ---------- windows ---------- */

  // Opens a window, or closes it when there is no name. bar: the chord to look at.
  // It takes the keyboard along when it opens, and gives it back when it closes.
  openSheet(sheet, bar) {
    const { shaping, at } = this.state;
    const song = this.settledSong();
    if (!this.state.sheet) {
      this.from = document.activeElement;
    }
    this.setState(
      { sheet, song, shaping: null, typing: null, answer: '', at: bar ?? Math.min(at, song.length - 1) },
      () => {
        if (shaping) {
          this.engine.chords(song, this.state.capo);
        }
        if (!sheet && this.from && this.from.isConnected) {
          this.from.focus({ preventScroll: true });
        }
      },
    );
  }

  appeared(name, element) {
    if (name === 'sheet') {
      element.focus({ preventScroll: true });
    } else if (name === 'typing') {
      element.focus();
      element.select();
    }
  }

  // A button that disappears must not take the keyboard with it.
  stayInside() {
    const on = document.activeElement;
    if (this.refs.sheet && (!on || on === document.body)) {
      this.refs.sheet.focus({ preventScroll: true });
    }
  }

  /* ---------- everything on the page ---------- */

  // The values for the markup. A window that is closed has none.
  values() {
    const { sheet, shaping } = this.state;
    const preset = this.preset();
    const strokes = this.strokeValues();
    const only = (name, values) => (sheet === name ? values() : null);
    return {
      states: this.statesOf(strokes),
      open: this.open,
      close: () => this.openSheet(''),
      grab: (e) => this.grab(e),
      move: (e) => this.engine.move(e),
      letGo: (e) => this.engine.letGo(e),
      top: this.topValues(),
      song: this.songValues(),
      side: this.state.edit ? null : this.sideValues(preset),
      maker: this.state.edit ? this.makerValues(strokes) : null,
      strip: this.stripValues(strokes),
      go: this.goValues(),
      patterns: only('patterns', () => this.patternValues()),
      you: only('you', () => this.youValues()),
      keys: only('keys', () => this.keyValues()),
      about: only('about', () => this.aboutValues()),
      chords: only('chords', () => (shaping ? null : this.chordValues())),
      shape: only('chords', () => (shaping ? this.shapeValues() : null)),
      capo: only('capo', () => this.capoValues()),
      share: only('share', () => this.shareValues()),
      after: only('after', () => this.afterValues()),
    };
  }

  // The name of the pattern, and the buttons next to it.
  sideValues(preset) {
    const { list, id, say } = this.state;
    const at = list.findIndex((l) => l.id === id);
    const near = (by) => list[(at + by + list.length) % list.length];
    return {
      name: preset.name,
      say: say || preset.hint,
      three: [near(-1), near(1), preset].map((l) => this.artOf(l)),
      word: this.wordForMake(preset),
      make: () => this.makeFromThis(),
    };
  }

  wordForMake(preset) {
    const { pattern, draft } = this.state;
    if (draft && draft.sent) {
      return 'Keep it';
    }
    if (draft || !samePattern(pattern, preset.pattern)) {
      return 'Keep this one';
    }
    return preset.own ? 'Change it' : 'Make your own';
  }

  goValues() {
    const { playing, bpm, digits, click } = this.state;
    return {
      word: playing ? 'Stop' : 'Play',
      press: () => this.playStop(),
      slower: () => this.setTempo(bpm - 5),
      faster: () => this.setTempo(bpm + 5),
      tempo: digits ?? String(bpm),
      select: selectAll,
      type: (e) => this.typeTempo(e.target.value),
      typed: () => this.setTempo(digits || bpm),
      key: (e) => {
        const by = { ArrowUp: 1, ArrowDown: -1 }[e.key];
        if (e.key === 'Enter') {
          e.target.blur();
        } else if (by) {
          e.preventDefault();
          this.setTempo(bpm + by);
        }
      },
      click,
      silent: !click,
      clickTitle: click ? 'Metronome is on. Turn it off (M)' : 'Metronome is off. Turn it on (M)',
      turnClick: () => this.setClick(!click),
      hear: this.hearingValues(),
    };
  }

  aboutValues() {
    return { ...howToInstall(), install: () => takeOffer(), lesson: () => this.lesson() };
  }

  // The window with all patterns: your own first.
  patternValues() {
    const { list } = this.state;
    const ink = this.colours.fg;
    return {
      fresh: () => this.makeNew(),
      all: [...list.filter((l) => l.own), ...PRESETS].map((l) => {
        const picture = miniPicture(l.pattern, ink);
        return {
          ...this.choiceOf(l),
          name: l.name,
          picture: picture.src,
          wide: Math.round(picture.ratio * 14),
          spoken: patternWords(l.pattern),
          counting: patternCounting(l.pattern),
          notes: patternNoteName(l.pattern) || 'all in one bar',
        };
      }),
    };
  }

  choiceOf(preset) {
    const { id, edit, draft } = this.state;
    return {
      art: this.artOf(preset),
      on: preset.id === id && !edit && !draft,
      label: `${preset.name}, ${preset.gauge ? `pick ${preset.gauge}` : 'your own'}`,
      choose: () => this.choose(preset),
    };
  }

  // The picture of a pick. tools/pictures.mjs makes them.
  artOf(preset) {
    return `url(assets/picks/${preset.own ? 'own' : preset.id}.webp)`;
  }
}

Object.assign(
  App.prototype,
  headerPart,
  stripPart,
  makerPart,
  keyboardPart,
  chordBookPart,
  shaperPart,
  capoPart,
  sharePart,
  afterPart,
);
