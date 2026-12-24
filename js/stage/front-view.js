import { INSTRUMENTS } from '../core/instruments.js';
import { DEG, clamp } from './math.js';
import { HOLE, SHOE, TOP } from './places.js';

// Where a place on the guitar's top is on the page, from the middle of the hole, when it is seen from this angle.
function ahead(tilt, x, y) {
  const s = Math.sin(tilt * DEG);
  const c = Math.cos(tilt * DEG);
  const w = 1 + (y * s - TOP * c) / 60;
  return { right: -x / w, down: (y * c + TOP * s) / w };
}

// Seen from the front: how big the guitar can be, and where, so that the hand, the edge of the body and both shoes can be seen. It stays where it was from left to right.
// o: inst; cx: the middle of the hole, high: where the top of the page ends, brow: where its first row ends, low: where the row with the picks begins, most: the biggest R; way: -1 for a left-handed player;
// side: { l, t, r }, the words and buttons that stand above the row with the picks. The shoes stand above them, or next to them if there is room.
// small: { t, b }, a line of small words that the edge of the guitar should not run through; wide: how wide the page is.
// The camera goes up a little, so that the floor comes closer, but only when the page is short. If that is not enough, the shoes stand further under the guitar and the hand may go behind the chords.
export function placeInFront(o) {
  const inst = INSTRUMENTS[o.inst];
  const big = (o.most / HOLE) * inst.zoom;
  let best = null;
  [
    [7.4, 2.4, o.high],
    [6.2, 4.2, o.high],
    [5.4, 5.6, o.brow],
  ].some((way) => {
    const head = way[0];
    const under = way[1];
    const high = way[2];
    for (let tilt = 20; tilt <= 38; tilt += 3) {
      let deep = 0;
      let near = 99;
      inst.feet.forEach((f) => {
        deep = Math.max(deep, ahead(tilt, f.x, f.y - under + SHOE[1] + 0.3).down);
        near = Math.min(near, ahead(tilt, f.x - inst.aside + SHOE[0] * 0.62, f.y).right);
      });
      const tall = head + deep;
      const above = (o.side.t - 6 - high) / tall;
      const beside = (o.low - 6 - high) / tall;
      const free = (s) => (o.way < 0 ? o.cx - near * s < o.side.l - 10 : o.cx + near * s > o.side.r + 10);
      const line = ahead(tilt, 0, inst.wood.ahead[0] + inst.wood.ahead[1]).down;
      const clear = (s) => {
        const y = high + (head + line) * s;
        const up = o.small ? (o.small.t - 3 - high) / (head + line) : 0;
        return up && y > o.small.t - 3 && y < o.small.b + 3 && up > s * 0.8 ? up : s;
      };
      [
        [above, o.side.t],
        [clear(Math.min(beside, big)), o.low],
      ].forEach((s, i) => {
        const size = Math.min(s[0], big);
        if (i && !free(size)) {
          return;
        }
        if (!best || size > best.S * 1.02) {
          best = {
            S: size,
            tilt,
            under,
            cy: high + head * size + Math.min(Math.max(0, s[1] - 6 - high - tall * size) * 0.45, size * 4),
          };
        }
      });
      if (best.S >= big * 0.9) {
        return true;
      }
    }
    return best.S >= big * 0.62;
  });
  const out = Math.max.apply(
    null,
    inst.feet.map((f) => ahead(best.tilt, f.x - SHOE[0] * 0.62, f.y - best.under + SHOE[1]).right),
  );
  const room = (o.way < 0 ? o.cx : o.wide - o.cx) - 6;
  return {
    cx: o.cx,
    cy: best.cy,
    R: (best.S * HOLE) / inst.zoom,
    tilt: best.tilt,
    under: best.under,
    aside: clamp(room / best.S - out, -4, inst.aside),
  };
}
