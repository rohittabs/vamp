// The pick as a solid thing: a mesh for the graphics card.

import { pickPoints } from './pick-shape.js';

export const PICK = { corner: 7.1, tip: 2.7, side: 54, top: 23 };

// Rings of points from the edge inwards. The outer rings round the edge over, the inner ones carry the bend.
export function pickMesh() {
  const N = 120;
  const P = pickPoints(N, PICK);
  const H = 30.2;
  const half = 0.021;
  const bevel = 0.036; // half thickness and width of the rounded edge, in pick lengths
  const rings = [];
  [0, 0.12, 0.3, 0.55, 0.8, 1].forEach((d) => {
    const c = 1 - d;
    const z = Math.sqrt(1 - c * c);
    rings.push({ inset: d * bevel, z: z * half, nz: z, nr: c, scale: 1 });
  });
  [0.86, 0.7, 0.52, 0.34, 0.16, 0.001].forEach((s) => {
    rings.push({ inset: bevel, z: half, nz: 1, nr: 0, scale: s });
  });
  const v = [];
  const idx = [];
  const R = rings.length;
  [1, -1].forEach((face) => {
    const base = v.length / 7;
    rings.forEach((r) => {
      P.forEach((p) => {
        const x = (p.x / H - p.nx * r.inset) * r.scale;
        let y = p.y / H - p.ny * r.inset;
        y = (y - 0.08) * r.scale + 0.08;
        v.push(x, y, r.z * face, p.nx * r.nr, p.ny * r.nr, r.nz * face, r.scale < 1 ? 1 : r.inset / bevel);
      });
    });
    for (let i = 0; i < R - 1; i++) {
      for (let k = 0; k < N; k++) {
        const a = base + i * N + k;
        const b = base + i * N + ((k + 1) % N);
        const c = a + N;
        const d = b + N;
        if (face > 0) {
          idx.push(a, b, c, b, d, c);
        } else {
          idx.push(a, c, b, b, c, d);
        }
      }
    }
  });
  return { v: new Float32Array(v), i: new Uint16Array(idx) };
}
