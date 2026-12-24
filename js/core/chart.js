// Pictures of chords, the way they stand in every songbook.

import { BRAND } from './brand.js';
import { findBarre, shapeOf } from './shapes.js';

// A chord picture. The nut is the thick line on top, or the capo if there is one. o: ink, dot, capo (its colour, or nothing), left (for left-handed players).
export function drawChart(inst, c, o) {
  const shape = shapeOf(inst, c);
  const n = shape.length;
  const top = Math.max.apply(null, shape);
  const low = Math.min.apply(
    null,
    shape.filter((f) => f > 0),
  );
  const base = top <= 4 ? 1 : low;
  const rows = Math.max(4, top - base + 1);
  const gap = 20;
  const W = (n - 1) * gap;
  const H = rows * 24;
  const barre = findBarre(shape);
  let s = '';

  for (let i = 0; i <= rows; i++) {
    s += `<path d="M0 ${i * 24}H${W}" stroke-width="${i ? 2 : 2.4}"/>`;
  }
  for (let i = 0; i < n; i++) {
    s += `<path d="M${i * gap} 0V${H}" stroke-width="${n === 6 ? 3 - i * 0.3 : 2.4}"/>`;
  }
  s = `<g stroke="${o.ink}" stroke-linecap="round" opacity=".62">${s}</g>`;
  if (o.capo && base === 1) {
    s += `<rect x="-9" y="-9" width="${W + 18}" height="11" rx="5.5" fill="${o.capo}" stroke="${o.ink}" stroke-width="2"/>`;
  } else if (base === 1) {
    s += `<path d="M-1 -2H${W + 1}" stroke="${o.ink}" stroke-width="6.5" stroke-linecap="round"/>`;
  }
  const y = (f) => (f - base) * 24 + 12;
  if (barre) {
    s += `<path d="M${barre.from * gap} ${y(barre.fret)}H${barre.to * gap}" stroke="${o.dot}" stroke-width="15" stroke-linecap="round"/>`;
  }
  shape.forEach((f, i) => {
    const at = i * gap;
    const up = o.capo && base === 1 ? -20 : -15;
    if (f > 0) {
      if (!barre || f !== barre.fret || i < barre.from || i > barre.to) {
        s += `<circle cx="${at}" cy="${y(f)}" r="8.2" fill="${o.dot}"/>`;
      }
    } else if (f === 0) {
      s += `<circle cx="${at}" cy="${up}" r="4.2" fill="none" stroke="${o.ink}" stroke-width="2.2"/>`;
    } else {
      s += `<path d="M${at - 4} ${up - 4}l8 8m0-8l-8 8" stroke="${o.ink}" stroke-width="2.4" stroke-linecap="round"/>`;
    }
  });
  if (o.left) {
    s = `<g transform="matrix(-1 0 0 1 ${W} 0)">${s}</g>`;
  }
  if (base > 1) {
    let x = W + 11;
    const B = BRAND.digits;
    String(base)
      .split('')
      .forEach((d) => {
        s += `<path d="${B[d][0]}" fill="${o.ink}" transform="translate(${x.toFixed(1)} 21) scale(.0235)"/>`;
        x += B[d][1] * 0.0235;
      });
  } // which fret the picture starts at
  const side = 27;
  const wide = W + 2 * side;
  const tall = H + 34; // the same size for every chord of the same instrument
  return {
    src: `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-side} -28 ${wide} ${tall}">${s}</svg>`)}")`,
    ratio: wide / tall,
  };
}
