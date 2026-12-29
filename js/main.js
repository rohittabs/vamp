// Starts everything: the guitar, the sound, and the screen that fits. On the very first visit that is the first minute, and after that the app.

import { isLink, readLink } from './core/link.js';
import { loadChords, loadPatterns, loadSettings } from './core/storage.js';
import { Engine } from './engine.js';
import { App } from './ui/app.js';
import { First } from './ui/first.js';
import { isApple, watchForOffer } from './ui/install.js';
import { keepForLater } from './ui/offline.js';
import { receive } from './ui/share.js';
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

// change: what is different from the last time. sent: a pattern that came with a link.
function openApp(change, sent) {
  const state = recall({ ...loadSettings(), ...change }, loadPatterns(), loadChords());
  open(new App(find('#app'), engine, sent ? receive(state, sent) : state, openFirst));
}

// Says whether the page was opened with a link to a pattern. It is taken out of the address, so that the page does not begin with it again
// when somebody has gone on to another one.
function openLink() {
  const { hash, pathname, search } = window.location;
  if (!isLink(hash)) {
    return false;
  }
  window.history.replaceState(null, '', pathname + search);
  openApp({}, readLink(hash));
  return true;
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
// Whoever comes with a link wants to play that pattern, also on the very first visit.
if (!openLink()) {
  if (loadSettings()) {
    openApp();
  } else {
    openFirst();
  }
}
// A link that is opened while Vamp is open already only changes the address.
window.addEventListener('hashchange', openLink);
engine.start();
keepForLater();

// For the tests, and for whoever likes to look around in the console.
window.vamp = vamp;
