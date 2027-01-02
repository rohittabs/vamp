<div align="center">

<a href="https://rohittabs.github.io/vamp/"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/logo-dark.svg"><img src="assets/logo.svg" alt="Vamp" width="340"></picture></a>

**A free strumming app for guitar and ukulele.**<br>
A hand strums in front of you, the way your own eyes would see it.<br>
Vamp till you're ready, then join in.

### [Open Vamp](https://rohittabs.github.io/vamp/)

[Vamp in two minutes](https://rohittabs.github.io/vamp/slides.html) · [Everything Vamp does](https://rohittabs.github.io/vamp/about.html)

Never strummed before? [Everything Vamp does](https://rohittabs.github.io/vamp/about.html) explains it all in plain words, from the very first stroke.

<img src="assets/social-preview.png" alt="A hand with a pick, strumming over the sound hole of a blue guitar" width="760">

</div>

No account, no ads, no tracking. What you make stays on your own device.

---

## What it does

- **A hand you can copy.** It keeps moving, down and up, just like yours should. Look down at the strings with your own eyes, or see it from the front. For right and left hands, in six skin tones.
- **Nothing is wrong.** When the hand goes past the strings and nothing sounds, that is a ghost. When it lands on them and stops them, that is a chuck. Both belong to the rhythm.
- **Rests.** Silence, with the sign that sheet music has for 8ths, 16ths and 32nds. After a ghost the strings ring on, and at a rest they stop.
- **Thirteen patterns.** From four slow downs to 32nd notes. Every pattern has its own pick and its own colour.
- **Make your own.** Two to six beats, and every beat counted its own way: 8ths, triplets, 16ths, 32nds, with swing or without. Give it a name, and it keeps its speed, its chords and its capo.
- **Share it.** Every pattern can become a short link. Send it to a student, and Vamp opens with your strokes, your chords, your capo and your speed. The pattern is in the link itself, so nothing is uploaded.
- **Every stroke.** Accent, staccato from short to very short, palm mute from light to heavy, brush from a little to a lot, only the bass, middle or treble strings, and a volume of its own. When they come together, each one gets its label above the pick.
- **Pick or fingers.** Down with the nails of the middle and ring finger, up with the nail of the thumb. The hand shows you how.
- **Guitar or ukulele.** The strings, the chord shapes, the sound and the capo all change with it.
- **Three ways to hear it.** The strings, recorded from real instruments. Only the rhythm, when your other hand lies flat on the strings. Or a voice that says every stroke: down, up, chuck.
- **Your song.** Up to twelve chords, one for every bar. Put the capo on, or build a shape of your own and name it.
- **Tempo and metronome.** From 30 to 240 beats a minute. Type the number, and turn the click off when you don't need it.
- **Lights off, or black and white.** For when nobody is watching.
- **Works without internet** after the first visit.

## How it counts

| You see | It means |
| --- | --- |
| **1 +** | 8th notes |
| **1 L** | 8th notes with swing |
| **1 T L** | 8th note triplets |
| **1 e + a** | 16th notes, also with swing |
| **1 T L + T L** | 16th note triplets |
| **1 o e o + o a o** | 32nd notes |

Every beat of a bar can have its own.

## With a keyboard

| Key | What it does |
| --- | --- |
| <kbd>Space</kbd> | Play and stop |
| <kbd>↓</kbd> <kbd>↑</kbd> | Strum it yourself, down and up. D and U do the same. |
| <kbd>X</kbd> | Your own chuck |
| <kbd>1</kbd> to <kbd>9</kbd> | Strum a chord of your song: the first, the second and so on |
| <kbd>[</kbd> <kbd>]</kbd> | Slower or faster by 5 |
| <kbd>-</kbd> <kbd>+</kbd> | Slower or faster by 1 |
| <kbd>T</kbd> | Type the tempo |
| <kbd>M</kbd> | Metronome on or off |
| <kbd>H</kbd> | Hear the strings, muted strings or a voice |
| <kbd>←</kbd> <kbd>→</kbd> | Another pattern |
| <kbd>F</kbd> | Fingers or a pick |
| <kbd>I</kbd> | Guitar or ukulele |
| <kbd>V</kbd> | From your eyes or from the front |
| <kbd>N</kbd> | Lights off or on |
| <kbd>B</kbd> | Black and white |

Press <kbd>?</kbd> in the app to see all of them, also the ones that open a window and the ones for writing a pattern.

## Send a pattern to a student

1. Choose a pattern or make your own. Set the chords, the capo and the speed the way your student should hear them.
2. Press **Share**, the arrow next to the name. Then press **Send it**, or **Copy the link** and paste it into a message.
3. Your student opens the link and presses **Play**. **Keep it** puts the pattern into their own list.

The link always opens what you sent. If you change your pattern later, send a new link. On an iPhone it opens in the browser, also when Vamp is on the home screen.

## Put it on your home screen

Open **https://rohittabs.github.io/vamp/** first.

| Device | Steps |
| --- | --- |
| iPhone, iPad | In **Safari**, tap **Share**, then **Add to Home Screen**, then **Add**. If you see no **Share**, look in the menu next to the address. In a short list, tap **View More**. |
| Android | In **Chrome**, tap the **three dots**, then **Add to Home screen**, then **Install**. |
| Windows, Mac, Chromebook | In **Chrome** or **Edge**, click the install icon in the address bar. |
| Mac with Safari | **File**, then **Add to Dock**. |

On an iPhone or an iPad, do this before you make patterns of your own. The app on the home screen keeps its own, and Safari forgets a website that you do not open for a week.

---

## Run it on your own computer

Vamp is plain HTML, CSS and JavaScript. There is no build step, and nothing to install but [Node.js](https://nodejs.org/) 18 or newer for the little web server:

```sh
npm start
```

Then open <http://localhost:8080>. Any other web server does it too, for example `python3 -m http.server 8080`. Opening `index.html` straight from the disk does not work, because browsers do not load JavaScript modules from there.

## Publish it on GitHub Pages

The workflow in this repository publishes Vamp every time `main` changes. It has to be switched on once:

1. Open **Settings**, then **Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.
3. Open **Actions**, choose **Deploy to GitHub Pages**, and press **Run workflow**.

After a change, run `node tools/version.mjs` before you push. It writes a new version into the address of every script and style sheet, so that nobody gets half of the old Vamp and half of the new one. If you only added or removed a file, give it the number that is there already, for example `node tools/version.mjs 1`. The tests tell you if you forget.

## Tests

```sh
npm test                             # patterns, chords, files: a second, no browser
npm install
npx playwright install chromium      # once
npm run test:e2e                     # the app in a real browser, with Node.js 22 or newer
```

With `VAMP_BROWSER=firefox npm run test:e2e` they run in Firefox, and with `VAMP_BROWSER=webkit` in the engine of Safari. Both have to be installed once as well.

GitHub runs all of them after every push: in the engines of Chrome, Firefox and Safari when this repository is public, and only in the one of Chrome while it is private, because the free minutes are counted there. **Actions**, **Tests**, **Run workflow** always takes all three.

## Browser support

Chrome, Edge, Firefox and Safari, on phones, tablets and computers. The tests run in the newest engines of Chrome, Firefox and Safari. Vamp was also tried in Chrome 88, Firefox 85 and the engine of Safari 14.1, all three from early 2021, and everything works there too.

On a device without 3D you see a flat drawing of the guitar and the hand. Everything else is the same. On an iPhone you hear Vamp even when the phone is set to silent, from iOS 16.4 on.

## How it is made

```
index.html            the app
about.html            everything Vamp does
slides.html           Vamp in two minutes
sw.js                 opens Vamp without the internet
js/main.js            starts the app, js/tour.js the other two pages
js/engine.js          keeps the hand, the sound and your finger together
js/core/              patterns, chords, instruments, what is kept: no page needed
js/audio/             the recorded strings, the chucks, the voice, the room, the click, and the player that is always on time
js/stage/             the guitar, the hand and the pick, drawn with WebGL (and without it, where there is none)
js/ui/                the buttons, the windows, the first minute, the keyboard, and a very small view engine
css/                  what every screen shares, the app, its windows, and every size of screen
assets/               logo, icons, pictures of the picks, fonts, sounds
tests/                unit tests and browser tests
tools/                the web server, the version, and what draws the logo, the icons and the picks
```

A new pattern goes into `js/core/presets.js`. Run `node tools/pictures.mjs` after that to get the picture of its pick.

## Thank you

- Guitar: [Meta Steel Guitar](https://github.com/facebookincubator/Meta-open-sound) and [Karoryfer Shiny Guitar](https://github.com/sfzinstruments/karoryfer.shinyguitar), CC0
- Ukulele: [FreePats](https://github.com/freepats/ukulele1), recorded by Mateusz Dąbrowski, CC0
- The voice: spoken by a computer with [Kokoro](https://github.com/hexgrad/kokoro), [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0)
- The hand: [MakeHuman](http://www.makehumancommunity.org/), CC0
- Clefs and rests: [Bravura](https://github.com/steinbergmedia/bravura) by Steinberg, [SIL Open Font License](assets/fonts/Bravura-OFL.txt)
- Letters: [Caprasimo](assets/fonts/Caprasimo-OFL.txt) and [Figtree](assets/fonts/Figtree-OFL.txt), SIL Open Font License

What was done to the recordings is written in [assets/sounds](assets/sounds/README.md).

## License

[MIT](LICENSE). Made by [Rohit](https://github.com/rohittabs).
