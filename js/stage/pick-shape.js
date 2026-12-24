// The outline of a real 351 style pick, built from six arcs that meet smoothly.
// Units are millimetres, y points up, and the tip is at the bottom.

const TAU = Math.PI * 2;

// Centre of the arc of radius R that touches circles a and b from the inside, on the far side of the edge.
function hug(a, b, R) {
  const da = R - a.r;
  const db = R - b.r;
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const k = (da * da - db * db + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, da * da - k * k));
  const mx = a.x + (dx / d) * k;
  const my = a.y + (dy / d) * k;
  return [
    { x: mx - (dy / d) * h, y: my + (dx / d) * h, r: R },
    { x: mx + (dy / d) * h, y: my - (dx / d) * h, r: R },
  ];
}

function pickOutline(o) {
  o = o || {};
  const W = o.width || 26;
  const H = o.height || 30.2;
  const rc = o.corner || 6.4;
  const rt = o.tip || 2.3;
  const side = o.side || 44;
  const top = o.top || 27;
  const right = { x: W / 2 - rc, y: 0, r: rc };
  const left = { x: -right.x, y: 0, r: rc };
  // the top arc's crown sits at y = crown
  const cTop = hug(left, right, top).sort((p, q) => p.y - q.y)[0];
  const crown = cTop.y + top;
  const tip = { x: 0, y: crown - H + rt, r: rt };
  const cR = hug(right, tip, side).sort((p, q) => p.x - q.x)[0];
  const cL = { x: -cR.x, y: cR.y, r: side };
  const arcs = [];
  function ang(c, p) {
    return Math.atan2(p.y - c.y, p.x - c.x);
  }
  // going clockwise from the crown: top, right corner, right side, tip, left side, left corner, top
  const aTopR = ang(cTop, right);
  const aSideR0 = ang(cR, right);
  const aSideR1 = ang(cR, tip);
  arcs.push([cTop, Math.PI / 2, aTopR]);
  arcs.push([right, aTopR, aSideR0]);
  arcs.push([cR, aSideR0, aSideR1]);
  arcs.push([tip, aSideR1, -Math.PI - aSideR1]);
  arcs.push([cL, Math.PI - aSideR1 - TAU, Math.PI - aSideR0 - TAU]);
  arcs.push([left, Math.PI - aSideR0 - TAU, Math.PI - aTopR - TAU]);
  arcs.push([cTop, Math.PI - aTopR - TAU, Math.PI / 2 - TAU]);
  return { arcs, crown, tipY: crown - H, W, H };
}

// n points spaced evenly along the outline, clockwise from the crown, centred so that y = 0 is mid height.
export function pickPoints(n, o) {
  const s = pickOutline(o);
  let total = 0;
  const lens = [];
  s.arcs.forEach((a) => {
    const L = Math.abs(a[2] - a[1]) * a[0].r;
    lens.push(L);
    total += L;
  });
  const mid = (s.crown + s.tipY) / 2;
  const out = [];
  for (let i = 0; i < n; i++) {
    let d = (i / n) * total;
    let k = 0;
    while (k < lens.length - 1 && d > lens[k]) {
      d -= lens[k];
      k++;
    }
    const a = s.arcs[k];
    const th = a[1] + (a[2] - a[1]) * (d / lens[k]);
    out.push({
      x: a[0].x + Math.cos(th) * a[0].r,
      y: a[0].y + Math.sin(th) * a[0].r - mid,
      nx: Math.cos(th),
      ny: Math.sin(th),
    });
  }
  return out;
}
