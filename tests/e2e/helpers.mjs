// What all browser tests share: a server, a browser, and pages whose clock the test turns by hand.
//
// The hand follows the clock of the page, and the strings follow the clock of the sound card. In a test both of them are ours: run(60)
// plays for a minute in a moment, and every time the same happens. listen() writes down what would be heard, and what is seen.

import { launch, NAME } from '../../tools/browser.mjs';
import { startServer } from '../../tools/serve.mjs';

/* ---------- what is different in the page of a test ---------- */

// Runs before the scripts of the page. flat: a device that cannot draw in 3D. stored: what the browser remembers from the last visit.
function prepare({ flat, stored }) {
  // In some browsers an empty page comes first. There is nothing to prepare, and it may not remember anything.
  if (!window.location.protocol.startsWith('http')) {
    return;
  }
  if (flat) {
    const getContext = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...more) {
      return /webgl/.test(kind) ? null : getContext.call(this, kind, ...more);
    };
  }
  if (!window.localStorage.length) {
    Object.keys(stored).forEach((name) => localStorage.setItem(`vamp.${name}`, JSON.stringify(stored[name])));
  }

  // The clock. now: in milliseconds, for the page. A frame comes only when a test asks for it.
  let now = 1000;
  let last = 0;
  const frames = new Map();
  window.requestAnimationFrame = (act) => {
    frames.set(++last, act);
    return last;
  };
  window.cancelAnimationFrame = (id) => frames.delete(id);
  performance.now = () => now;

  // Waits until the page has heard that the finger, or the mouse, is at this height. Of a very small movement it may never hear.
  let height;
  let heard = () => {};
  ['pointerdown', 'pointermove'].forEach((kind) =>
    window.addEventListener(
      kind,
      (e) => {
        height = e.clientY;
        heard();
      },
      true,
    ),
  );
  window.fingerAt = (y) =>
    new Promise((done) => {
      heard = () => Math.abs(height - y) < 1 && done();
      heard();
      setTimeout(done, 60);
    });

  // So many seconds, with as many frames in each as this screen shows. Drawing takes a hundred times longer than everything else
  // together, so only draw = true does it.
  window.hertz = 60;
  window.run = async (seconds, draw = false) => {
    const { stage } = window.vamp.engine;
    if (!draw) {
      stage.draw = () => {};
    }
    for (let i = Math.max(1, Math.round(seconds * window.hertz)); i > 0; i--) {
      now += 1000 / window.hertz;
      const due = [...frames.values()];
      frames.clear();
      due.forEach((act) => act(now));
      // The page brings itself up to date in between.
      await null;
    }
    delete stage.draw;
    await new Promise((done) => setTimeout(done));
  };

  // One picture of how it is now, for a screenshot.
  window.paint = () => {
    window.vamp.engine.stage.fresh = true;
    return window.run(0.02, true);
  };

  // A sound card that writes down everything. heard: the strings. chucks, knocks and rests (when all strings go silent): only times. seen: the
  // strings that the pick lets go of in the picture, and stops: when the hand lands on all of them there. It counts from now on.
  window.listen = () => {
    const { sound, stage } = window.vamp.engine;
    const began = now;
    const time = () => (now - began) / 1000;
    const notes = { heard: [], chucks: [], knocks: [], words: [], rests: [], seen: [], stops: [] };
    Object.assign(sound, {
      ctx: {
        get currentTime() {
          return time();
        },
        outputLatency: 0,
        close() {},
      },
      wake: () => sound.ctx,
      learn: (song) => {
        sound.song = song;
      },
      play: (string, at = time(), power, way, note, how = {}) =>
        notes.heard.push({ string, at, power, up: way > 0, note, palm: how.palm || 0, soft: how.soft || 0 }),
      chuck: (at) => notes.chucks.push(at),
      knock: (at) => notes.knocks.push(at),
      speaks: () => sound.kind === 'voice',
      rest: (at) => notes.rests.push(at),
      say: ({ word }, at) => notes.words.push({ word, at }),
    });
    ['damp', 'hush', 'whoosh', 'rattle'].forEach((name) => {
      sound[name] = () => {};
    });
    const { onPluck, mute } = stage;
    stage.onPluck = (string, power, way, rings) => {
      if (rings) {
        notes.seen.push({ string, at: time(), up: way < 0 });
      }
      onPluck.call(stage, string, power, way, rings);
    };
    stage.mute = (x) => {
      notes.stops.push(time());
      mute.call(stage, x);
    };
    Object.assign(window, notes, { time });
  };
}

