// Does everything fit? On small phones and large screens, with a notch and without one, with the shortest pattern and the fullest one:
// nothing leaves the page, no button lies over another one, and no word is cut off.

import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { NAME } from '../../tools/browser.mjs';
import { each, setup } from './helpers.mjs';

let vamp;

before(async () => {
  vamp = await setup();
});

after(() => vamp.close());

// The narrowest ones are the outer screen of the first phone that opened like a book, and a phone whose browser makes every page a quarter
// larger. The lowest ones are phones on their side, where the bars of the browser take a quarter of the height.
const SIZES = [
  [280, 585],
  [288, 531],
  [320, 454],
  [320, 568],
  [360, 640],
  [375, 548],
  [375, 667],
  [390, 664],
  [390, 844],
  [430, 390],
  [430, 740],
  [430, 932],
  [568, 270],
  [568, 320],
  [640, 280],
  [640, 330],
  [667, 375],
  [690, 750],
  [740, 360],
  [756, 308],
  [844, 390],
  [932, 430],
  [768, 954],
  [768, 1024],
  [820, 1180],
  [1024, 700],
  [1024, 768],
  [1200, 549],
  [1280, 720],
  [1366, 650],
  [1440, 900],
  [1920, 1080],
  [2560, 1300],
].map(([width, height]) => ({ width, height, touch: width < 1000 }));

// Windows on a computer, also half of a laptop's screen, and one that is exactly 11 to 10. With a mouse there are words under Play, if
// there is room for them.
const WINDOWS = [
  [700, 900],
  [720, 780],
  [740, 520],
  [768, 700],
  [844, 400],
  [880, 800],
  [960, 800],
  [1000, 600],
  [1001, 520],
  [1440, 740],
].map(([width, height]) => ({ width, height, touch: false }));

// iPhones with a notch or an island. From the home screen: upright, where the page begins below the clock, and on their side. And on
// their side below the bars of Safari.
const NOTCHES = [
  [375, 812, 50],
  [390, 844, 47],
  [393, 852, 59],
  [402, 874, 62],
  [440, 956, 62],
].flatMap(([width, height, notch]) => [
  { width, height: height - notch, edges: { bottom: 34 } },
  { width: height, height: width, edges: { left: notch, right: notch, bottom: 21 } },
  { width: height, height: width - 50, edges: { left: notch, right: notch, bottom: 21 } },
]);

// Phones, tablets and computers that are not up to date: there the lines of a text break wherever they are full.
const OLD = [
  [320, 568],
  [375, 548],
  [375, 667],
  [667, 375],
  [768, 954],
  [1024, 700],
  [1280, 720],
].map(([width, height]) => ({ width, height, touch: width < 1200, old: true }));

const ALL = [...SIZES, ...WINDOWS, ...(NAME === 'chromium' ? [...NOTCHES, ...OLD] : [])];

// Pages that are the other way around for somebody who strums with the left hand.
const LEFT = [
  [568, 270],
  [740, 360],
  [844, 390],
  [740, 520],
  [1024, 768],
].map(([width, height]) => ({ width, height, touch: true, settings: { left: true } }));

const sizeOf = ({ width, height, edges, old, settings }) =>
  `${width} x ${height}${edges ? ' with a notch' : ''}${old ? ' in an older browser' : ''}${settings ? ' for the left hand' : ''}`;

/* ---------- a ruler for the page ---------- */

