// From the second visit on Vamp also opens without the internet, see sw.js. Not on localhost: there you want to see what you have just changed.

export function keepForLater() {
  if ('serviceWorker' in navigator && window.location.hostname !== 'localhost') {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}
