// After you stop: what your hand has done, in friendly numbers. Only after about a minute, once for a pattern, and not while one is being made.

import { countOf } from '../core/pattern.js';
import { drawTrail, partInTrail } from '../core/trail.js';

// This long somebody has to play, in seconds.
const LONG = 50;

const NUMBERS = 'no one two three four five six seven eight nine ten eleven twelve'.split(' ');

const inWords = (n) => NUMBERS[n] || String(n);
const many = (n, thing) => `${thing}${n === 1 ? '' : 's'}`;
const capital = (text) => text[0].toUpperCase() + text.slice(1);

export const afterPart = {
  // strokes: how many ghosts, strums, chucks and rests. last: the last stroke that was counted, from the beginning of the music.
  beginTally() {
    this.tally = { strokes: [0, 0, 0, 0], last: -1, began: 0 };
  },

  // The hand is at stroke i now. The bar before the first one does not count. A slow phone can miss a stroke or two, so everything since the last one counts.
  count(i, bar) {
    const { tally } = this;
    const { steps } = this.state.pattern;
    const n = steps.length;
    if (!tally || i < 0 || bar < 0) {
      return;
    }
    const at = bar * n + i;
    // Another pattern begins from the top.
    const from = at <= tally.last ? at : Math.max(tally.last + 1, at - n + 1);
    for (let k = from; k <= at; k++) {
      tally.strokes[steps[k % n]]++;
    }
    tally.last = at;
    tally.began = tally.began || performance.now();
  },

  // Somebody pressed Stop. Who practises stops often, so the same pattern does not come up twice.
  lookBack() {
    const { edit, sheet } = this.state;
    const { strokes, began } = this.tally;
    const { name } = this.preset();
    const seconds = began ? (performance.now() - began) / 1000 : 0;
    if (seconds >= LONG && !edit && !sheet && !this.praised.has(name)) {
      this.praised.add(name);
      this.setState({ played: { strokes, minutes: Math.max(1, Math.round(seconds / 60)) } });
      this.openSheet('after');
    }
  },

  afterValues() {
    const { played, pattern } = this.state;
    const { name } = this.preset();
    const { minutes, strokes } = played;
    const [ghosts, strums, chucks, rests] = strokes;
    const long = minutes === 1 ? 'A minute' : `${capital(inWords(minutes))} minutes`;
    return {
      time: `${long} of ${name}.`,
      counts: [
        [strums, 'strum'],
        [chucks, 'chuck'],
        [rests, 'rest'],
        [ghosts, 'ghost'],
        [0, 'wrong one'],
      ]
        .filter(([n], i, all) => n || i === all.length - 1)
        .map(([n, thing]) => ({ n, thing: many(n, thing) })),
      trail: drawTrail(pattern, this.colours).src,
      spoken: this.spokenTrail(),
      again: () => this.playStop(),
      other: () => this.openSheet('patterns'),
    };
  },

  // The same picture for people who listen to the page.
  spokenTrail() {
    const { pattern: p } = this.state;
    const shown = p.steps.slice(0, partInTrail(p).strokes);
    const counts = shown.map((_, i) => countOf(p, i).replace('+', 'plus')).join(' ');
    const kinds = [
      [1, 'strum'],
      [2, 'chuck'],
      [3, 'rest'],
      [0, 'ghost'],
    ]
      .map(([kind, thing]) => [shown.filter((k) => k === kind).length, thing])
      .filter(([k]) => k)
      .map(([k, thing]) => `${inWords(k)} ${many(k, thing)}`);
    return `The path of your hand over ${counts}: ${kinds.join(', ')}, over and over`;
  },
};