function bringRuler() {
  const boxOf = (el) => el.getBoundingClientRect();
  const seen = (selector, inside = document) =>
    [...inside.querySelectorAll(selector)].filter((el) => {
      const { width, height } = boxOf(el);
      return width && height && getComputedStyle(el).visibility === 'visible';
    });
  const nameOf = (el) => (el.getAttribute('aria-label') || el.value || el.textContent).trim().slice(0, 24);
  // How much two boxes lie over each other, from side to side and from top to bottom.
  const shared = (a, b) => [
    Math.min(a.right, b.right) - Math.max(a.left, b.left),
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top),
  ];
  // Pairs of things that lie over each other by more than a hair.
  const pairs = (things, x = 2, y = 2) =>
    things.flatMap(({ name, box }, i) =>
      things
        .slice(i + 1)
        .filter((other) => shared(box, other.box)[0] > x && shared(box, other.box)[1] > y)
        .map((other) => `"${name}" lies over "${other.name}"`),
    );
  // Only the letters, without the room around them.
  const lettersOf = (el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return range.getBoundingClientRect();
  };
  // Does a letter stand outside of a button with round corners, or in one of them? Older versions of Safari cut it off there.
  const pen = document.createElement('canvas').getContext('2d');
  const sticksOut = (button) => {
    const box = boxOf(button);
    const round = Math.min(parseFloat(getComputedStyle(button).borderTopLeftRadius), box.width / 2, box.height / 2);
    if (!round) {
      return false;
    }
    const away = (x, y) => {
      const dx = Math.max(box.left + round - x, x - box.right + round, 0);
      const dy = Math.max(box.top + round - y, y - box.bottom + round, 0);
      return Math.hypot(dx, dy) - round;
    };
    const range = document.createRange();
    const texts = document.createTreeWalker(button, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const text = texts.currentNode;
      const { fontWeight, fontSize, fontFamily } = getComputedStyle(text.parentElement);
      pen.font = `${fontWeight} ${fontSize} ${fontFamily}`;
      for (let i = 0; i < text.length; i++) {
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        const { left, top, width, height } = boxOf(range);
        const ink = pen.measureText(text.data[i]);
        const line = top + (height + ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
        const xs = [left - ink.actualBoundingBoxLeft, left + ink.actualBoundingBoxRight];
        const ys = [line - ink.actualBoundingBoxAscent, line + ink.actualBoundingBoxDescent];
        if (width && text.data[i].trim() && xs.some((x) => ys.some((y) => away(x, y) > 1))) {
          return true;
        }
      }
    }
    return false;
  };
  // From where to where the ink of a single line goes, from top to bottom.
  const inkOf = (el) => {
    const { top, bottom } = boxOf(el);
    const style = getComputedStyle(el);
    const px = (name) => parseFloat(style[name]);
    pen.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
    const ink = pen.measureText(el.value || el.textContent);
    const middle = (top + px('paddingTop') + bottom - px('paddingBottom') - px('borderBottomWidth')) / 2;
    const line = middle + (ink.fontBoundingBoxAscent - ink.fontBoundingBoxDescent) / 2;
    return { top: line - ink.actualBoundingBoxAscent, bottom: line + ink.actualBoundingBoxDescent };
  };
  // A word in the middle of a line has no width of its own.
  const cut = (el) => el.scrollWidth > el.clientWidth + 2 && getComputedStyle(el).display !== 'inline';
  // What the notch leaves of the page.
  const room = () => {
    const ruler = document.body.appendChild(document.createElement('div'));
    ruler.style.cssText = `position: fixed; visibility: hidden; top: env(safe-area-inset-top, 0px); left: env(safe-area-inset-left, 0px);
      right: env(safe-area-inset-right, 0px); bottom: env(safe-area-inset-bottom, 0px)`;
    const box = boxOf(ruler);
    ruler.remove();
    return box;
  };
  const outside = (elements, frame) =>
    elements
      .filter((el) => {
        const box = boxOf(el);
        return (
          box.left < frame.left - 1 ||
          box.right > frame.right + 1 ||
          box.top < frame.top - 1 ||
          box.bottom > frame.bottom + 1
        );
      })
      .map((el) => `"${nameOf(el)}" leaves the page`);
  const squeezed = (buttons) =>
    buttons.filter(sticksOut).map((el) => `letters of "${nameOf(el)}" stand outside of their button`);
  window.ruler = { boxOf, seen, nameOf, shared, pairs, lettersOf, inkOf, squeezed, cut, room, outside };
}

async function open(options) {
  const page = await vamp.open(options);
  await page.evaluate(bringRuler);
  await page.run(0.3);
  return page;
}

/* ---------- the app ---------- */

