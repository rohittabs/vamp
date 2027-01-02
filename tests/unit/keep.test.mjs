// What stays on the device, and what the app makes of it the next time. It may be old, broken or gone.

import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { packChords, readChord, readChords, sameChord } from '../../js/core/chords.js';
import { ownPreset } from '../../js/core/own.js';
import { makePattern, samePattern } from '../../js/core/pattern.js';
import { PRESETS } from '../../js/core/presets.js';
import {
  loadChords,
  loadPatterns,
  loadSettings,
  saveChords,
  savePatterns,
  saveSettings,
} from '../../js/core/storage.js';
import { FIRST_SONG, recall, toKeep } from '../../js/ui/state.js';

// The browser's drawer for a page. full: nothing more goes in.
let kept;
let full;
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (key) => (key in kept ? kept[key] : null),
    setItem: (key, text) => {
      if (full) {
        throw new Error('QuotaExceededError');
      }
      kept[key] = String(text);
    },
  },
});

beforeEach(() => {
  kept = {};
  full = false;
});

const PATTERN = { pers: [2, 4, 3], swing: true, steps: [1, 0, 1, 1, 2, 1, 1, 0, 1], marks: ['>m:80L70', '', 'b:20'] };
const MINE = ownPreset({ id: 'own1', name: 'Rainy day', look: 3, bpm: 84, chords: 'G Em', capo: 2, ...PATTERN });
const SHAPE = { ...readChord('G'), own: { name: 'Sunny G', inst: 'guitar', shape: [3, 2, 0, 0, 3, 3] }, up: 0 };

test('nothing on the first visit', () => {
  assert.equal(loadSettings(), null);
  assert.deepEqual(loadChords(), []);
});

test('patterns and chords are the same the next day', () => {
  assert.equal(savePatterns([MINE]), true);
  assert.deepEqual(loadPatterns(), [MINE]);
  assert.equal(loadPatterns()[0].hint, MINE.hint);
  assert.ok(sameChord(saveChords([SHAPE])[0], SHAPE));
  assert.equal(loadChords().length, 1);
});

test('the same name counts once, and there is an end to it', () => {
  const other = { ...SHAPE, own: { ...SHAPE.own, name: 'sunny g', shape: [3, 2, 0, 0, 0, 3] } };
  assert.equal(saveChords([SHAPE, other]).length, 1);
  const many = Array.from({ length: 100 }, (_, i) => ({ ...SHAPE, own: { ...SHAPE.own, name: `No ${i}` } }));
  const left = saveChords(many);
  assert.equal(left.length, 80);
  assert.equal(left.at(-1).own.name, 'No 99', 'the newest ones stay');
});

test('when nothing more goes in, it lasts until the page is closed, and Vamp knows', () => {
  savePatterns([]);
  full = true;
  assert.equal(savePatterns([MINE]), false);
  assert.equal(saveSettings({ bpm: 99 }), false);
});

test('broken things in the drawer do no harm', () => {
  const broken = ['', '{', 'null', '7', '"text"', '[1, null, "x", {}]', '{"a": 1}', '[[]]'];
  for (const text of broken) {
    kept = { 'vamp.patterns': text, 'vamp.chords': text, 'vamp.settings': text };
    loadPatterns().forEach((preset) => assert.ok(preset.pattern.beats >= 2, text));
    loadChords().forEach((chord) => assert.ok(chord.own, text));
    const state = recall(loadSettings() || {}, loadPatterns(), loadChords());
    assert.ok(state.song.length && state.bpm && state.pattern, text);
  }
});

test('a new visitor starts with The campfire, four chords and the click', () => {
  const state = recall({});
  assert.equal(state.id, 'campfire');
  assert.equal(packChords(state.song), FIRST_SONG.guitar);
  assert.ok(state.click && !state.dark && !state.mono && !state.left && !state.bare && !state.front);
  assert.equal(packChords(recall({ inst: 'ukulele' }).song), FIRST_SONG.ukulele);
});

test('the app opens the way it was left', () => {
  const left = {
    ...recall({}),
    inst: 'ukulele',
    capo: 3,
    keep: 'sound',
    id: MINE.id,
    pattern: makePattern(PATTERN),
    bpm: 132,
    left: true,
    tone: 5,
    bare: true,
    front: true,
    dark: true,
    mono: true,
    click: false,
    hear: 'voice',
    draft: { id: MINE.id, name: 'Rainy day', look: 4, sent: true },
  };
  const song = readChords('C Am F');
  const back = recall(JSON.parse(JSON.stringify(toKeep(left, song, {}))), [MINE], []);
  const same = [
    'inst',
    'capo',
    'keep',
    'id',
    'bpm',
    'left',
    'tone',
    'bare',
    'front',
    'dark',
    'mono',
    'click',
    'hear',
    'draft',
  ];
  same.forEach((name) => assert.deepEqual(back[name], left[name], name));
  assert.equal(packChords(back.song), 'C Am F');
  assert.ok(samePattern(back.pattern, left.pattern));
  assert.equal(back.playing, false, 'but it never starts by itself');
});

test('settings that make no sense are left out', () => {
  const odd = {
    inst: 'banjo',
    capo: 99,
    keep: 7,
    id: 'gone',
    bpm: 'fast',
    tone: -1,
    left: 'yes',
    chords: { a: 1 },
    pattern: { pers: 'x' },
    draft: 'x',
  };
  const state = recall(odd);
  assert.equal(state.inst, 'guitar');
  assert.equal(state.capo, 9);
  assert.equal(state.id, 'campfire');
  assert.equal(state.bpm, 70);
  assert.equal(state.tone, 2);
  assert.equal(state.left, false);
  assert.equal(state.draft, null);
  assert.ok(samePattern(state.pattern, PRESETS.find((preset) => preset.id === 'campfire').pattern));
  assert.ok(state.song.length);
  // A pattern that was deleted: its draft stays, as a new one.
  assert.equal(recall({ draft: { id: 'gone', name: 'Mine', look: 2 } }).draft.id, null);
});
