// Star: a star in the look of the planets (flat zones of plain colour, noise grain only where colours meet), white enough to print black text on it. Needs planet.js.
//   random(seed):                 a description: { seed, surface, border, reach, hue }
//   view(spec, w, h, x, y, r):    → { canvas, draw(seconds) }: a picture of w × h with the star's centre at x, y. The centre may lie outside, to show only an edge
//   SURFACES, BORDERS, HUES, REACH: what there is to choose from, key → name. hue can also be any '#rrggbb'
// Everything is measured in units: a quarter of the radius on a small star, never more than 44 pixels, so a huge star gets more pattern and not a larger one (view takes another limit as its last value).
'use strict';
const Star = (() => {
  const { rng, noise, fbm, blueNoise, colour } = Planet.tools, TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const chance = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); };
  const places = new Map(), place = (i, j, k) => { const key = (i & 1023) * 1048576 + (j & 1023) * 1024 + (k & 1023); let v = places.get(key); if (!v) { if (places.size > 60000) places.clear(); const n = i * 17.3 + k * 5.9; places.set(key, v = [chance(n, j), chance(j + 9.1, n), chance(n + 3.7, j + 1.3)]); } return v; };

  // ---- the surface: how deep the tint is at a point of the ball, 0 (white) to 3. x, y, z in units, t in seconds
  const near = [0, 0, 0, 0, 0];      // of the last call of cells: distance to the nearest point and to the second, and which cell it is
  function cells(x, y, z, t) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let a = 9, b = 9;
    for (let c = k - 1; c <= k + 1; c++) for (let q = j - 1; q <= j + 1; q++) for (let p = i - 1; p <= i + 1; p++) {
      const [u, v, w] = place(p, q, c), X = p + 0.5 + 0.36 * Math.sin(t * 0.3 + u * TAU) - x, Y = q + 0.5 + 0.36 * Math.sin(t * 0.26 + v * TAU) - y, Z = c + 0.5 + 0.36 * Math.sin(t * 0.22 + w * TAU) - z, d = Math.sqrt(X * X + Y * Y + Z * Z);
      if (d < a) { b = a; a = d; near[2] = u; near[3] = v; near[4] = w; } else if (d < b) b = d;
    }
    near[0] = a; near[1] = b;
  }
  const SURFACES = { quiet: 'Quiet', grains: 'Grains', threads: 'Threads', spots: 'Spots', contours: 'Contours', marble: 'Marble' };
  const SURFACE = {
    quiet: (x, y, z, t) => 0.7 + 2.6 * fbm(x * 0.55, y * 0.55, z * 0.55 + t * 0.03, 3),
    grains(x, y, z, t) { cells(x * 1.5, y * 1.5, z * 1.5, t); const gap = near[1] - near[0]; return gap < 0.3 ? 2.6 - gap * 7 : near[2] > 0.62 ? 1.3 : 0.4; },
    threads(x, y, z, t) { const a = noise(x * 0.5, y * 0.5, z * 0.5 + t * 0.03), b = noise(x * 0.5 + 20, y * 0.5, z * 0.5 - t * 0.03), v = noise(x * 0.8 + a * 2.2, y * 0.8 + b * 2.2, z * 0.8 + t * 0.02), u = noise(x * 1.9 + b * 3, y * 1.9 + a * 3, z * 1.9); return Math.max(2.9 - Math.abs(v) * 17, 2.1 - Math.abs(u) * 9, 0.7 + a); },
    spots(x, y, z, t) {      // pairs of dark hearts with a frayed ring around them, far apart
      cells(x * 0.42, y * 0.42, z * 0.42, t * 0.25); const rough = noise(x * 2.6, y * 2.6, z * 2.6 + t * 0.05), size = near[2] > 0.3 ? 0.1 + 0.17 * near[3] : 0, d = near[0] + 0.05 * rough + 0.03 * noise(x * 5, y * 5, z * 5);
      return size && d < size * 1.7 ? d < size * 0.62 ? 3.3 : d < size ? 2.4 : 1.4 : 0.55 + 0.9 * noise(x * 0.8, y * 0.8, z * 0.8 + t * 0.03);
    },
    contours(x, y, z, t) { const v = fbm(x * 0.3, y * 0.3, z * 0.3 + t * 0.012, 2) * 6, f = Math.abs(v - Math.round(v)); return f < 0.16 ? 2.5 - f * 3 : (Math.round(v) & 1) ? 0.6 : 1.2; },
    marble(x, y, z, t) { const a = fbm(x * 0.45, y * 0.45, z * 0.45 + t * 0.025, 2), b = fbm(x * 0.45 + 31, y * 0.45, z * 0.45 - t * 0.025, 2); return 0.9 + 3 * noise(x * 0.4 + a * 3.4, y * 0.75 + b * 3.4, z * 0.4 + a * 2); },
  };

  // ---- the border: how bright it is outside the edge, 0 (nothing) to 3 (white). s: along the edge, h: above it, both in units; all: how long the edge is; X, Y: s once more as a point on a circle, for noise that closes
  const BORDERS = { none: 'Only glow', flames: 'Flames', loops: 'Loops', streamers: 'Streamers', jets: 'Jets', plumes: 'Plumes', bubbles: 'Bubbles', clumps: 'Clumps', falling: 'Falling gas', rings: 'Rings' };
  const slot = (s, all, wide) => { const n = Math.max(3, Math.round(all / wide)), w = all / n, i = Math.round(s / w); return [(i % n + n) % n, s - i * w, w]; };      // which of the equal parts of the edge, how far from its middle, how wide
  let Q = 0;      // where this star lies in the noise
  const flame = (X, Y, h, t, top) => { const lean = h * 1.1 * noise(X * 0.5 + 40 + Q, Y * 0.5, t * 0.1) / Math.hypot(X, Y), x = X - Y * lean + Q, y = Y + X * lean; return 1.35 + 1.9 * noise(x * 0.85, y * 0.85, t * 0.12) + 1.5 * noise(x * 2.1, y * 2.1, h * 1.3 - t * 0.35) - h / top * 2.9; };
  // things that come and go along the edge, about one for every `wide` units. see(d, u, c, id): d: distance along the edge from its middle, u: its age 0 to 1, c(k): its own chances. The brightest wins
  function events(s, all, wide, t, lasts, see) {
    const n = Math.max(3, Math.round(all / wide)), w = all / n, i = Math.round(s / w); let v = 0;
    for (let k = i - 1; k <= i + 1; k++) {
      const id = (k % n + n) % n, age = t / (lasts * (0.8 + 0.5 * chance(id + Q, 1))) + chance(id + Q, 2) * 5, life = Math.floor(age), c = q => chance(id + Q + life * 7.3, q);
      let d = s - (k + (c(3) - 0.5) * 0.8) * w; d -= Math.round(d / all) * all; v = Math.max(v, see(d, age - life, c, id));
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
      let v = flame(X, Y, h, t, top * 0.42); const [i, , w] = slot(s, all, 1.7), n = Math.round(all / w);
      for (let k = i - 1; k <= i + 1; k++) {
        const id = (k + n) % n, age = t / (16 + 9 * chance(id, 1)) + chance(id, 2), life = Math.floor(age), u = age - life; if (chance(id + life * 7, 3) < 0.12) continue;
        const wide = 0.32 + 0.42 * chance(id + life * 7, 4), high = top * (0.55 + 0.6 * chance(id + life * 7, 5)) * step(0, 0.35, u), mid = k * w + (chance(id + life * 7, 6) - 0.5) * 0.6; let d = s - mid; d -= Math.round(d / all) * all;
        const e = Math.hypot(d / wide, h / Math.max(0.05, high)), thick = 0.21 * (1 - step(0.6, 1, u)), rag = 0.16 * noise(X * 1.1 + Q, Y * 1.1, h * 1.1 - t * 0.2) + 0.03 * noise(X * 5 + Q, Y * 5, h * 5 - t); v = Math.max(v, (thick - Math.abs(e - 1 + rag)) * 15);
      } return v;
    },
    streamers(s, h, all, X, Y, t, top) {      // the corona at an eclipse: broad feet whose threads draw together into long thin tails
      const lean = h * h * 0.3 * slow(X, Y, 0.35, t * 0.03, 9) + 0.08 * h * noise(X * 1.2 + Q, Y * 1.2, h * 1.5 - t * 0.12);
      return Math.max(flame(X, Y, h, t, top * 0.3), events(s - lean, all, 1.25, t, 70, (d, u, c, id) => {
        const long = top * (0.75 + 0.7 * c(4)) * (0.6 + 0.4 * fades(u)), f = h / long; if (f > 1) return 0;
        const half = (0.5 + 0.55 * c(5)) * (0.86 * (1 - step(-0.15, 0.62, f)) + 0.15 * (1 - 0.7 * f)), q = (d + (c(6) - 0.5) * 0.5 * h) / half; if (Math.abs(q) > 1) return 0;
        const line = Math.abs(noise(q * 3.1 + id * 9.3, h * 0.5 - t * 0.05, c(8) * 50 + Q)), wisp = noise(q * 2 + id * 5, h * 2.4 - t * 0.3, c(9) * 50); return (0.27 - line) * 11 * (1 - 0.3 * f) + wisp * 1.3 + 1.5 * step(0.3, 0.7, f) * (1 - f) - 0.6 * q * q;
      }));
    },
    jets(s, h, all, X, Y, t, top) {      // a few narrow columns shot out of the surface: they bend over, widen and come apart at the top
      const rag = noise(X * 1.8 + Q, Y * 1.8, h * 1.8 - t * 0.4), fine = noise(X * 4.6 + Q, Y * 4.6, h * 3.4 - t * 0.8);
      return Math.max(flame(X, Y, h, t, top * 0.42), events(s, all, 1.35, t, 24, (d, u, c) => {
        const high = top * (0.45 + 0.95 * c(4) ** 1.3) * step(0, 0.4, u), f = h / Math.max(0.05, high); if (f > 1.6) return 0;
        const bend = (c(5) - 0.5) * 1.7 * h * h / top, half = 0.09 + 0.08 * c(6) + 0.34 * f * f + 0.28 * Math.exp(-h * 5), thread = noise((d - bend) / half * 1.7 + c(8) * 40, h * 1.6 - t * 0.5, c(9) * 40); return (1 - Math.abs(d - bend + rag * 0.12 * f) / half) * 2.1 + thread * 3.6 * Math.min(1, 0.3 + f) + (rag + fine * 1.8) * f + 0.5 - 1.7 * f * f * f - 3 * step(0.7, 1, u) * (0.4 + f);
      }));
    },
    plumes(s, h, all, X, Y, t, top) {      // long hair-thin lines in loose bundles, each line of another length, with calmer places in between
      const [x, y] = from(X, Y, h / Math.max(0.9, top) * slow(X, Y, 0.45, t * 0.03, 5)), here = 0.72 + 0.9 * noise(x * 0.6 + 30, y * 0.6, t * 0.04), high = top * clamp(here + 1.1 * noise(x * 3.3, y * 3.3, t * 0.07), 0.15, 1.5), f = h / high; if (f > 1) return 0;
      const a = Math.abs(noise(x * 3.6 + 60, y * 3.6, h * 0.14 + t * 0.03)), b = Math.abs(noise(x * 2.7 + 90, y * 2.7, h * 0.2 - t * 0.03)), wisp = noise(x * 3, y * 3, h * 2.2 - t * 0.35);
      return Math.max(flame(X, Y, h, t, top * 0.3), (0.17 * (1 - 0.6 * f) - Math.min(a, b)) * 17 * (1 - 0.35 * f) + 0.8 * wisp + 4 * f * noise(x * 8, y * 8, h * 0.4) - 3.5 * step(0.55, 1, f));
    },
    bubbles(s, h, all, X, Y, t, top) {      // bubbles of gas that lift off, swell and thin out: a bright torn front with a faint, smoky inside
      const rag = noise(X * 1.3 + Q, Y * 1.3, h * 1.3 - t * 0.12), fine = noise(X * 3.6 + Q, Y * 3.6, h * 3.6 - t * 0.3);
      return Math.max(flame(X, Y, h, t, top * 0.4), events(s, all, 1.5, t, 40, (d, u, c) => {
        const grow = step(-0.3, 0.75, u), wide = (0.35 + 0.6 * c(4)) * (0.4 + 0.65 * grow), high = top * (0.5 + 0.8 * c(5)) * grow, up = high * 0.4, e = Math.hypot((d - (c(6) - 0.5) * 0.7 * h) / wide, (h - up) / (high - up)) + rag * 0.3 + fine * 0.1, old = step(0.65, 1, u);
        if (e > 1.2) return 0; const lit = 0.45 + 0.65 * clamp(h / high), front = (0.17 - 0.09 * old - Math.abs(e - 0.9)) * 19 * lit + fine * 2.2, inside = e < 0.9 ? 0.45 + 1.9 * fine + 1.5 * rag : 0; return Math.max(front, inside) - old * 2.6;
      }));
    },
    clumps(s, h, all, X, Y, t, top) {      // clots of gas thrown off the surface: big and close together below, small and rare above
      const [x, y] = from(X, Y, h / Math.max(0.9, top) * slow(X, Y, 0.5, t * 0.04, 5)), wild = slow(X, Y, 0.55, t * 0.05, 33), f = h / Math.min(1.25, top * (1 + 0.8 * wild));
      return Math.max(flame(X, Y, h, t, top * 0.45), f < 0 ? 0 : 4.2 * noise(x * 3.2, y * 3.2, h * 1.9 - t * 0.32) + 3.2 * noise(x * 6.4, y * 6.4, h * 4 - t * 0.6) + 0.15 - f * f * 1.6 - 6 * step(1, 1.45, f));
    },
    falling(s, h, all, X, Y, t, top) {      // gas cools high up and falls back along arches that can't be seen, only the drops show where they are
      const rag = noise(X * 0.8 + Q, Y * 0.8, h * 0.8 - t * 0.05);
      return Math.max(flame(X, Y, h, t, top * 0.35), events(s, all, 1.7, t, 60, (d, u, c, id) => {
        const wide = 0.55 + 0.6 * c(4), high = Math.min(wide * 1.8, top * (0.75 + 0.6 * c(5))), a = (d - (c(6) - 0.5) * 0.8 * h) / wide, b = h / high, e = Math.hypot(a, b) + rag * 0.14, n = 3, k = Math.round(e * n); if (k < 1 || k > n) return 0;
        const way = Math.atan2(Math.abs(a), b) * e, side = a < 0 ? 0 : 50, drop = noise(way * 4.4 - t * (0.18 + 0.12 * c(k + 10)), k * 9.7 + side + id * 5.1, Q + c(9) * 40); return (Math.min(0.3, drop * 0.9 + 0.06) - Math.abs(e * n - k)) * 13 * fades(u);
      }));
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
    function draw(time = 0) {
      px.fill(0); const turn = time * 0.07 / size, c = Math.cos(turn), n = Math.sin(turn);
      for (let i = 0; i < S.length; i += 4) { const x = S[i + 1], z = S[i + 3]; field[S[i]] = skin(x * c - z * n + q, S[i + 2] + q, x * n + z * c + q, time); }
      for (let i = 0; i < D.length; i++) {
        const o = D[i], x = (o % w + 0.5) / G, y = ((o / w | 0) + 0.5) / G, a = x | 0, b = y | 0, u = x - a, v = y - b, p = b * W + a, f = (field[p] * (1 - u) + field[p + 1] * u) * (1 - v) + (field[p + W] * (1 - u) + field[p + W + 1] * u) * v, e = Math.max(0, f) + M[i] + g1[o] * 0.42; px[o] = ink[e < 1 ? 0 : e < 2 ? 1 : e < 3 ? 2 : 3];
      }
      Q = q; turns.forEach((a, i) => { swell[i] = 0.62 * (1 + 0.6 * noise(-Math.sin(a) * size * 0.7 + q, Math.cos(a) * size * 0.7 + q, time * 0.15)); });
      for (let i = 0; i < O.length; i += 6) {
        const o = O[i], g = O[i + 2], X = O[i + 3], Y = O[i + 4], v = g < high ? edge(O[i + 1], g, all, X, Y, time, top) + g1[o] * 0.35 : 0;
        if (v > 0.18) px[o] = ink[v > 1.9 ? 6 : v > 0.95 ? 5 : 4];
        else if ((1 - g / far) ** 2.6 * swell[O[i + 5]] > g2[o]) px[o] = ink[4];
      }
      ctx.putImageData(im, 0, 0);
    }
    return { canvas, draw, spec };
  }
  return { random, view, SURFACES, BORDERS, HUES, REACH };
})();
