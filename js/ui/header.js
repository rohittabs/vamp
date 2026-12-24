// The first rows of the page: the logo, the picks, the buttons for the hand and the look, and the chords of the song.
// The window "Your hand, your view" has the same buttons once more, for pages that have no room for all of them.

import { chordNames, chordSign, spokenChord } from '../core/chords.js';
import { INSTRUMENTS } from '../core/instruments.js';
import { PRESETS, SKIN_TONES } from '../core/presets.js';
import { SHORTCUTS } from '../core/shortcuts.js';

// A song is shown four bars at a time, like the lines of a song sheet.
const ROW = 4;

export const headerPart = {
  /* ---------- what the buttons do ---------- */

  setInstrument(inst) {
    const s = this.state;
    if (inst === s.inst) {
      return;
    }
    const capo = Math.min(s.capo, INSTRUMENTS[inst].most);
    const song = this.settledSong();
    const say = `${inst === 'guitar' ? 'Six' : 'Four'} strings. Same hand.`;
    this.setState({ inst, capo, song, shaping: null, say }, () => {
      this.engine.instrument(inst);
      this.engine.chords(song, capo);
      this.keep();
    });
  },

  setBare(bare) {
    const say = bare
      ? 'Down with the nails of two fingers, up with the nail of your thumb.'
      : 'With a pick. Hold it loosely.';
    this.engine.fingers(bare);
    this.setState({ bare, say }, () => this.keep());
  },

  setFront(front) {
    this.setState({ front }, () => this.keep());
    this.engine.view(front);
  },

  setHand(left, tone) {
    this.setState({ left, tone }, () => {
      this.engine.hand(left, SKIN_TONES[tone]);
      this.keep();
    });
  },

  setDark(dark) {
    this.setState({ dark }, () => {
      this.dress();
      this.engine.dark(dark);
      this.keep();
    });
  },

  setMono(mono) {
    this.setState({ mono }, () => {
      const { pattern, bpm } = this.state;
      this.dress();
      this.engine.plain(mono);
      this.engine.level(this.dressed(), pattern, bpm);
      this.keep();
    });
  },

  setClick(click) {
    this.setState({ click }, () => this.keep());
    this.engine.click(click);
  },

  setMuted(muted) {
    this.setState({ muted });
    this.engine.muted(muted);
  },

  /* ---------- the values for the page ---------- */

  topValues() {
    const { inst, bare, front, dark, mono } = this.state;
    // A button that turns something around says what it turns it to.
    const turns = (label, key, press) => ({ label, title: `${label} (${key})`, press });
    return {
      picks: PRESETS.map((l) => this.choiceOf(l)),
      guitar: inst === 'guitar',
      ukulele: inst === 'ukulele',
      takeGuitar: () => this.setInstrument('guitar'),
      takeUkulele: () => this.setInstrument('ukulele'),
      pick: !bare,
      bare,
      takePick: () => this.setBare(false),
      useFingers: () => this.setBare(true),
      front,
      eyes: turns(front ? 'See it with your own eyes' : 'See it from the front', 'V', () => this.setFront(!front)),
      dark,
      bright: !dark,
      lights: turns(dark ? 'Lights on' : 'Lights off', 'N', () => this.setDark(!dark)),
      tint: turns(mono ? 'In colour' : 'Black and white', 'B', () => this.setMono(!mono)),
    };
  },

  songValues() {
    const { song, inst, capo, playing, picked, bar, now, pattern, mono, dark } = this.state;
    const { body, fg } = this.colours;
    const inlay = this.dressed().theme.inlay;
    const clamp = capo ? inlay : '';
    const n = song.length;
    const names = chordNames(song, inst);
    // When a line has been played the next one comes. A last line that is not full shows the beginning again.
    const at = Math.max(0, bar) % n;
    const from = n > ROW ? at - (at % ROW) : 0;
    const seen = Array.from({ length: Math.min(ROW, n) }, (_, k) => (from + k) % n);
    const signs = seen.map((i) => chordSign(names[i]));
    const letters = signs.reduce((sum, sign) => sum + sign.long * sign.row, 0);
    const lit = playing || picked ? at - from : -1;
    const beat = playing && bar >= 0 && now >= 0 ? pattern.beat[now] : picked ? pattern.beats : -1;
    return {
      tight: Math.max(0.66, Math.min(1, (n > ROW ? 17 : 19) / letters)).toFixed(2),
      snug: letters > 14 ? 0.7 : 1,
      chords: seen.map((i, k) => ({
        name: signs[k].text,
        cut: names[i].length > 6 ? 'cut' : '',
        inRow: signs[k].row.toFixed(2),
        onCard: signs[k].card.toFixed(2),
        look: from + k < n ? '' : 'again',
        lit: k === lit,
        dots: Array.from({ length: pattern.beats }, (_, b) => (k === lit && b <= beat ? 'on' : '')),
        label: `Bar ${i + 1}, ${spokenChord(names[i])}. Change it`,
        chart:
          k === lit
            ? this.chart(song[i], body, dark || mono ? body : inlay, clamp)
            : this.chart(song[i], fg, fg, clamp),
        press: () => this.openSheet('chords', i),
      })),
      more: n > ROW ? (playing ? `${at + 1} of ${n}` : `${n} bars`) : '',
      capo,
      noCapo: !capo,
      capoLabel: capo ? `Capo on fret ${capo}. Move it` : 'Put a capo on',
    };
  },

  youValues() {
    const { inst, bare, left, tone, front, muted, click, mono, dark } = this.state;
    // One of two: [what it says, whether it is on, what it does].
    const row = (name, ...ways) => ({ name, ways: ways.map(([word, on, press]) => ({ word, on, press })) });
    return {
      rows: [
        row(
          'You play the',
          ['Guitar', inst === 'guitar', () => this.setInstrument('guitar')],
          ['Ukulele', inst === 'ukulele', () => this.setInstrument('ukulele')],
        ),
        row(
          'You strum with',
          ['A pick', !bare, () => this.setBare(false)],
          ['Your fingers', bare, () => this.setBare(true)],
        ),
        row(
          'Your strumming hand',
          ['Right', !left, () => this.setHand(false, tone)],
          ['Left', left, () => this.setHand(true, tone)],
        ),
        row(
          'You look from',
          ['Your eyes', !front, () => this.setFront(false)],
          ['The front', front, () => this.setFront(true)],
        ),
        row('Strings', ['Ringing', !muted, () => this.setMuted(false)], ['Muted', muted, () => this.setMuted(true)]),
        row('Metronome', ['On', click, () => this.setClick(true)], ['Off', !click, () => this.setClick(false)]),
        row(
          'Colours',
          ['In colour', !mono, () => this.setMono(false)],
          ['Black and white', mono, () => this.setMono(true)],
        ),
        row('Lights', ['On', !dark, () => this.setDark(false)], ['Off', dark, () => this.setDark(true)]),
      ],
      tones: SKIN_TONES.map((colour, i) => ({
        colour,
        label: `Skin ${i + 1} of ${SKIN_TONES.length}`,
        on: i === tone,
        press: () => this.setHand(left, i),
      })),
    };
  },

  // The list of the keyboard shortcuts. … between two keys means: from this one to that one.
  keyValues() {
    return SHORTCUTS.map(({ title, items }) => ({
      title,
      items: items.map(([keys, what]) => ({
        what,
        keys: keys.map((word) => ({ word, look: word === '\u2026' ? 'to' : '' })),
      })),
    }));
  },
};