// Lays one pattern after the other on the strip, with and without labels, and measures. Gives back what is wrong.
async function measureApp(making) {
  const { makePattern } = await import('/js/core/pattern.js');
  const { TOP } = await import('/js/stage/places.js');
  const { boxOf, seen, nameOf, shared, pairs, lettersOf, inkOf, squeezed, room, outside } = window.ruler;
  const { screen, engine } = window.vamp;
  const { stage } = engine;
  const frame = room();
  const wrong = [];
  const patterns = {
    eighths: [2, 2, 2, 2],
    'a mix with swing': [2, 4, 3, 2],
    sixteenths: [4, 4, 4, 4],
    'three beats of triplets': [3, 3, 3],
    'fast triplets': [6, 6, 6, 6],
    '32nds': [8, 8, 8, 8],
    'six beats of 32nds': Array(6).fill(8),
  };
  const labels = {
    '': [''],
    ' with labels': ['>', 'm', '', 'mL', 's', 'b'],
    ' with all labels': ['>m:80b:30s:30L', 'm:80M', '>s', '>b:70H', '', '>m:100b:100s:100M'],
  };
  if (making) {
    screen.makeNew();
  }
  for (const [pattern, pers] of Object.entries(patterns)) {
    for (const [with_, marks] of Object.entries(labels)) {
      for (const tool of making ? ['strum', 'palm'] : ['']) {
        const n = pers.reduce((a, b) => a + b);
        if (tool) {
          screen.takeTool(tool);
        }
        screen.change(
          makePattern({
            pers,
            swing: pattern.endsWith('swing'),
            steps: Array.from({ length: n }, (_, i) => [1, 1, 2, 1, 0, 1, 3][i % 7]),
            marks: Array.from({ length: n }, (_, i) => marks[i % marks.length]),
          }),
        );
        await window.run(0.1);
        engine.fit();
        stage.glide(1);
        await window.run(0.02);
        const full = pattern === 'six beats of 32nds' || with_ === ' with all labels';
        const say = (what) => wrong.push(`${pattern}${with_}${tool === 'palm' ? ', bars' : ''}: ${what}`);

        // It has to fit. Only a pattern that is as full as it can be may scroll, and a little earlier the smallest phone of all and a phone
        // on its side. Then Play is at the end.
        const page = document.querySelector('.page');
        const tall = page.scrollHeight - page.clientHeight;
        const tiny = frame.width < 330 && frame.height < 480;
        const low = frame.height < 300 ? 65 : frame.height < 400 ? 40 : 1;
        const most = full ? 200 : tiny ? 110 : n > 16 ? low : 1;
        if (tall > most) {
          say(`too tall by ${tall}`);
        }
        if (page.scrollWidth > page.clientWidth + 1) {
          say(`too wide by ${page.scrollWidth - page.clientWidth}`);
        }
        const buttons = seen('.page button, .page input');
        const strokes = seen('.step, .level');
        if (tall <= 1) {
          outside(buttons, frame).forEach(say);
        } else {
          page.scrollTop = tall;
          outside(seen('.play, .strip'), frame).forEach(say);
          page.scrollTop = 0;
        }
        pairs(buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))).forEach(say);
        if (pattern === 'eighths' || pattern.endsWith('swing')) {
          squeezed(buttons).forEach(say);
        }
        if (Math.min(...strokes.map((el) => boxOf(el).width)) < 8.5) {
          say('the picks are too small');
        }
        const chords = document.querySelector('.chords');
        if (chords.scrollWidth > chords.clientWidth + 1) {
          say('the chords are cut off');
        }
        // Three letters above a pick need 18 pixels. Less than that is left only for 32nds on the smallest pages.
        const words = seen('.labels > span').filter((el) => el.textContent);
        if (boxOf(document.querySelector('.line')).width / screen.state.pattern.fine > 18) {
          pairs(
            words.map((el) => ({ name: el.textContent, box: lettersOf(el.firstChild) })),
            0.5,
            5,
          ).forEach(say);
        }

        // Beats that share a line are equally wide, and all counts of a beat stand next to each other.
        const beats = seen('.beat').map(boxOf);
        const share = Math.min(
          beats.length,
          Math.round(boxOf(document.querySelector('.strip')).width / beats[0].width),
        );
        if (beats.filter((box) => Math.abs(box.top - beats[0].top) < 2).length !== share) {
          say('a beat falls into the next line');
        }
        if (
          seen('.counts').some((el) => {
            const tops = [...el.querySelectorAll('span')].map((count) => boxOf(count).top);
            return Math.max(...tops) - Math.min(...tops) > 2;
          })
        ) {
          say('a count falls into the next line');
        }

        // The name and the picks, and the words under Play.
        const strip = boxOf(document.querySelector('.strip'));
        const side = boxOf(document.querySelector('.side'));
        const edge = side.right - parseFloat(getComputedStyle(document.querySelector('.side')).paddingRight);
        if (seen('.count, .kit').some((el) => boxOf(el).right > edge + 1)) {
          say('a row of buttons is too long');
        }
        if (shared(side, strip)[0] > 0 && shared(side, strip)[1] > 6) {
          say('the name lies over the picks');
        }
        const [hint] = seen('.play-hint');
        const counts = seen('.kind, .counts').map(lettersOf);
        if (hint && counts.some((box) => shared(box, boxOf(hint))[0] > 1 && shared(box, boxOf(hint))[1] > 1)) {
          say('the words under Play lie over the counts');
        }
        // The dark neck of the guitar must not lie behind dark words. It stands on the guitar's top.
        const edges = [1, -1].map((s) => stage.onScreen([-9, s * stage.wood.neck, TOP]).y);
        const neck = { top: Math.min(...edges), bottom: Math.max(...edges) };
        const under = (box) => Math.min(neck.bottom, box.bottom) - Math.max(neck.top, box.top);
        if (seen('.count').some((el) => under(boxOf(el)) > 22)) {
          say('the neck lies under the ways to count');
        }
        // On a low page the name has a button's colour behind it.
        const [name] = seen('.side .title');
        const plain = getComputedStyle(name.parentElement).backgroundColor === 'rgba(0, 0, 0, 0)';
        if (plain && under(inkOf(name)) > 1) {
          say(`the neck lies under the name by ${Math.round(under(inkOf(name)))}`);
        }
      }
    }
  }
  return wrong;
}

