// The two minute tour (slides.html) and the page about everything (about.html): pages to swipe through, and above the words the
// guitar from the app, which shows what they are about. What the pages say, and what the guitar does, is in core/tour.js.

import { drawChart } from '../core/chart.js';
import { chordNames, readChords } from '../core/chords.js';
import { LABELS } from '../core/own.js';
import { changePattern, countOf, makePattern, patternWords, samePattern, surprisePattern } from '../core/pattern.js';
import { PLAIN_COLOURS, PRESETS, SKIN_TONES } from '../core/presets.js';
import { placeInFront } from '../stage/front-view.js';
import { coloursOf, dress } from './dress.js';
import { boxesIn, setPercents } from './places.js';
import { FIRST_SONG } from './state.js';
import { lookOf, marksOf, paintedOn, strokeName } from './strokes.js';
import { View } from './view.js';

// The guitar on a page that says nothing else about it.
const USUAL = {
  level: 'campfire',
  inst: 'guitar',
  capo: 0,
  front: false,
  bare: false,
  mono: false,
  hear: 'ring',
};

// The pattern on the page about your own patterns, until somebody taps on it.
const OWN = { per: 2, beats: 4, steps: [1, 0, 1, 1, 0, 1, 2, 1] };

// How many picks stand in a line. It depends on how a beat is counted, so that a line ends where a beat ends.
const ROWS = { 3: 6, 6: 6 };
const ROW = 8;

// What a tap makes of a ghost, a strum and a chuck.
const NEXT_KIND = [1, 2, 0];

const KEYS = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 };

const pair = ([big, small]) => ({ big, small });
const lesson = ([head, ...parts]) => ({
  head,
  parts: parts.map((x) => (Array.isArray(x) ? { list: x } : { text: x })),
});

export class Tour extends View {
  // pages: one of the lists in core/tour.js. title: what the whole thing is called. other: the address of the other one.
  // saved: how the app was left, or nothing.
  constructor(template, engine, { pages, title, other, saved }) {
    super(template);
    this.engine = engine;
    this.pages = pages;
    this.title = title;
    this.other = other;
    this.calm = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.charts = {}; // pictures of chords that are drawn already
    this.onKey = this.onKey.bind(this);
    // The hand on the screen is yours: the same skin, and the same side.
    const { left, tone, dark } = saved || {};
    this.hand = { left: left === true, tone: SKIN_TONES[tone] ? tone : 2 };
    // picked: the button that was pressed on every page. loud: the sound is on. own: the pattern that can be tapped.
    this.state = {
      page: 0,
      picked: pages.map(() => 0),
      dark: dark === true,
      loud: false,
      own: makePattern(OWN),
      note: '',
    };
  }

  mounted() {
    const w = (this.was = this.scene());
    dress(w.look.theme, w);
    this.engine.show({
      place: () => this.place(),
      step: (i, bar) => this.mark(i, bar),
      playing: (loud) => this.heard(loud),
    });
    this.engine.set({ ...w, level: w.look, chords: readChords(w.chords), tone: SKIN_TONES[w.tone] });
    this.move();
    ['keydown', 'pointerdown'].forEach((type) => window.addEventListener(type, this.onKey, true));
  }

  /* ---------- the guitar ---------- */

  // How the guitar looks on a page, with the button that was pressed there.
  scene(page = this.state.page) {
    const { dark, own, picked } = this.state;
    const { s, tries = [] } = this.pages[page];
    const [, change] = tries[picked[page]] || [];
    const w = { ...USUAL, ...this.hand, dark, ...s, ...change };
    const preset = PRESETS.find(({ id }) => id === w.level);
    return {
      ...w,
      look: w.mono ? { ...preset, theme: PLAIN_COLOURS.theme } : preset,
      pattern: w.make ? own : w.p ? makePattern(w.p) : preset.pattern,
      bpm: w.bpm || preset.bpm,
      chords: w.chords || FIRST_SONG[w.inst],
    };
  }

