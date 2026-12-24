// The browser for the tests and for tools/pictures.mjs. It draws 3D without a graphics card, so that everything looks the same on every
// computer. VAMP_BROWSER=webkit runs the tests in the engine of Safari, and VAMP_BROWSER=firefox in Firefox.

import playwright from 'playwright';

export const NAME = process.env.VAMP_BROWSER || 'chromium';

const OPTIONS = {
  chromium: {
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  },
  firefox: { firefoxUserPrefs: { 'webgl.force-enabled': true, 'media.autoplay.default': 0 } },
  webkit: {},
};

export function launch() {
  return playwright[NAME].launch(OPTIONS[NAME]);
}
