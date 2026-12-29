// Sending a pattern to somebody, and opening one that was sent. The link itself is made in core/link.js.

import { chordNames, packChords } from '../core/chords.js';
import { INSTRUMENTS } from '../core/instruments.js';
import { writeLink } from '../core/link.js';
import { freeName, ownPreset } from '../core/own.js';
import { samePattern } from '../core/pattern.js';
import { PRESETS } from '../core/presets.js';
import { savePatterns } from '../core/storage.js';
import { selectAll } from './fields.js';

// What a link cannot do.
const PROBLEMS = {
  broken: 'A piece of that link is missing. Ask for a new one.',
  newer: 'That link needs a newer Vamp. Open it once more.',
};

const packed = (song) => JSON.stringify(packChords(song));

/* ---------- opening one ---------- */

// The state of the app with a pattern that somebody sent. sent: what readLink() gives.
// It lies in your hands like one that is not saved yet. If you were making one yourself, that one goes to your patterns first.
export function receive(state, sent) {
  if (sent.problem) {
    return { ...state, say: PROBLEMS[sent.problem] };
  }
  const { ready, name, look, pattern, bpm, inst, song } = sent;
  const capo = Math.min(sent.capo, INSTRUMENTS[inst].most);
  const { list, rescued } = rescue(state);
  const now = { ...state, list, bpm, inst, capo, song, draft: null, at: 0 };
  const also = rescued ? ' Yours is in the list now.' : '';
  if (ready) {
    const preset = PRESETS.find(({ id }) => id === ready);
    return { ...now, id: ready, pattern: preset.pattern, say: `Sent to you, with its chords and its speed.${also}` };
  }
  const same = list.find(
    (l) =>
      l.own &&
      l.name.startsWith(name) &&
      l.capo === capo &&
      samePattern(l.pattern, pattern) &&
      JSON.stringify(l.chords) === packed(song),
  );
  if (same) {
    return { ...now, id: same.id, pattern, say: `You have this one already.${also}` };
  }
  const say = rescued ? `Sent to you.${also}` : 'Sent to you. Keep it, or just play it.';
  return { ...now, pattern, draft: { id: null, name, look, sent: true }, say };
}

function rescue({ list, draft, pattern, bpm, capo, song }) {
  if (!draft || draft.sent) {
    return { list, rescued: false };
  }
  const { look } = draft;
  const name = freeName(list, draft.name);
  const all = [...list, ownPreset({ ...pattern, name, look, bpm, capo, chords: packChords(song) })];
  savePatterns(all.filter((l) => l.own));
  return { list: all, rescued: true };
}

/* ---------- sending one ---------- */

// Browsers that do not let a page copy still let somebody copy what is selected.
async function copy(text, field) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    field.focus({ preventScroll: true });
    field.select();
    return document.execCommand('copy');
  }
}

export const sharePart = {
  // The pattern the way you hear it now, with everything that belongs to it.
  link() {
    const { id, pattern, bpm, inst, capo, edit, draft } = this.state;
    const { own, name, look, pattern: saved } = this.preset();
    const ready = !own && !edit && !draft && samePattern(pattern, saved) ? id : '';
    const code = writeLink({
      ready,
      name,
      look: own ? look : PRESETS.findIndex((l) => l.id === id),
      pattern,
      bpm,
      inst,
      capo,
      song: this.settledSong(),
    });
    return new URL(`./#${code}`, window.location.href).href;
  },

  // The phone, or the computer, asks where to send it.
  async sendLink() {
    try {
      await navigator.share({ title: 'Vamp', text: `Strum along: ${this.preset().name}`, url: this.link() });
    } catch (e) {
      // Somebody who changed their mind does not need to hear about it.
      if (e.name !== 'AbortError') {
        this.setState({ answer: 'That did not work here. Copy the link instead.' });
      }
    }
  },

  async copyLink() {
    const done = await copy(this.link(), this.refs.link);
    this.setState({ answer: done ? 'Copied. Now paste it into a message.' : 'Select the link and copy it.' });
  },

  shareValues() {
    const { bpm, inst, capo, answer } = this.state;
    const names = chordNames(this.settledSong(), inst);
    const chords = names.length > 4 ? `${names.length} chords` : names.join(' ');
    return {
      name: this.preset().name,
      with: `${chords}${capo ? `, capo ${capo}` : ''}, ${bpm} beats a minute, ${inst}`,
      link: this.link(),
      select: selectAll,
      send: navigator.share ? () => this.sendLink() : null,
      copy: () => this.copyLink(),
      note: answer || 'The whole pattern is in the link. If you change it later, send a new one.',
    };
  },
};