/* ---------- a hand ---------- */

// A finger on a touch screen, or the mouse where there is none. (Playwright's own finger can only tap, and only in Chromium can we move one.)
async function fingerOn(page, touch) {
  if (!touch || NAME !== 'chromium') {
    return {
      press: (x, y) => page.mouse.move(x, y).then(() => page.mouse.down()),
      move: (x, y) => page.mouse.move(x, y),
      lift: () => page.mouse.up(),
    };
  }
  const devtools = await page.context().newCDPSession(page);
  const send = (type, ...touchPoints) => devtools.send('Input.dispatchTouchEvent', { type, touchPoints });
  return {
    press: (x, y) => send('touchStart', { x, y }),
    move: (x, y) => send('touchMove', { x, y }),
    lift: () => send('touchEnd'),
  };
}

// Takes the hand in the picture. Places are measured from the middle of the strings: -0.9 is before the thick one and 0.9 is past the thin
// one, so hand.go(-0.9, 0.9) is a strum down. With your own eyes the thin string is higher up on the screen, and from the front it is lower.
async function handOn(page, touch) {
  const finger = await fingerOn(page, touch);
  const placeOf = (y) =>
    page.evaluate((to) => {
      const { stage } = window.vamp.engine;
      const { cx, cy, R } = stage.viewTo ? stage.to1 : stage.to0;
      return [cx, cy + (stage.viewTo ? R : -R) * to];
    }, y);
  // Not every browser waits until the page has heard of what the finger does.
  const move = async (x, y) => {
    await finger.move(x, y);
    await page.evaluate((to) => window.fingerAt(to), y);
  };
  const lift = async () => {
    await finger.lift();
    await until(page, () => !window.vamp.engine.held);
  };
  // As fast as somebody can: after so many frames the finger is there.
  const dash = async (from, to, frames) => {
    const [x, y0] = await placeOf(from);
    const [, y1] = await placeOf(to);
    for (let i = 1; i <= frames; i++) {
      await move(x, y0 + ((y1 - y0) * i) / frames);
      await page.run(0);
    }
  };
  return {
    dash,
    take: async (y) => finger.press(...(await placeOf(y))),
    go: async (from, to, seconds = 0.4) => {
      const [x, y0] = await placeOf(from);
      const [, y1] = await placeOf(to);
      for (let i = 0; i <= 12; i++) {
        await move(x, y0 + ((y1 - y0) * i) / 12);
        await page.run(seconds / 12);
      }
      await page.run(0.25);
    },
    // A quick one: after so many frames the finger is gone again.
    flick: async (from, to, frames = 3) => {
      await finger.press(...(await placeOf(from)));
      await dash(from, to, frames);
      await lift();
      await page.run(0.6);
    },
    letGo: lift,
    tap: async (y) => {
      await finger.press(...(await placeOf(y)));
      await lift();
    },
  };
}

/* ---------- a page ---------- */

// What browsers say although nothing is wrong. The first one is about files that were still on their way when a test went to the next page:
// Safari's engine blames their address, and yet all of them come from the same one. The second one: a new size of the page has changed the size
// of something else as well, and the page hears of that one frame later.
const HARMLESS = [
  /^Fetch API cannot load .* due to access control checks/,
  /^ResizeObserver loop completed with undelivered notifications/,
];

