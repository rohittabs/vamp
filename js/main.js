// Starts everything: the guitar, the sound, and the screen that fits. On the very first visit that is the first minute, and after that the app.

import { loadChords, loadPatterns, loadSettings } from './core/storage.js';
import { Engine } from './engine.js';
import { App } from './ui/app.js';
import { First } from './ui/first.js';
import { watchForOffer } from './ui/install.js';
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

addShapes();
watchForOffer();
if (loadSettings()) {
  openApp();
} else {
  openFirst();
}
engine.start();

// For the tests, and for whoever likes to look around in the console.
window.vamp = vamp;

// From the second visit on it also opens without the internet. Not on localhost: there you want to see what you have just changed.
if ('serviceWorker' in navigator && window.location.hostname !== 'localhost') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
