// Strings that are made in the browser, for as long as there are no recordings.

export function hz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

export function random(seed) {
  let s = seed >>> 0 || 1;
  return function () {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2147483648 - 1;
  };
}

// One string, as a delay line that loses a little brightness on every trip (Karplus and Strong, with the tuning filter of Jaffe and Smith).
// o: seconds, t60, damp (0 bright to .5 dull), twice (duller still, like nylon), soft (0 to 1, how rounded the attack is), pos (where the pick hits, as a part of the string), seed
export function pluck(fs, f, o) {
  const n = Math.floor(fs * o.seconds);
  const out = new Float32Array(n);
  const rnd = random(o.seed);
  [
    [1, 0.62, 1],
    [1.0007, 0.38, 0.72],
  ].forEach((turn) => {
    // a string moves in two directions, slightly out of tune with each other
    const P = fs / (f * turn[0]);
    const D = P - o.damp * (o.twice ? 2 : 1);
    const Di = Math.floor(D - 0.25);
    const fr = D - Di;
    const C = (1 - fr) / (1 + fr);
    const g = Math.pow(10, (-3 * P) / (fs * o.t60 * turn[2]));
    const buf = new Float32Array(Di);

    let lp = 0;
    const k = 1 - o.soft * 0.86;
    let mean = 0;
    for (let i = 0; i < Di; i++) {
      lp += (rnd() - lp) * k;
      buf[i] = lp;
      mean += lp;
    }
    mean /= Di;
    const pos = Math.max(1, Math.round(Di * o.pos));
    const ex = new Float32Array(Di);
    let peak = 0;
    for (let i = 0; i < Di; i++) {
      ex[i] = buf[i] - mean - (buf[(i + Di - pos) % Di] - mean) * 0.92;
    }
    for (let i = 0; i < Di; i++) {
      peak += ex[i] * ex[i];
    }
    peak = Math.sqrt(peak / Di) || 1;
    for (let i = 0; i < Di; i++) {
      buf[i] = (ex[i] / peak) * 0.3;
    }
    let at = 0;
    let last = 0;
    let last2 = 0;
    let apIn = 0;
    let apOut = 0;
    const w = turn[1];
    for (let i = 0; i < n; i++) {
      const x = buf[at];
      out[i] += x * w;
      let y = x * (1 - o.damp) + last * o.damp;
      last = x;
      if (o.twice) {
        const y2 = y * (1 - o.damp) + last2 * o.damp;
        last2 = y;
        y = y2;
      }
      y *= g;
      const z = C * y + apIn - C * apOut;
      apIn = y;
      apOut = z;
      buf[at] = z;
      at++;
      if (at === Di) {
        at = 0;
      }
    }
  });
  const a = Math.floor(fs * 0.0012);
  const r = Math.floor(fs * 0.03);
  for (let j = 0; j < a; j++) {
    out[j] *= j / a;
  }
  for (let j = 0; j < r; j++) {
    out[n - 1 - j] *= j / r;
  }
  return out;
}
