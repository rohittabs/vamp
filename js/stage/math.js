// The few sums that a 3D scene needs. A place or a direction is three numbers.

export function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

export function unit(a) {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

export const PI = Math.PI;

export function clamp(x, a, b) {
  return x < a ? a : x > b ? b : x;
}

export function mix(a, b, t) {
  return a + (b - a) * t;
}

export function smooth(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export function rgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/* ---------- turning things. A turn is nine numbers, column by column ---------- */
export function multiply(A, B) {
  const o = [];

  for (let c = 0; c < 3; c++) {
    for (let r = 0; r < 3; r++) {
      o.push(A[r] * B[c * 3] + A[r + 3] * B[c * 3 + 1] + A[r + 6] * B[c * 3 + 2]);
    }
  }
  return o;
}

export function rotate(M, v) {
  return [
    M[0] * v[0] + M[3] * v[1] + M[6] * v[2],
    M[1] * v[0] + M[4] * v[1] + M[7] * v[2],
    M[2] * v[0] + M[5] * v[1] + M[8] * v[2],
  ];
}

export function rotateBack(M, v) {
  return [
    M[0] * v[0] + M[1] * v[1] + M[2] * v[2],
    M[3] * v[0] + M[4] * v[1] + M[5] * v[2],
    M[6] * v[0] + M[7] * v[1] + M[8] * v[2],
  ];
}

// Around the line k (of length 1), by a (in radians).
export function rotation(k, a) {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const t = 1 - c;
  const x = k[0];
  const y = k[1];
  const z = k[2];
  return [
    t * x * x + c,
    t * x * y + s * z,
    t * x * z - s * y,
    t * x * y - s * z,
    t * y * y + c,
    t * y * z + s * x,
    t * x * z + s * y,
    t * y * z - s * x,
    t * z * z + c,
  ];
}

// The smallest turn that brings direction a to direction b, but no further than most.
export function rotationTowards(a, b, most) {
  const x = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const s = Math.hypot(x[0], x[1], x[2]);
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  if (s < 1e-5) {
    return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  }
  return rotation([x[0] / s, x[1] / s, x[2] / s], Math.min(most || 9, Math.atan2(s, c)));
}

// The camera. e: where the eye is, u: what is up on the screen (both length 1), at: what it looks at, D: how far away, S: pixels for one unit there.
// Everything is placed around the point (ox, oy), measured from the middle of a W by H screen. flip: -1 for a left-handed guitar.
export function camera(e, u, at, D, S, W, H, ox, oy, flip) {
  const r = [u[1] * e[2] - u[2] * e[1], u[2] * e[0] - u[0] * e[2], u[0] * e[1] - u[1] * e[0]];
  const near = D * 0.25;
  const far = D * 4;
  const A = (far + near) / (far - near);
  const B = (2 * far * near) / (far - near);
  const m = new Array(16);

  // w = 1 - (P - at).e / D. x = S (P - at).r, and so on.
  const w = [-e[0] / D, -e[1] / D, -e[2] / D];
  const w0 = 1 + (at[0] * e[0] + at[1] * e[1] + at[2] * e[2]) / D;
  const f = flip || 1;
  for (let i = 0; i < 3; i++) {
    m[i * 4] = (S * f * r[i] + ox * w[i]) / (W / 2);
    m[i * 4 + 1] = (S * u[i] + oy * w[i]) / (H / 2);
    m[i * 4 + 2] = A * w[i];
    m[i * 4 + 3] = w[i];
  }
  const k = (v) => -(at[0] * v[0] + at[1] * v[1] + at[2] * v[2]);
  m[12] = (S * f * k(r) + ox * w0) / (W / 2);
  m[13] = (S * k(u) + oy * w0) / (H / 2);
  m[14] = A * w0 - B / D;
  m[15] = w0;
  return {
    m,
    r,
    u,
    e,
    D,
    S,
    flip: f,
    eye: [at[0] + e[0] * D, at[1] + e[1] * D, at[2] + e[2] * D],
    see: [f * r[0], u[0], e[0], f * r[1], u[1], e[1], f * r[2], u[2], e[2]],
  };
}

export const DEG = PI / 180;

export function ease(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}
