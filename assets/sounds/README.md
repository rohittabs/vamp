# The sounds of Vamp

Short recordings of single notes, one for each string that is hit. A strum plays every string by itself, so any chord, any capo, a palm mute, a brush and the volume of every stroke work with real sound. And three words, for everybody who wants to hear what the hand does.

| Folder | What is in it | Recorded by |
| --- | --- | --- |
| `guitar/` | A steel string guitar: six strings, eleven or twelve places on each, played softly, normally and hard | [Meta Steel Guitar](https://github.com/facebookincubator/Meta-open-sound), the studio recordings |
| `guitar/muted.mp3` | Chucks, and strings with a hand that lies on them | [Karoryfer Shiny Guitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) |
| `ukulele/` | A tenor ukulele: thirteen notes for all four strings, and its chucks | [FreePats ukulele1](https://github.com/freepats/ukulele1), played by Mateusz Dąbrowski |
| `ukulele/muted.mp3` | Strings with a hand that lies on them, next to the chucks | [Karoryfer Shiny Guitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) |
| `voice/` | "Down", "up" and "chuck", nine times each: short, middle and long | Nobody: [Kokoro](https://github.com/hexgrad/kokoro), a computer voice |

The instruments are in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). Thank you for that. Kokoro comes under the [Apache License 2.0](https://www.apache.org/licenses/LICENSE-2.0). Its words were spoken with [sherpa-onnx](https://github.com/k2-fsa/sherpa-onnx).

## What was done to them

- **Strings.** Cut to length, faded out, freed from the rumble below the lowest note, and made equally loud and equally bright from fret to fret. How far a note was out of tune was measured, and the app corrects it while it plays. Where the pick scratched along a string for a while, the note begins just before the pick lets go of it, so that all strings of a strum come at the right moment.
- **Muted strings.** A little wood and a little knock were added, because the recordings come from an electric guitar.
- **Words.** Spoken in whole sentences, which sounds more like a person than single words do, and then cut out. A word is on the beat when its vowel is, so the "ch" of a chuck comes before it.

The room around the strings is not in the files. The app makes it, in `js/audio/space.js`.

## How the files are made

Everything is packed as MP3, with a few hundredths of a second between two clips. `clips.json` says where everything is. `mark` is the time of a click at the beginning of every file: browsers move the sound a little when they unpack an MP3, and the click shows by how much. `front` is what was kept of the moment before a string is hit. `strings` are the files that come first, `later` the ones that follow when there is time, and `more` is everything else. Each file has its clips, and each clip is a list:

1. which fret it is (on the ukulele: which note, 60 is the middle C), or `dead` for one muted string, `chuck` for all of them. For a word: the word
2. for a note: 0 played softly, 1 normally, 2 hard (the ukulele has only 0). For a chuck: 0 down, 1 up. For a muted string: which one. For a word: 0 short, 1 middle, 2 long
3. how many cents it is out of tune
4. where it begins, in seconds after the click
5. how long it is, in seconds
6. how loud to play it
7. only for a word: how long after its beginning the beat is, in seconds

The app keeps the recordings on the device. If you change one of them, give `SHELF` in `js/audio/recordings.js` another name, so that everybody gets the new one.
