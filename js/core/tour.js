// What the two minute tour and the page about everything say, and what the guitar above the words does meanwhile. ui/tour.js shows both.
// A page: cap, head and text are the words. s: the guitar behind them (level, p, bpm, inst, chords, capo, front, left, tone, bare, mono, dark, hear, make).
// tries: buttons that change s, so that every page is something to play with. strip: the pattern as picks. song: the chords. facts, steps, rows, keys: lists.
// What the page about everything explains below each picture is in lessons.js.

import { LESSONS } from './lessons.js';
import { PRESETS } from './presets.js';
import { SHORTCUTS } from './shortcuts.js';

const all = [1, 1, 1, 1, 1, 1, 1, 1];

const every = (n) => {
  const l = [];
  while (n--) {
    l.push(1);
  }
  return l;
};

// One button for every way to count.
const counts = [
  ['1 +', { p: { per: 2, beats: 4, steps: all }, bpm: 72 }],
  ['1 L', { p: { per: 2, beats: 4, swing: true, steps: [1, 1, 2, 1, 1, 1, 2, 1] }, bpm: 92 }],
  ['1 T L', { p: { per: 3, beats: 4, steps: every(12) }, bpm: 62 }],
  ['1 e + a', { p: { per: 4, beats: 4, steps: [1, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1, 1] }, bpm: 58 }],
  ['1 T L + T L', { p: { per: 6, beats: 2, steps: every(12) }, bpm: 44 }],
  ['1 o e o + o a o', { p: { per: 8, beats: 2, steps: [1, 0, 0, 0, 1, 0, 1, 0, 1, 0, 1, 0, 1, 1, 1, 1] }, bpm: 38 }],
];

// One button for everything that can be written at a stroke.
const strokes = [
  ['Accent', { p: { per: 2, beats: 4, steps: all, marks: ['', '', '>', '', '', '', '>', ''] } }],
  [
    'Staccato',
    {
      p: { per: 2, beats: 4, steps: [1, 0, 1, 1, 1, 0, 1, 1], marks: ['s:60', '', 's:60', '', 's:60', '', 's:60', ''] },
      bpm: 76,
    },
  ],
  [
    'Palm mute',
    { p: { per: 2, beats: 4, steps: all, marks: ['>', 'm:70', 'm:70', 'm:70', '>', 'm:70', 'm:70', 'm:70'] }, bpm: 84 },
  ],
  [
    'Brush',
    {
      p: { per: 2, beats: 4, steps: [1, 0, 1, 0, 1, 0, 1, 1], marks: ['b:80', '', 'b:80', '', 'b:80', '', 'b:80', ''] },
      bpm: 56,
    },
  ],
  [
    'Strings',
    {
      p: { per: 2, beats: 4, steps: [1, 0, 1, 1, 1, 0, 1, 1], marks: ['L', '', 'M', 'H', 'L', '', 'M', 'H'] },
      bpm: 80,
    },
  ],
  ['Volume', { p: { per: 2, beats: 4, steps: all, marks: ['20', '30', '40', '52', '64', '76', '88', '100'] } }],
  [
    'All of it',
    {
      p: {
        per: 2,
        beats: 4,
        steps: [1, 0, 1, 1, 0, 1, 1, 1],
        marks: ['>m:70b:40L', '', '>m:30H', 'M', '', 'b:60H', '>m:80M', 's:60'],
      },
      bpm: 60,
    },
  ],
];

const tinPicks = PRESETS.map((l) => [l.name, { level: l.id }]);

const keysOf = (i, a, b) => SHORTCUTS[i].items.slice(a, b);

const view = [
  ['From the front', { front: true }],
  ['Through your eyes', { front: false }],
  ['Left-handed', { front: false, left: true }],
];

const looks = [
  ['Lights off', { dark: true }],
  ['Black and white', { dark: false, mono: true }],
  ['Both', { dark: true, mono: true }],
  ['In colour', { dark: false }],
];

const fingers = [
  ['Fingers', { bare: true }],
  ['Pick', { bare: false }],
];

const hearing = [
  ['Guitar', { hear: 'ring' }],
  ['Muted', { hear: 'muted' }],
  ['Voice', { hear: 'voice' }],
];

const two = [
  ['Ukulele', { inst: 'ukulele' }],
  ['Guitar', { inst: 'guitar' }],
];

