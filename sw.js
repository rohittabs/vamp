// The service worker: after the first visit Vamp opens at once, and without the internet as well.

// The version of Vamp. `node tools/version.mjs` counts it up, here and in the pages, and writes the list below.
const VERSION = 12;

// Everything that the pages need. The recordings are not here, because they are big: js/audio/recordings.js keeps them as soon as somebody plays.
const FILES = [
  './',
  'about.html',
  'index.html',
  'slides.html',
  'manifest.webmanifest',
  'css/app.css?v=12',
  'css/base.css?v=12',
  'css/first.css?v=12',
  'css/fonts.css?v=12',
  'css/sheets.css?v=12',
  'css/sizes.css?v=12',
  'css/tour.css?v=12',
  'js/audio/kit.js?v=12',
  'js/audio/player.js?v=12',
  'js/audio/pluck.js?v=12',
  'js/audio/recordings.js?v=12',
  'js/audio/sound.js?v=12',
  'js/audio/space.js?v=12',
  'js/core/brand.js?v=12',
  'js/core/chart.js?v=12',
  'js/core/chords.js?v=12',
  'js/core/instruments.js?v=12',
  'js/core/lessons.js?v=12',
  'js/core/link.js?v=12',
  'js/core/own.js?v=12',
  'js/core/pattern.js?v=12',
  'js/core/presets.js?v=12',
  'js/core/rests.js?v=12',
  'js/core/shapes.js?v=12',
  'js/core/shortcuts.js?v=12',
  'js/core/storage.js?v=12',
  'js/core/tour.js?v=12',
  'js/core/trail.js?v=12',
  'js/engine.js?v=12',
  'js/main.js?v=12',
  'js/stage/drawing-2d.js?v=12',
  'js/stage/drawing.js?v=12',
  'js/stage/front-view.js?v=12',
  'js/stage/hand-data.js?v=12',
  'js/stage/hand-shapes.js?v=12',
  'js/stage/hand.js?v=12',
  'js/stage/math.js?v=12',
  'js/stage/motion.js?v=12',
  'js/stage/pick-mesh.js?v=12',
  'js/stage/pick-shape.js?v=12',
  'js/stage/places.js?v=12',
  'js/stage/pose.js?v=12',
  'js/stage/shaders.js?v=12',
  'js/stage/shoe.js?v=12',
  'js/stage/stage.js?v=12',
  'js/tour.js?v=12',
  'js/ui/after.js?v=12',
  'js/ui/app.js?v=12',
  'js/ui/awake.js?v=12',
  'js/ui/capo.js?v=12',
  'js/ui/chord-book.js?v=12',
  'js/ui/dress.js?v=12',
  'js/ui/fields.js?v=12',
  'js/ui/first.js?v=12',
  'js/ui/header.js?v=12',
  'js/ui/install.js?v=12',
  'js/ui/keyboard.js?v=12',
  'js/ui/maker.js?v=12',
  'js/ui/offline.js?v=12',
  'js/ui/places.js?v=12',
  'js/ui/shaper.js?v=12',
  'js/ui/shapes.js?v=12',
  'js/ui/share.js?v=12',
  'js/ui/state.js?v=12',
  'js/ui/strip.js?v=12',
  'js/ui/strokes.js?v=12',
  'js/ui/tour-markup.js?v=12',
  'js/ui/tour.js?v=12',
  'js/ui/view.js?v=12',
  'assets/fonts/Caprasimo.woff2',
  'assets/fonts/Figtree-more.woff2',
  'assets/fonts/Figtree.woff2',
  'assets/hand-skin.jpg',
  'assets/icons/apple-touch-icon.png',
  'assets/icons/favicon-32.png',
  'assets/icons/favicon.svg',
  'assets/icons/icon-192.png',
  'assets/icons/icon-512.png',
  'assets/icons/icon-maskable-512.png',
  'assets/icons/icon.svg',
  'assets/logo-dark.svg',
  'assets/logo-mark.svg',
  'assets/logo.svg',
  'assets/picks/both.webp',
  'assets/picks/campfire.webp',
  'assets/picks/chuck.webp',
  'assets/picks/down.webp',
  'assets/picks/flutter.webp',
  'assets/picks/lazy.webp',
  'assets/picks/miss.webp',
  'assets/picks/off.webp',
  'assets/picks/own.webp',
  'assets/picks/quick.webp',
  'assets/picks/shuffle.webp',
  'assets/picks/sixteens.webp',
  'assets/picks/sorts.webp',
  'assets/picks/threes.webp',
];

const CACHE = `vamp-v${VERSION}`;

// So long the network has time to bring a page, in milliseconds. After that you get the one from the last time.
const PATIENCE = 3000;

self.addEventListener('install', (event) => {
  // Always from the server: a browser may use a file from GitHub Pages for ten minutes without asking whether there is a new one.
  const fresh = FILES.map((file) => new Request(file, { cache: 'no-cache' }));
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(fresh))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  const old = (name) => name.startsWith('vamp-v') && name !== CACHE;
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter(old).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

// A page comes from the network, so that a new version is there at once. Everything that belongs to it has the version in its address, or
// hardly ever changes, so it comes from the cache.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) {
    return;
  }
  event.respondWith(request.mode === 'navigate' ? openPage(request) : openFile(request));
});

async function openPage(request) {
  const kept = caches.match(request, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'));
  const late = new Promise((done) => {
    setTimeout(done, PATIENCE);
  });
  const answer = fetch(request.url, { cache: 'no-cache' }).catch(() => null);
  return (await Promise.race([answer, late])) || (await kept) || (await answer) || Response.error();
}

async function openFile(request) {
  const hit = await caches.match(request);
  if (hit) {
    return hit;
  }
  try {
    return await fetch(request);
  } catch (e) {
    // An older Safari does not know import maps, so it asks for a script without its version.
    const near = await caches.match(request, { ignoreSearch: true });
    if (near) {
      return near;
    }
    throw e;
  }
}