  // Tells the guitar what is different now, and nothing else.
  apply() {
    const { engine, was } = this;
    const w = (this.was = this.scene());
    const differs = (...names) => names.some((name) => w[name] !== was[name]);
    dress(w.look.theme, w);
    if (differs('inst')) {
      engine.instrument(w.inst);
    }
    if (differs('left', 'tone')) {
      engine.hand(w.left, SKIN_TONES[w.tone]);
    }
    if (differs('front')) {
      engine.view(w.front);
    }
    if (differs('bare')) {
      engine.fingers(w.bare);
    }
    if (differs('mono')) {
      engine.plain(w.mono);
    }
    if (differs('dark')) {
      engine.dark(w.dark);
    }
    if (differs('hear')) {
      engine.sounds(w.hear);
    }
    if (differs('chords', 'capo')) {
      engine.chords(readChords(w.chords), w.capo, true);
    }
    if (differs('level', 'mono', 'bpm') || !samePattern(w.pattern, was.pattern)) {
      engine.level(w.look, w.pattern, w.bpm);
    }
    engine.fit();
  }

  // Where the guitar goes: above the words of this page. The page may still be on its way, so this is where the words are going to be.
  place() {
    const { root, pages, top } = this.refs;
    setPercents(root);
    const canvas = this.engine.canvas.getBoundingClientRect();
    const { width: w, height: h } = canvas;
    const box = boxesIn(canvas);
    const page = this.at();
    const words = page.querySelector('.words');
    const { inst, left } = this.scene();
    const tall = w / h < 1.1;
    const roof = box(top).b;
    const floor = Math.max(Math.min(box(root).t + words.offsetTop, h), roof + h * 0.13);
    const most = tall ? w * 0.28 : Math.min(w * 0.104, h * 0.2);
    const cx = tall ? w * (left ? 0.59 : 0.41) : left ? Math.min(w * 0.46, h) : Math.max(w * 0.54, w - h);
    const R = Math.max(26, Math.min(most, (floor - 8) / (tall ? 3.7 : 4.05)));
    // On a page that is higher than the window, the words run through the line at the bottom.
    root.toggleAttribute('data-tall', page.offsetHeight > pages.clientHeight + 1);
    return {
      w,
      h,
      cx,
      cy: floor - R * (tall ? 1.2 : 1.7),
      R,
      roof,
      front: placeInFront({
        inst,
        cx: tall ? w / 2 : cx,
        most,
        high: roof + 8,
        brow: roof + 8,
        low: floor,
        side: { l: words.offsetLeft, t: floor, r: words.offsetLeft + words.offsetWidth },
        wide: w,
        way: left ? -1 : 1,
      }),
    };
  }

  // The hand moves without a sound, unless somebody has asked their device for less movement.
  move() {
    if (!this.calm.matches) {
      this.engine.mime();
    }
  }

  turnSound() {
    if (this.state.loud) {
      this.engine.stop();
    } else {
      this.engine.play();
    }
  }

  // The sound went on or off, by a button, a key, or because somebody left for another window.
  heard(loud) {
    this.setState({ loud });
    if (!loud) {
      this.move();
    }
  }

  // The stroke that is played right now, and its chord. This comes many times a second, so only two marks move.
  mark(i, bar) {
    this.refs.pages.querySelectorAll('[data-now]').forEach((el) => el.removeAttribute('data-now'));
    if (i >= 0) {
      const strokes = this.at().querySelectorAll('.stroke');
      const chords = this.at().querySelectorAll('.chord');
      [strokes[i], chords[Math.max(0, bar) % chords.length]]
        .filter(Boolean)
        .forEach((el) => el.setAttribute('data-now', ''));
    }
  }

  /* ---------- from page to page ---------- */

  at(page = this.state.page) {
    return this.refs.pages.children[page];
  }

  turn(page) {
    if (page !== this.state.page) {
      this.setState({ page, note: '' }, () => this.apply());
    }
  }

  // The page that fills most of the window is the one that counts. On the way to a page nothing in between does.
  scrolled() {
    const { scrollTop, clientHeight, children } = this.refs.pages;
    if (this.heading !== undefined) {
      if (Math.abs(this.at(this.heading).offsetTop - scrollTop) > 3) {
        return;
      }
      this.heading = undefined;
    }
    const over = [...children].filter((one) => one.offsetTop <= scrollTop + clientHeight / 2);
    const page = Math.max(0, over.length - 1);
    // Whoever reads what is explained knows how to scroll, so the line at the bottom makes room for the words.
    this.refs.root.toggleAttribute('data-reading', scrollTop > children[page].offsetTop + clientHeight / 2);
    this.turn(page);
  }