describe('the app, with every kind of pattern', () => {
  for (const making of [false, true]) {
    it(making ? 'while you make one' : 'while you play one', async () => {
      const wrong = [];
      await each(making ? [...ALL, ...LEFT] : ALL, async (size) => {
        const page = await open(size);
        const found = await page.evaluate(measureApp, making);
        wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
        await page.context().close();
      });
      assert.deepEqual(wrong, []);
    });
  }
});

/* ---------- the names of the patterns ---------- */

// Chooses every pattern that comes with Vamp, and then some that somebody gave a long name.
async function measureNames([long, SAYS]) {
  const { PRESETS } = await import('/js/core/presets.js');
  const { ownPreset } = await import('/js/core/own.js');
  const { boxOf, seen, nameOf, pairs, lettersOf, inkOf, room, outside } = window.ruler;
  const { screen } = window.vamp;
  const frame = room();
  const wrong = [];
  const own = long.map((name, i) =>
    ownPreset({ ...PRESETS[i].pattern, id: `own${i}`, name, look: i, bpm: 80, capo: 0 }),
  );
  screen.setState({ list: [...PRESETS, ...own] });
  for (const preset of screen.state.list) {
    screen.choose(preset);
    await window.run(0.02);
    const say = (what) => wrong.push(`${preset.name}: ${what}`);
    const page = document.querySelector('.page');
    if (page.scrollWidth > page.clientWidth + 1) {
      say(`too wide by ${page.scrollWidth - page.clientWidth}`);
    }
    const [name] = seen('.side .title');
    if (lettersOf(name).width > boxOf(name).width + 0.1) {
      say('it is cut off');
    }
    if (parseFloat(getComputedStyle(name).fontSize) < 11) {
      say('its letters are too small');
    }
    const words = [name, ...seen('.side .hint')].map((el) => ({ name: nameOf(el), box: lettersOf(el) }));
    const buttons = seen('.side button');
    outside(buttons, frame).forEach(say);
    pairs([...words, ...buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))]).forEach(say);
  }
  // What Vamp says about a link takes the place of the words below the name.
  for (const say of SAYS) {
    screen.setState({ say });
    await window.run(0.02);
    const words = seen('.side .title, .side .hint').map((el) => ({ name: nameOf(el), box: lettersOf(el) }));
    const buttons = seen('.side button, .step').map((el) => ({ name: nameOf(el), box: boxOf(el) }));
    pairs([...words, ...buttons]).forEach((what) => wrong.push(`"${say}": ${what}`));
  }
  // In the list of patterns a long name stands next to the speed, and after you stop it is a part of what you read.
  const look = async (sheet, inside) => {
    screen.openSheet(sheet);
    await window.run(0.1);
    const [box] = seen('.sheet');
    const say = (what) => wrong.push(`the window ${sheet} with "${screen.preset().name}": ${what}`);
    if (box.scrollWidth > box.clientWidth + 1) {
      say(`too wide by ${box.scrollWidth - box.clientWidth}`);
    }
    inside(box).forEach(say);
    screen.openSheet('');
  };
  const words = (selector, inside) => seen(selector, inside).map((el) => ({ name: nameOf(el), box: lettersOf(el) }));
  // The big numbers stand close together, so only their ink counts.
  const numbers = (inside) =>
    seen('dt', inside).map((el) => {
      const { left, right } = lettersOf(el);
      return { name: nameOf(el), box: { left, right, ...inkOf(el) } };
    });
  await look('patterns', (list) => seen('.pattern', list).flatMap((button) => pairs(words('.what b, .how', button))));
  // Twelve minutes of strums, chucks and ghosts.
  screen.setState({ played: { strokes: [1035, 3162, 480], minutes: 12 } });
  for (const preset of own) {
    screen.choose(preset);
    await look('share', (sheet) => pairs(words('h2, p, button', sheet)));
    await look('after', (sheet) => [
      ...outside(seen('p, button', sheet), frame),
      ...pairs([...words('h2, p, dd, button', sheet), ...numbers(sheet)]),
      ...(sheet.scrollHeight > sheet.clientHeight + 1 ? ['it has to scroll'] : []),
    ]);
  }
  return wrong;
}

