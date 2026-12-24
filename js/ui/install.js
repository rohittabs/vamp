// Vamp as an app on the home screen. Some browsers offer that to the page, and then there is a button for it.
// On an iPhone and an iPad people have to do it by hand, so there it says how.

let offer = null;
let tell = () => {};

const isApp = () => navigator.standalone || (window.matchMedia && matchMedia('(display-mode: standalone)').matches);

// An iPhone or an iPad. The iPad says that it is a Mac, but no Mac can be touched.
export const isApple = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1);

// Listens from the start, because the browser asks only once, and early.
export function watchForOffer() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    offer = e;
    tell();
  });
  window.addEventListener('appinstalled', () => {
    offer = null;
    tell();
  });
}

// changed: something to do as soon as there is an offer, or none any more.
export function onOffer(changed) {
  tell = changed;
}

export function takeOffer() {
  const e = offer;
  offer = null;
  tell();
  return e && e.prompt();
}

// What to say about it, and whether there is a button.
export function howToInstall() {
  if (isApp()) {
    return { words: 'You are using it as an app. It also opens without the internet.', offer: false };
  }
  const later = 'After the first time it also opens without the internet.';
  if (offer) {
    return { words: `Put Vamp on your home screen. ${later}`, offer: true };
  }
  if (isApple()) {
    // The app and Safari do not share anything on an iPhone. Safari also forgets a page that nobody opens for a week.
    const steps = 'Tap Share, then Add to Home Screen. No Share there? Look in the menu next to the address.';
    return { words: `${steps} The app keeps its own patterns, so make yours there. ${later}`, offer: false };
  }
  return {
    words: `Your browser can put Vamp on your home screen or in your dock. Look in its menu. ${later}`,
    offer: false,
  };
}
