// Starts the two minute tour (slides.html) or the page about everything (about.html): the word at <body> says which one it is.

import { loadSettings } from './core/storage.js';
import { TOUR } from './core/tour.js';
import { Engine } from './engine.js';
import { keepForLater } from './ui/offline.js';
import { addShapes } from './ui/shapes.js';
import { MARKUP } from './ui/tour-markup.js';
import { Tour } from './ui/tour.js';

const KINDS = {
  slides: { pages: TOUR.slides, title: 'Vamp in two minutes', other: 'about.html' },
  about: { pages: TOUR.about, title: 'Everything Vamp does', other: 'slides.html' },
};

const template = document.createElement('template');
template.innerHTML = MARKUP;

const engine = new Engine(document.querySelector('.guitar'));
const screen = new Tour(template, engine, { ...KINDS[document.body.dataset.tour], saved: loadSettings() });

addShapes();
engine.start();
screen.mount(document.querySelector('.screen'));
keepForLater();

// For the tests, and for whoever likes to look around in the console.
window.vamp = { engine, screen };
