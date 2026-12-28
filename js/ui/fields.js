// For the fields with a number or a short name in them.

// In milliseconds after a click. On a phone the cursor can take a little longer.
const MOMENTS = [0, 120];

// When you come to such a field, all of it is selected, and what you type takes its place.
export function selectAll({ target }) {
  target.select();
  target.addEventListener('click', selectAgain, { once: true });
}

// Safari forgets that after the click, and puts the cursor where it was. Somebody who types already, or who has dragged over a part of
// the number, is left alone.
function selectAgain({ target }) {
  const was = target.value;
  MOMENTS.forEach((wait) =>
    setTimeout(() => {
      const { value, selectionStart, selectionEnd } = target;
      if (target === document.activeElement && value === was && selectionStart === selectionEnd) {
        target.select();
      }
    }, wait),
  );
}