export const TOUR = {
  slides: [
    {
      name: 'Vamp',
      logo: true,
      head: 'Vamp till you\u2019re ready.',
      text: 'A strumming app for guitar and ukulele. You watch the hand, and yours does the same.',
      s: { level: 'campfire' },
    },
    {
      cap: 'The hand',
      head: 'The hand never stops.',
      text: 'Down, up, down, up. Keep yours moving and the rhythm takes care of itself.',
      s: { level: 'both' },
      strip: true,
    },
    {
      cap: 'Ghosts',
      head: 'A miss is not a mistake.',
      text: 'Sometimes the hand goes past the strings and nothing sounds. That is a ghost. Good players do it all the time, so Vamp never says wrong.',
      s: { level: 'miss' },
      strip: true,
    },
    {
      cap: 'Chucks',
      head: 'Chk.',
      text: 'On 2 and 4 the hand lands on the strings and stops them. Now your guitar has a drummer.',
      s: { level: 'chuck' },
      strip: true,
    },
    {
      cap: 'Rests',
      head: 'Silence counts too.',
      text: 'At a rest the strings stop, and your hand waits. There is one for 8th notes, for triplets, for 16th and for 32nd notes.',
      s: { level: 'off', p: { per: 2, beats: 4, steps: [1, 3, 1, 1, 3, 1, 1, 3] }, bpm: 76 },
      strip: true,
    },
    {
      cap: 'Counting',
      head: 'Count it your way.',
      text: 'From 8th notes to 32nd notes. Mix them in one bar, or let them swing.',
      s: { level: 'sorts' },
      tries: counts,
      strip: 2,
    },
    {
      cap: 'Make your own',
      head: 'Write your own rhythm.',
      text: 'Tap a pick: strum, chuck, ghost. Go on, these ones work.',
      s: { level: 'quick', make: true, bpm: 70 },
      tries: [['Surprise me', { dice: true }]],
      strip: true,
    },
    {
      cap: 'Share it',
      head: 'Send it to a student.',
      text: 'Every pattern can become a link, with its strokes, its chords and its speed. One tap, and it plays on their phone.',
      s: { level: 'miss' },
    },
    {
      cap: 'Every stroke',
      head: 'It is all in the details.',
      text: 'Accents, staccatos, palm mutes, brushes. Only some of the strings, or all of them. Soft, loud, and anything in between.',
      s: { level: 'threes', bpm: 72 },
      tries: strokes,
      strip: 1,
      tags: 4,
    },
    {
      cap: 'Three ways to hear it',
      head: 'Chords, rhythm or words.',
      text: 'The whole guitar. Only the rhythm. Or a voice that says down, up, chuck. Turn the sound on at the top and try it.',
      s: { level: 'chuck' },
      tries: hearing,
    },
    {
      cap: 'Pick or fingers',
      head: 'No pick? No problem.',
      text: 'Down with the nails of your middle and ring finger, up with the nail of your thumb. The hand shows you how.',
      s: { level: 'shuffle', bare: true },
      tries: fingers,
    },
    {
      cap: 'Guitar or ukulele',
      head: 'Six strings or four.',
      text: 'One tap, and the guitar in front of you turns into a ukulele. The chords and the sound come along.',
      s: { level: 'off', bpm: 76 },
      tries: two,
    },
    {
      cap: 'Chords',
      head: 'Bring your own song.',
      text: 'A chord for every bar. Put the capo on, or find a shape that nobody has named yet and name it yourself.',
      s: { level: 'lazy', chords: 'G D Em C' },
      song: true,
    },
    {
      cap: 'Your view',
      head: 'Your eyes, or a mirror.',
      text: 'Look down at the strings like you do when you play, or see it from the front. Left-handed too, and in six skin tones.',
      s: { level: 'flutter', p: { per: 2, beats: 4, steps: [1, 0, 1, 1, 0, 1, 1, 1] }, bpm: 66 },
      tries: view,
    },
    {
      cap: 'Colours',
      head: 'Nobody is watching.',
      text: 'Turn the lights off, or make everything black and white, and strum like nobody is listening.',
      s: { level: 'campfire' },
      tries: looks,
    },
    {
      cap: 'On a keyboard',
      head: 'Strum with the arrow keys.',
      text: 'On a computer you can play along with one finger.',
      s: { level: 'sixteens', p: { per: 2, beats: 4, steps: [1, 0, 1, 1, 0, 1, 1, 1] }, bpm: 70 },
      keys: [
        [['\u2193', '\u2191'], 'Strum down, strum up'],
        [['1', '\u2026', '9'], 'Strum a chord of your song'],
        [['Space'], 'Play and stop'],
        [['F'], 'Fingers or a pick'],
        [['M'], 'Metronome on or off'],
        [['?'], 'All shortcuts'],
      ],
    },
    {
      cap: 'Free',
      head: 'Press play.',
      text: 'No account, no ads, nothing to install. Vamp opens in your browser, on your phone, your tablet and your computer.',
      s: { level: 'both' },
      last: true,
      other: 'Everything Vamp does',
    },
  ],
  about: [
    {
      name: 'Start',
      logo: true,
      head: 'Everything Vamp does.',
      text: 'A strumming app for guitar and ukulele, for everybody who is a little afraid of strumming. Every part begins with a picture that moves. Scroll on, and it is explained in plain words.',
      s: { level: 'campfire' },
      chips: true,
    },
    {
      name: 'What it is',
      cap: 'What it is',
      head: 'A hand you can copy.',
      text: 'A hand strums in front of you, the way your own eyes would see it. It keeps moving, down and up, and you join in when you are ready.',
      s: { level: 'both' },
      facts: [
        ['Free', 'and open source'],
        ['No install', 'it opens in your browser'],
        ['2', 'instruments, guitar and ukulele'],
        ['Offline', 'after your first visit'],
      ],
    },
    {
      name: 'New to strumming',
      cap: 'New to strumming',
      head: 'Never done it before?',
      s: { level: 'down' },
      steps: [
        'Sit down, and rest the guitar on your leg.',
        'One hand holds the neck. The other one hangs over the round hole.',
        'Move it down through all the strings, toward the floor. Then bring it back.',
        'Do that again, slowly and evenly. You are strumming.',
      ],
    },
    {
      name: 'Getting started',
      cap: 'Getting started',
      head: 'Your first strum in a minute.',
      s: { level: 'miss' },
      steps: [
        'Say if you play guitar or ukulele.',
        'Take the hand on the screen and push it through the strings. That was a strum.',
        'Swing past the strings without touching them. That was a ghost.',
        'Press Play and move with the hand.',
      ],
    },
    {
      name: 'The screen',
      cap: 'The screen',
      head: 'What is what.',
      text: 'Vamp has only one screen, and everything you need is on it.',
      s: { level: 'campfire' },
      rows: [
        ['Cards', 'The chords, one for every bar'],
        ['Hand', 'It shows the move. Take it, it is yours'],
        ['Big name', 'The pattern. Tap it for another one'],
        ['Picks', 'The strokes, from left to right'],
        ['Play', 'Starts and stops'],
        ['Number', 'The speed, in beats a minute'],
      ],
    },
    {
      name: 'How to practise',
      cap: 'How to practise',
      head: 'Five minutes are enough.',
      s: { level: 'both', bpm: 50 },
      steps: [
        'Watch the hand for one round. Do not play yet.',
        'Say it out loud: down, up, down, up.',
        'Move your hand in the air along with it.',
        'Now touch the strings. The other hand lies flat on them.',
        'Add one chord. Tomorrow, add another one.',
      ],
    },
    {
      name: 'Patterns',
      cap: 'Ready to play',
      head: 'Thirteen patterns, thirteen picks.',
      text: 'From four slow downs to 32nd notes. Every pattern has its own pick and its own colour.',
      s: {},
      tries: tinPicks,
      picks: true,
    },
    {
      name: 'Ghosts, chucks and rests',
      cap: 'Ghosts, chucks and rests',
      head: 'Nothing here is wrong.',
      text: 'A ghost goes past the strings without a sound. A chuck lands on them and stops them. A rest is silence. And if you drop the pick, it falls into the guitar. Tap the hole to shake it out.',
      s: { level: 'chuck' },
      tries: [
        ['Chucks', { level: 'chuck' }],
        ['Ghosts', { level: 'miss' }],
        ['Rests', { p: { per: 2, beats: 4, steps: [1, 3, 1, 1, 3, 1, 1, 3] }, bpm: 76 }],
      ],
      strip: true,
    },
    {
      name: 'Counting',
      cap: 'Counting',
      head: 'Five ways to count a beat.',
      text: '8th notes, 8th triplets, 16th notes, 16th triplets and 32nd notes. Every beat of a bar can have its own, and they can swing.',
      s: { level: 'sorts' },
      tries: counts,
      strip: 2,
    },
    {
      name: 'Tempo',
      cap: 'Tempo and metronome',
      head: 'As slow as you need.',
      text: 'From 30 to 240 beats a minute. Press Slower or Faster, or type the number. The metronome knocks on every beat, and you can turn it off. Before the strings come in, the hand counts one bar for you.',
      s: { level: 'off' },
      tries: [
        ['40', { bpm: 40 }],
        ['70', { bpm: 70 }],
        ['100', { bpm: 100 }],
        ['140', { bpm: 140 }],
      ],
    },
    {
      name: 'Make your own',
      cap: 'Make your own',
      head: 'Any rhythm you can think of.',
      text: 'Two to six beats, and every beat counted its own way. Turn a stroke around, let it swing, or press Surprise me. Give it a name and a colour. It keeps its speed, its chords and its capo.',
      s: { level: 'quick', make: true, bpm: 70 },
      tries: [['Surprise me', { dice: true }]],
      strip: true,
    },
    {
      name: 'Share it',
      cap: 'Share it',
      head: 'Send it to a student.',
      s: { level: 'both' },
      steps: [
        'Choose a pattern, or make your own. Set its chords and its speed.',
        'Press Share. Send the link, or copy it into a message.',
        'Your student opens it and presses Play. Keep it, and it is in their list too.',
        'The whole pattern is in the link. Nothing is uploaded, and nobody needs an account.',
      ],
    },
    {
      name: 'Every stroke',
      cap: 'Every stroke',
      head: 'Everything a stroke can be.',
      s: { level: 'threes', bpm: 72 },
      tries: strokes,
      strip: 1,
      tags: 4,
      rows: [
        ['Accent', 'It stands out.'],
        ['Staccato', 'Short, with silence after it.'],
        ['Palm mute', 'Light to heavy, at the bridge.'],
        ['Brush', 'Slower and softer, a little or a lot.'],
        ['Strings', 'Bass, middle, treble or all.'],
        ['Volume', 'From 5 to 100. Drag or type.'],
      ],
      foot: 'They go together, and each one gets its label above the pick.',
    },
    {
      name: 'Pick or fingers',
      cap: 'Pick or fingers',
      head: 'No pick? No problem.',
      text: 'Down with the nails of your middle and ring finger, up with the nail of your thumb. Softer than a pick, on guitar and on ukulele.',
      s: { level: 'shuffle', bare: true },
      tries: fingers,
    },
    {
      name: 'Guitar or ukulele',
      cap: 'Guitar or ukulele',
      head: 'Six strings or four.',
      text: 'The guitar on the screen turns into a ukulele. The chord shapes, the sound, the capo and the size of the hand\u2019s move all change with it.',
      s: { level: 'campfire' },
      tries: two,
    },
    {
      name: 'Chords',
      cap: 'Chords',
      head: 'One chord for every bar.',
      text: 'Up to twelve. Take a progression that is ready, tap your own, or type it: G D Em C. Whatever the number of beats, the next chord comes on the next 1.',
      s: { level: 'lazy', chords: 'G D Em C' },
      song: true,
    },
    {
      name: 'Shapes and capo',
      cap: 'Shapes and capo',
      head: 'Your shape, your name.',
      text: 'Tap the neck to build a chord, slide it up, or ask for another way to play it. Then call it what you like. With the capo on, you keep your shapes or you keep the sound.',
      s: {
        level: 'flutter',
        p: { per: 2, beats: 4, steps: [1, 0, 1, 1, 0, 1, 1, 1] },
        bpm: 66,
        chords: 'G Cadd9 Em7 Dsus4',
      },
      song: true,
      tries: [
        ['No capo', { capo: 0 }],
        ['Capo 2', { capo: 2 }],
        ['Capo 5', { capo: 5 }],
      ],
    },
    {
      name: 'Your view',
      cap: 'Your view',
      head: 'Your eyes, or a mirror.',
      text: 'Look down at the strings like you do when you play, or see it from the front. For right and left hands, in six skin tones.',
      s: { level: 'both' },
      tries: view,
    },
    {
      name: 'Colours',
      cap: 'Colours',
      head: 'Nobody is watching.',
      text: 'Every pattern brings its own colour. Or turn the lights off, or make everything black and white.',
      s: { level: 'campfire' },
      tries: looks,
    },
    {
      name: 'Three ways to hear it',
      cap: 'Three ways to hear it',
      head: 'Chords, rhythm or words.',
      text: 'The whole guitar, only the rhythm with a hand that lies on the strings, or a voice that says every stroke: down, up, chuck. Turn the sound on at the top of this page and try it.',
      s: { level: 'chuck' },
      tries: hearing,
    },
    {
      name: 'Keyboard',
      cap: 'On a keyboard',
      head: 'One key for everything.',
      s: { level: 'sixteens' },
      keys: keysOf(0).concat(keysOf(1)),
      long: true,
    },
    {
      name: 'Writing with keys',
      cap: 'On a keyboard',
      head: 'Type a rhythm like a word.',
      text: 'While you make a pattern, D U X G is a bar.',
      s: { level: 'chuck' },
      keys: keysOf(3),
      long: true,
    },
    {
      name: 'Phones',
      cap: 'Everywhere',
      head: 'On everything with a screen.',
      text: 'Phone, tablet or computer, upright or sideways. Put it on your home screen and it opens like an app, also without the internet.',
      s: { level: 'off' },
      rows: [
        ['iPhone, iPad', 'Safari, Share, Add to Home Screen'],
        ['Android', 'Chrome menu, Add to Home screen'],
        ['Computer', 'The install button in the address bar'],
      ],
    },
    {
      name: 'Privacy',
      cap: 'Privacy',
      head: 'What you make stays with you.',
      text: 'Your patterns and your chords are kept on your device, and nowhere else.',
      s: { level: 'lazy' },
      facts: [
        ['No account', 'nothing to sign up for'],
        ['No ads', 'and nothing to pay'],
        ['No tracking', 'nobody counts your visits'],
        ['No listening', 'the microphone is never used'],
      ],
    },
    {
      name: 'Good to know',
      cap: 'Good to know',
      head: 'A few honest details.',
      s: { level: 'shuffle' },
      steps: [
        'If you clear the data of your browser, the patterns you made are gone too.',
        'Safari does that by itself after a week without Vamp. An app on the home screen keeps them.',
        'Every browser and every device keeps its own patterns. Send yourself a link to take one along.',
        'The first visit loads the sounds, about 5 MB. After that they are there.',
        'On a device without 3D you see a drawing of the guitar. Everything else is the same.',
      ],
      dots: true,
    },
    {
      name: 'Help',
      cap: 'Help',
      head: 'When something is not right.',
      text: 'No sound, a strange picture, a pattern that is gone: here is what helps.',
      s: { level: 'off' },
    },
    {
      name: 'All the words',
      cap: 'From accent to vamp',
      head: 'All the words.',
      text: 'What musicians say, and what they mean by it.',
      s: { level: 'threes' },
    },
    {
      name: 'Thank you',
      cap: 'Thank you',
      head: 'Real strings, real hands.',
      s: { level: 'quick' },
      rows: [
        ['Guitar', 'Meta Steel Guitar and Karoryfer Shiny Guitar, CC0'],
        ['Ukulele', 'FreePats, recorded by Mateusz D\u0105browski, CC0'],
        ['Voice', 'Kokoro, spoken by a computer, Apache License 2.0'],
        ['Hand', 'MakeHuman, CC0'],
        ['Clefs, rests', 'Bravura by Steinberg, Open Font License'],
        ['Letters', 'Caprasimo and Figtree, Open Font License'],
      ],
      foot: 'Made by Rohit. Free for everyone, and open source.',
    },
    {
      name: 'Play',
      cap: 'Free',
      head: 'Press play.',
      text: 'You know everything now. The rest is strumming.',
      s: { level: 'both' },
      last: true,
      other: 'The two minute tour',
    },
  ],
};

TOUR.about.forEach((page) => Object.assign(page, { learn: LESSONS[page.name] }));
