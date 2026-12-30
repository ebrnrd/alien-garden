// Star: a star in the look of the planets (flat zones of plain colour, noise grain only where colours meet), white enough to print black text on it. Needs planet.js.
//   random(seed):                 a description: { seed, surface, border, reach, hue }
//   view(spec, w, h, x, y, r):    → { canvas, draw(seconds, covered) }: a picture of w × h with the star's centre at x, y. The centre may lie outside, to show only an edge
//   SURFACES, BORDERS, HUES, REACH: what there is to choose from, key → name. hue can also be any '#rrggbb'
// Everything is measured in units: a quarter of the radius on a small star, never more than 44 pixels, so a huge star gets more pattern and not a larger one (view takes another limit as its last value).
'use strict';
const Star = (() => {
  const { rng, noise, fbm, blueNoise, colour } = Planet.tools, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const chance = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const places = new Map(), place = (i, j, k) => { const key = (i & 1023) * 1048576 + (j & 1023) * 1024 + (k & 1023); let v = places.get(key); if (!v) { if (places.size > 60000) places.clear(); const n = i * 17.3 + k * 5.9; places.set(key, v = [chance(n, j), chance(j + 9.1, n), chance(n + 3.7, j + 1.3)]); } return v; };

  // ---- the surface: how deep the tint is at a point of the ball, 0 (white) to 3. x, y, z in units, t in seconds
  const MOST = 1.6;      // noise never goes further than this from 0
  const near = [0, 0, 0, 0, 0];      // of the last call of cells: distance to the nearest point and to the second, and which cell it is
  // where the point of a cell is right now. Remembered for one drawing (moment), as many pixels ask for the same ones
  const SPOTS = 8192, whose = new Int32Array(SPOTS * 4), spot = new Float64Array(SPOTS * 6); let moment = 0;
  function pointOf(p, q, c, t) {
    const n = (Math.imul(p, 73) + Math.imul(q, 1021) + Math.imul(c, 331)) & SPOTS - 1, m = n * 4, f = n * 6;
    if (whose[m] !== moment || whose[m + 1] !== p || whose[m + 2] !== q || whose[m + 3] !== c) {
      const [u, v, w] = place(p, q, c); whose[m] = moment; whose[m + 1] = p; whose[m + 2] = q; whose[m + 3] = c;
      spot[f] = p + 0.5 + 0.36 * Math.sin(t * 0.3 + u * TAU); spot[f + 1] = q + 0.5 + 0.36 * Math.sin(t * 0.26 + v * TAU); spot[f + 2] = c + 0.5 + 0.36 * Math.sin(t * 0.22 + w * TAU); spot[f + 3] = u; spot[f + 4] = v; spot[f + 5] = w;
    }
    return f;
  }
  const AROUND = [0, -1, 1];      // its own cell first: then most others are too far away to matter
  function cells(x, y, z, t) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), X = x - i, Y = y - j, Z = z - k; let a = 81, b = 81, best = 0;
    // a point stays 0.14 away from the walls of its cell. So much, squared, lies at least between here and the points of the next cells
    const wall = (d, n) => { const g = n === 0 ? 0 : (n < 0 ? d : 1 - d) + 0.1399; return g * g; };
    for (let c = 0; c < 3; c++) { const gz = wall(Z, AROUND[c]); if (gz > b) continue; for (let q = 0; q < 3; q++) { const gy = gz + wall(Y, AROUND[q]); if (gy > b) continue; for (let p = 0; p < 3; p++) {
      if (gy + wall(X, AROUND[p]) > b) continue;
      const f = pointOf(i + AROUND[p], j + AROUND[q], k + AROUND[c], t), A = spot[f] - x, B = spot[f + 1] - y, C = spot[f + 2] - z, d = A * A + B * B + C * C;
      if (d < a) { b = a; a = d; best = f; } else if (d < b) b = d;
    } } }
    near[0] = Math.sqrt(a); near[1] = Math.sqrt(b); near[2] = spot[best + 3]; near[3] = spot[best + 4]; near[4] = spot[best + 5];
  }
  const SURFACES = { quiet: 'Quiet', grains: 'Grains', threads: 'Threads', spots: 'Spots', contours: 'Contours', marble: 'Marble' };
  const SURFACE = {
    quiet: (x, y, z, t) => 0.7 + 2.6 * fbm(x * 0.55, y * 0.55, z * 0.55 + t * 0.03, 3),
    grains(x, y, z, t) { cells(x * 1.5, y * 1.5, z * 1.5, t); const gap = near[1] - near[0]; return gap < 0.3 ? 2.6 - gap * 7 : near[2] > 0.62 ? 1.3 : 0.4; },
    threads(x, y, z, t) { const a = noise(x * 0.5, y * 0.5, z * 0.5 + t * 0.03), b = noise(x * 0.5 + 20, y * 0.5, z * 0.5 - t * 0.03), v = noise(x * 0.8 + a * 2.2, y * 0.8 + b * 2.2, z * 0.8 + t * 0.02), u = noise(x * 1.9 + b * 3, y * 1.9 + a * 3, z * 1.9); return Math.max(2.9 - Math.abs(v) * 17, 2.1 - Math.abs(u) * 9, 0.7 + a); },
    spots(x, y, z, t) {      // pairs of dark hearts with a frayed ring around them, far apart
      cells(x * 0.42, y * 0.42, z * 0.42, t * 0.25); const size = near[2] > 0.3 ? 0.1 + 0.17 * near[3] : 0, d = size && near[0] - 0.08 * MOST < size * 1.7 ? near[0] + 0.05 * noise(x * 2.6, y * 2.6, z * 2.6 + t * 0.05) + 0.03 * noise(x * 5, y * 5, z * 5) : 9;
      return size && d < size * 1.7 ? d < size * 0.62 ? 3.3 : d < size ? 2.4 : 1.4 : 0.55 + 0.9 * noise(x * 0.8, y * 0.8, z * 0.8 + t * 0.03);
    },
    contours(x, y, z, t) { const v = fbm(x * 0.3, y * 0.3, z * 0.3 + t * 0.012, 2) * 6, f = Math.abs(v - Math.round(v)); return f < 0.16 ? 2.5 - f * 3 : (Math.round(v) & 1) ? 0.6 : 1.2; },
    marble(x, y, z, t) { const a = fbm(x * 0.45, y * 0.45, z * 0.45 + t * 0.025, 2), b = fbm(x * 0.45 + 31, y * 0.45, z * 0.45 - t * 0.025, 2); return 0.9 + 3 * noise(x * 0.4 + a * 3.4, y * 0.75 + b * 3.4, z * 0.4 + a * 2); },
  };

  // ---- the border: how bright it is outside the edge, 0 (nothing) to 3 (white). s: along the edge, h: above it, both in units; all: how long the edge is; X, Y: s once more as a point on a circle, for noise that closes
  const BORDERS = { none: 'Only glow', flames: 'Flames', loops: 'Loops', streamers: 'Streamers', jets: 'Jets', plumes: 'Plumes', bubbles: 'Bubbles', clumps: 'Clumps', falling: 'Falling gas', rings: 'Rings' };
  const slot = (s, all, wide) => { const n = Math.max(3, Math.round(all / wide)), w = all / n, i = Math.round(s / w); return [(i % n + n) % n, s - i * w, w]; };      // which of the equal parts of the edge, how far from its middle, how wide
  // Only what can be seen is worked out: below 0 a pixel stays black whatever its grain, from FULL on it is white. So everything here stops as soon as it is sure to end on one of these sides
  const FULL = 2.1;
  let Q = 0;      // where this star lies in the noise
  const flame = (X, Y, h, t, top) => { if (1.35 + 3.4 * MOST < h / top * 2.9) return -1; const lean = h * 1.1 * noise(X * 0.5 + 40 + Q, Y * 0.5, t * 0.1) / Math.hypot(X, Y), x = X - Y * lean + Q, y = Y + X * lean, large = 1.9 * noise(x * 0.85, y * 0.85, t * 0.12), sure = 1.35 + large - h / top * 2.9; return sure < -1.5 * MOST ? -1 : sure > FULL + 1.5 * MOST ? FULL : 1.35 + large + 1.5 * noise(x * 2.1, y * 2.1, h * 1.3 - t * 0.35) - h / top * 2.9; };
  // things that come and go along the edge, about one for every `wide` units. what(u, c, id): all that is the same everywhere in one of them, worked out once per drawing. u: its age 0 to 1, c(k): its own chances
  // see(d, e, v): how bright it is. d: distance along the edge from its middle, e: what what() gave, v: how bright it is here already, less than that doesn't count. The brightest wins
  let now = [];      // the ones of this drawing
  function events(v, s, all, wide, t, lasts, what, see) {
    const n = Math.max(3, Math.round(all / wide)), w = all / n, i = Math.round(s / w); if (v < 0) v = 0;
    for (let k = i - 1; k <= i + 1 && v < FULL; k++) {
      const id = (k % n + n) % n; let one = now[id];
      if (!one) { const age = t / (lasts * (0.8 + 0.5 * chance(id + Q, 1))) + chance(id + Q, 2) * 5, life = Math.floor(age), c = q => chance(id + Q + life * 7.3, q); one = now[id] = { off: (c(3) - 0.5) * 0.8, e: what(age - life, c, id) }; }
      let d = s - (k + one.off) * w; d -= Math.round(d / all) * all; v = Math.max(v, see(d, one.e, v));
    }
    return v;
  }
  // the point of the edge that the line through this point started from, when the lines lean over by `by` units
  const from = (X, Y, by) => { const a = by / Math.hypot(X, Y), c = Math.cos(a), n = Math.sin(a); return [X * c - Y * n + Q, Y * c + X * n + Q]; };
  const slow = (X, Y, f, t, z = 0) => noise(X * f + Q + z, Y * f, t);
  const fades = u => step(0, 0.15, u) * (1 - step(0.8, 1, u));
  const BORDER = {
    none: () => 0,
    flames: (s, h, all, X, Y, t, top) => flame(X, Y, h, t, top * 1.3) * 1.25,
    loops(s, h, all, X, Y, t, top) {      // arches of fire that rise, stand and tear, over low flames
      let v = flame(X, Y, h, t, top * 0.42), rag = 9; if (v >= FULL) return v; const [i, , w] = slot(s, all, 1.7), n = Math.round(all / w);
      for (let k = i - 1; k <= i + 1; k++) {
        const id = (k + n) % n; let one = now[id];
        if (!one) { const age = t / (16 + 9 * chance(id, 1)) + chance(id, 2), life = Math.floor(age), u = age - life, c = q => chance(id + life * 7, q); one = now[id] = { none: c(3) < 0.12, wide: 0.32 + 0.42 * c(4), high: Math.max(0.05, top * (0.55 + 0.6 * c(5)) * step(0, 0.35, u)), off: (c(6) - 0.5) * 0.6, thick: 0.21 * (1 - step(0.6, 1, u)) }; }
        if (one.none) continue;
        let d = s - (k * w + one.off); d -= Math.round(d / all) * all; const e = Math.hypot(d / one.wide, h / one.high); if ((one.thick - Math.abs(e - 1) + 0.19 * MOST) * 15 < Math.max(0, v)) continue;
        if (rag === 9) rag = 0.16 * noise(X * 1.1 + Q, Y * 1.1, h * 1.1 - t * 0.2) + 0.03 * noise(X * 5 + Q, Y * 5, h * 5 - t); v = Math.max(v, (one.thick - Math.abs(e - 1 + rag)) * 15);
      } return v;
    },
    streamers(s, h, all, X, Y, t, top) {      // the corona at an eclipse: broad feet whose threads draw together into long thin tails
      const low = flame(X, Y, h, t, top * 0.3); if (low >= FULL) return low; const lean = h * h * 0.3 * slow(X, Y, 0.35, t * 0.03, 9) + 0.08 * h * noise(X * 1.2 + Q, Y * 1.2, h * 1.5 - t * 0.12);
      return events(low, s - lean, all, 1.25, t, 70, (u, c, id) => [top * (0.75 + 0.7 * c(4)) * (0.6 + 0.4 * fades(u)), 0.5 + 0.55 * c(5), c(6) - 0.5, id, c(8) * 50 + Q, c(9) * 50], (d, [long, broad, tilt, id, at, on], v) => {
        const f = h / long; if (f > 1) return 0;
        const half = broad * (0.86 * (1 - step(-0.15, 0.62, f)) + 0.15 * (1 - 0.7 * f)), q = (d + tilt * 0.5 * h) / half; if (Math.abs(q) > 1) return 0;
        const line = Math.abs(noise(q * 3.1 + id * 9.3, h * 0.5 - t * 0.05, at)), a = (0.27 - line) * 11 * (1 - 0.3 * f), b = 1.5 * step(0.3, 0.7, f) * (1 - f), e = 0.6 * q * q; if (a + b - e + 1.31 * MOST < v) return 0;
        return a + noise(q * 2 + id * 5, h * 2.4 - t * 0.3, on) * 1.3 + b - e;
      });
    },
    jets(s, h, all, X, Y, t, top) {      // a few narrow columns shot out of the surface: they bend over, widen and come apart at the top
      const low = flame(X, Y, h, t, top * 0.42); if (low >= FULL) return low; let rag = 9, fine = 0;
      return events(low, s, all, 1.35, t, 24, (u, c) => [Math.max(0.05, top * (0.45 + 0.95 * c(4) ** 1.3) * step(0, 0.4, u)), (c(5) - 0.5) * 1.7, 0.09 + 0.08 * c(6), c(8) * 40, c(9) * 40, 3 * step(0.7, 1, u)], (d, [high, tilt, thin, at, on, old], v) => {
        const f = h / high; if (f > 1.6) return 0;
        const bend = tilt * h * h / top, half = thin + 0.34 * f * f + 0.28 * Math.exp(-h * 5), off = Math.max(0, Math.abs(d - bend) - 0.121 * MOST * f), most = Math.min(1, 0.3 + f); if ((1 - off / half) * 2.1 + 3.61 * MOST * most + 2.81 * MOST * f + 0.5 - 1.7 * f * f * f - old * (0.4 + f) < v) return 0;
        if (rag === 9) { rag = noise(X * 1.8 + Q, Y * 1.8, h * 1.8 - t * 0.4); fine = noise(X * 4.6 + Q, Y * 4.6, h * 3.4 - t * 0.8); }
        const a = (1 - Math.abs(d - bend + rag * 0.12 * f) / half) * 2.1, b = (rag + fine * 1.8) * f; if (a + 3.61 * MOST * most + b + 0.5 - 1.7 * f * f * f - old * (0.4 + f) < v) return 0;
        return a + noise((d - bend) / half * 1.7 + at, h * 1.6 - t * 0.5, on) * 3.6 * most + b + 0.5 - 1.7 * f * f * f - old * (0.4 + f);
      });
    },
    plumes(s, h, all, X, Y, t, top) {      // long hair-thin lines in loose bundles, each line of another length, with calmer places in between
      const [x, y] = from(X, Y, h / Math.max(0.9, top) * slow(X, Y, 0.45, t * 0.03, 5)), here = 0.72 + 0.9 * noise(x * 0.6 + 30, y * 0.6, t * 0.04), high = top * clamp(here + 1.1 * noise(x * 3.3, y * 3.3, t * 0.07), 0.15, 1.5), f = h / high; if (f > 1) return 0;
      const low = flame(X, Y, h, t, top * 0.3); if (low >= FULL) return low;
      const a = Math.abs(noise(x * 3.6 + 60, y * 3.6, h * 0.14 + t * 0.03)), b = Math.abs(noise(x * 2.7 + 90, y * 2.7, h * 0.2 - t * 0.03)), line = (0.17 * (1 - 0.6 * f) - Math.min(a, b)) * 17 * (1 - 0.35 * f), old = 3.5 * step(0.55, 1, f); if (line + (0.81 + 4.01 * f) * MOST - old < Math.max(0, low)) return low;
      return Math.max(low, line + 0.8 * noise(x * 3, y * 3, h * 2.2 - t * 0.35) + 4 * f * noise(x * 8, y * 8, h * 0.4) - old);
    },
    bubbles(s, h, all, X, Y, t, top) {      // bubbles of gas that lift off, swell and thin out: a bright torn front with a faint, smoky inside
      const low = flame(X, Y, h, t, top * 0.4); if (low >= FULL) return low; let rag = 9, fine = 0;
      return events(low, s, all, 1.5, t, 40, (u, c) => { const grow = step(-0.3, 0.75, u); return [(0.35 + 0.6 * c(4)) * (0.4 + 0.65 * grow), top * (0.5 + 0.8 * c(5)) * grow, (c(6) - 0.5) * 0.7, step(0.65, 1, u)]; }, (d, [wide, high, tilt, old]) => {
        const up = high * 0.4, far = Math.hypot((d - tilt * h) / wide, (h - up) / (high - up)); if (far - 0.41 * MOST > 1.2) return 0;
        if (rag === 9) { rag = noise(X * 1.3 + Q, Y * 1.3, h * 1.3 - t * 0.12); fine = noise(X * 3.6 + Q, Y * 3.6, h * 3.6 - t * 0.3); }
        const e = far + rag * 0.3 + fine * 0.1; if (e > 1.2) return 0; const lit = 0.45 + 0.65 * clamp(h / high), front = (0.17 - 0.09 * old - Math.abs(e - 0.9)) * 19 * lit + fine * 2.2, inside = e < 0.9 ? 0.45 + 1.9 * fine + 1.5 * rag : 0; return Math.max(front, inside) - old * 2.6;
      });
    },
    clumps(s, h, all, X, Y, t, top) {      // clots of gas thrown off the surface: big and close together below, small and rare above
      const low = flame(X, Y, h, t, top * 0.45); if (low >= FULL) return low;
      const f = h / Math.min(1.25, top * (1 + 0.8 * slow(X, Y, 0.55, t * 0.05, 33))); if (f < 0) return Math.max(low, 0);
      const less = f * f * 1.6 + 6 * step(1, 1.45, f), least = Math.max(0, low); if (7.41 * MOST + 0.15 - less < least) return low;
      const [x, y] = from(X, Y, h / Math.max(0.9, top) * slow(X, Y, 0.5, t * 0.04, 5)), large = 4.2 * noise(x * 3.2, y * 3.2, h * 1.9 - t * 0.32); if (large + 3.21 * MOST + 0.15 - less < least) return low;
      return Math.max(low, large + 3.2 * noise(x * 6.4, y * 6.4, h * 4 - t * 0.6) + 0.15 - f * f * 1.6 - 6 * step(1, 1.45, f));
    },
    falling(s, h, all, X, Y, t, top) {      // gas cools high up and falls back along arches that can't be seen, only the drops show where they are
      const low = flame(X, Y, h, t, top * 0.35); if (low >= FULL) return low; let rag = 9;
      return events(low, s, all, 1.7, t, 60, (u, c, id) => { const wide = 0.55 + 0.6 * c(4); return [wide, Math.min(wide * 1.8, top * (0.75 + 0.6 * c(5))), (c(6) - 0.5) * 0.8, id, Q + c(9) * 40, fades(u), [0, 1, 2, 3].map(k => 0.18 + 0.12 * c(k + 10))]; }, (d, [wide, high, tilt, id, on, seen, speed], v) => {
        const a = (d - tilt * h) / wide, b = h / high, far = Math.hypot(a, b), n = 3; if ((far - 0.141 * MOST) * n > 3.51) return 0;
        if (rag === 9) rag = noise(X * 0.8 + Q, Y * 0.8, h * 0.8 - t * 0.05);
        const e = far + rag * 0.14, k = Math.round(e * n); if (k < 1 || k > n || (0.3 - Math.abs(e * n - k)) * 13 * seen <= v) return 0;
        const way = Math.atan2(Math.abs(a), b) * e, side = a < 0 ? 0 : 50, drop = noise(way * 4.4 - t * speed[k], k * 9.7 + side + id * 5.1, on); return (Math.min(0.3, drop * 0.9 + 0.06) - Math.abs(e * n - k)) * 13 * seen;
      });
    },
    rings(s, h, all, X, Y, t, top) { const gap = top * 0.2, k = Math.floor(h / gap); if (k > 5) return 0; const bend = 0.32 * noise(X * 0.9 + Q, Y * 0.9, t * 0.12 + k * 0.25) * Math.min(1, h / gap), f = h / gap + bend, n = Math.round(f), thin = 0.3 - n * 0.04; return n < 1 || n > 5 ? 0 : (thin - Math.abs(f - n)) * 13; },
  };

  const HUES = { white: 'White', yellow: 'Yellow', orange: 'Orange', red: 'Red', blue: 'Blue' }, TINT = { white: [0.77, 0.028, 285], yellow: [0.84, 0.15, 92], orange: [0.77, 0.15, 62], red: [0.77, 0.17, 27], blue: [0.77, 0.13, 245] }, REACH = { short: 'Short', medium: 'Medium', long: 'Long' }, TOP = { short: 0.55, medium: 0.9, long: 1.35 };
  // a colour is one of HUES or any '#rrggbb'. As brightness, strength and hue
  const tint = hue => {
    if (TINT[hue]) return TINT[hue];
    const [r, g, b] = [1, 3, 5].map(i => { const v = parseInt(hue.slice(i, i + 2), 16) / 255; return v < 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const x = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, y = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s; return [clamp(0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 0.55, 0.93), Math.hypot(x, y), (Math.atan2(y, x) * 360 / TAU + 360) % 360];      // never so dark that the border is lost on black
  };
  const LEAN = [[-75, -6], [27, 8], [62, 14], [92, 16], [140, 0], [245, -6], [285, -6], [387, 8]], leans = h => { const i = LEAN.findIndex(([at]) => h <= at), [a, u] = LEAN[i - 1], [b, v] = LEAN[i]; return u + (v - u) * (h - a) / (b - a); };      // how far darker tints turn away from the hue: dark yellow would be olive, so it leans to orange
  // the four tints of the surface, almost white whatever the colour, then the border from its dark outline to its heart. The middle of the border is the colour itself
  const inks = hue => { const [l, c, h] = tint(hue), p = Math.min(c, 0.17), d = leans(h);
    return Uint32Array.from([[0.995, Math.min(p, 0.004), h], [0.972, p * 0.16, h], [0.93, p * 0.4, h], [0.83, p * 0.85, h - d], [Math.min(0.6, l - 0.17), c, h - d], [l, c, h], [0.94, p * 0.35, h]].map(v => colour(...v))); };
  function random(seed) { const R = rng(seed), pick = a => { const k = Object.keys(a); return k[R() * k.length | 0]; }; return { seed, surface: pick(SURFACES), border: pick(BORDERS), reach: pick(REACH), hue: pick(HUES) }; }

  function view(spec, w, h, cx, cy, r, most = 44) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d'), im = ctx.createImageData(w, h), px = new Uint32Array(im.data.buffer), B = blueNoise(), ink = inks(spec.hue), unit = Math.min(most, r / 4), size = r / unit, all = TAU * size, top = TOP[spec.reach], q = spec.seed % 977 * 0.37 + 11, skin = SURFACE[spec.surface], edge = BORDER[spec.border] || BORDER.flames;      // flames: for a saved star with a border that no longer exists
    // the surface is smooth, so it is worked out at every third pixel and filled in between
    const G = 3, W = Math.ceil(w / G) + 2, H = Math.ceil(h / G) + 2, field = new Float32Array(W * H), spots = [], disc = [], rim = [], out = [], far = 2.1, glow = new Map();      // glow: how strong it is right now, for every five pixels of the edge
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = (i * G - cx) / r, b = (j * G - cy) / r, l = Math.hypot(a, b), d = Math.min(1, l); if (l > 1 + G * 1.5 / r) continue; const t = 0.4 * Math.asin(d) + 0.6 * d * 1.2, s = l ? Math.sin(t) / l : 0; spots.push(j * W + i, a * s * size, b * s * size, Math.cos(t) * size); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x, a = x + 0.5 - cx, b = y + 0.5 - cy, l = Math.hypot(a, b), g = (l - r) / unit;
      if (g <= 0) { disc.push(o); rim.push(2.7 * clamp(1 + g / 0.3) ** 1.6 + 0.75 * clamp(1 + g / 1.4)); } else if (g < far) { const s = Math.atan2(-a, b) * size, n = Math.round(s * unit / 5); if (!glow.has(n)) glow.set(n, glow.size); out.push(o, s, g, a / l * size, b / l * size, glow.get(n)); }      // counted from the lowest point, so that a border is even on both sides there
    }
    const S = Float64Array.from(spots), D = Int32Array.from(disc), M = Float32Array.from(rim), O = Float64Array.from(out), grain = (o, a, b) => B[((o / w | 0) + a & 127) * 128 + (o % w + b & 127)] - 0.5;
    const g1 = new Float32Array(w * h).map((_, o) => grain(o, 0, 0)), g2 = new Float32Array(w * h).map((_, o) => grain(o, 31, 53) + 0.5);
    const swell = new Float32Array(glow.size), high = Math.min(1.9, top * 1.45), turns = [...glow.keys()].map(n => n * 5 / unit / size);
    const rows = (list, per, high) => (row) => { let a = 0, b = list.length / per; while (a < b) { const m = a + b >> 1; if (list[m * per] < row * high) a = m + 1; else b = m; } return a * per; }, fromS = rows(S, 4, W), fromD = rows(D, 1, w), fromO = rows(O, 6, w);      // where a row begins in these lists
    const thin = Float64Array.from({ length: O.length / 6 }, (_, i) => (1 - O[i * 6 + 2] / far) ** 2.6);
    // covered: so many rows at the top stay as they were, because nobody sees them
    function draw(time = 0, covered = 0) {
      px.fill(0, covered * w); moment = moment + 1 | 0; now = []; const turn = time * 0.07 / size, c = Math.cos(turn), n = Math.sin(turn);
      for (let i = fromS((covered + 0.5) / G | 0); i < S.length; i += 4) { const x = S[i + 1], z = S[i + 3]; field[S[i]] = skin(x * c - z * n + q, S[i + 2] + q, x * n + z * c + q, time); }
      for (let i = fromD(covered); i < D.length; i++) {
        const o = D[i], x = (o % w + 0.5) / G, y = ((o / w | 0) + 0.5) / G, a = x | 0, b = y | 0, u = x - a, v = y - b, p = b * W + a, f = (field[p] * (1 - u) + field[p + 1] * u) * (1 - v) + (field[p + W] * (1 - u) + field[p + W + 1] * u) * v, e = Math.max(0, f) + M[i] + g1[o] * 0.42; px[o] = ink[e < 1 ? 0 : e < 2 ? 1 : e < 3 ? 2 : 3];
      }
      Q = q; turns.forEach((a, i) => { swell[i] = 0.62 * (1 + 0.6 * noise(-Math.sin(a) * size * 0.7 + q, Math.cos(a) * size * 0.7 + q, time * 0.15)); });
      for (let i = fromO(covered); i < O.length; i += 6) {
        const o = O[i], g = O[i + 2], X = O[i + 3], Y = O[i + 4], v = g < high ? edge(O[i + 1], g, all, X, Y, time, top) + g1[o] * 0.35 : 0;
        if (v > 0.18) px[o] = ink[v > 1.9 ? 6 : v > 0.95 ? 5 : 4];
        else if (thin[i / 6] * swell[O[i + 5]] > g2[o]) px[o] = ink[4];
      }
      ctx.putImageData(im, 0, 0);
    }
    return { canvas, draw, spec };
  }
  return { random, view, SURFACES, BORDERS, HUES, REACH };
})();
