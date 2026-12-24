// What all browser tests share: a server, a browser, and pages whose clock the test turns by hand.
//
// The hand follows the clock of the page, and the strings follow the clock of the sound card. In a test both of them are ours: run(60)
// plays for a minute in a moment, and every time the same happens. listen() writes down what would be heard, and what is seen.

import { launch, NAME } from '../../tools/browser.mjs';
import { startServer } from '../../tools/serve.mjs';

/* ---------- what is different in the page of a test ---------- */

// Runs before the scripts of the page. flat: a device that cannot draw in 3D. stored: what the browser remembers from the last visit.
function prepare({ flat, stored }) {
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

  // So many seconds, 60 frames in each. Drawing takes a hundred times longer than everything else together, so only draw = true does it.
  window.run = async (seconds, draw = false) => {
    const { stage } = window.vamp.engine;
    if (!draw) {
      stage.draw = () => {};
    }
    for (let i = Math.max(1, Math.round(seconds * 60)); i > 0; i--) {
      now += 1000 / 60;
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

  // A sound card that writes down everything. heard: the strings. chucks and knocks: only times. seen: the strings that the pick lets
  // go of in the picture, and stops: when the hand lands on all of them there. It counts from now on.
  window.listen = () => {
    const { sound, stage } = window.vamp.engine;
    const began = now;
    const time = () => (now - began) / 1000;
    const notes = { heard: [], chucks: [], knocks: [], seen: [], stops: [] };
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
  return {
    take: async (y) => finger.press(...(await placeOf(y))),
    go: async (from, to, seconds = 0.4) => {
      const [x, y0] = await placeOf(from);
      const [, y1] = await placeOf(to);
      for (let i = 0; i <= 12; i++) {
        await finger.move(x, y0 + ((y1 - y0) * i) / 12);
        await page.run(seconds / 12);
      }
      await page.run(0.25);
    },
    letGo: () => finger.lift(),
    tap: async (y) => {
      await finger.press(...(await placeOf(y)));
      await finger.lift();
    },
  };
}

/* ---------- a page ---------- */

// settings: how the app was left the last time. With null it is the very first visit. stored: more that the browser remembers.
// edges: what the notch and the line at the bottom of a phone take away, only in Chromium. touch: a finger instead of a mouse. calm: somebody has asked for less movement. real: the clock and the sound card of the computer.
async function open(browser, address, options) {
  const { path = '', width = 390, height = 844, touch = width < 700 || height < 480, scale = 1 } = options;
  const { settings = {}, stored = {}, edges, calm = false, flat = false, real = false, offline = false } = options;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    ...(NAME !== 'firefox' && { isMobile: touch }),
    reducedMotion: calm ? 'reduce' : 'no-preference',
    serviceWorkers: offline ? 'allow' : 'block',
  });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.stack || String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') {
      page.errors.push(m.text());
    }
  });
  if (real) {
    await page.addInitScript((s) => {
      if (s && !localStorage.length) {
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

export async function setup() {
  const server = await startServer(0);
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

// Waits until something is true in the page. (Playwright would ask at every frame, and here no frame comes by itself.)
export const until = (page, test, about) => page.waitForFunction(test, about, { polling: 20, timeout: 10000 });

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
