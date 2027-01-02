// The recordings: a real steel string guitar, a real tenor ukulele, and a voice that says the strokes.
// Every string has files of its own, with all its notes one after the other. clips.json knows where each one begins.
// A clip: what it is (a fret, 'dead' for one string that is held still, 'chuck' for all of them, or a word), which one (how hard it was
// played, or the string, or the way of the hand, or how quickly a word is said), how many cents it is out of tune, where it begins, how long
// it is, how loud to play it, and for a word how much of it comes before the beat. A string has two more: how much of the end is played again
// and again, so that it rings for as long as it should, and how many dB it loses in every second of that.
// Where they come from: assets/sounds/README.md.

const folder = (id) => new URL(`../../assets/sounds/${id}/`, import.meta.url);
const got = {};

// Which recordings these are. If one of them ever changes, count this up. It is in every address too: otherwise a browser may answer with a
// file that it still has from the last time.
const EDITION = 7;
const addressOf = (id, file) => new URL(`${file}?v=${EDITION}`, folder(id));

// Where they stay on this device, so that they come only once, and also play without the internet.
const SHELF = `vamp-sounds-${EDITION}`;

// Some places do not let a page keep anything. Then the browser gets them every time.
let place;
function shelf() {
  place =
    place ||
    (async () => {
      try {
        const old = (name) => name.startsWith('vamp-sounds-') && name !== SHELF;
        (await caches.keys()).filter(old).forEach((name) => caches.delete(name));
        return await caches.open(SHELF);
      } catch (e) {
        return null;
      }
    })();
  return place;
}

async function get(address) {
  const kept = await shelf();
  const hit = kept && (await kept.match(address));
  if (hit) {
    return hit;
  }
  const r = await fetch(address);
  if (!r.ok) {
    throw new Error(`No sound: ${r.status}`);
  }
  if (kept) {
    kept.put(address, r.clone()).catch(() => {});
  }
  return r;
}

const listOf = async (id) => (await get(addressOf(id, 'clips.json'))).json();

// Puts the recordings of an instrument on the shelf, one file after the other, and does nothing else with them.
export async function keepSounds(id) {
  const kept = await shelf();
  if (!kept) {
    return;
  }
  const { more, strings, later } = await listOf(id);
  for (const { file } of [more, ...strings, ...later]) {
    const address = addressOf(id, file);
    if (!(await kept.match(address))) {
      await kept.add(address);
    }
  }
}

// Fetches the recordings of one instrument, once. If that fails, the next one who asks tries again.
// Most songs stay on the first frets. So those come first, and nobody waits for the rest.
export function fetchSounds(id) {
  if (!got[id]) {
    got[id] = (async () => {
      const { front, mark, more, strings, later } = await listOf(id);
      const load = async ({ file, clips }) => ({
        clips,
        data: await (await get(addressOf(id, file))).arrayBuffer(),
      });
      const first = await Promise.all([more, ...strings].map(load));
      const rest = Promise.all(later.map(load));
      rest.catch(() => {});
      return { front, mark, first, rest };
    })();
    got[id].catch(() => {
      got[id] = null;
    });
  }
  return got[id];
}

// Turns one file into sound. Every browser moves the sound a little while it unpacks it, so each file begins with a click, and all places
// are counted from there. mark: where the click should be, for the case that it cannot be found.
async function unpack(ctx, sheet, mark) {
  const b = await new Promise((ok, no) => {
    const p = ctx.decodeAudioData(sheet.data, ok, no);
    if (p && p.then) {
      p.then(ok, no);
    }
  });
  const d = b.getChannelData(0);
  const end = Math.min(d.length, b.sampleRate * 0.4);
  let k = 0;
  while (k < end && Math.abs(d[k]) < 0.3) {
    k++;
  }
  const click = k < end ? k / b.sampleRate : mark;
  return sheet.clips.map(([what, which, cents, from, long, gain, lead, again, fall]) => ({
    what,
    which,
    cents,
    b,
    from: click + from,
    long,
    gain,
    lead,
    again,
    fall,
  }));
}

// All of it, ready to play. The files themselves are not needed after that. all: when the rest is there too.
export async function unpackSounds(ctx, id) {
  const { front, mark, first, rest } = await fetchSounds(id);
  got[id] = null;
  const open = (sheets) => Promise.all(sheets.map((sheet) => unpack(ctx, sheet, mark)));
  const [more, ...strings] = await open(first);
  const all = rest.then(open).then((sheets) => sheets.forEach((clips, i) => strings[i].push(...clips)));
  all.catch(() => {});
  return { front, more, strings, all };
}