const LONG_NAMES = ['Wonderful waltz in G', 'Supercalifragilistic'];

const SAYS = [
  'A piece of that link is missing. Ask for a new one.',
  'Sent to you, with its chords and its speed. Yours is in the list now.',
];

it('every pattern by its own name', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    const page = await open(size);
    const found = await page.evaluate(measureNames, [LONG_NAMES, SAYS]);
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

/* ---------- the chords ---------- */

// Four chords that everybody plays, the longest names there are, a song with a number for the bar, and names that somebody made up.
const SONGS = {
  'easy chords': 'G Em7 Cadd9 Dsus4',
  'long names': 'Bbmaj7 Ebmaj7 Abmaj7 Dbmaj7',
  'twelve bars': 'F#m7 C#maj7 G#sus4 Dm7 Bb Eb7 Abmaj7 Dbmaj7 G6 A9 Fdim Caug',
  'own names': ['Wonderwallll', 'My own G', 'Sunny D', 'Em7', 'High and low'],
};

function bringSongs(songs) {
  window.chordsOf = async (name) => {
    const { readChords } = await import('/js/core/chords.js');
    const shape = { inst: 'guitar', shape: [3, 2, 0, 0, 3, 3] };
    return typeof songs[name] === 'string'
      ? readChords(songs[name])
      : songs[name].map((word) => ({ root: 7, kind: '', own: { name: word, ...shape } }));
  };
}

async function measureSongs({ songs, smallest }) {
  const { boxOf, seen, nameOf, pairs, lettersOf, squeezed, cut, room, outside } = window.ruler;
  const { screen } = window.vamp;
  const frame = room();
  const wrong = [];
  screen.setCapo(5);
  await window.run(0.1);
  for (const making of [false, true]) {
    if (making) {
      screen.makeNew();
      await window.run(0.1);
    }
    for (const song of songs) {
      screen.setSong(await window.chordsOf(song));
      await window.run(0.1);
      const say = (what) => wrong.push(`${song}${making ? ', while you make a pattern' : ''}: ${what}`);
      const names = seen('.chord-name');
      pairs(
        [...names, ...seen('.more')].map((el) => ({ name: nameOf(el), box: lettersOf(el) })),
        -2,
        5,
      ).forEach(say);
      squeezed(seen('.song button')).forEach(say);
      names.filter(cut).forEach((el) => say(`"${nameOf(el)}" is cut off`));
      if (names.some((el) => parseFloat(getComputedStyle(el).fontSize) < smallest)) {
        say('the names are too small');
      }
      const buttons = seen('.top button');
      outside(buttons, frame).forEach(say);
      const edge = window.innerWidth - parseFloat(getComputedStyle(document.querySelector('.top')).paddingRight);
      if (buttons.some((el) => boxOf(el).right > edge + 1)) {
        say('the top row is too long');
      }
      pairs(buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))).forEach(say);
    }
  }
  return wrong;
}

