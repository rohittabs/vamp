// What stays on this device: the patterns and the chords that somebody made, and the way they left the app.
// Some places do not let a page keep anything. Then all of it lasts until the page is closed.

import { readChord } from './chords.js';
import { ownPreset } from './own.js';

const KEY = 'vamp.';

// The most chords of your own that are kept.
const MOST_CHORDS = 80;

const memory = {};

function read(name) {
  try {
    const s = JSON.parse(localStorage.getItem(KEY + name));
    if (s && typeof s === 'object') {
      memory[name] = s;
    }
  } catch (e) {}
  return memory[name];
}

// Says whether it will still be there next time.
function write(name, value) {
  memory[name] = value;
  try {
    localStorage.setItem(KEY + name, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}

function list(name) {
  const l = read(name);
  return Array.isArray(l) ? l.filter((x) => x && typeof x === 'object') : [];
}

/* ---------- patterns of your own ---------- */

export function loadPatterns() {
  return list('patterns').map(ownPreset);
}

export function savePatterns(presets) {
  return write(
    'patterns',
    presets.map((l) => ({
      id: l.id,
      name: l.name,
      look: l.look,
      bpm: l.bpm,
      pers: l.pattern.pers,
      swing: l.pattern.swing,
      steps: l.pattern.steps,
      dirs: l.pattern.dirs,
      marks: l.pattern.marks,
      chords: l.chords,
      capo: l.capo,
    })),
  );
}

/* ---------- chords of your own, for both instruments ---------- */

const sameName = (a, b) => a.own.inst === b.own.inst && a.own.name.toLowerCase() === b.own.name.toLowerCase();

// No two chords of one instrument have the same name.
export function loadChords() {
  return list('chords')
    .map(readChord)
    .filter((c) => c && c.own && !c.up)
    .filter((c, i, all) => all.findIndex((d) => sameName(c, d)) === i)
    .slice(-MOST_CHORDS);
}

export function saveChords(chords) {
  write('chords', chords);
  return loadChords();
}

/* ---------- the way you left the app ---------- */

// Which instrument, which pattern at what speed, which chords, where the capo was, and how it looked. Nothing at all on the first visit.
export function loadSettings() {
  const s = read('settings');
  return s && !Array.isArray(s) ? s : null;
}

export function saveSettings(settings) {
  return write('settings', settings);
}
