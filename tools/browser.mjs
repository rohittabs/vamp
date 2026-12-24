// The browser for the tests and for tools/pictures.mjs. It draws 3D without a graphics card, so that everything looks the same on every computer.

import { chromium } from 'playwright';

export function launch() {
  return chromium.launch({
    args: [
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
      '--autoplay-policy=no-user-gesture-required',
    ],
  });
}
