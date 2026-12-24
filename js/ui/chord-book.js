// The window with the chords of your song: one for every bar.

import {
  CHORD_KINDS,
  SONGS,
  chordNames,
  keyOf,
  nameNotes,
  readChords,
  readSong,
  sameChord,
  spokenChord,
  transpose,
} from '../core/chords.js';
import { drawChart } from '../core/chart.js';
import { notesOf, ownShapeOn, shapeOf, spokenShape } from '../core/shapes.js';

// The longest song.
const MOST = 12;

// The buttons for the notes. The black keys of a piano have two names.
const NOTES = ['C', 'C# Db', 'D', 'D# Eb', 'E', 'F', 'F# Gb', 'G', 'G# Ab', 'A', 'A# Bb', 'B'];

const spokenNote = (name) => name.replace('#', ' sharp').replace(/(.)b$/, '$1 flat');

export const chordBookPart = {
  /* ---------- another song, or another chord in it ---------- */

  // more: what else is different. heard: the chord to play once. top: these are other chords altogether, so begin with the first one.
  setSong(song, { more, heard, top } = {}) {
    this.setState({ song, answer: '', ...more }, () => {
      this.engine.chords(song, this.state.capo, top);
      this.keep();
      this.stayInside();
      if (heard) {
        this.engine.hear(heard);
      }
    });
  },

  // Another chord in the bar that you look at.
  setChord(chord) {
    const { song, at } = this.state;
    this.setSong(
      song.map((c, i) => (i === at ? chord : c)),
      { heard: chord },
    );
  },

  // What somebody typed. Chords of your own have their own names.
  readTyped() {
    const { song, typing, inst } = this.state;
    const own = this.ownChords().concat(song.filter((c) => ownShapeOn(c, inst)));
    const { list, odd } = readSong(typing || '', own);
    if (odd.length) {
      this.setState({ answer: `I do not know ${odd.join(', ')} yet. Try G, Em7 or Bb.` });
    } else if (list.length) {
      this.setSong(list, { more: { typing: null, at: 0 }, top: true });
    } else {
      this.setState({ typing: null, answer: '' }, () => this.stayInside());
    }
  },

  /* ---------- names and pictures ---------- */

  // What your fingers hold when that chord of the song is there, as people would write it. capo: how it sounds with the capo on.
  soundOf(i, capo = 0) {
    const { song, inst } = this.state;
    const list = capo ? transpose(song, capo) : song;
    const is = nameNotes(notesOf(inst, song[i], capo), {
      from: list[i],
      key: keyOf(list),
      uke: inst === 'ukulele',
    });
    return is ? is.name : '';
  },

  // What every chord of the song sounds like with the capo on.
  soundsLike() {
    const { song, inst, capo } = this.state;
    const names = chordNames(song, inst);
    return chordNames(transpose(song, capo)).map((name, i) =>
      ownShapeOn(song[i], inst) ? this.soundOf(i, capo) || names[i] : name,
    );
  },

  // clamp: the colour of the capo, or nothing.
  chart(chord, ink, dot, clamp) {
    const { inst, left } = this.state;
    const key = [inst, shapeOf(inst, chord), ink, dot, clamp, left].join();
    this.pictures[key] = this.pictures[key] || drawChart(inst, chord, { ink, dot, capo: clamp, left }).src;
    return this.pictures[key];
  },

  /* ---------- the values for the page ---------- */

  chordValues() {
    const { song, inst, capo, at, typing, answer, playing, bar } = this.state;
    const { fg } = this.colours;
    const n = song.length;
    const i = Math.min(at, n - 1);
    const chord = song[i];
    const names = chordNames(song, inst);
    const own = this.ownChords();
    const plain = { root: chord.root, kind: chord.kind };
    return {
      chips: typing === null && {
        all: names.map((name, k) => ({
          name,
          on: k === i,
          lit: playing && Math.max(0, bar) % n === k ? 'lit' : '',
          label: `Bar ${k + 1}, ${spokenChord(name)}`,
          press: () => {
            this.setState({ at: k, answer: '' });
            this.engine.hear(song[k]);
          },
        })),
        add: n < MOST && (() => this.setSong([...song.slice(0, i + 1), ...song.slice(i)], { more: { at: i + 1 } })),
        write: () => this.setState({ typing: names.join(' '), answer: '' }),
      },
      typing: typing !== null && {
        text: typing,
        type: (e) => this.setState({ typing: e.target.value, answer: '' }),
        key: (e) => e.key === 'Enter' && this.readTyped(),
        read: () => this.readTyped(),
      },
      name: names[i],
      fit: Math.min(1, 7.6 / names[i].length).toFixed(2),
      words: answer || this.wordsFor(i),
      chart: this.chart(chord, fg, fg, capo ? this.dressed().theme.inlay : ''),
      spoken: `${names[i]} on the ${inst}, thick string first: ${spokenShape(inst, chord)}`,
      hear: () => this.engine.hear(chord),
      remove:
        n > 1 &&
        (() =>
          this.setSong(
            song.filter((_, k) => k !== i),
            { more: { at: Math.max(0, i - 1) } },
          )),
      reshape: () => this.shape(i),
      roots: NOTES.map((text, root) => {
        const [word, also] = text.split(' ');
        return {
          word,
          also,
          label: text.split(' ').map(spokenNote).join(' or '),
          on: chord.root === root,
          press: () => this.setChord({ ...plain, root }),
        };
      }),
      kinds: CHORD_KINDS.map(({ id, word, spoken }) => ({
        word,
        label: spoken,
        on: chord.kind === id,
        press: () => this.setChord({ ...plain, kind: id }),
      })),
      own: own.length > 0 && {
        all: own.map((c) => ({
          name: c.own.name,
          label: `${spokenChord(c.own.name)}, your own`,
          on: sameChord(c, chord),
          press: () => this.setChord(c),
        })),
      },
      songs: SONGS[inst].map(([name, chords]) => ({
        name,
        chords,
        press: () => this.setSong(readChords(chords), { more: { at: 0 }, top: true }),
      })),
    };
  },

  // The line below the name of a chord.
  wordsFor(i) {
    const { song, inst, capo } = this.state;
    const name = chordNames(song, inst)[i];
    const sound = this.soundOf(i);
    const words = !ownShapeOn(song[i], inst)
      ? spokenChord(name)
      : sound && sound !== name
        ? `Your own shape of ${sound}`
        : 'Your own shape';
    return words + (capo ? `. With the capo on ${capo} it sounds like ${this.soundsLike()[i]}.` : '');
  },
};
