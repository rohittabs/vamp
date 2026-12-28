// The window with the capo: where it is, and what that does to the chords.

import { chordNames, transpose } from '../core/chords.js';
import { INSTRUMENTS } from '../core/instruments.js';

// The neck in the picture: how high it is, and which part of its length the nut is away from the left end.
const HIGH = 112;
const NUT = 0.13;

const percent = (share) => `${(share * 100).toFixed(2)}%`;

export const capoPart = {
  // Keep the shapes, and the song goes up with the capo. Or keep the sound, and the shapes change instead.
  setCapo(fret) {
    const { song, capo, keep } = this.state;
    if (fret === capo) {
      return;
    }
    const next = keep === 'sound' ? transpose(song, capo - fret) : song;
    this.setSong(next, { more: { capo: fret }, heard: next[this.state.at] });
  },

  setKeep(keep) {
    this.setState({ keep }, () => this.keep());
  },

  // Where a fret is on the picture of the neck, from 0 to 1. They get closer together, as on the real thing.
  fretAt(fret) {
    const { most } = INSTRUMENTS[this.state.inst];
    return NUT + ((1 - NUT) * (1 - 2 ** (-fret / 12))) / (1 - 2 ** (-most / 12));
  },

  // The neck as you see it from above: the nut on the left, and the thick string next to you.
  neckPicture() {
    const { inst } = this.state;
    const { most, strings } = INSTRUMENTS[inst];
    const { hole, inlay } = this.dressed().theme;
    const wide = this.neckWidth();
    const key = ['neck', inst, hole, inlay, wide].join();
    if (!this.pictures[key]) {
      const n = strings.length;
      const nut = NUT * wide;
      const middle = HIGH / 2;
      const x = (fret) => this.fretAt(fret) * wide;
      const frets = Array.from({ length: most }, (_, i) => `M${(x(i + 1) - 1).toFixed(1)} 5V107`).join('');
      const dots = (n === 6 ? [3, 5, 7, 9] : [5, 7]).map(
        (f) => `<circle cx="${((x(f - 1) + x(f)) / 2).toFixed(1)}" cy="${middle}" r="6"/>`,
      );
      const lines = strings.map(({ kind }, i) => {
        const y = (middle - (i - (n - 1) / 2) * (n === 6 ? 16.4 : 23)).toFixed(1);
        const colour = ['#e4e9ef', '#dba76c', '#f8f1e2'][kind];
        return `<path d="M0 ${y}H${wide}" stroke="${colour}" stroke-width="${n === 6 ? 4 - i * 0.5 : 2.6}"/>`;
      });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${wide} ${HIGH}" preserveAspectRatio="none">
        <path d="M0 12Q24 0 ${nut} 5V107Q24 112 0 100Z" fill="${hole}" opacity=".78"/>
        <path d="M${nut} 5H${wide}V107H${nut}Z" fill="${hole}"/>
        <path d="${frets}" stroke="#fff" stroke-opacity=".5" stroke-width="2.6"/>
        <g fill="${inlay}">${dots.join('')}</g>${lines.join('')}
        <path d="M${nut} 4V108" stroke="#fffaf0" stroke-width="7"/></svg>`;
      this.pictures[key] = `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
    }
    return this.pictures[key];
  },

  // As wide as the window will be, so that the dots stay round: see .capo-book in css/sizes.css.
  neckWidth() {
    const { offsetWidth: w, offsetHeight: h } = this.refs.root;
    return w >= 640 && h <= 700 && w * 10 >= h * 11 ? Math.round(Math.min(780, w * 0.9)) - 36 : 380;
  },

  capoValues() {
    const { song, inst, capo, keep, left } = this.state;
    const { most } = INSTRUMENTS[inst];
    const names = chordNames(song, inst);
    const sounds = this.soundsLike();
    const at = (fret) => this.fretAt(fret);
    return {
      title: capo ? `Capo on ${capo}` : 'No capo',
      direction: left ? 'rtl' : 'ltr',
      wood: this.neckPicture(),
      flip: left ? 'scaleX(-1)' : 'none',
      // Just before the fret, like a real one.
      at: percent(capo ? at(capo) - (at(capo) - at(capo - 1)) * 0.3 : 0.05),
      look: capo ? '' : 'none',
      frets: Array.from({ length: most + 1 }, (_, fret) => ({
        word: fret || 'Off',
        label: fret ? `Capo on fret ${fret}` : 'No capo',
        on: fret === capo,
        wide: percent(fret ? at(fret) - at(fret - 1) : at(0)),
        press: () => this.setCapo(fret),
      })),
      pairs: names
        .map((play, i) => ({ play, sound: sounds[i] }))
        .filter(({ play }, i, all) => all.findIndex((pair) => pair.play === play) === i),
      shapes: keep === 'shape',
      sound: keep === 'sound',
      keepShapes: () => this.setKeep('shape'),
      keepSound: () => this.setKeep('sound'),
      note:
        keep === 'shape'
          ? 'Your fingers do the same. The song goes up with the capo.'
          : 'The song stays where it is. Your fingers get other shapes.',
    };
  },
};