// settings: how the app was left the last time. With null it is the very first visit. stored: more that the browser remembers.
// edges: what the notch and the line at the bottom of a phone take away, only in Chromium. touch: a finger instead of a mouse. calm: somebody has asked for less movement. real: the clock and the sound card of the computer.
// old: a browser that cannot balance the lines of a text, such as Safari before 17.5. agent: what the browser says that it is.
async function open(browser, address, options) {
  const { path = '', width = 390, height = 844, touch = width < 700 || height < 480, scale = 1 } = options;
  const { settings = {}, stored = {}, edges } = options;
  const { calm = false, flat = false, real = false, offline = false, old = false, agent } = options;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    ...(NAME !== 'firefox' && { isMobile: touch }),
    reducedMotion: calm ? 'reduce' : 'no-preference',
    serviceWorkers: offline ? 'allow' : 'block',
    ...(agent && { userAgent: agent }),
  });
  context.setDefaultTimeout(8000);
  if (old) {
    await context.route('**/*.css*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, body: (await response.text()).replace(/text-wrap: [a-z]+;/g, '') });
    });
  }
  const page = await context.newPage();
  page.errors = [];
  const note = (text) => HARMLESS.some((harmless) => harmless.test(text)) || page.errors.push(text);
  page.on('pageerror', (e) => note(e.stack || String(e)));
  page.on('console', (m) => m.type() === 'error' && note(m.text()));
  if (real) {
    await page.addInitScript((s) => {
      if (s && window.location.protocol.startsWith('http') && !localStorage.length) {
        localStorage.setItem('vamp.settings', JSON.stringify(s));
      }
    }, settings);
  } else {
    await page.addInitScript(prepare, { flat, stored: { ...(settings && { settings }), ...stored } });
  }
  page.start = async (where = path) => {
    await page.goto(address + where);
    await until(page, () => window.vamp && window.vamp.screen);
    await page.evaluate(() => document.fonts.ready);
  };
  // So many seconds go by. And a press on the button with this name.
  page.run = (seconds) => page.evaluate((s) => window.run(s), seconds);
  page.press = (name) => page.getByRole('button', { name, exact: true }).first().click();
  // Presses these keys, one after the other.
  page.type = async (...keys) => {
    for (const key of keys) {
      await page.keyboard.press(key);
      await page.run(0.1);
    }
  };
  // Something of the state of the app, by its name.
  page.state = (name) => page.evaluate((n) => window.vamp.screen.state[n], name);
  page.hand = await handOn(page, touch);
  if (edges && NAME === 'chromium') {
    const devtools = await context.newCDPSession(page);
    await devtools.send('Emulation.setSafeAreaInsetsOverride', { insets: edges });
  }
  await page.start();
  return page;
}

// server: one that runs already, for the tests that want to stop it.
export async function setup(server) {
  server = server || (await startServer(0));
  const browser = await launch();
  const address = `http://127.0.0.1:${server.address().port}/`;
  return {
    address,
    browser,
    open: (options = {}) => open(browser, address, options),
    async close() {
      await browser.close();
      server.close();
    },
  };
}

/* ---------- what many tests ask ---------- */

