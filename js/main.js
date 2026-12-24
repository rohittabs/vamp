// Starts everything: the guitar, the sound, and the screen that fits. On the very first visit that is the first minute, and after that the app.

import { loadChords, loadPatterns, loadSettings } from './core/storage.js';
import { Engine } from './engine.js';
import { App } from './ui/app.js';
import { First } from './ui/first.js';
import { isApple, watchForOffer } from './ui/install.js';
import { keepForLater } from './ui/offline.js';
import { addShapes } from './ui/shapes.js';
import { recall } from './ui/state.js';

const find = (selector) => document.querySelector(selector);

const engine = new Engine(find('.guitar'));
const vamp = { engine, screen: null };

function open(screen) {
  if (vamp.screen) {
    vamp.screen.unmount();
  }
  vamp.screen = screen;
  screen.mount(find('.screen'));
}

// change: what is different from the last time.
function openApp(change) {
  const state = recall({ ...loadSettings(), ...change }, loadPatterns(), loadChords());
  open(new App(find('#app'), engine, state, openFirst));
}

function openFirst() {
  open(new First(find('#first'), engine, loadSettings() || {}, openApp));
}

// An iPhone makes the whole page bigger when you type into a small field, and leaves it like that. This stops it, and two fingers can
// still do it. In other browsers two fingers could not do it any more, so they do not get it.
if (isApple()) {
  find('meta[name=viewport]').content += ', maximum-scale=1';
}

addShapes();
watchForOffer();
if (loadSettings()) {
  openApp();
} else {
  openFirst();
}
engine.start();
keepForLater();

// For the tests, and for whoever likes to look around in the console.
window.vamp = vamp;
