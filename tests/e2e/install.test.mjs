// Vamp as an app on the home screen. Every kind of device has another way to get it there, and Vamp says the one that is right.

import { after, before, it } from 'node:test';
import assert from 'node:assert/strict';
import { setup } from './helpers.mjs';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

// What the window about Vamp says about it, and whether there is a button.
async function readAbout(page) {
  if (!(await page.locator('.about').count())) {
    await page.type('a');
  }
  return {
    words: await page.locator('.about h3:text-is("Use it as an app") + p').textContent(),
    button: await page.getByRole('button', { name: 'Put it on my home screen' }).count(),
  };
}

// With maximum-scale, two fingers cannot make the page bigger in most browsers. On an iPhone they still can, and there it only stops the page
// from growing by itself while you type.
const canGrow = (page) =>
  page.evaluate(() => !document.querySelector('meta[name=viewport]').content.includes('maximum-scale'));

// Opens the page once more, with another navigator.
const pretend = async (page, what) => {
  await page.addInitScript((values) => {
    Object.keys(values).forEach((name) => Object.defineProperty(navigator, name, { value: values[name] }));
  }, what);
  await page.start();
};

it('says on an iPhone how to do it by hand, and there the page stays as it is while you type', async () => {
  const page = await vamp.open({ agent: IPHONE });
  const { words, button } = await readAbout(page);
  assert.match(words, /^Tap Share, then Add to Home Screen\. .+ The app keeps its own patterns/);
  assert.equal(button, 0);
  assert.equal(await canGrow(page), false);
  assert.deepEqual(page.errors, []);
});

it('knows an iPad, which says that it is a Mac', async () => {
  const page = await vamp.open({ width: 820, height: 1180, touch: true });
  await pretend(page, { platform: 'MacIntel', maxTouchPoints: 5 });
  assert.match((await readAbout(page)).words, /^Tap Share/);
  assert.equal(await canGrow(page), false);
});

it('leaves a real Mac alone', async () => {
  const page = await vamp.open({ width: 1280, height: 800 });
  await pretend(page, { platform: 'MacIntel', maxTouchPoints: 0 });
  assert.match((await readAbout(page)).words, /^Your browser can put Vamp .+ Look in its menu\./);
  assert.equal(await canGrow(page), true);
});

it('has a button where the browser offers it, also when the offer comes late, and only once', async () => {
  const page = await vamp.open();
  assert.equal((await readAbout(page)).button, 0);
  await page.evaluate(() => {
    const offer = new Event('beforeinstallprompt', { cancelable: true });
    offer.prompt = () => {
      window.asked = (window.asked || 0) + 1;
      return Promise.resolve({ outcome: 'accepted' });
    };
    window.dispatchEvent(offer);
    window.kept = offer.defaultPrevented;
  });
  const { words, button } = await readAbout(page);
  assert.match(words, /^Put Vamp on your home screen\./);
  assert.equal(button, 1);
  await page.press('Put it on my home screen');
  assert.equal((await readAbout(page)).button, 0);
  // The browser does not ask by itself as well.
  assert.deepEqual(await page.evaluate(() => [window.kept, window.asked]), [true, 1]);
  assert.deepEqual(page.errors, []);
});

it('says so when it is an app already', async () => {
  const page = await vamp.open({ agent: IPHONE });
  await pretend(page, { standalone: true });
  const { words, button } = await readAbout(page);
  assert.match(words, /^You are using it as an app\./);
  assert.equal(button, 0);
});
