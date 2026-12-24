// What all browser tests share: a server, a browser, and pages whose clock the test turns by hand.
//
// The hand follows the clock of the page, and the strings follow the clock of the sound card. In a test both of them are ours: run(60)
// plays for a minute in a moment, and every time the same happens. listen() writes down what would be heard.

import { launch } from '../../tools/browser.mjs';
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

  // A sound card that writes down everything: heard are strings, chucks and knocks are only times. It counts from now on.
  window.listen = () => {
    const { sound } = window.vamp.engine;
    const began = now;
    const time = () => (now - began) / 1000;
    const heard = [];
    const chucks = [];
    const knocks = [];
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
        heard.push({ string, at, power, up: way > 0, note, palm: how.palm || 0, soft: how.soft || 0 }),
      chuck: (at) => chucks.push(at),
      knock: (at) => knocks.push(at),
    });
    ['damp', 'hush', 'whoosh', 'rattle'].forEach((name) => {
      sound[name] = () => {};
    });
    Object.assign(window, { heard, chucks, knocks });
  };
}

/* ---------- a page ---------- */

// settings: how the app was left the last time. With null it is the very first visit. stored: more that the browser remembers.
// touch: a finger instead of a mouse. calm: somebody has asked for less movement. real: the clock and the sound card of the computer.
async function open(browser, address, options) {
  const { path = '', width = 390, height = 844, touch = width < 700 || height < 480, scale = 1 } = options;
  const { settings = {}, stored = {}, calm = false, flat = false, real = false, offline = false } = options;
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: calm ? 'reduce' : 'no-preference',
    serviceWorkers: offline ? 'allow' : 'block',
  });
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
