// Making a pattern: how the maker opens and closes, saving and deleting, and its buttons. The strokes themselves are in strip.js.

import {
  WAYS,
  changePattern,
  countOf,
  countingOf,
  makePattern,
  naturalVolume,
  noteNameOf,
  recount,
  restAt,
  samePattern,
  setBeats,
  sounds,
  strokeWord,
  surprisePattern,
} from '../core/pattern.js';
import { TOOLS, freeName } from '../core/own.js';
import { PRESETS } from '../core/presets.js';
import { savePatterns } from '../core/storage.js';
import { NAME } from './state.js';

// What the maker looks like when it opens.
const OPEN = { draft: null, tool: 'strum', sure: false, sheet: '', say: '', cursor: 0, keyed: false };

export const makerPart = {
  /* ---------- open and close ---------- */

  // edit: { id, name, look }. id is empty for a pattern that is not in the list yet. pattern: the strokes to begin with.
  make(edit, pattern) {
    const { id, draft } = this.state;
    this.born = { edit, pattern, before: { id, pattern: this.state.pattern, draft } };
    this.beginToWrite();
    this.show({ ...OPEN, edit, pattern });
  },

  makeNew() {
    this.make(this.newEdit(), makePattern({ per: 2, beats: 4, steps: [1, 0, 1, 0, 1, 0, 1, 0] }));
  },

  // The button below the name. It keeps a pattern that somebody sent, goes on with one that is not saved, changes your own, or begins with
  // the strokes of this one.
  makeFromThis() {
    const { pattern, draft } = this.state;
    if (draft && draft.sent) {
      return this.save();
    }
    if (draft) {
      this.beginToWrite();
      return this.show({ ...OPEN, edit: draft });
    }
    const { own, id, name, look, pattern: saved } = this.preset();
    this.make(own && samePattern(pattern, saved) ? { id, name, look } : this.newEdit(), pattern);
  },

  // A name that is still free, and the colours that you see now.
  newEdit() {
    const { list } = this.state;
    const { theme } = this.preset();
    return { id: null, name: freeName(list, NAME), look: PRESETS.findIndex((l) => l.theme === theme) };
  },

  beginToWrite() {
    this.wrote = false;
    this.aim = '';
  },

  // Closing never throws anything away: what you made goes on playing until you pick another pattern.
  // If nothing was changed, it is as if you had never opened it.
  leave() {
    const { edit, pattern } = this.state;
    const born = this.born;
    if (born && samePattern(pattern, born.pattern) && edit.name === born.edit.name && edit.look === born.edit.look) {
      return this.show({ edit: null, say: '', ...born.before });
    }
    this.show({ edit: null, draft: edit, sure: false, say: 'Not saved yet. It stays until you pick another one.' });
  },

  /* ---------- keep it, or not ---------- */

  // The one that is being made, or one that somebody sent. That one never takes the place of another one with the same name.
  save() {
    const { list, edit, draft } = this.state;
    const own = this.preset();
    const name = own.name.trim() || NAME;
    own.id = (edit || draft).id || `own${Date.now().toString(36)}`;
    own.name = edit ? name : freeName(list, name);
    const mine = list.filter((l) => l.own);
    const at = mine.findIndex((l) => l.id === own.id);
    mine.splice(at < 0 ? mine.length : at, 1, own);
    const kept = savePatterns(mine);
    this.show({
      list: PRESETS.concat(mine),
      id: own.id,
      pattern: own.pattern,
      edit: null,
      draft: null,
      say: kept ? 'Saved, with its chords and its speed.' : 'Kept until you close this page.',
    });
  },

  // The first press only asks.
  remove() {
    const { list, edit, sure } = this.state;
    if (!sure) {
      return this.setState({ sure: true });
    }
    const mine = list.filter((l) => l.own && l.id !== edit.id);
    const { id, pattern, bpm } = PRESETS.find((l) => l.id === 'campfire');
    savePatterns(mine);
    this.show({
      list: PRESETS.concat(mine),
      id,
      pattern,
      bpm,
      edit: null,
      draft: null,
      sure: false,
      say: 'Gone. Even the ghosts.',
    });
  },

  /* ---------- the values for the page ---------- */

  makerValues({ marks }) {
    const { pattern, edit, tool, sure } = this.state;
    const p = pattern;
    const [, short, long] = TOOLS.find(([id]) => id === tool);
    const told = this.toldStroke(marks);
    return {
      name: edit.name,
      rename: (e) => this.setState({ edit: { ...edit, name: e.target.value } }),
      art: this.artOf({ own: true }),
      recolour: () => this.show({ edit: { ...edit, look: (edit.look + 1) % PRESETS.length } }),
      close: () => this.leave(),
      save: () => this.save(),
      counts: WAYS.map((per) => {
        const [head, middle, tail] = noteNameOf(per, p.swing);
        const word = countingOf(per, p.swing);
        return {
          word,
          head,
          middle,
          tail,
          label: `Every beat: ${head}${middle}${tail}, ${word.replace('+', 'plus')}`,
          on: p.per === per,
          press: () => this.change(recount(p, per)),
        };
      }),
      is: Object.fromEntries(TOOLS.map(([id]) => [id, id === tool])),
      take: Object.fromEntries(TOOLS.map(([id]) => [id, () => this.takeTool(id)])),
      // What the tool does, or what the stroke is that the keys write now: short for phones, long where there is room.
      short: told || short,
      long: told || long,
      letters: tool === 'strum' && !told,
      quick: this.quickValues(marks),
      beats: `${p.beats} beats`,
      less: () => this.change(setBeats(p, p.beats - 1)),
      more: () => this.change(setBeats(p, p.beats + 1)),
      swing: p.swing,
      stiff: !p.pers.some((per) => per === 2 || per === 4),
      turnSwing: () => this.change(changePattern(p, { swing: !p.swing })),
      surprise: () => this.change(surprisePattern(p, true)),
      wipeWord: !edit.id ? 'Clear' : sure ? 'Sure?' : 'Delete',
      wipe: () => (edit.id ? this.remove() : this.change(changePattern(p, { steps: [], marks: [] }))),
    };
  },

  takeTool(tool) {
    this.aim = '';
    this.given = 0;
    this.setState({ tool, number: null });
  },

  // The stroke that the keys write, in words: "Beat 2: down, palm 70, volume 80."
  toldStroke(marks) {
    const { pattern: p, cursor, keyed } = this.state;
    if (!keyed) {
      return '';
    }
    const i = Math.min(cursor, p.steps.length - 1);
    const b = p.beat[i];
    const m = marks[i];
    const where = p.first[b] === i ? `Beat ${b + 1}` : `${countOf(p, i)} of ${b + 1}`;
    const what = [
      strokeWord(p, i) || (p.steps[i] ? `${restAt(p, i)} rest` : 'ghost'),
      m.palm && `palm ${m.palm}`,
      m.brush && `brush ${m.brush}`,
      m.staccato && `staccato ${m.staccato}`,
      sounds(p.steps[i]) && `volume ${m.loud ?? naturalVolume(p, i)}`,
    ];
    return `${where}: ${what.filter(Boolean).join(', ')}.`;
  },

  // Buttons for all strokes at once, next to the tools with a bar.
  quickValues(marks) {
    const { pattern, tool } = this.state;
    const all = pattern.steps.map((_, i) => i);
    if (!this.hasBars()) {
      return [];
    }
    if (tool === 'loud') {
      return [
        { word: 'Natural', press: () => this.give(all, null) },
        { word: 'Even', press: () => this.give(all, 75) },
      ];
    }
    const strums = all.filter((i) => pattern.steps[i] === 1);
    const most = Math.max(0, ...strums.map((i) => marks[i][tool]));
    return [
      { word: 'Same for all', press: () => this.give(strums, this.given || most || 50) },
      {
        word: 'None',
        press: () => {
          this.given = 0;
          this.give(all, 0);
        },
      },
    ];
  },
};