it('long names of chords stand next to each other', async () => {
  const wrong = [];
  // On Linux, Firefox rounds the width of every letter to whole pixels. That makes names wider, and so they have to be smaller.
  const smallest = NAME === 'firefox' ? 6 : 7;
  await each(ALL, async (size) => {
    const page = await open(size);
    await page.evaluate(bringSongs, SONGS);
    const found = await page.evaluate(measureSongs, { songs: Object.keys(SONGS), smallest });
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

/* ---------- the letters ---------- */

// Browsers give buttons and fields a way of their own to draw letters, so each of them has to be told, see css/base.css.
it('every word asks for exact letters, on all three pages', async () => {
  for (const path of ['', 'about.html', 'slides.html']) {
    const page = await vamp.open({ path });
    const found = await page.evaluate(() =>
      [...document.querySelectorAll('.screen, .screen *')]
        .filter((el) => getComputedStyle(el).textRendering.toLowerCase() !== 'geometricprecision')
        .map((el) => `${el.tagName} ${el.getAttribute('class')}`),
    );
    assert.deepEqual([...found, ...page.errors], [], path);
    await page.context().close();
  }
});

/* ---------- the windows ---------- */

// Every window, and the ones about chords once more with songs that need a lot of room.
const WINDOWS_TO_OPEN = [
  ...['guitar', 'ukulele'].flatMap((inst) =>
    [false, true].map((left) => ({
      inst,
      left,
      names: ['patterns', 'you', 'keys', 'about', 'capo', 'chords', 'shape', 'share'],
    })),
  ),
  ...['twelve bars', 'own names'].map((song) => ({
    inst: 'guitar',
    left: false,
    song,
    names: ['capo', 'chords', 'shape', 'share'],
  })),
];

async function measureWindows(rounds) {
  const { boxOf, seen, nameOf, pairs, squeezed, cut, room } = window.ruler;
  const { screen } = window.vamp;
  const wrong = [];
  const frame = room();
  for (const { inst, left, song, names } of rounds) {
    screen.setInstrument(inst);
    screen.setHand(left, screen.state.tone);
    await window.run(0.1);
    if (song) {
      screen.setSong(await window.chordsOf(song));
      await window.run(0.1);
    }
    for (const name of names) {
      screen.openSheet(name === 'shape' ? 'chords' : name);
      await window.run(0.1);
      const press = async (word) => {
        const button = seen('.sheet button').find((el) => el.textContent.trim() === word);
        if (button) {
          button.click();
          await window.run(0.1);
        }
      };
      if (name === 'shape') {
        await press('Change the shape');
      }
      const [sheet] = seen('.sheet');
      const say = (what) =>
        wrong.push(`${name}, ${inst}${left ? ', left-handed' : ''}${song ? `, ${song}` : ''}: ${what}`);
      const box = boxOf(sheet);
      if (
        box.left < frame.left - 1 ||
        box.right > frame.right + 1 ||
        box.top < frame.top - 1 ||
        box.bottom > window.innerHeight + 1
      ) {
        say(`leaves the page: ${[box.left, box.top, box.right, box.bottom].map(Math.round)}`);
      }
      if (cut(sheet)) {
        say(`too wide by ${sheet.scrollWidth - sheet.clientWidth}`);
      }
      const buttons = seen('button, input, a', sheet);
      buttons.filter((el) => !el.matches('.fret, input') && cut(el)).forEach((el) => say(`"${nameOf(el)}" is cut off`));
      pairs(buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) }))).forEach(say);
      squeezed(seen('button', sheet)).forEach(say);
      // To the very end: the last line must not hide behind the edge of a phone.
      sheet.scrollTop = 99999;
      const last = Math.max(...seen('*', sheet).map((el) => boxOf(el).bottom));
      if (last > frame.bottom + 1 && last > box.bottom - 4) {
        say('the end of it lies under the edge');
      }
      await press('Cancel');
      screen.openSheet('');
      await window.run(0.1);
    }
  }
  return wrong;
}

