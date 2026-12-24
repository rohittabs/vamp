// The recordings of a real steel string guitar and a real tenor ukulele, one note for each string that is hit.
// Every string has a file of its own, with all its notes one after the other. clips.json knows where each one begins.
// A clip: which fret it is (or 'dead' for a muted string, 'chuck' for all of them), how hard it was played, how many cents out of tune, where it begins, how long it is, and how loud to play it.
// Where they come from: assets/sounds/README.md.

const folder = (id) => new URL(`../../assets/sounds/${id}/`, import.meta.url);
const got = {};

// Where they stay on this device, so that they come only once, and also play without the internet. If the recordings ever
// change, give this another name.
const SHELF = 'vamp-sounds-1';

// Some places do not let a page keep anything. Then the browser gets them every time.
async function shelf() {
  try {
    return await caches.open(SHELF);
  } catch (e) {
    return null;
  }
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

// Puts the recordings of an instrument on the shelf, one file after the other, and does nothing else with them.
export async function keepSounds(id) {
  const kept = await shelf();
  if (!kept) {
    return;
  }
  const list = await (await get(new URL('clips.json', folder(id)))).json();
  for (const { file } of [list.more, ...list.strings]) {
    const address = new URL(file, folder(id));
    if (!(await kept.match(address))) {
      await kept.add(address);
    }
  }
}

// Fetches the recordings of one instrument, once. If that fails, the next one who asks tries again.
export function fetchSounds(id) {
  if (!got[id]) {
    got[id] = (async () => {
      const list = await (await get(new URL('clips.json', folder(id)))).json();
      const load = async ({ file, clips }) => ({
        clips,
        data: await (await get(new URL(file, folder(id)))).arrayBuffer(),
      });
      const [more, ...strings] = await Promise.all([list.more, ...list.strings].map(load));
      return { front: list.front, mark: list.mark, strings, more };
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
  return { b, click: k < end ? k / b.sampleRate : mark, clips: sheet.clips };
}

// All of it, ready to play. The files themselves are not needed after that.
export async function unpackSounds(ctx, id) {
  const files = await fetchSounds(id);
  got[id] = null;
  const [more, ...strings] = await Promise.all(
    [files.more, ...files.strings].map((sheet) => unpack(ctx, sheet, files.mark)),
  );
  return { front: files.front, more, strings };
}
