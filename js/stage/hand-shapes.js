// The shapes of the hand between which it moves, as bends in degrees.
// A finger: how far it bends at the knuckle, how far it goes to the side (+ to the little finger), how far it is turned, and how far its two other joints bend.
// The thumb: the same three numbers at its root, then the middle joint (bent, to the side), then the last one.

const PINCH = { thumb: [-3, 4, -4, 27, -1, 15], index: [46, 15, 0, 66, 34] };

// The thumb of a bare hand on the way up: its nail is the first to meet the strings.
export const LEAD = [0, -6, -2, 28, 0, 9];

export const SHAPES = {
  // with a pick between the thumb and the first finger: a loose fist, and the same with the other fingers flat on the strings
  pinch: { ...PINCH, middle: [51, -7, 0, 82, 42], ring: [56, -15, 0, 81, 40], little: [56, -21, 0, 75, 36] },
  pat: { ...PINCH, middle: [32, -5, 0, 50, 26], ring: [26, -11, 0, 40, 20], little: [22, -16, 0, 36, 18] },
  // the pick has just slipped out
  open: {
    thumb: [-34, 12, -20, 14, 0, 8],
    index: [16, 4, 0, 34, 18],
    middle: [24, 0, 0, 40, 22],
    ring: [30, -2, 0, 44, 24],
    little: [32, -8, 0, 40, 22],
  },
  // bare fingers: loosely curled above the strings, flicked open below them, and flat on them
  curl: {
    thumb: [-2, 4, -9, 31, 0, 9],
    index: [28, 14, 0, 45, 16],
    middle: [47, -1, 0, 76, 35],
    ring: [51, -10, 0, 76, 36],
    little: [52, -16, 0, 80, 36],
  },
  flick: {
    thumb: [-2, 4, -9, 31, 0, 9],
    index: [20, 11, 0, 27, 10],
    middle: [27, 0, 0, 46, 18],
    ring: [32, -9, 0, 48, 20],
    little: [34, -15, 0, 56, 24],
  },
  flat: {
    thumb: [-18, 6, 0, 10, 0, 8],
    index: [4, 2, 0, 16, 8],
    middle: [6, 0, 0, 16, 8],
    ring: [6, -1, 0, 16, 8],
    little: [6, -6, 0, 16, 8],
  },
};
