// The keyboard shortcuts, as the app and the about page show them. js/ui/keyboard.js listens to them.
// The same letters mean the same as in TabLab where both have them: Space, Esc, [ ], M, D, U, X, G, P and ?.

export const SHORTCUTS = [
  {
    title: 'Play',
    items: [
      [['Space'], 'Play and stop'],
      [['\u2193', '\u2191'], 'Strum it yourself, down and up. D and U do the same.'],
      [['X'], 'Your own chuck'],
      [['1', '\u2026', '9'], 'Strum a chord of your song: the first, the second and so on'],
      [['[', ']'], 'Slower or faster by 5'],
      [['-', '+'], 'Slower or faster by 1'],
      [['T'], 'Type the tempo'],
      [['M'], 'Metronome on or off'],
      [['H'], 'Hear the strings, muted strings or a voice'],
      [['\u2190', '\u2192'], 'Another pattern'],
    ],
  },
  {
    title: 'Hand and look',
    items: [
      [['F'], 'Fingers or a pick'],
      [['I'], 'Guitar or ukulele'],
      [['V'], 'From your eyes or from the front'],
      [['N'], 'Lights off or on'],
      [['B'], 'Black and white'],
    ],
  },
  {
    title: 'Open, and close again',
    items: [
      [['P'], 'All patterns'],
      [['E'], 'Make your own pattern, or change it'],
      [['S'], 'Share this pattern'],
      [['C'], 'Chords'],
      [['K'], 'Capo'],
      [['A'], 'About Vamp'],
      [['?'], 'This list'],
      [['Esc'], 'Close, or stop'],
    ],
  },
  {
    title: 'While you make a pattern',
    items: [
      [['D', 'U'], 'Write a down strum or an up strum. The next letter goes to the next stroke.'],
      [['X', 'G', 'R'], 'Write a chuck, a ghost or a rest'],
      [['\u2190', '\u2192'], 'Choose a stroke'],
      [['A'], 'Accent'],
      [['S'], 'Staccato: short, with silence after it'],
      [['P'], 'Palm mute'],
      [['B'], 'Brush'],
      [['L', 'M', 'H'], 'Only the bass, the middle or the treble strings'],
      [['\u2191', '\u2193'], 'Louder or softer. Right after P, B or S: more or less of that.'],
      [['0', '\u2026', '9'], 'Type how much, from 5 to 100. For example 7 0.'],
      [['Enter'], 'Save'],
    ],
  },
];
