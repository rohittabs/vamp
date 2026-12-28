// Where things are on the page, for the style sheets and for the guitar.

// Long names become smaller, but not smaller than this part of their size.
const SMALLEST_NAME = 0.4;

// One percent of the page, and of the place for the guitar if it has one, as --cw, --ch, --stage-w and --stage-h. The browser has
// units of its own for the window, but they do not know about the edges of a phone.
export function setPercents(page, stage) {
  const set = (element, box, names) => {
    element.style.setProperty(names[0], `${box.width / 100}px`);
    element.style.setProperty(names[1], `${box.height / 100}px`);
  };
  set(page, page.getBoundingClientRect(), ['--cw', '--ch']);
  if (stage) {
    set(stage, stage.getBoundingClientRect(), ['--stage-w', '--stage-h']);
  }
}

// Gives back a function that says where an element is, seen from the top left corner of this frame.
export function boxesIn(frame) {
  return (element) => {
    const b = element.getBoundingClientRect();
    return { l: b.left - frame.left, t: b.top - frame.top, r: b.right - frame.left, b: b.bottom - frame.top };
  };
}

// A square box as a circle.
export function middleOf(box) {
  return { cx: (box.l + box.r) / 2, cy: (box.t + box.b) / 2, R: (box.r - box.l) / 2 };
}

// 1 or more: each of these words has the room that it needs. Less than that: how much the poorest one has of it.
function roomFor(words) {
  const letters = document.createRange();
  return Math.min(
    ...words.map((word) => {
      letters.selectNodeContents(word);
      return (word.getBoundingClientRect().width + 0.05) / letters.getBoundingClientRect().width;
    }),
  );
}

// Makes the letters smaller until these words have the room that they need. The style sheet knows their size by this name.
// Smaller letters are not always narrower by as much as they are smaller, so it takes a second look.
function shrink(element, size, words) {
  let part = 1;
  for (let looks = 0; part > SMALLEST_NAME && roomFor(words) < 1 && looks < 6; looks += 1) {
    part = Math.max(SMALLEST_NAME, Math.floor(part * roomFor(words) * 100) / 100);
    element.style.setProperty(size, part);
  }
}

// The name of a pattern stands in one line.
export function fitName(title) {
  title.style.setProperty('--fit', 1);
  shrink(title, '--fit', [title]);
}

// The chords of the song stand next to each other. When their names are too long for that, all of them become smaller until each one
// fits in its button, and .packed tells the style sheet to save room where it can.
export function fitNames(row) {
  const names = [...row.querySelectorAll('.chord-name')];
  row.classList.remove('packed');
  row.style.setProperty('--tight', 1);
  if (roomFor(names) < 1) {
    row.classList.add('packed');
    shrink(row, '--tight', names);
  }
}
