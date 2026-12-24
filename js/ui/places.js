// Where things are on the page, for the style sheets and for the guitar.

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
