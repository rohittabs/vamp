// From the second visit on Vamp also opens without the internet, see sw.js. Not on localhost: there you want to see what you have just changed.

export function keepForLater() {
  try {
    if ('serviceWorker' in navigator && window.location.hostname !== 'localhost') {
      navigator.serviceWorker.register('sw.js').catch(() => {});
    }
  } catch (e) {
    // Inside some other websites a page may not keep anything, and even asking is an error. Vamp works there all the same.
  }
  // As an app on an iPhone, an iPad or a Mac: what you make stays, also when the device runs out of room.
  if (navigator.standalone && navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(() => {});
  }
}
