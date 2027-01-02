// The patterns that come with the app, the ones you make yourself, their colours and pictures, and how their strokes are written down.

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOOLS, miniPicture, ownPreset } from '../../js/core/own.js';
import { changePattern, countOf, makePattern, patternCounting } from '../../js/core/pattern.js';
import {
  FASTEST,
  NIGHT_COLOURS,
  PLAIN_COLOURS,
  PRESETS,
  READY,
  SKIN_TONES,
  SLOWEST,
  fitTempo,
  readableOn,
} from '../../js/core/presets.js';
import { SHORTCUTS } from '../../js/core/shortcuts.js';
import { LESSONS } from '../../js/core/lessons.js';
import { TOUR } from '../../js/core/tour.js';
import { drawTrail, partInTrail } from '../../js/core/trail.js';
import { coloursOf } from '../../js/ui/dress.js';
import { labelsOf, linesOf, marksOf, strokeName } from '../../js/ui/strokes.js';

const LOOKS = [{}, { dark: true }, { mono: true }, { dark: true, mono: true }];

// How far two colours are apart, from 1 to 21. Words need 4.5.
function contrast(a, b) {
  const light = (hex) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [light(a), light(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

test('there are thirteen patterns, and every way of counting is in one of them', () => {
  assert.equal(PRESETS.length, 13);
  assert.equal(new Set(PRESETS.map((l) => l.id)).size, 13);
  assert.equal(new Set(PRESETS.map((l) => l.name)).size, 13);
  assert.equal(new Set(PRESETS.map((l) => l.theme.body)).size, 13, 'every one has its own colour');
  const ways = new Set(PRESETS.map((l) => patternCounting(l.pattern)));
  ['1 +', '1 L', '1 T L', '1 e + a', '1 T L + T L', '1 o e o + o a o', 'a mix'].forEach((way) => {
    assert.ok(ways.has(way), `no pattern is counted ${way}`);
  });
});

test('every pattern can be played as it is written', () => {
  for (const l of PRESETS) {
    const p = l.pattern;
    assert.equal(READY[PRESETS.indexOf(l)], l);
    assert.equal(l.steps.length, p.steps.length, `${l.name}: its strokes do not fill its beats`);
    assert.ok(p.steps.filter((s) => s === 1).length >= 3, `${l.name}: too few strums`);
    assert.equal(fitTempo(l.bpm), l.bpm);
    assert.ok(l.hint.length <= 70, `${l.name}: a long hint`);
  }
});

test('words can be read on every colour, in all four looks', () => {
  for (const { name, theme } of PRESETS) {
    for (const look of LOOKS) {
      const c = coloursOf(theme, look);
      const about = `${name} ${JSON.stringify(look)}`;
      assert.ok(contrast(c.fg, c.body) >= 4.5, `${about}: words on the page, ${contrast(c.fg, c.body).toFixed(1)}`);
      assert.ok(contrast(c.fg, c.paper) >= 4.5, `${about}: words in a window`);
      assert.ok(contrast(c['on-pick'], c.pick) >= 4.5, `${about}: words on a pick`);
      Object.entries(c).forEach(([key, value]) => assert.ok(value && !/NaN|undefined/.test(value), `${about}: ${key}`));
    }
    assert.ok(contrast(readableOn(theme.inlay, theme.ink), theme.inlay) >= 4.5);
  }
  assert.ok(contrast(NIGHT_COLOURS.ink, NIGHT_COLOURS.body) > 10);
  assert.ok(contrast(PLAIN_COLOURS.theme.ink, PLAIN_COLOURS.theme.body) > 10);
  assert.equal(SKIN_TONES.length, 6);
});

test('a tempo is between 30 and 240', () => {
  assert.deepEqual(
    [1, 29, 30, 99.6, 240, 9999, '77'].map((x) => fitTempo(x)),
    [30, 30, 30, 100, 240, 240, 77],
  );
  assert.equal(fitTempo('fast', 70), 70);
  assert.equal(fitTempo(0, 70), 70);
  assert.deepEqual([SLOWEST, FASTEST], [30, 240]);
});

test('a pattern of your own is dressed like one of ours', () => {
  const l = ownPreset({
    name: 'A name that is far too long to fit on the page',
    look: 99,
    per: 4,
    steps: [1, 0, 2, 1],
  });
  assert.equal(l.name.length, 24);
  assert.equal(l.theme, READY[0].theme);
  assert.equal(l.bpm, 70);
  assert.equal(l.hint, 'Down chuck up.');
  const { src, ratio } = miniPicture(l.pattern, '#123456');
  assert.ok(ratio > 1 && !/NaN|undefined/.test(src));
  assert.equal(TOOLS.length, 9);
  // A rest has its sign there too.
  const quiet = miniPicture(makePattern({ per: 4, beats: 2, steps: [1, 3, 1, 1, 3, 2, 0, 1] }), '#123456').src;
  assert.ok(!/NaN|undefined/.test(quiet));
});

test('the path of the hand shows as many beats as can be told apart', () => {
  const colours = coloursOf(READY[0].theme);
  for (const pattern of [
    ...PRESETS.map((l) => l.pattern),
    makePattern({ per: 8, beats: 6 }),
    makePattern({ beats: 6 }),
  ]) {
    const { beats, strokes } = partInTrail(pattern);
    assert.ok(beats >= 1 && strokes <= 12);
    assert.equal(strokes, beats < pattern.beats ? pattern.first[beats] : pattern.steps.length);
    const { src } = drawTrail(pattern, colours);
    assert.ok(!/NaN|undefined/.test(src));
  }
});

test('every sign at a stroke has its label, also when there are many', () => {
  const p = makePattern({ per: 2, steps: Array(8).fill(1), marks: ['>m:80b:20L70'] });
  const marks = marksOf(p);
  const words = (list) => list.map((label) => label.word);
  assert.deepEqual(
    words(labelsOf(p, marks, 4, 0)[0]),
    ['brush', 'bass', 'P.M.'],
    'the palm mute shows next to an accent',
  );
  assert.deepEqual(words(labelsOf(p, marks, 4, 2)[0]), ['bru', 'bas', 'PM'], 'and shorter where there is little room');
  assert.equal(strokeName(p, 0, marks[0]), '1, down strum, accent, palm mute 80, bass strings, brush 20, volume 70');
  assert.equal(strokeName(p, 1), 'plus, up strum');
  // A palm mute over many strokes is written once, and a line says how far it goes. It goes on past a ghost.
  const long = changePattern(p, { steps: [1, 0, 1, 1, 1, 1, 1, 1], marks: ['m', '', 'm', '', '', '', '', ''] });
  const row = labelsOf(long, marksOf(long), 4, 0);
  assert.deepEqual(words(row[0]), ['P.M.']);
  assert.ok(row[1][0].line && !row[1][0].word && row[2][0].line && !row[2][0].word);
  assert.deepEqual(row[3], []);
});

test('the beats of a pattern always find a place', () => {
  for (const per of [2, 3, 4, 6, 8]) {
    for (let beats = 2; beats <= 6; beats++) {
      for (const open of [false, true]) {
        Object.values(linesOf(makePattern({ per, beats }), open)).forEach(([inLine, lines]) => {
          assert.ok(inLine * lines >= beats, `${beats} beats of ${per}`);
        });
      }
    }
  }
});

test('the tour and the list of keys are complete', () => {
  assert.equal(TOUR.slides.length, 17);
  assert.equal(TOUR.about.length, 29);
  const ids = PRESETS.map((l) => l.id);
  for (const page of [...TOUR.slides, ...TOUR.about]) {
    assert.ok(page.head, `a page without a headline: ${JSON.stringify(page).slice(0, 80)}`);
    assert.ok(!page.s?.level || ids.includes(page.s.level), `"${page.head}" asks for a pattern that is not there`);
  }
  const chips = TOUR.about.map((page) => page.name);
  assert.equal(new Set(chips).size, chips.length, 'every page of about.html has its own name');
  Object.keys(LESSONS).forEach((name) =>
    assert.ok(chips.includes(name), `"${name}" is explained, but there is no such page`),
  );
  for (const { name, learn } of TOUR.about.slice(1, -2)) {
    assert.ok(learn.length > 2 && learn.every((lesson) => lesson.length > 1), `"${name}" is not explained`);
  }
  for (const { name } of PRESETS) {
    assert.ok(
      LESSONS.Patterns.some(([head]) => head === name),
      `"${name}" is not explained`,
    );
  }
  assert.deepEqual(
    SHORTCUTS.map((group) => group.title),
    ['Play', 'Hand and look', 'Open, and close again', 'While you make a pattern'],
  );
  assert.equal(countOf(makePattern({ per: 8 }), 7), 'o');
});
