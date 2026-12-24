# The sounds of Vamp

Short recordings of single notes, one for each string that is hit. A strum plays every string by itself, so any chord, any capo, a palm mute, a brush and the volume of every stroke work with real sound.

| Folder | What is in it | Recorded by |
| --- | --- | --- |
| `guitar/` | A steel string guitar: six strings, six places on each, played normally and played hard | [Meta Steel Guitar](https://github.com/facebookincubator/Meta-open-sound) |
| `guitar/muted.mp3` | Chucks and strings that are held still | [Karoryfer Shiny Guitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) |
| `ukulele/` | A tenor ukulele: thirteen notes for all four strings, a chuck and a tap on the wood | [FreePats ukulele1](https://github.com/freepats/ukulele1), played by Mateusz Dąbrowski |
| `ukulele/muted.mp3` | Strings that are held still, next to the chuck and the tap | [Karoryfer Shiny Guitar](https://github.com/sfzinstruments/karoryfer.shinyguitar) |

All of them are in the public domain ([CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)). Thank you for that.

What was done to them: cut to length, faded out, freed from the rumble below the lowest note, made equally loud to the ear, and packed as MP3 with a few hundredths of a second between them. Where the pick scratched along a string for a while, the note begins just before the pick lets go of it, so that all strings of a strum come at the right moment. How far a note was out of tune was measured, and the app corrects it while it plays.

`clips.json` says where everything is. `mark` is the time of a click at the beginning of every file: browsers move the sound a little when they unpack an MP3, and the click shows by how much. `front` is what was kept of the moment before a string is hit. Then come the files with their clips, each one as a list:

1. which fret it is (on the ukulele: which note, 60 is the middle C), or `dead` for one muted string, `chuck` for all of them, `tap` for the wood
2. for a note: 0 played normally, 1 played hard. For a chuck: 0 down, 1 up. For a muted string: which one
3. how many cents it is out of tune
4. where it begins, in seconds after the click
5. how long it is, in seconds
6. how loud to play it

The app keeps the recordings on the device. If you change one of them, give `SHELF` in `js/audio/recordings.js` another name, so that everybody gets the new one.
