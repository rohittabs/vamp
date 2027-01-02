// The hand over the strings. Nothing is drawn here: these tests look at where its joints are at every moment of a strum.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { makePattern, strokesAtBeat } from '../../js/core/pattern.js';
import { PRESETS } from '../../js/core/presets.js';
import { nailAt } from '../../js/stage/hand.js';
import { rotate } from '../../js/stage/math.js';
import { Stage } from '../../js/stage/stage.js';

const WAYS = ['guitar', 'ukulele'].flatMap((inst) => [0, 1].map((bare) => ({ inst, bare })));

// So many pictures for a stroke, the quickest one of the pattern.
const PICTURES = 60;

// A stage without a page: it only moves.
function stageWith({ inst, bare }, pattern) {
  const stage = Object.assign(Object.create(Stage.prototype), { bare, calm: true, grip: 1, spin: 1, song: null });
  stage.setInstrument(inst, true);
  stage.setPattern(pattern);
  stage.home = stage.palms ? 1 : 0;
  return stage;
}

// The places of a few points of the hand during a whole pattern, and how the hand stands.
function film(stage) {
  const pattern = stage.p;
  const quick = 1 / pattern.fine / PICTURES;
  return Array.from({ length: Math.round(pattern.beats / quick) + 1 }, (_, i) => {
    const pose = stage.pose(stage.at(strokesAtBeat(pattern, pattern.beats + i * quick, pattern.swing)));
    const out = (p) => rotate(pose.R, p).map((v, j) => v + pose.at[j]);
    return { R: pose.R, wrist: pose.at, knuckle: out([9, 0, 0]), nail: out(nailAt(pose.bones, 'middle')) };
  });
}

describe('the hand', () => {
  it('never jumps', () => {
    for (const way of WAYS) {
      for (const { id, pattern } of PRESETS) {
        const places = film(stageWith(way, pattern));
        for (const point of ['wrist', 'knuckle', 'nail']) {
          const step = (i) => places[i][point].map((v, j) => (v - places[i - 1][point][j]) * PICTURES);
          for (let i = 2; i < places.length; i++) {
            const was = step(i - 1);
            const change = Math.hypot(...step(i).map((v, j) => v - was[j]));
            assert.ok(
              change < 20,
              `${id} ${JSON.stringify(way)}: the ${point} jumps at ${i / places.length}: ${change}`,
            );
          }
        }
      }
    }
  });

  it('swings down and up without turning around in between', () => {
    for (const way of WAYS) {
      const places = film(stageWith(way, makePattern({ pers: [2, 2, 2, 2], steps: Array(8).fill(1) })));
      for (const a of places) {
        for (const b of places) {
          const same = a.R.reduce((sum, v, i) => sum + v * b.R[i], 0);
          const degrees = (Math.acos(Math.min(1, (same - 1) / 2)) * 180) / Math.PI;
          assert.ok(degrees < 50, `${JSON.stringify(way)}: it turns by ${degrees} degrees`);
        }
      }
    }
  });

  it('strums down with the nails of two fingers and up with the nail of the thumb', () => {
    for (const inst of ['guitar', 'ukulele']) {
      const stage = stageWith({ inst, bare: 1 }, makePattern({ pers: [2, 2, 2, 2], steps: Array(8).fill(1) }));
      const nails = (e) => {
        const pose = stage.pose(stage.at(8 + e));
        return ['thumb', 'middle', 'ring'].map((f) =>
          rotate(pose.R, nailAt(pose.bones, f)).map((v, j) => v + pose.at[j]),
        );
      };
      const down = nails(0);
      const up = nails(1);
      for (const [name, nail] of [
        ['middle', down[1]],
        ['ring', down[2]],
        ['thumb', up[0]],
      ]) {
        assert.ok(
          Math.abs(nail[1]) < 1.2 && nail[2] < 0.3,
          `${inst}: the ${name} finger is not on the strings: ${nail}`,
        );
      }
      assert.ok(down[0][1] < down[1][1] - 2, 'on the way down the fingers are in front');
      assert.ok(up[1][1] > up[0][1] + 1, 'on the way up the thumb is in front');
    }
  });
});
