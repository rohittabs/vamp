// What about.html explains below every picture, in plain words, for somebody who has never held a guitar. By the name of the page in tour.js.
// A lesson: what it is about, and then its paragraphs. A list in between is a list on the page too.

import { patternCounting, patternWords } from './pattern.js';
import { PRESETS } from './presets.js';

// What people do with each pattern, in the order of PRESETS.
const GOOD_FOR = {
  down: 'The very first one. Use it to find the beat, and to change chords without hurry.',
  both: 'Here your hand learns its real job: it never stops. Every other pattern is this one with something left out.',
  miss: 'Your first ghost. It feels strange for a day, and then you never think about it again.',
  campfire: 'It fits almost every song with four beats in a bar. If you learn only one pattern, learn this one.',
  chuck: 'For everything that wants a drummer: pop, soul, and songs that you play alone.',
  off: 'For reggae and ska, and for the ukulele. Count out loud, so that you do not lose the 1.',
  shuffle: 'For blues and old rock and roll. Let it lean, do not rush the short one.',
  threes: 'For slow songs that sway. Watch the hand: one beat begins with a down, the next one with an up.',
  sixteens: 'For songs that are slow but full of movement. Small moves, loose wrist.',
  sorts: 'For your counting. Every beat is cut in another way, so say it out loud first.',
  lazy: 'For hip hop and soul. Play it a little later than you want to.',
  quick: 'Six quick strokes in every beat. Begin very slowly, and count out loud.',
  flutter: 'Eight tiny strokes in every beat. Use almost no strength, like shaking a salt shaker.',
};

const patterns = PRESETS.map(({ id, name, hint, bpm, pattern }) => [
  name,
  hint,
  GOOD_FOR[id],
  `Say it: ${patternWords(pattern).toLowerCase()}. It is counted ${patternCounting(pattern)} and begins at ${bpm} beats a minute.`,
]);
patterns.find(([name]) => name === 'All sorts')[3] =
  'Every beat is counted another way: 1 +, 2 e + a, 3 T L, 4 +. It begins at 60 beats a minute.';

