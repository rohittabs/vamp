// Keeps the screen on while the music plays: a phone would turn it off, because nobody touches it.
// The browser lets go by itself when the page is hidden, and then the music stops as well.

let wanted = false;
let lock = null;

export async function stayAwake(on) {
  wanted = on;
  if (!on) {
    const was = lock;
    lock = null;
    return was && was.release().catch(() => {});
  }
  if (lock || !navigator.wakeLock) {
    return;
  }
  try {
    lock = await navigator.wakeLock.request('screen');
    lock.addEventListener('release', () => {
      lock = null;
    });
    // Somebody was quicker.
    if (!wanted) {
      stayAwake(false);
    }
  } catch (e) {
    // The battery is low, or somebody does not want it. The music plays anyway.
    lock = null;
  }
}
