// Star: a star in the look of the planets (flat zones of plain colour, noise grain only where colours meet), white enough to print black text on it. Needs planet.js.
//   random(seed):                 a description: { seed, surface, border, reach, hue }
//   view(spec, w, h, x, y, r):    → { canvas, draw(seconds) }: a picture of w × h with the star's centre at x, y. The centre may lie outside, to show only an edge
//   SURFACES, BORDERS, HUES, REACH: what there is to choose from, key → name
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
  const BORDERS = { none: 'Only glow', flames: 'Flames', loops: 'Loops', sun: 'Classic sun', lines: 'Fine rays', petals: 'Petals', beads: 'Beads', rings: 'Rings' };
  const slot = (s, all, wide, even) => { let n = Math.max(3, Math.round(all / wide)); if (even && n & 1) n++; const w = all / n, i = Math.round(s / w); return [(i % n + n) % n, s - i * w, w]; };      // which of the equal parts of the edge, how far from its middle, how wide
  let Q = 0;      // where this star lies in the noise
  const flame = (X, Y, h, t, top) => { const lean = h * 1.1 * noise(X * 0.5 + 40 + Q, Y * 0.5, t * 0.1) / Math.hypot(X, Y), x = X - Y * lean + Q, y = Y + X * lean; return 1.35 + 1.9 * noise(x * 0.85, y * 0.85, t * 0.12) + 1.5 * noise(x * 2.1, y * 2.1, h * 1.3 - t * 0.35) - h / top * 2.9; };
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
    sun(s, h, all, X, Y, t, top) {      // straight and wavy rays in turn, as on old maps and cards
      const [i, d, w] = slot(s, all, 0.62, true), wavy = i & 1, long = top * (wavy ? 0.98 : 1.25) * (1 + 0.05 * Math.sin(t * 0.7 + i * 2.4)), g = h - 0.12; if (g < 0 || g > long) return 0;
      const half = w * (wavy ? 0.3 : 0.42) * (1 - g / long) ** (wavy ? 0.7 : 1), mid = wavy ? w * 0.26 * Math.sin(g / top * 7.5 - t * 0.9) * Math.min(1, g * 3) : 0; return (half - Math.abs(d - mid)) / w * 16 + 0.15;
    },
    lines(s, h, all, X, Y, t, top) { const [i, d, w] = slot(s, all, 0.17), wave = 0.5 + 0.5 * noise(X * 0.8 + Q, Y * 0.8, t * 0.12), long = top * (i % 4 === 0 ? 1.35 : i % 2 === 0 ? 0.85 : 0.5) * (0.65 + 0.7 * wave), g = h - 0.1; return g < 0 || g > long ? 0 : (0.24 * (1 - 0.6 * g / long) - Math.abs(d) / w) * 16; },
    petals(s, h, all, X, Y, t, top) {      // two rows of scales, each with lines that follow its shape
      const row = (back, high) => { const [i, d, w] = slot(s + (back ? all / Math.round(all / 0.95) / 2 : 0), all, 0.95), e = 1 - Math.hypot(d / (w * 0.5), Math.max(0, h) / (high * (1 + 0.06 * Math.sin(t * 0.6 + i * 1.7 + back)))); return e < 0 ? 0 : e < 0.13 ? 2.3 : e < 0.26 ? 0.5 : e < 0.39 ? 3 : e < 0.5 ? 0.5 : 1.6; };
      return row(0, top * 0.72) || row(1, top * 1.15);
    },
    beads(s, h, all, X, Y, t, top) {
      const gap = top * 0.25, k = Math.max(0, Math.floor((h - 0.06) / gap)); if (k > 4 || h < 0.06) return 0; const n = Math.round(all / 0.36), w = all / n, [i, d] = slot(s + (k & 1) * w / 2, all, 0.36), swell = 1 + 0.35 * noise(X * 0.9 + Q, Y * 0.9, t * 0.25 - k * 0.4), size = 0.125 * (1 - k * 0.17) * swell * Math.min(1, top / 0.8); return (size - Math.hypot(d, h - 0.06 - (k + 0.5) * gap)) * 40;
    },
    rings(s, h, all, X, Y, t, top) { const gap = top * 0.2, k = Math.floor(h / gap); if (k > 5) return 0; const bend = 0.32 * noise(X * 0.9 + Q, Y * 0.9, t * 0.12 + k * 0.25) * Math.min(1, h / gap), f = h / gap + bend, n = Math.round(f), thin = 0.3 - n * 0.04; return n < 1 || n > 5 ? 0 : (thin - Math.abs(f - n)) * 13; },
  };

  const HUES = { white: 'White', yellow: 'Yellow', orange: 'Orange', red: 'Red', blue: 'Blue' }, TINT = { white: [285, 0.028], yellow: [92, 0.15], orange: [62, 0.15], red: [27, 0.17], blue: [245, 0.13] }, REACH = { short: 'Short', medium: 'Medium', long: 'Long' }, TOP = { short: 0.55, medium: 0.9, long: 1.35 };
  // the four tints of the surface, then the border from its dark outline to its heart
  const inks = hue => { const [h, c] = TINT[hue], d = { yellow: 16, orange: 14, red: 8 }[hue] || -6;      // dark yellow would be olive, so it leans to orange
     return Uint32Array.from([[0.995, 0.004, h], [0.972, c * 0.16, h], [0.93, c * 0.4, h], [0.83, c * 0.85, h - d], [0.6, c, h - d], [hue === 'yellow' ? 0.84 : 0.77, c, h], [0.94, c * 0.35, h]].map(v => colour(...v))); };
  function random(seed) { const R = rng(seed), pick = a => { const k = Object.keys(a); return k[R() * k.length | 0]; }; return { seed, surface: pick(SURFACES), border: pick(BORDERS), reach: pick(REACH), hue: pick(HUES) }; }

  function view(spec, w, h, cx, cy, r, most = 44) {
    const canvas = document.createElement('canvas'); canvas.width = w; canvas.height = h; const ctx = canvas.getContext('2d'), im = ctx.createImageData(w, h), px = new Uint32Array(im.data.buffer), B = blueNoise(), ink = inks(spec.hue), unit = Math.min(most, r / 4), size = r / unit, all = TAU * size, top = TOP[spec.reach], q = spec.seed % 977 * 0.37 + 11, skin = SURFACE[spec.surface], edge = BORDER[spec.border];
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