// For page.evaluate: presses Play, lets it play some bars, and compares all of it with what is written. Gives back what is wrong. It knows all
// three ways to hear a pattern: strings that ring, strings under a hand that lies on all of them, and a voice that says the strokes.
export async function playBars(bars) {
  const { engine, screen } = window.vamp;
  const { player, stage } = engine;
  const { beatAtStroke, lengthOf, readMark, strokeWord, wordsIn } = await import('/js/core/pattern.js');
  window.listen();
  screen.playStop();
  const p = player.p;
  const beat = 60 / player.bpm;
  const lead = player.lead() * p.beats;
  const { hear } = screen.state;
  const said = wordsIn(p, beat);
  await window.run((lead + (bars + 0.5) * p.beats) * beat);
  const start = player.anchor.t - player.anchor.g * beat;
  const wrong = [];
  const timeOf = (k) => start + beatAtStroke(p, k, p.swing) * beat;
  // What belongs to a stroke: everything from half of the way before it to half of the way after it.
  const during = (list, k) => {
    const [from, to] = [timeOf(k - 0.5), timeOf(k + 0.5)];
    return list.filter((x) => {
      const at = x.at ?? x;
      return at > from && at <= to;
    });
  };

  for (let k = 0; k < bars * p.steps.length; k++) {
    const i = k % p.steps.length;
    const chord = stage.song[Math.floor(k / p.steps.length) % stage.song.length];
    const up = !!p.dirs[i];
    const say = (what) => wrong.push(`stroke ${k + 1}: ${what}`);
    const strings = during(window.heard, k);
    const chucks = during(window.chucks, k);
    const words = during(window.words, k).map(({ word }) => word);
    const word = hear === 'voice' && said[i] ? strokeWord(p, i) : '';
    if (words.join() !== word) {
      say(`the voice says "${words}" and not "${word}"`);
    }
    if (hear === 'voice') {
      if (strings.length + chucks.length) {
        say('the strings sound while the voice speaks');
      }
      continue;
    }
    if (p.steps[i] === 1) {
      // Up, only the last strings. But a brush goes over all of them, and when somebody chose the strings, those are meant.
      const some = up && !/[bLMH]/.test(p.marks[i]);
      const ring = (some ? stage.inst.up : chord.map((_, j) => j)).filter((j) => hear === 'muted' || chord[j] !== null);
      const got = strings.map((x) => x.string).sort((a, b) => a - b);
      if (/[LMH]/.test(p.marks[i])) {
        // Only the bass, the middle or the treble strings: which ones is up to the chord.
        if (!got.length || got.length >= ring.length || got.some((j) => !ring.includes(j))) {
          say(`heard the strings ${got}, and they should be some of ${ring}`);
        }
      } else if (String(got) !== String(ring.sort((a, b) => a - b))) {
        say(`heard the strings ${got} and not ${ring}`);
      }
      if (strings.some((x) => x.up !== up || x.note !== chord[x.string])) {
        say('another chord, or the wrong way');
      }
    } else if (strings.length) {
      say('heard a string where there is none');
    }
    if (chucks.length !== (p.steps[i] === 2 ? 1 : 0)) {
      say(`${chucks.length} chucks`);
    }
  }
  // All strings go silent on every rest, and when a staccato ends: about when it says, after its last string and before the next stroke.
  const silent = [];
  for (let k = 0; hear !== 'voice' && k < bars * p.steps.length; k++) {
    const i = k % p.steps.length;
    const short = p.steps[i] === 1 && lengthOf(readMark(p.marks[i]));
    const at = timeOf(k + (short || 0));
    const last = Math.max(...during(window.heard, k).map((x) => x.at));
    const next = Math.min(timeOf(k + 1), ...during(window.heard, k + 1).map((x) => x.at));
    if (p.steps[i] === 3 || short) {
      silent.push(short ? [Math.max(at - 0.1, last), Math.min(at + 0.1, next)] : [at - 0.03, at + 0.03]);
    }
  }
  const early = window.rests.filter((at) => at < start + bars * p.beats * beat - 0.05);
  if (early.length > silent.length || !silent.every(([from, to]) => window.rests.some((x) => x > from && x < to))) {
    wrong.push(`silent at ${early} and not between ${silent.join(' and ')}`);
  }
  // Every string sounds at the moment when the pick lets go of it. A slow strum sounds a little tighter than it looks, and a frame can be late.
  // With less than four frames for a stroke nobody can see every string.
  const stroke = beat / Math.max(...p.pers);
  const left = hear === 'voice' ? [] : [...window.seen];
  const end = window.time() - 0.2;
  let far = { by: 0 };
  window.heard.forEach((x) => {
    const same = left.filter((y) => y.string === x.string && y.up === x.up);
    const j = left.indexOf(same.sort((a, b) => Math.abs(a.at - x.at) - Math.abs(b.at - x.at))[0]);
    const by = j < 0 ? 9 : Math.abs(left[j].at - x.at);
    if (x.at < end && by > far.by) {
      far = { by, x };
    }
    left.splice(j, 1);
  });
  if (stroke > 0.07 && far.by > 0.02 + beat * 0.035) {
    const { string, at } = far.x;
    wrong.push(`the picture is ${Math.round(far.by * 1000)} ms away from the sound: string ${string} at ${at}`);
  }
  if (stroke > 0.07 && left.some((x) => x.at < end)) {
    wrong.push('a string moves in the picture and is not heard');
  }
  // The metronome: once for every beat, also while it counts in.
  const knocks = screen.state.click ? Math.round(lead + bars * p.beats) : 0;
  if (window.knocks.filter((t) => t < start + bars * p.beats * beat - 0.05).length !== knocks) {
    wrong.push(`${window.knocks.length} knocks`);
  }
  return wrong;
}

// Asks the page again and again until something is true there. (Playwright's own way asks at every frame, and here no frame comes by itself.)
export async function until(page, test, about) {
  const end = Date.now() + 10000;
  let answer = false;
  while (answer !== true) {
    if (Date.now() > end) {
      throw new Error(`This never came true: ${test}\nThe last answer: ${answer}`);
    }
    // Between two pages there is nobody to ask.
    answer = await page.evaluate(test, about).then(Boolean, (e) => e.message);
    await new Promise((done) => {
      setTimeout(done, answer === true ? 0 : 20);
    });
  }
}

// Many of the same thing, a few at a time.
export async function each(list, act, atOnce = 3) {
  const rest = [...list];
  await Promise.all(
    Array.from({ length: atOnce }, async () => {
      while (rest.length) {
        await act(rest.shift());
      }
    }),
  );
}