it('all windows, for right and left hands, on a guitar and a ukulele', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    const page = await open(size);
    await page.evaluate(bringSongs, SONGS);
    const found = await page.evaluate(measureWindows, WINDOWS_TO_OPEN);
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

/* ---------- the first minute, and after you stop ---------- */

async function measureFirst() {
  const { TOP } = await import('/js/stage/places.js');
  const { boxOf, seen, nameOf, shared, pairs, lettersOf, room, outside } = window.ruler;
  const { screen, engine } = window.vamp;
  const frame = room();
  const wrong = [];
  for (const step of ['choose', 'touch', 'up', 'miss', 'ghost', 'oops', 'fine']) {
    screen.go(step);
    await window.run(0.6);
    const say = (what) => wrong.push(`${step}: ${what}`);
    const buttons = seen('.first button');
    const words = seen('.first h1, .first .words p');
    outside([...buttons, ...words], frame).forEach(say);
    pairs([
      ...buttons.map((el) => ({ name: nameOf(el), box: boxOf(el) })),
      ...words.map((el) => ({ name: nameOf(el), box: lettersOf(el) })),
    ]).forEach(say);
    // The whole hole can be seen: that is where the arrow is, and the eyes of the pick.
    const slot = boxOf(document.querySelector('.slot'));
    words.concat(buttons).forEach((el) => {
      const [x, y] = shared(slot, lettersOf(el));
      if (x > 3 && y > 3) {
        say(`"${nameOf(el)}" lies over the strings`);
      }
    });
    // The dark neck does not lie behind dark words either.
    const { stage } = engine;
    const [far, near] = [1, -1].map((s) => stage.onScreen([-9, s * stage.wood.neck, TOP]).y).sort((a, b) => a - b);
    words.forEach((el) => {
      const { top, bottom } = lettersOf(el);
      if (Math.min(near, bottom) - Math.max(far, top) > 4) {
        say(`the neck lies under "${nameOf(el)}"`);
      }
    });
    // At the first question nobody has to touch them yet.
    if (slot.left < frame.left || slot.right > frame.right || engine.stage.to0.R < (step === 'choose' ? 24 : 40)) {
      say('the strings are too small, or off the page');
    }
  }
  return wrong;
}

it('the first minute', async () => {
  const wrong = [];
  await each([...ALL, ...LEFT], async (size) => {
    const page = await open({ settings: null, ...size });
    // Nobody is left-handed at the very first visit, but the first minute can be opened again.
    if (size.settings) {
      await page.press('Vamp. About this app');
      await page.press('The first minute again');
    }
    const found = await page.evaluate(measureFirst);
    wrong.push(...found.map((what) => `${sizeOf(size)}, ${what}`), ...page.errors);
    await page.context().close();
  });
  assert.deepEqual(wrong, []);
});

async function measureAfter() {
  const { boxOf, seen, nameOf, pairs, lettersOf, cut, room, outside } = window.ruler;
  const { screen } = window.vamp;
  screen.playStop();
  await window.run(75);
  screen.playStop();
  await window.run(0.2);
  const [sheet] = seen('.after');
  if (!sheet) {
    return ['it does not open'];
  }
  const parts = seen('h2, p, .trail, dt, dd, button', sheet);
  const things = parts.map((el) => ({
    name: nameOf(el) || 'the path of the hand',
    box: el.matches('h2, p') ? lettersOf(el) : boxOf(el),
  }));
  const frame = room();
  return [
    ...outside(
      parts.filter((el) => !el.matches('.trail')),
      frame,
    ),
    ...pairs(things),
    ...(cut(sheet) || sheet.scrollHeight > sheet.clientHeight + 1 ? ['it has to scroll'] : []),
  ];
}

it('the window after you stop', async () => {
  const wrong = [];
  await each(ALL, async (size) => {
    for (const id of ['campfire', 'sixteens', 'sorts']) {
      const page = await open({ ...size, settings: { id, left: id === 'sorts' } });
      await page.evaluate(() => window.listen());
      const found = await page.evaluate(measureAfter);
      wrong.push(...found.map((what) => `${sizeOf(size)}, ${id}: ${what}`), ...page.errors);
      await page.context().close();
    }
  });
  assert.deepEqual(wrong, []);
});

/* ---------- for somebody who sees less ---------- */

// Four times as large as usual, a page of 1280 by 1024 is only 320 by 256. Not everything has room there at once, but nothing stands over
// the side, and everything can be reached.
const LARGER = [
  [320, 256],
  [427, 240],
].map(([width, height]) => ({ width, height, touch: false }));

function measureReach(selector) {
  const { boxOf, seen, nameOf, pairs } = window.ruler;
  const part = document.querySelector(selector);
  const buttons = seen('button, input', part).map((el) => ({ name: nameOf(el), box: boxOf(el) }));
  const wrong = pairs(buttons);
  if (part.scrollWidth > part.clientWidth + 1) {
    wrong.push(`too wide by ${part.scrollWidth - part.clientWidth}`);
  }
  seen('button, input, h1, h2, p, dt, dd', part).forEach((el) => {
    el.scrollIntoView({ block: 'nearest' });
    const { left, right, top, bottom } = boxOf(el);
    if (left < -1 || right > window.innerWidth + 1 || top < -1 || bottom > window.innerHeight + 1) {
      wrong.push(`"${nameOf(el)}" cannot be reached`);
    }
  });
  part.scrollTop = 0;
  return wrong;
}

it('everything can be reached when a computer enlarges the page four times', async () => {
  const wrong = [];
  await each(LARGER, async (size) => {
    const look = async (page, where, selector) => {
      await page.run(0.3);
      const found = await page.evaluate(measureReach, selector);
      wrong.push(...found.map((what) => `${sizeOf(size)}, ${where}: ${what}`));
    };
    const first = await open({ ...size, settings: null });
    for (const step of ['choose', 'touch', 'up', 'miss', 'ghost', 'oops', 'fine']) {
      await first.evaluate((to) => window.vamp.screen.go(to), step);
      await look(first, `the first minute, ${step}`, '.first');
    }
    const app = await open(size);
    await look(app, 'the app', '.page');
    for (const sheet of ['patterns', 'you', 'chords', 'capo', 'about']) {
      await app.evaluate((name) => window.vamp.screen.openSheet(name), sheet);
      await look(app, `the window ${sheet}`, '.sheet');
    }
    await app.evaluate(async () => {
      const { screen } = window.vamp;
      screen.openSheet('');
      window.listen();
      screen.playStop();
      await window.run(75);
      screen.playStop();
    });
    await look(app, 'after you stop', '.after');
    for (const tool of ['strum', 'palm']) {
      await app.evaluate((name) => {
        const { screen } = window.vamp;
        screen.openSheet('');
        if (!screen.state.edit) {
          screen.makeNew();
        }
        screen.takeTool(name);
      }, tool);
      await look(app, `making a pattern, ${tool}`, '.page');
    }
    wrong.push(...first.errors, ...app.errors);
    await first.context().close();
    await app.context().close();
  });
  assert.deepEqual(wrong, []);
});
