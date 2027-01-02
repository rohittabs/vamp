// How a guitar and a ukulele sound, as numbers.

// What the two instruments do not have in common.
// real: how loud the recorded notes are, how loud a chuck and a single muted string, how fast each string stops under the palm, and a little tone control, with something more on the way up. less: how much softer some strings are. dull and open: how bright the softest stroke is, and how much
// brighter a loud one (the guitar was recorded softly and hard, so it hardly needs that). later: how bright a string is after a while.
// The rest is for the strings that are made here. mute: the notes under a hand that lies on the strings; thin: 0 for the thickest string, 1 for the thinnest;
// ring: how such a string sounds (see pluck); body: what the wood does to it; knock: a knuckle on that wood;
// loud, soft and chk: so that a strum, muted strings and a chuck are as loud to the ear as the recorded ones.
export const KIT = {
  guitar: {
    real: {
      loud: 1.2,
      chk: 1.5,
      dead: 0.9,
      dull: 6000,
      open: 2,
      later: 2700,
      palm: [0.15, 0.135, 0.12, 0.1, 0.085, 0.075],
      less: [1, 1, 1, 0.96, 0.92, 0.87],
      tone: [['highpass', 60, 0.7, 0]],
      up: [
        ['lowshelf', 240, 0.7, -2.5],
        ['highshelf', 4000, 0.7, 1.5],
      ],
    },
    mute: [43, 47, 50, 55, 62, 67],
    thin: [0, 0.2, 0.4, 0.6, 0.8, 1],
    loud: 0.84,
    soft: 2,
    chk: 1.36,
    knock: [210, 180, 82],
    thump: 128,
    noise: [3400, 2300, 1250, 800],
    ring(t) {
      return { seconds: 3.0 - t * 0.8, t60: 4.6 - t * 2.3, damp: 0.4 - t * 0.22, soft: 0.5 - t * 0.22, pos: 0.16 };
    },
    body: [
      ['peaking', 104, 1.6, 6],
      ['peaking', 208, 1.5, 5],
      ['peaking', 415, 1.2, 2.5],
      ['peaking', 1150, 0.7, -3.5],
      ['peaking', 2700, 0.8, 1],
      ['highshelf', 5200, 0.7, -8],
      ['highpass', 62, 0.7, 0],
    ],
  },
  ukulele: {
    real: {
      loud: 1.2,
      chk: 1.5,
      dead: 0.9,
      dull: 2600,
      open: 3.2,
      later: 3400,
      palm: [0.07, 0.09, 0.08, 0.065],
      less: [0.9, 1, 1, 0.96],
      tone: [['highpass', 150, 0.7, 0]],
      up: [
        ['lowshelf', 400, 0.7, -2],
        ['highshelf', 4000, 0.7, 1.5],
      ],
    },
    mute: [67, 60, 64, 69],
    thin: [0.75, 0, 0.45, 1],
    loud: 0.84,
    soft: 2.4,
    chk: 1.5,
    knock: [330, 280, 140],
    thump: 196,
    noise: [2900, 2000, 1500, 950],
    ring(t) {
      return { seconds: 2.5 - t * 0.5, t60: 3.0 - t * 1.1, damp: 0.44 - t * 0.07, twice: true, soft: 0.66, pos: 0.24 };
    },
    body: [
      ['peaking', 205, 1.8, 5],
      ['peaking', 395, 1.5, 5],
      ['peaking', 720, 1.1, 2],
      ['peaking', 1900, 0.8, -2.5],
      ['highshelf', 4300, 0.7, -9],
      ['highpass', 140, 0.7, 0],
    ],
  },
};
