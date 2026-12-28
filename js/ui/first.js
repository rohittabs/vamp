// The first minute, for somebody who has never strummed, or is afraid to: touch the strings, miss them, drop the pick, and see that nothing breaks.
// Every step has its own pick and colour, so that getting somewhere feels like getting somewhere.

import { readChords } from '../core/chords.js';
import { PRESETS, SKIN_TONES } from '../core/presets.js';
import { NECK_BELOW } from '../stage/places.js';
import { dress } from './dress.js';
import { boxesIn, middleOf, setPercents } from './places.js';
import { View } from './view.js';

const CHORD = { guitar: 'G', ukulele: 'C' };

// level: whose pick and colours. home: where the hand waits, 1 next to the thick string, ready to go down, and -1 past the thin one.
// arrow: which way to go, 1 down and -1 up. miss: the hand stays off the strings. slip: the pick falls as soon as you let go. button: what helps if nothing happens.
// next: what has to happen, and which step comes then.
const STEPS = {
  choose: {
    level: 'shuffle',
    home: 1,
    title: 'Guitar or ukulele?',
    text: 'Which one is on your lap? You can change it any time.',
  },
  touch: {
    level: 'campfire',
    home: 1,
    title: 'Go on. Touch the strings.',
    text: 'Push the pick away from you, down to the floor. There is no wrong way to do this.',
    button: 'Show me',
    arrow: 1,
    next: { down: 'up' },
  },
  up: {
    level: 'miss',
    home: -1,
    title: 'That was a strum.',
    text: 'The scary part is over. Now bring it back to you.',
    button: 'Show me',
    arrow: -1,
    next: { up: 'miss' },
  },
  miss: {
    level: 'both',
    home: 1,
    title: 'Now miss on purpose.',
    text: 'Swing past the strings without touching them.',
    button: 'Show me',
    arrow: 1,
    miss: true,
    next: { miss: 'ghost' },
  },
  ghost: {
    level: 'both',
    home: -1,
    title: 'That was a ghost.',
    text: 'Your hand moved, the strings stayed quiet. Players do it all the time. Now let go of the pick.',
    button: 'Let go',
    miss: true,
    slip: true,
  },
  oops: {
    level: 'off',
    home: 1,
    title: 'Oops. It fell in.',
    text: 'Everybody drops the pick. Tap the hole to shake it out.',
    button: 'Shake it out',
  },
  fine: {
    level: 'down',
    home: 1,
    title: 'See? Nothing broke.',
    text: 'That is all strumming is. Down, up, and a few ghosts.',
  },
};

export class First extends View {
  // saved: how the app was left, if this is not the first visit. done: opens the app, with the instrument that somebody chose.
  constructor(template, engine, saved, done) {
    super(template);
    this.engine = engine;
    this.saved = saved;
    this.done = done;
    this.to = -1; // which way the hand goes next to say hello
    this.state = { step: 'choose', inst: saved.inst === 'ukulele' ? 'ukulele' : 'guitar' };
    dress(this.preset().theme);
  }

  preset() {
    return PRESETS.find(({ id }) => id === STEPS[this.state.step].level);
  }

  mounted() {
    const { left, tone } = this.saved;
    const { inst } = this.state;
    this.engine.show({
      place: () => this.place(),
      watch: [this.refs.stage],
      lesson: (name) => this.heard(name),
    });
    this.engine.set({ level: this.preset(), inst, chords: readChords(CHORD[inst]), left, tone: SKIN_TONES[tone] });
    this.engine.lead(STEPS.choose);
    this.engine.park();
  }

  unmount() {
    clearTimeout(this.hello);
    super.unmount();
  }

  place() {
    const { root, stage, slot, words } = this.refs;
    setPercents(root, stage);
    const page = this.engine.canvas.getBoundingClientRect();
    const box = boxesIn(page);
    const hole = middleOf(box(slot));
    const { t: head, b: foot } = box(words);
    // The words stand above the guitar, or on a wide page below the neck, which is as dark as they are and has to end there.
    const place = foot < hole.cy ? { roof: foot } : { roof: 60, cy: Math.min(hole.cy, head - hole.R * NECK_BELOW) };
    return { w: page.width, h: page.height, ...hole, ...place };
  }

  /* ---------- from step to step ---------- */

  go(step) {
    this.setState({ step }, () => {
      dress(this.preset().theme);
      this.engine.lead(STEPS[step]);
      this.engine.level(this.preset());
      this.engine.fit();
      // The button that was pressed is gone. The keyboard goes on with the new one.
      if (this.refs.button && document.activeElement === document.body) {
        this.refs.button.focus({ preventScroll: true });
      }
    });
  }

  heard(name) {
    const { step } = this.state;
    const next = name === 'gone' ? 'oops' : name === 'out' ? 'fine' : (STEPS[step].next || {})[name];
    if (next && next !== step) {
      this.go(next);
    }
  }

  // The guitar turns into a ukulele in front of you, or back, and says hello.
  take(inst) {
    const engine = this.engine;
    engine.sound.wake();
    this.setState({ inst });
    engine.instrument(inst);
    engine.chords(readChords(CHORD[inst]), 0);
    clearTimeout(this.hello);
    this.hello = setTimeout(() => {
      if (this.state.step === 'choose' && !engine.held) {
        engine.lead({ home: this.to });
        engine.showMe(this.to);
        this.to = -this.to;
      }
    }, 480);
  }

  help() {
    const { step } = this.state;
    if (step === 'oops') {
      this.engine.shake();
    } else if (step === 'ghost') {
      this.engine.sound.wake();
      this.engine.drop();
    } else {
      this.engine.showMe(-STEPS[step].home);
    }
  }

  values() {
    const { step, inst } = this.state;
    const { title, text, button, arrow, miss } = STEPS[step];
    const leave = () => this.done({ inst });
    return {
      side: this.saved.left ? 'left-handed' : '',
      title,
      text,
      arrow: arrow && { look: arrow < 0 ? 'back' : '', dashes: miss ? '1 14' : 'none' },
      peek: step === 'oops',
      choose: step === 'choose' && {
        guitar: inst === 'guitar',
        ukulele: inst === 'ukulele',
        takeGuitar: () => this.take('guitar'),
        takeUkulele: () => this.take('ukulele'),
        done: () => {
          this.engine.sound.wake();
          this.go('touch');
        },
      },
      button,
      help: () => this.help(),
      fine: step === 'fine',
      leave,
      grab: (e) => this.engine.grab(e),
      move: (e) => this.engine.move(e),
      letGo: (e) => this.engine.letGo(e),
    };
  }
}