  go(page) {
    const to = Math.max(0, Math.min(this.pages.length - 1, page));
    const far = Math.abs(to - this.state.page) > 1;
    this.heading = to;
    this.turn(to);
    this.refs.pages.scrollTo({
      top: this.at(to).offsetTop,
      behavior: far || this.calm.matches ? 'auto' : 'smooth',
    });
    clearTimeout(this.soon);
    this.soon = setTimeout(() => {
      this.heading = undefined;
      this.scrolled();
    }, 1100);
  }

  // One page down or up. A page that is higher than the window is read to its end first. To the left and to the right it goes at once.
  step(by) {
    const { pages } = this.refs;
    const page = this.at();
    const above = pages.scrollTop - page.offsetTop;
    const rest = by > 0 ? page.offsetHeight - pages.clientHeight - above : above;
    if (this.heading === undefined && rest > 8) {
      pages.scrollBy({ top: by * Math.min(rest, pages.clientHeight * 0.7), behavior: 'smooth' });
    } else {
      this.go(this.state.page + by);
    }
  }

  // The space bar turns the sound on and off, also right after a click on some other button. Only who walks from button to button
  // with the Tab key presses them with it.
  onKey(e) {
    if (e.type === 'pointerdown' || e.key === 'Tab') {
      this.walking = e.type === 'keydown';
      this.refs.root.toggleAttribute('data-walk', this.walking);
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey) {
      return;
    }
    const button = e.target.closest && e.target.closest('button');
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      this.go(this.state.page + KEYS[e.key]);
    } else if (e.key in KEYS) {
      this.step(KEYS[e.key]);
    } else if (e.key === 'Home' || e.key === 'End') {
      this.go(e.key === 'Home' ? 0 : this.pages.length - 1);
    } else if (e.key === ' ' && !(button && this.walking)) {
      if (button) {
        button.blur();
      }
      if (!e.repeat) {
        this.turnSound();
      }
    } else {
      return;
    }
    e.preventDefault();
  }

  /* ---------- what the buttons do ---------- */

  press(page, i) {
    const [, change] = this.pages[page].tries[i];
    if (page !== this.state.page) {
      this.go(page);
    }
    if (change.dice) {
      this.setState({ own: surprisePattern(this.state.own, true) }, () => this.apply());
    } else {
      this.setState({ picked: this.withPicked(page, i) }, () => this.apply());
    }
  }

  withPicked(page, i) {
    return this.state.picked.map((was, j) => (j === page ? i : was));
  }

  tap(i) {
    const { own } = this.state;
    const steps = own.steps.slice();
    steps[i] = NEXT_KIND[steps[i]];
    this.setState({ own: changePattern(own, { steps }) }, () => this.apply());
  }

  // The moon and the sun. On the page about colours they press the button that fits.
  turnLights() {
    const { page, picked } = this.state;
    const now = this.scene();
    const dark = !now.dark;
    const fits = (this.pages[page].tries || []).findIndex(([, s]) => s.dark === dark && !!s.mono === now.mono);
    this.setState({ dark, picked: fits < 0 ? picked : this.withPicked(page, fits) }, () => this.apply());
  }

  async copy() {
    const link = new URL('./', window.location.href).href;
    try {
      await navigator.clipboard.writeText(link);
      this.tell('The link is copied. Who do you know that is afraid of strumming?');
    } catch (e) {
      this.tell(link);
    }
  }

  tell(note) {
    this.setState({ note });
    clearTimeout(this.gone);
    this.gone = setTimeout(() => this.setState({ note: '' }), 4200);
  }

  /* ---------- the values for the page ---------- */

  values() {
    const { page, loud, note } = this.state;
    const { dark } = this.scene();
    const last = this.pages.length - 1;
    return {
      title: this.title,
      pages: this.pages.map((g, i) => this.pageValues(g, i)),
      scrolled: () => this.scrolled(),
      way: `scaleX(${(page / last).toFixed(4)})`,
      next: page < last && (() => this.step(1)),
      note,
      copy: () => this.copy(),
      sound: { on: loud, off: !loud, label: loud ? 'Sound off' : 'Sound on', press: () => this.turnSound() },
      lights: { on: !dark, off: dark, label: dark ? 'Lights on' : 'Lights off', press: () => this.turnLights() },
    };
  }

  // more: everything that is not only words. It stands below them, or next to them on a wide page.
  pageValues(g, i) {
    const scene = g.strip || g.song ? this.scene(i) : null;
    const tries = g.tries && !g.picks && this.tryValues(g, i);
    const parts = {
      chips: g.chips && this.chipValues(),
      facts: g.facts && g.facts.map(pair),
      steps: g.steps && {
        look: g.dots ? 'dots' : '',
        list: g.steps.map((text, j) => ({ n: g.dots ? '' : j + 1, text })),
      },
      rows: g.rows && !g.tries && g.rows.map(pair),
      keys: g.keys && this.keyValues(g.keys),
      song: g.song && this.songValues(scene),
      tin: g.picks && this.tinValues(g, i),
      strip: g.strip && this.stripValues(g, scene),
      tries,
      foot: g.foot,
      end: g.last && { word: g.other, to: this.other },
    };
    const more = Object.values(parts).some(Boolean) && parts;
    return {
      look: [!more && 'alone', g.long && 'long', g.strip && tries && tries.list.length > 3 && 'busy']
        .filter(Boolean)
        .join(' '),
      here: i === this.state.page,
      name: g.name || g.cap,
      logo: g.logo,
      cap: g.cap,
      title: !i && g.head,
      head: i && g.head,
      text: g.text,
      side: g.rows && g.tries && g.rows.map(pair),
      more,
      // At the end of what is explained: on to the next page, or back to the list of all of them.
      learn: g.learn && {
        lessons: g.learn.map(lesson),
        name: this.pages[i + 1].name,
        next: () => this.go(i + 1),
        all: () => this.go(0),
      },
    };
  }

  chipValues() {
    return this.pages.slice(1, -1).map(({ name }, j) => ({ word: name, press: () => this.go(j + 1) }));
  }

  // The names of the ways to count are written like the counts below a pick.
  tryValues({ tries }, i) {
    return {
      look: /^1/.test(tries[0][0]) ? 'counts' : '',
      list: tries.map(([word, change], j) => ({
        word,
        on: change.dice ? undefined : this.state.picked[i] === j,
        press: () => this.press(i, j),
      })),
    };
  }

  tinValues({ tries }, i) {
    const { name, hint } = PRESETS[this.state.picked[i]];
    const picks = tries.map(([word, { level }], j) => ({
      word,
      on: this.state.picked[i] === j,
      art: `url(assets/picks/${level}.webp)`,
      press: () => this.press(i, j),
    }));
    return { picks, name, hint };
  }

  keyValues(keys) {
    return keys.map(([words, what]) => ({
      what,
      keys: words.map((word) => ({ word, look: word === '\u2026' ? 'to' : '' })),
    }));
  }

  // Every chord has two pictures: one for a light card, and one for the moment when it sounds and its card is dark.
  songValues({ chords, inst, look, dark, mono }) {
    const { fg, body } = coloursOf(look.theme, { dark, mono });
    const list = readChords(chords);
    const draw = (c, ink) => {
      const key = [chords, list.indexOf(c), ink].join();
      this.charts[key] = this.charts[key] || drawChart(inst, c, { ink, dot: ink }).src;
      return this.charts[key];
    };
    return chordNames(list, inst).map((name, j) => ({ name, art: draw(list[j], fg), lit: draw(list[j], body) }));
  }

  stripValues(g, { pattern: p, make }) {
    const marks = marksOf(p);
    return {
      look: g.tags ? 'tags' : g.strip > 1 ? 'two' : '',
      // Picks that cannot be tapped are only a picture.
      role: make ? 'group' : 'img',
      label: make ? 'Your pattern' : patternWords(p),
      row: ROWS[p.per] || ROW,
      all: p.steps.length,
      strokes: p.steps.map((_, i) => {
        const m = marks[i];
        const words = [m.brush && LABELS.brush[0], m.part && LABELS[m.part][0], m.palm && LABELS.palm[0]];
        return {
          ...paintedOn(p, i, m),
          look: lookOf(p, i),
          label: strokeName(p, i, m),
          count: countOf(p, i),
          loud: m.loud === null ? 1 : (0.6 + m.loud * 0.005).toFixed(3),
          over: (words.some(Boolean) || m.accent || m.staccato) && {
            accent: m.accent,
            words: words.filter(Boolean).join('\n'),
            dot: m.staccato,
          },
          still: !make,
          tap: () => this.tap(i),
        };
      }),
    };
  }
}
