// The browser for the tests and for tools/pictures.mjs. It draws 3D without a graphics card, so that everything looks the same on every
// computer. VAMP_BROWSER=webkit runs the tests in the engine of Safari, and VAMP_BROWSER=firefox in Firefox.

import playwright from 'playwright';

export const NAME = process.env.VAMP_BROWSER || 'chromium';

const OPTIONS = {
  // SwiftShader stands in for the graphics card, but only for the guitar: the rest of the page is drawn several times faster without it.
  // The letters are drawn as on many Linux computers, where they are the widest.
  chromium: {
    args: [
      '--use-angle=swiftshader-webgl',
      '--enable-unsafe-swiftshader',
      '--font-render-hinting=full',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
  // On Linux, Firefox draws 3D only in a window. Without a screen the guitar is drawn in 2D there.
  firefox: {
    headless: process.platform !== 'linux' || !process.env.DISPLAY,
    firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0 },
  },
  webkit: {},
};

export function launch() {
  return playwright[NAME].launch(OPTIONS[NAME]);
}