export const LESSONS = {
  'What it is': [
    [
      'What is strumming?',
      'You move your hand over the strings so that several of them sound together. Down, and up again. That is how most songs are accompanied on a guitar or a ukulele.',
    ],
    [
      'What does Vamp do?',
      'It shows you a hand that strums in time. You watch it, you copy it, and you play your own guitar or ukulele along with it. Nobody listens to you, and there is no score.',
    ],
    [
      'Do I have to read music?',
      'No. You see picks, numbers and small pictures of chords. This page explains every one of them.',
    ],
    [
      'Do I need a guitar?',
      'It helps, but not on the first day. You can strum the strings on the screen, clap your hands, or tap the rhythm on your leg.',
    ],
    [
      'Why is it called Vamp?',
      'To vamp is to play the same few chords around and around until everybody is ready. So take your time.',
    ],
    ['What does it cost?', 'Nothing. There is no account, no advertising and nothing to unlock.'],
  ],

  'New to strumming': [
    [
      'Which hand does what?',
      'One hand presses the strings on the neck. That makes the chords. The other hand strums, and that makes the rhythm. If you are right-handed, you strum with the right one. Many left-handed players do it the other way around, and Vamp can show you both.',
    ],
    [
      'How do I hold a pick?',
      [
        'Bend your first finger, as if you were holding a key.',
        'Lay the pick on the side of that finger. The tip looks at the strings.',
        'Put your thumb on top of it.',
        'Let only a little of the tip look out.',
      ],
      'Hold it just tightly enough that it does not fall. If it turns around in your fingers, hold it a little tighter. If it gets stuck in the strings, hold it a little looser.',
    ],
    [
      'I have no pick',
      'Then use your fingers. The nails of your middle and ring finger go down, and the nail of your thumb comes back up. There is a page about it here: Pick or fingers.',
    ],
    [
      'Where do I strum?',
      'On a guitar over the round hole. Closer to the neck it sounds softer, closer to the bridge it sounds sharper. On a ukulele, strum where the neck meets the body.',
    ],
    [
      'How does my hand move?',
      'The arm swings a little from the elbow, and the wrist stays loose, as if you were shaking water off your fingers. The whole hand goes past the strings. It does not pick them one by one.',
    ],
    ['How hard do I strum?', 'Softer than you think. Stroke the strings. If they rattle, it was too much.'],
    [
      'What is the difference between down and up?',
      'Down goes toward the floor and touches all strings of the chord. Up comes back and is lighter. Often it touches only three or four of the thin strings, and that is how it should be.',
    ],
    [
      'What does my other hand do?',
      'On the first day, nothing. Lay it flat on the strings without pressing them down, so that you hear only the rhythm. That is also what Muted does in Vamp. Chords can wait until tomorrow.',
    ],
    [
      'Is my instrument in tune?',
      'A guitar that is out of tune sounds bad, however well you strum. So take a tuner app first. A guitar is tuned E A D G B E, from the thickest string to the thinnest. A ukulele is tuned G C E A, from the string next to your face to the one next to the floor.',
    ],
  ],

  'Getting started': [
    [
      'The first time',
      'Vamp asks which instrument is on your lap. Tap Guitar or Ukulele. You can change it at any time.',
    ],
    [
      'Touch the strings',
      'Put your finger or your mouse on the hand, push it through the strings and bring it back. You hear them. You cannot break anything.',
    ],
    [
      'Miss them on purpose',
      'Now swing past the strings without touching them. That is a ghost. You will meet many of them.',
    ],
    [
      'Drop the pick',
      'Let go, and the pick falls into the guitar. Tap the hole, and it comes out again. It happens to everybody, also on a stage.',
    ],
    [
      'Press Play',
      'First the hand strums one bar in the air and the metronome knocks. Use that bar to get your own hand moving. Then the strings come in on 1.',
    ],
    ['Stop again', 'Press the same button once more, or the space bar. The hand stops right where it is.'],
    [
      'And the next time?',
      'Vamp opens the way you left it: your pattern, your speed, your chords. To see the first minute again, tap the Vamp logo and choose The first minute again.',
    ],
  ],

  'The screen': [
    [
      'The picks',
      'Every pick is one move of your hand. Read them from left to right, like words.',
      [
        'The tip points down: a down strum.',
        'The tip points up: an up strum.',
        'A pale pick with a little face: a ghost. Your hand moves, but it misses the strings.',
        'A pick with a cross: a chuck. Your hand lands on the strings and stops them.',
        'A sign from sheet music: a rest. Silence.',
      ],
    ],
    [
      'The numbers below the picks',
      'They are what you count. 1, 2, 3 and 4 are the beats, the moments when your foot taps. What stands between them, like +, lies between two beats.',
    ],
    [
      'Where am I?',
      'While it plays, the pick of this very moment stands out. Follow it with your eyes, and with your hand.',
    ],
    [
      'The chords at the top',
      'One card is one bar, and the dots below the picture are its beats. The card that stands out is the one to play now. Tap a card to change its chord.',
    ],
    [
      'The guitar',
      'You see it the way you see your own when you look down. The string next to your face is at the bottom of the picture, and the floor is at the top. So a down strum goes up on the screen. If that feels strange, look at it from the front.',
    ],
    [
      'The big name',
      'That is the pattern you are playing, and below it stands what it is good for. Tap the name or the small picks next to it to choose another one.',
    ],
    [
      'The round buttons',
      [
        'Two arrows: through your own eyes, or from the front.',
        'The moon: lights off.',
        'The half circle: black and white.',
        'The sliders: everything about your hand and your view in one window, also left-handed and the colour of the skin.',
        'The keyboard: all shortcuts.',
      ],
      'On a phone there is only the button with the sliders. The others are in its window.',
    ],
    [
      'At the bottom',
      'Play starts and stops. Slower and Faster change the speed. The metronome turns the click on and off. And Guitar, Muted or Voice is what you hear.',
    ],
  ],

  'How to practise': [
    [
      'How slow is slow enough?',
      'So slow that you could talk while you play. A good place to begin is between 50 and 70 beats a minute. If you get lost, press Slower until it is easy.',
    ],
    [
      'When do I go faster?',
      'When it was easy three times in a row. Then press Faster once, which is 5 beats more. Not twenty.',
    ],
    [
      'I stop whenever the chord changes',
      'Everybody does in the beginning. Keep the strumming hand moving, whatever the other hand does. Half a chord in time sounds better than a perfect chord that comes too late.',
    ],
    [
      'A plan for your first week',
      [
        'Day 1: Just down. Only the rhythm, the other hand lies flat on the strings.',
        'Day 2: Down and up. Say it out loud while you play.',
        'Day 3: Miss one. Feel how your hand goes past the strings.',
        'Day 4: The campfire, with one chord. In the chords, choose Only one.',
        'Day 5: The campfire, with two chords. Choose Two friends.',
        'Day 6: The chuck. Take your time with the Chk.',
        'Day 7: The one you like best, for as long as you want. You are strumming.',
      ],
    ],
    ['Tap your foot', 'Once on every number. It is the best metronome you have, and you always carry it with you.'],
    [
      'Say it first',
      'Who can say a rhythm can play it. Choose Voice and say it together with her: down, down up, up, down up.',
    ],
    [
      'Look away',
      'When it goes well, look away from the screen for one bar. Then for two. When your hand knows the pattern you do not need the picture any more.',
    ],
    [
      'My hand gets tired',
      'Then you hold the pick or press the strings too hard. Stop, shake your hand, and begin again more loosely. If it hurts, that is enough for today.',
    ],
  ],

  Patterns: [
    [
      'What is a pattern?',
      'A row of strokes that fills one bar and is played again and again. With one single pattern you can play a whole song.',
    ],
    [
      'In which order?',
      'They go from easy to hard, and from thin picks to thick ones. Nothing is locked, so begin wherever you like. Tap the big name in the app to see all of them.',
    ],
    ...patterns,
  ],

  'Ghosts, chucks and rests': [
    [
      'What is a ghost?',
      'Your hand makes the move, but it goes past the strings in the air. Nothing new sounds, and the last chord rings on. Ghosts keep your hand in time. Without them it would have to stop and start all the time.',
    ],
    [
      'How do I play a ghost?',
      'Make exactly the same move as for a strum, only a finger further away from the strings. Do not make it smaller, and do not wait.',
    ],
    [
      'What is a chuck?',
      'A short, dry Chk. Your hand lands on the strings and stops them in the same moment. It sounds like a drum.',
    ],
    [
      'How do I play a chuck?',
      [
        'Strum down as usual.',
        'In the same moment, let the edge of your hand, below the little finger, land on the strings.',
        'Do not press. Just lie down on them.',
        'Lift your hand again for the next stroke.',
      ],
      'It takes a few days. In the beginning it sounds like a strum that somebody has cut off, and that is fine.',
    ],
    ['What is a rest?', 'Silence. Your hand lies on the strings, nothing sounds, and you wait for your next stroke.'],
    ['A ghost or a rest?', 'After a ghost the last chord rings on. At a rest it stops. That is the whole difference.'],
    [
      'Why does Vamp never say wrong?',
      'A stroke that misses the strings is a ghost, and one that gets stuck in them is almost a chuck. Both belong to strumming. So you were never wrong, you were early.',
    ],
    [
      'The pick fell into my real guitar',
      'Turn the guitar over, so that the hole looks at the floor, and shake it gently. It comes out sooner or later.',
    ],
  ],

  Counting: [
    [
      'What is a beat?',
      'The pulse of the music. Your foot finds it by itself when you like a song: tap, tap, tap, tap.',
    ],
    [
      'What is a bar?',
      'A small group of beats. Most songs have four in a bar, so you count 1 2 3 4 and begin again with 1. In Vamp a bar has two to six beats.',
    ],
    [
      '1 + is for 8th notes',
      'Two strokes in every beat. You say: one and two and three and four and. Down on the number, up on the +.',
    ],
    [
      '1 T L is for 8th note triplets',
      'Three strokes in every beat, all of them equally long. You say: one trip let, two trip let. Your hand still goes down, up, down, up, so the second beat begins with an up.',
    ],
    [
      '1 L is for swing',
      'Two strokes again, but the number is long and the L is short. It is a triplet without its middle: one, let, two, let. It sounds like somebody who skips down the street.',
    ],
    [
      '1 e + a is for 16th notes',
      'Four strokes in every beat. You say: one ee and uh, two ee and uh. Down on the number, up on the e, down on the +, up on the a.',
    ],
    [
      '1 T L + T L is for 16th note triplets',
      'Six strokes in one beat, two quick groups of three. You say: one trip let and trip let.',
    ],
    [
      '1 o e o + o a o is for 32nd notes',
      'Eight strokes in one beat. The moves are tiny and come only from the wrist. That works at slow speeds, for everybody.',
    ],
    [
      'Do I have to play all of them?',
      'No. The count is a grid, and the pattern chooses a few places on it. On all the others your hand goes past the strings as a ghost.',
    ],
    ['Can I mix them?', 'Yes. Every beat of a bar can have its own count. The pattern All sorts does exactly that.'],
  ],

  Tempo: [
    [
      'What does 70 beats a minute mean?',
      'In one minute your foot taps 70 times. 60 is one tap in a second, like a clock. 120 is two taps in a second, like a march.',
    ],
    [
      'How do I change it?',
      'Press Slower or Faster, and it changes by 5. Or tap the number and type the one that you want, from 30 to 240.',
    ],
    [
      'What does the metronome do?',
      'It knocks on every beat, and a little louder on the 1. So you always know where the bar begins. Tap it to turn the knock off.',
    ],
    [
      'Why does it not start at once?',
      'The hand strums one bar in the air first. Musicians call it a count-in. It gives you time to get moving, so that you are there when the strings come in. Short bars with two beats get it twice.',
    ],
    [
      'Which speed is right?',
      'The one that feels easy. Every pattern opens at a speed that suits it. Going slower is not cheating, it is how people learn.',
    ],
  ],

  'Make your own': [
    [
      'Step by step',
      [
        'Press Make your own. You get four beats with a down on every number.',
        'Tap a pick. A strum becomes a chuck, then a ghost, and then a strum again.',
        'Press Play and listen. It plays on while you change things.',
        'Tap the count below a beat to cut only that beat in another way.',
        'Tap the name and write your own. Tap the small pick next to it for another colour.',
        'Press Save. Now it is in your list, after the thirteen.',
      ],
    ],
    [
      'The row with 1 +, 1 T L, 1 e + a',
      'It cuts all beats in the same way: into two, three, four, six or eight strokes. If only one beat should be different, tap the count below that beat instead.',
    ],
    [
      'How many beats?',
      'Press \u2212 or + next to the word beats. A bar can have two to six. Four is the most common, and three is a waltz.',
    ],
    [
      'Swing',
      'The first stroke becomes longer and the second one shorter, and the rhythm begins to skip. Try it with 1 +.',
    ],
    [
      'Surprise me',
      'Vamp throws the dice and writes a rhythm for you. Press it again until you hear one that you like.',
    ],
    [
      'Rest, Accent and the others',
      'They are tools. Tap a tool first, and then the picks that should get it. What each of them does is on the page Every stroke.',
    ],
    [
      'Down / up',
      'Your hand goes down and up in turns, and Vamp writes it that way. With this tool you can turn a single stroke around.',
    ],
    [
      'I closed it and did not save',
      'It is not gone. It stays in your hands until you choose another pattern. Open it again and press Save.',
    ],
    [
      'Change or delete one of mine',
      'Choose it in the list and press Change it. Delete is there too, and it asks you once more.',
    ],
    [
      'Three ideas to begin with',
      [
        'Take The campfire and turn the strum on 2 into a chuck.',
        'Take one stroke away instead of adding one.',
        'Put an accent on 2 and on 4.',
      ],
    ],
  ],

  'Share it': [
    ['Where is it?', 'Share stands right next to Make your own. It is the arrow that looks out of a box.'],
    [
      'What does the other person see?',
      'Vamp opens with your pattern and says Sent to you. They press Play, and that is all. Keep it puts the pattern into their own list.',
    ],
    [
      'What is in the link?',
      'The strokes with all their details, the name and the colour, the chords, the capo, the speed and the instrument. Nothing about you.',
    ],
    ['Can they change it?', 'Yes, on their own device. Yours stays as it is.'],
    ['I changed it later', 'The old link still opens the old version. Send a new link.'],
    [
      'For teachers',
      'Make the rhythm of the week during the lesson and send it before your student is home. They hear the strokes, the chords and the speed that you meant.',
    ],
    [
      'For yourself',
      'A link is also a copy. Send one to yourself, and your pattern is safe, and on your other devices too.',
    ],
  ],

  'Every stroke': [
    [
      'How do I put them in?',
      'Press Make your own, tap a tool, and then tap the picks. Staccato, palm mute, brush and volume have a bar for every stroke. Drag it, or tap its number and type one from 5 to 100.',
    ],
    [
      'Accent',
      'This stroke is louder than the others. Swing a little further and faster. Do not press harder. Its sign is >.',
    ],
    [
      'Staccato',
      'The strings sound, and they are stopped at once. With your other hand, let go of the pressure right after the strum, but stay on the strings. Its sign is a dot. The bar says how short it is.',
    ],
    [
      'Palm mute',
      'A dark sound, like through a wall. Lay the edge of your strumming hand on the strings right at the bridge, where they end, and strum while it stays there. If nothing rings at all, you are too far away from the bridge. Its sign is P.M.',
    ],
    [
      'Brush',
      'A slow, soft strum. You hear the strings one after the other instead of all at once. It is beautiful on the last chord of a song.',
    ],
    [
      'Strings',
      'Only a part of the chord. Bass means the thick strings, treble the thin ones, and middle what lies between them. Which ones they are depends on the chord. Bass on 1 and treble on 2 sounds like two people.',
    ],
    [
      'Volume',
      'How loud each stroke is. Natural does it like a person: the 1 is the loudest, then the other beats, and what lies between them is softer. Even makes all of them the same.',
    ],
    [
      'Can one stroke have more than one?',
      'Yes. An accent with a palm mute on the bass strings is no problem. All signs stand above the pick, so you can always read them.',
    ],
    ['Which one do I learn first?', 'The accent. It is the easiest, and it changes the most.'],
  ],

  'Pick or fingers': [
    [
      'Which one is better?',
      'Neither. A pick sounds clear and loud, fingers sound soft and warm. On the ukulele most people use their fingers.',
    ],
    [
      'With a pick',
      'Hold it between your thumb and the side of your bent first finger. Your hand is a loose fist, and the forearm goes along with every stroke.',
    ],
    [
      'With your fingers, down',
      'Curl your fingers a little. The nails of your middle and your ring finger glide over the strings toward the floor, and the hand opens on the way.',
    ],
    [
      'With your fingers, up',
      'Come back with the nail of your thumb, and the hand closes again. Down and up are one loose swing, not two moves.',
    ],
    ['Do I need long nails?', 'No. With short ones it only sounds a little softer.'],
    [
      'How do I switch?',
      'Tap Pick or Fingers at the top. On a phone it is behind the button with the sliders. The hand on the screen changes with it.',
    ],
  ],

  'Guitar or ukulele': [
    [
      'What changes?',
      [
        'The number of strings: six or four.',
        'The pictures of the chords, because the same chord has another shape.',
        'The sound, which comes from a real guitar or a real ukulele.',
        'How far up the capo can go: fret 9 on the guitar, fret 7 on the ukulele.',
      ],
    ],
    ['What stays?', 'Every pattern. Rhythm is rhythm, and what you learn on the one works on the other.'],
    ['The strings of a guitar', 'E A D G B E, from the thickest one, which is next to your face, to the thinnest.'],
    [
      'The strings of a ukulele',
      'G C E A, from the one next to your face to the one next to the floor. The G is not a low string. It sounds higher than the C and the E, and that is why a ukulele sounds so bright.',
    ],
    [
      'Which ukulele do I have?',
      'Soprano, concert and tenor all use the shapes in Vamp. A baritone is tuned like the four thin strings of a guitar, so its shapes are different.',
    ],
  ],

  Chords: [
    [
      'What is a chord?',
      'Three or more notes that sound together. One hand holds them on the neck, and the other one strums.',
    ],
    [
      'How do I read the picture of a chord?',
      [
        'It is the neck of your instrument, standing upright in front of you.',
        'The lines that go down are the strings. On a guitar the thickest is on the left.',
        'The lines that go across are the frets, the metal bars. The thick one at the top is where the neck begins.',
        'A dot is a finger. Press just before the next metal bar, not on top of it.',
        'A small circle above a string: it sounds without a finger.',
        'A cross above a string: do not play this one.',
      ],
    ],
    [
      'How do I change the chords?',
      'Tap a card at the top. Choose a note, and then what kind of chord it is. Hear it plays it once. Add a chord makes the song longer, up to twelve bars. Take this chord out makes it shorter.',
    ],
    [
      'I do not know any songs',
      'Take one of the rows that are ready. Only one and Two friends are for the first days. Every song ever and Rainy day fit hundreds of songs. Twelve bar blues is a whole blues.',
    ],
    ['Can I type them?', 'Yes. Tap Type and write them with a space in between: G D Em C. Then tap OK.'],
    ['When does the chord change?', 'On every 1. If your pattern has three beats, the next chord comes after three.'],
    ['Which ones are easy?', 'On a guitar Em first, and then G, D and C. On a ukulele C first, and then Am and F.'],
    [
      'Major, minor, seven?',
      'Major sounds bright. Minor, written with a small m, sounds darker. A seven sounds as if the song wants to go on.',
    ],
  ],

  'Shapes and capo': [
    [
      'What is a capo?',
      'A clamp for the neck. It presses all strings down at one fret, so everything sounds higher. Your fingers go on playing the same easy shapes.',
    ],
    [
      'What is it good for?',
      'The song is too low for your voice. Or its real chords are hard, and with a capo they become G, C and D.',
    ],
    [
      'How do I put it on a real guitar?',
      'Close behind the metal bar, not on top of it. Straight, and just tight enough that no string rattles. Then count the frets from there, as if the capo was the beginning of the neck.',
    ],
    [
      'My shapes, or The sound?',
      'Tap Capo and choose a fret. With My shapes your fingers do the same as before, and the song goes up. With The sound the song stays as high as it was, and Vamp shows you which shapes to play now.',
    ],
    [
      'Build a chord that is not in the list',
      [
        'Tap a chord and press Change the shape.',
        'Tap the neck where your fingers are. Tap a finger to take it off.',
        'Above the neck you can leave a string open, or leave it out.',
        'Slide moves the whole shape along the neck.',
        'Give it a name, and press Keep it. From now on it is under Yours.',
      ],
    ],
    [
      'Another way',
      'The same chord can be played in several places on the neck. Press it until you find one that your fingers like. Usual shape brings the first one back.',
    ],
  ],

  'Your view': [
    [
      'Is the guitar upside down?',
      'No. You see it like your own when you look down at it. The string next to your face is at the bottom of the picture. The floor, with your shoes, is at the top.',
    ],
    [
      'So a down strum goes up?',
      'On the screen, yes, because down means toward the floor. If that confuses you, look from the front. There, down is down.',
    ],
    [
      'When is the front better?',
      'When you are used to a teacher who sits in front of you, or when you want to see how far the hand moves.',
    ],
    [
      'Left-handed',
      'Tap the button with the sliders. At Your strumming hand, choose Left. The guitar, the hand and the pictures of the chords all turn around.',
    ],
    ['The colour of the hand', 'There are six, in the same window. Choose the one that looks like you.'],
    [
      'Play it yourself',
      'Take the hand with your finger or your mouse and strum. It is also a good way to find out how a stroke works.',
    ],
  ],

  Colours: [
    [
      'Why does the colour change?',
      'Every pattern has its own pick and its own colour. After a while you know it before you have read its name.',
    ],
    ['Lights off', 'The moon at the top. Everything becomes dark, which is easier on your eyes in the evening.'],
    [
      'Black and white',
      'The half circle at the top. It is for everybody who finds colours distracting or hard to tell apart.',
    ],
    ['Where is it on a phone?', 'Behind the button with the sliders. The names there are Colours and Lights.'],
  ],

  'Three ways to hear it': [
    [
      'Guitar',
      'You hear a real guitar, or a real ukulele, recorded string by string. Every bar has its chord, like in a song.',
    ],
    [
      'Muted',
      'The other hand lies flat on the strings. No chord is left, only the rhythm. This is the best way to hear if you are in time.',
    ],
    [
      'Voice',
      'A voice says down, up and chuck in the right moment. Say it along with her, and then play what you say. The voice comes from a computer.',
    ],
    [
      'Why does she leave words out?',
      'When it gets very fast she says only the big strokes. Nobody can speak that quickly.',
    ],
    ['Where do I switch?', 'Below the speed: Guitar, Muted, Voice. You can do it while it plays.'],
    [
      'How do I use them?',
      'First Voice, until you can say it. Then Muted, until your hand can do it. Then Guitar, and it is music.',
    ],
  ],

  Keyboard: [
    [
      'Strum with two keys',
      'Press Play, and then strum along: \u2193 is a down strum, \u2191 is an up strum. It is a quiet way to learn a rhythm, also late at night.',
    ],
    ['I forgot them all', 'Press ? in the app. Press it again, and the list is gone. Esc closes whatever is open.'],
    [
      'Nothing happens when I press a key',
      'Click once somewhere in Vamp, so that your computer knows that you mean this window.',
    ],
  ],

  'Writing with keys': [
    [
      'An example',
      'Press E to make a pattern, and then type D U X G. You get a down, an up, a chuck and a ghost. After every letter the next pick is chosen by itself.',
    ],
    [
      'How much of it?',
      'Press P for a palm mute and then type 7 0, and it is a palm mute of 70. The same works after B for a brush and after S for a staccato.',
    ],
    ['I made a mistake', 'Go back with \u2190 and type another letter. Enter saves it, Esc closes it.'],
  ],

  Phones: [
    [
      'iPhone and iPad',
      [
        'Open Vamp in Safari.',
        'Tap Share. If you do not see it, look in the menu next to the address.',
        'Tap Add to Home Screen, and then Add.',
      ],
      'Do that before you make your own patterns. The app on the home screen keeps its own, and it keeps them for good.',
    ],
    ['Android', ['Open Vamp in Chrome.', 'Tap the three dots.', 'Tap Add to Home screen, and then Install.']],
    [
      'Computer',
      'In Chrome or Edge, click the install icon in the address bar. In Safari on a Mac, choose File and then Add to Dock.',
    ],
    ['Do I have to?', 'No. Vamp works in the browser just as well. As an app it only has the whole screen for itself.'],
    [
      'Without the internet',
      'Open Vamp once and press Play while you are online. From then on it works everywhere, also in a plane or at a campfire.',
    ],
    ['Does the screen go dark while I play?', 'No. As long as it plays, Vamp asks your phone to stay awake.'],
  ],

  Privacy: [
    ['Where are my patterns?', 'In the memory of your own browser. They are not sent to anybody.'],
    ['What does a link give away?', 'Only the pattern. No name, no address, nothing about you.'],
    ['Can Vamp hear me?', 'No. It never uses the microphone. Nobody counts your mistakes, not even the app.'],
    ['Can I check that?', 'Yes. Every line of Vamp is public: github.com/rohittabs/vamp.'],
  ],

  'Good to know': [
    [
      'Keep a copy of your patterns',
      'Press Share, then Copy the link, and send the link to yourself. Whoever opens it has the pattern again, on any device.',
    ],
    [
      'Headphones without a wire',
      'They play everything a little late, so the picture is ahead of the sound. If that disturbs you, use a wire or the speaker.',
    ],
    [
      'Songs with three beats',
      'Make your own pattern, press \u2212 once, and you have a waltz. The chords follow by themselves.',
    ],
  ],

  Help: [
    [
      'I hear nothing',
      [
        'Turn up the volume of your device.',
        'Press Play once more. Browsers allow sound only after a tap.',
        'If you use wireless headphones, turn them off once and try the speaker.',
        'Reload the page.',
      ],
    ],
    ['I hear a voice, or only a tick', 'Look below the speed. Voice or Muted is chosen there. Tap Guitar, or Ukulele.'],
    [
      'It sounds thin',
      'The recordings are still on their way. Until they are here, Vamp makes the strings by itself. Wait a moment, it happens only once.',
    ],
    [
      'The sound comes later than the picture',
      'That is what wireless headphones and speakers do. Use a wire, or the speaker of your device.',
    ],
    ['It is too fast for me', 'Press Slower, as often as you like. It goes down to 30.'],
    [
      'The hand goes the other way',
      'You look through your own eyes, and there a down strum goes up, toward the floor. Look from the front, and down is down.',
    ],
    [
      'My patterns are gone',
      'They live in the browser where you made them. Maybe it was another browser, another device or a private window. If the data of the browser was cleared, only a link can bring them back.',
    ],
    [
      'Vamp does not know my chord',
      'Write it the short way: G, Em7, Bb, F#m. If it is a rare one, build it with Change the shape.',
    ],
    ['I still see an old version', 'Reload the page once. If it is on your home screen, close it and open it again.'],
    ['I found a mistake', 'Thank you. Write it down at github.com/rohittabs/vamp, under Issues.'],
  ],

  'All the words': [
    ['Accent', 'A stroke that is louder than the others.'],
    ['Bar', 'A small group of beats, most of the time four. The next bar begins with 1 again.'],
    ['Bass, middle and treble strings', 'The thick strings, the ones in the middle, and the thin ones.'],
    ['Beat', 'The pulse of the music, where your foot taps.'],
    ['Beats a minute', 'How fast the music is. 60 is one beat in a second.'],
    ['Bridge', 'The piece of wood on the body where the strings end.'],
    ['Brush', 'A slow, soft strum. The strings sound one after the other.'],
    ['Capo', 'A clamp on the neck that makes everything higher.'],
    ['Chord', 'Several notes that sound together, like G or Em.'],
    ['Chuck', 'A strum that is stopped in the same moment. Chk.'],
    ['Count-in', 'The bar before the music, so that everybody starts together.'],
    ['Down strum, up strum', 'Toward the floor, and back again.'],
    ['Fret', 'A metal bar on the neck, and the space in front of it. Fret 3 is the third one.'],
    ['Ghost', 'A stroke that misses the strings on purpose.'],
    ['Metronome', 'A click on every beat that never gets faster or slower.'],
    ['Nut', 'The small bar at the beginning of the neck, near the tuning pegs.'],
    ['Open string', 'A string that sounds without a finger on it.'],
    ['Palm mute', 'Strumming while the edge of the hand lies on the strings at the bridge.'],
    ['Pattern', 'A row of strokes that is played again and again.'],
    ['Pick', 'The small plate that you strum with. It is also called a plectrum.'],
    ['Progression', 'The chords of a song in their order.'],
    ['Rest', 'Silence that is counted like a stroke.'],
    ['Staccato', 'Short. The sound stops right away.'],
    ['Swing', 'Long, short, long, short, instead of all strokes equally long.'],
    ['Tempo', 'The speed of the music.'],
    ['Triplet', 'Three equal strokes in the time of two.'],
    ['Vamp', 'A few chords that go around until everybody is ready.'],
  ],
};
