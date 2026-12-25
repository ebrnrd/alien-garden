// Planet: a planet made only by algorithms, drawn in hard pixels of 1 px.
//   random(seed):                a description: { seed, a, b, mix, flip, size, colours, air, ring, moons, clouds, caps, roll, tip, light }
//   surface(spec, W):            the texture wrapped around the ball, W x W/2 → { g, h }. g: which of the two materials (below 0 the first, above 0 the second), h: height
//   view(spec, size, options):   → { canvas, draw(angle) };  options: { dither, inks }
//   TEXTURES, DITHERS, INKS:     what there is to choose from, key → name
// A texture is a smooth field, cut into two materials only when it is drawn, so its edges stay crisp at every size.
'use strict';
const Planet = (() => {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = s => { s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // ---- noise in space, so that it closes around the ball without a seam
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let u = x - i, v = y - j, w = z - k; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); w = w * w * (3 - 2 * w);
    const e = (b, c) => { const p = hash(i, j + b, k + c); return p + (hash(i + 1, j + b, k + c) - p) * u; }, a = e(0, 0), c = e(0, 1), p = a + (e(1, 0) - a) * v, q = c + (e(1, 1) - c) * v; return (p + (q - p) * w) * 2 - 1;
  }
  const fbm = (x, y, z, n) => { let s = 0, a = 1, all = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); all += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / all; };
  // calls f(x, y, z, index) for every point of the map
  function each(W, f) { const H = W / 2; for (let j = 0; j < H; j++) { const la = (j + 0.5) / H * Math.PI, y = -Math.cos(la), r = Math.sin(la); for (let i = 0; i < W; i++) { const lo = i / W * TAU; f(r * Math.cos(lo), y, r * Math.sin(lo), j * W + i); } } }
  const direction = R => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };

  // ---- blur on the ball: wider towards the poles, and over them to the other side
  function blur(src, W, rad, stretch) {
    const H = W / 2; let a = src; const sum = new Float64Array(W + 1), acc = new Float64Array(W), R = Math.max(1, Math.round(rad));
    for (let pass = 0; pass < 2; pass++) {
      const h = new Float32Array(W * H), v = new Float32Array(W * H);
      for (let j = 0; j < H; j++) { const o = j * W, r = Math.min(W / 2 - 1, rad * stretch / Math.sin((j + 0.5) / H * Math.PI)) + 0.5; for (let i = 0; i < W; i++) sum[i + 1] = sum[i] + a[o + i]; const all = sum[W];
        const at = x => { const n = Math.floor(x / W); x -= n * W; const k = x | 0; return n * all + sum[k] + (k < W ? (sum[k + 1] - sum[k]) * (x - k) : 0); }; for (let i = 0; i < W; i++) h[o + i] = (at(i + 0.5 + r) - at(i + 0.5 - r)) / (2 * r); }
      const add = (j, s) => { let turn = 0; if (j < 0) { j = -j - 1; turn = W / 2; } else if (j >= H) { j = 2 * H - 1 - j; turn = W / 2; } const o = j * W; for (let i = 0; i < W; i++) acc[i] += s * h[o + (i + turn) % W]; };
      acc.fill(0); for (let j = -R; j <= R; j++) add(j, 1); for (let j = 0; j < H; j++) { const o = j * W; for (let i = 0; i < W; i++) v[o + i] = acc[i] / (2 * R + 1); add(j + R + 1, 1); add(j - R, -1); } a = v;
    } return a;
  }
  // Turing's pattern: what is near strengthens, what is further away weakens. Even: a maze; pushed to one side: spots or a net
  function turing(W, R, s, { stretch = 1, push = 0, vary = 0.25, scale = 1 }) {
    const q = R() * 90, r = W / 512 * 2.7 * s * scale, all = W * W / 2, lean = new Float32Array(all); let u = new Float32Array(all); each(W, (x, y, z, o) => { u[o] = noise(x * 21 + q, y * 21, z * 21) ; lean[o] = push + vary * fbm(x * 1.6 + q, y * 1.6 + 5, z * 1.6, 2); });
    for (let n = 0; n < 16; n++) { const a = blur(u, W, r, stretch), b = blur(u, W, r * 1.9, stretch); for (let o = 0; o < all; o++) u[o] = Math.tanh((a[o] - b[o]) * 9 + lean[o]); }
    u = blur(u, W, Math.max(0.6, W / 512 * 0.7), 1); for (let o = 0; o < all; o++) u[o] *= 2.6; return { g: u };
  }
  const points = (R, n) => Array.from({ length: n }, () => direction(R));
  const make = (W, f, high) => { const g = new Float32Array(W * W / 2), h = high ? new Float32Array(W * W / 2) : null; each(W, (x, y, z, o) => { const v = f(x, y, z); if (h) { g[o] = v[0]; h[o] = v[1]; } else g[o] = v; }); return h ? { g, h } : { g }; };

  const TEXTURES = { maze: 'Maze', spots: 'Spots', net: 'Net', stripes: 'Torn stripes', storms: 'Storms', plates: 'Cracked plates', craters: 'Craters', rings: 'Agate', veins: 'Rivers', land: 'Continents', dunes: 'Dunes', scales: 'Scales' };
  const DRAW = {
    maze: (W, R, s) => turing(W, R, s, {}), spots: (W, R, s) => turing(W, R, s, { push: -1.5, vary: 0.5 }), net: (W, R, s) => turing(W, R, s, { push: 1.5, vary: 0.5 }), stripes: (W, R, s) => turing(W, R, s, { stretch: 3.2, scale: 0.9 }),
    // bands of gas, carried along by whirlwinds: every point is followed back to where its gas came from
    storms(W, R, s) {
      const n = 9 + R() * 8 | 0, eyes = points(R, n).map(c => { c[1] *= 0.75; const l = Math.hypot(...c); const w = 0.012 + 0.07 * R() ** 2; return [c[0] / l, c[1] / l, c[2] / l, (R() < 0.5 ? -1 : 1) * (0.1 + 0.12 * R()), 1 / w]; }), w = W / 2, from = [0, 1, 2].map(() => new Float32Array(w * w / 2)), jets = 5 + R() * 5, q = R() * 90, bands = (5 + R() * 6) / s;
      each(w, (x, y, z, o) => { for (let t = 0; t < 26; t++) { const j = 0.03 * Math.sin(y * jets + q); let vx = z * j, vy = 0, vz = -x * j; for (const [a, b, c, k, d] of eyes) { const e = (a * x + b * y + c * z - 1) * d; if (e < -7) continue; const p = k * Math.exp(e); vx += p * (b * z - c * y); vy += p * (c * x - a * z); vz += p * (a * y - b * x); } x -= vx; y -= vy; z -= vz; const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; } from[0][o] = x; from[1][o] = y; from[2][o] = z; });
      const h = w / 2, at = (f, i, j) => { const a = i >> 1, b = i & 1 ? (a + 1) % w : a, v = clamp((j - 0.5) / 2, 0, h - 1), c = v | 0, d = Math.min(h - 1, c + 1), t = v - c, k = i & 1 ? 0.5 : 0; return mix(mix(f[c * w + a], f[c * w + b], k), mix(f[d * w + a], f[d * w + b], k), t); }, g = new Float32Array(W * W / 2);
      for (let j = 0; j < W / 2; j++) for (let i = 0; i < W; i++) { const x = at(from[0], i, j), y = at(from[1], i, j), z = at(from[2], i, j); g[j * W + i] = 1.5 * Math.sin(y * bands * 2.2 + q + 1.5 * fbm(x * 1.5 + q, y * 4, z * 1.5, 2)) + 2.6 * fbm(x * 2.2 + q, y * 17 / s, z * 2.2, 4); } return { g };
    },
    plates(W, R, s) {
      const c = points(R, Math.round(70 / (s * s))).map(p => [...p, R()]), q = R() * 90;
      return make(W, (x, y, z) => { const k = 0.09, X = x + k * fbm(x * 4 + q, y * 4, z * 4, 3), Y = y + k * fbm(x * 4, y * 4 + q + 30, z * 4, 3), Z = z + k * fbm(x * 4, y * 4, z * 4 + q + 60, 3); let a = 9, b = 9, id = 0; for (const p of c) { const d = (X - p[0]) ** 2 + (Y - p[1]) ** 2 + (Z - p[2]) ** 2; if (d < a) { b = a; a = d; id = p[3]; } else if (d < b) b = d; } const e = Math.sqrt(b) - Math.sqrt(a); return [clamp(1.6 - e * 38 / s, -1.5, 1.5) + (id > 0.86 ? 2 : 0), step(0, 0.12, e) * 0.9 + id * 1.1 - 1]; }, true);
    },
    craters(W, R, s) {
      const all = Array.from({ length: 170 }, () => { const r = Math.min(0.42, 0.028 * s / Math.pow(R(), 0.62)); return [...direction(R), r, Math.cos(r * 1.7)]; }).sort((a, b) => b[3] - a[3]), q = R() * 90;
      return make(W, (x, y, z) => { let h = 0.35 * fbm(x * 5 + q, y * 5, z * 5, 4), bright = 0; const bend = 1 + 0.12 * noise(x * 9 + q, y * 9, z * 9); for (const [a, b, c, r, far] of all) { const d = a * x + b * y + c * z; if (d < far) continue; const t = Math.acos(Math.min(1, d)) / r * bend, deep = Math.min(1.1, 0.45 + r * 3); if (t < 1) h = mix(h, -deep + 1.5 * deep * t ** 5, step(1.02, 0.86, t)); else h += 0.5 * deep * (1 - step(1, 1.6, t)); if (r > 0.13 && t < 0.86) bright = Math.max(bright, step(0.86, 0.8, t)); } return [2.6 * fbm(x * 1.7 + q, y * 1.7 + 9, z * 1.7, 4) * 1.8 - 0.8 + bright * 2, h]; }, true);
    },
    rings(W, R, s) { const q = R() * 90, k = 13 / s; return make(W, (x, y, z) => { const a = fbm(x * 1.3 + q, y * 1.3, z * 1.3, 2), b = fbm(x * 1.5 + a * 1.2, y * 1.5 + q, z * 1.5, 4); return 1.9 * Math.sin(b * k * 2.4) + 0.7 * Math.sin(b * k * 7.1); }); },
    veins(W, R, s) { const q = R() * 90, k = 1.9 / s; return make(W, (x, y, z) => { const wx = 0.45 * fbm(x * 2.5 + q, y * 2.5, z * 2.5, 3), wy = 0.45 * fbm(x * 2.5, y * 2.5 + q + 20, z * 2.5, 3); let best = 9, f = k, wide = 0.085; for (let i = 0; i < 4; i++) { best = Math.min(best, Math.abs(noise((x + wx) * f + q + i * 9, (y + wy) * f, (z + wx) * f)) / wide); f *= 1.95; wide *= 0.8; } return [clamp((1 - best) * 1.6, -1.5, 1.5), clamp(best * 0.35, 0, 1)]; }, true); },
    land(W, R, s) { const q = R() * 90, k = 1.5 / s; return make(W, (x, y, z) => { const w = 0.5 * fbm(x * 2 + q, y * 2, z * 2, 2), v = fbm(x * k + w + q, y * k + w, z * k + 4, 6); return [clamp((v - 0.02) * 26, -2, 2), v > 0.02 ? (v - 0.02) * 3.2 + 0.5 * fbm(x * 7, y * 7 + q, z * 7, 4) : 0]; }, true); },
    dunes(W, R, s) { const q = R() * 90, d = direction(R), k = 34 / s; return make(W, (x, y, z) => { const w = fbm(x * 1.4 + q, y * 1.4, z * 1.4, 3), p = (x * d[0] + y * d[1] + z * d[2] + w * 0.75) * k + 1.6 * noise(x * 7, y * 7 + q, z * 7), t = p / TAU - Math.floor(p / TAU), saw = t < 0.72 ? t / 0.72 : (1 - t) / 0.28; return [(saw - 0.62 + 0.5 * w) * 3, saw * 1.3 - 0.6]; }, true); },
    // points laid out like the seeds of a sunflower, from pole to pole
    scales(W, R, s) { const n = Math.round(620 / (s * s)), golden = Math.PI * (3 - Math.sqrt(5)), c = Array.from({ length: n }, (_, i) => { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * golden; return [r * Math.cos(a), y, r * Math.sin(a)]; }), q = R() * 90, gap = 3.6 / Math.sqrt(n);
      return make(W, (x, y, z) => { const mid = (1 - y) / 2 * n, reach = Math.ceil(n * gap * 0.55); let a = 9; for (let i = Math.max(0, mid - reach | 0), e = Math.min(n - 1, mid + reach); i <= e; i++) { const p = c[i], d = (x - p[0]) ** 2 + (y - p[1]) ** 2 + (z - p[2]) ** 2; if (d < a) a = d; } const d = Math.sqrt(a) / gap, big = 0.44 + 0.34 * fbm(x * 1.8 + q, y * 1.8, z * 1.8, 3); return [clamp((big - d) * 9, -1.5, 1.5), clamp(1 - d * 1.9)]; }, true); },
  };

  const kept = new Map();
  function surface(spec, W) {
    const key = [spec.seed, spec.a, spec.b, spec.mix, spec.flip, spec.size, spec.caps, spec.clouds, W].join(); if (kept.has(key)) return kept.get(key);
    const R = rng(spec.seed * 7 + 1), S = R() * 90, one = DRAW[spec.a](W, rng(spec.seed + 11), spec.size), two = spec.b ? DRAW[spec.b](W, rng(spec.seed + 23), spec.size) : null, g = one.g, h = one.h || Float32Array.from(g, v => clamp(v, -1, 1) * 0.6); if (two && !two.h) two.h = Float32Array.from(two.g, v => clamp(v, -1, 1) * 0.6);
    const cloud = spec.clouds ? new Float32Array(g.length) : null;
    each(W, (x, y, z, o) => {
      if (two || spec.mix < 1) { const m = step(-0.05, 0.05, fbm(x * 1.5 + S, y * 1.5, z * 1.5 + 8, 4) + (spec.mix - 0.5) * 0.9); g[o] = mix(two ? -two.g[o] : -1.4, g[o], m); h[o] = mix(two ? two.h[o] : 0, h[o], m); }
      if (spec.flip) g[o] = -g[o];
      if (spec.caps) { const m = step(0, 0.03, Math.abs(y) - 1 + spec.caps + 0.09 * fbm(x * 4, y * 4 + S, z * 4, 4)); g[o] = mix(g[o], 9, m); h[o] = mix(h[o], 0.4, m); }
      if (cloud) { const w = 0.8 * fbm(x * 1.6 + S, y * 1.6, z * 1.6 + 30, 2); cloud[o] = (fbm(x * 2.2 + w + S, y * 5 + w * 2, z * 2.2 + w, 5) - 0.34 + spec.clouds) * 7; }
    });
    const out = { g, h, cloud }; if (kept.size > 90) kept.delete(kept.keys().next().value); kept.set(key, out); return out;
  }

  // ---- colour: OKLCH, so that brightness is under control and two materials always differ in it, not only in hue
  function colour(L, C, H) {
    for (;; C *= 0.9) { const a = C * Math.cos(H * TAU / 360), b = C * Math.sin(H * TAU / 360), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (C < 0.002 || rgb.every(v => v > -0.002 && v < 1.002)) { const [r, g, e] = rgb.map(v => { v = clamp(v); return Math.round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }); return (255 << 24 | e << 16 | g << 8 | r) >>> 0; } }
  }
  function random(seed) {
    const R = rng(seed), pick = a => a[R() * a.length | 0], keys = Object.keys(TEXTURES), a = pick(keys), hue = R() * 360, far = pick([25, 45, 70, 120, 180, 180]) * (R() < 0.5 ? -1 : 1), vivid = pick([0.05, 0.09, 0.13, 0.17, 0.2]), ring = R() < 0.24;
    return { seed, a, b: R() < 0.3 ? pick(keys.filter(k => k !== a)) : null, mix: R() < 0.55 ? 1 : 0.45 + 0.35 * R(), flip: R() < 0.5, size: pick([0.75, 1, 1, 1.35, 1.8]), colours: { hue, far, vivid, second: vivid * (0.5 + R()), dark: 0.4 + 0.24 * R() },
      air: R() < 0.55 ? 0.04 + 0.2 * R() ** 2 : 0, ring: ring ? { from: 1.3 + 0.25 * R(), to: 1.75 + 0.55 * R() } : null, moons: R() < 0.35 ? 1 + (R() * 3 | 0) : 0, clouds: R() < 0.25 ? 0.12 + 0.3 * R() : 0, caps: R() < 0.25 ? 0.06 + 0.16 * R() : 0, roll: (R() - 0.5) * 1.3, tip: (R() < 0.5 ? -1 : 1) * (0.16 + 0.3 * R()), light: Math.PI * (1.02 + 0.36 * R()), front: 0.45 + 0.35 * R() };
  }
  const INKS = { five: 'Two materials', three: 'Three colours', two: 'Two colours', grey: 'Black and white' }, GROUND = 0xff000000;
  function palette(c, inks) {      // for each part three steps from night to day: the two materials, clouds, air
    const night = colour(0.15, c.vivid * 0.35, c.hue + c.far * 0.5), A = [night, colour(0.62, c.vivid, c.hue + 12), colour(0.88, c.vivid * 0.75, c.hue)], B = [night, colour(c.dark * 0.62, c.second * 0.8, c.hue + c.far - 12), colour(c.dark, c.second, c.hue + c.far)];
    if (inks === 'five') return { ramps: [A, B, [night, colour(0.68, 0.03, c.hue + c.far), colour(0.97, 0.015, c.hue)], [GROUND, colour(0.42, c.vivid * 0.8, c.hue + c.far), A[2]]], weight: [1, 1, 1, 1], steps: 2 };
    if (inks === 'three') return { ramps: [A, A, A, [GROUND, A[1], A[2]]], weight: [1, 0.42, 1.2, 1], steps: 2 };
    const w = inks === 'grey' ? [GROUND, 0xffffffff] : [night, A[2]]; return { ramps: [w, w, w, [GROUND, w[1]]], weight: [1, 0.24, 1.25, 0.8], steps: 1 };
  }

  // ---- dithers: a limit for every pixel; the colour goes one step up where the light is above it
  const DITHERS = { bayer: 'Regular grid', loose: 'Broken grid', blue: 'Even noise', white: 'Raw noise', lines: 'Engraved lines', flow: 'Flowing dots', none: 'No dither' };
  const BAYER = (() => { let m = [[0]]; while (m.length < 8) { const n = m.length; m = Array.from({ length: 2 * n }, (_, y) => Array.from({ length: 2 * n }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y / n | 0][x / n | 0])); } return m.flat().map(v => (v + 0.5) / 64); })();
  let even = null;
  function blueNoise() {      // void and cluster: every new dot goes where there is the most room, so there is neither a grid nor a clump
    if (even) return even; const N = 128, M = N * N, R = rng(5), room = new Float32Array(M), rank = new Float32Array(M), used = new Uint8Array(M), D = 7, bump = []; for (let y = -D; y <= D; y++) for (let x = -D; x <= D; x++) bump.push([x, y, Math.exp(-(x * x + y * y) / 4.5)]);
    const put = (o, s) => { const X = o % N, Y = o / N | 0; for (const [x, y, v] of bump) room[(Y + y & N - 1) * N + (X + x & N - 1)] += s * v; used[o] = s > 0 ? 1 : 0; }, best = (u, sign) => { let b = -1, v = Infinity; for (let o = 0; o < M; o++) if (used[o] === u && room[o] * sign < v) { v = room[o] * sign; b = o; } return b; };
    const first = M / 10 | 0; let n = 0; while (n < first) { const o = R() * M | 0; if (!used[o]) { put(o, 1); n++; } } for (let i = 0; i < 4000; i++) { const a = best(1, -1); put(a, -1); const b = best(0, 1); put(b, 1); if (a === b) break; }
    const start = used.slice(), was = room.slice(); for (let i = first - 1; i >= 0; i--) { const o = best(1, -1); put(o, -1); rank[o] = i; } used.set(start); room.set(was); for (let i = first; i < M; i++) { const o = best(0, 1); put(o, 1); rank[o] = i; } return even = rank.map(v => (v + 0.5) / M);
  }

  function view(spec, size, { dither = 'blue', inks = 'five', wide = size > 400 ? 1024 : 512 } = {}) {
    const W = wide, H = W / 2, tex = surface(spec, W), canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const ctx = canvas.getContext('2d'), im = ctx.createImageData(size, size), px = new Uint32Array(im.data.buffer), all = size * size;
    const reach = Math.max(1.06, 1 + spec.air * 1.7, spec.ring ? spec.ring.to * 0.98 : 0, spec.moons ? 1.5 : 0), r = size / 2 / reach, mid = size / 2, cr = Math.cos(spec.roll), sr = Math.sin(spec.roll), ct = Math.cos(spec.tip), st = Math.sin(spec.tip), pal = palette(spec.colours, inks), { steps, weight } = pal;
    // from the screen (x right, y down, z to the viewer) to the ball standing upright, and back
    const turn = (x, y, z) => { const a = x * cr + y * sr, b = y * cr - x * sr; return [a, b * ct - z * st, b * st + z * ct]; }, back = (a, y, c) => { const b = y * ct + c * st, z = c * ct - y * st; return [a * cr - b * sr, a * sr + b * cr, z]; };
    const flat = Math.sqrt(1 - spec.front ** 2), sun = [Math.cos(spec.light) * flat, Math.sin(spec.light) * flat, spec.front], S = turn(...sun);
    const { ring } = spec, seed = spec.seed % 97, bandAt = d => { if (!ring || d < ring.from || d > ring.to) return 0; const t = (d - ring.from) / (ring.to - ring.from); return clamp(0.62 + 0.9 * noise(d * 17 + seed, 1.5, 2.5) + 0.35 * noise(d * 60, seed, 0.5)) * step(0, 0.03, t) * step(1, 0.94, t); };
    // the pixels of the ball, and what never changes on them
    const at = [], lon = [], row = [], lit = [], limb = [], paint = new Uint8Array(all).fill(255), rest = new Float32Array(all), front = new Uint8Array(all);
    for (let Y = 0; Y < size; Y++) for (let X = 0; X < size; X++) {
      const o = Y * size + X, a = (X + 0.5 - mid) / r, b = (Y + 0.5 - mid) / r, d = a * a + b * b;
      if (d <= 1) { const z = Math.sqrt(1 - d), p = turn(a, b, z); let l = a * sun[0] + b * sun[1] + z * sun[2]; l = step(-0.14, 1.02, l) * 1.12; if (ring) { const t = -p[1] / S[1]; if (t > 0) l *= 1 - 0.75 * bandAt(Math.hypot(p[0] + t * S[0], p[2] + t * S[2])); } at.push(o); lon.push(((Math.atan2(p[2], p[0]) / TAU + 1) % 1) * W); row.push(clamp(Math.acos(clamp(-p[1], -1, 1)) / Math.PI * H - 0.5, 0, H - 1.001)); lit.push(l); limb.push(spec.air ? step(0.45, 0, z) * Math.min(1, spec.air * 6) : 0); }
      else if (spec.air) { const e = Math.sqrt(d), k = a / e * sun[0] + b / e * sun[1]; const v = Math.exp(-(e - 1) / (spec.air * 0.42)) * step(-0.75, 0.75, k + spec.front * 0.5); if (v > 0.015) { paint[o] = 3; rest[o] = v * 0.8; } }
      if (ring) { const y = b * cr - a * sr, x = a * cr + b * sr, c = y / st, e = Math.hypot(x, c), k = bandAt(e); /* the plane of the ring: upright y = 0 */ if (k > 0.04) { const near = c * ct > 0; if (near || d > 1) { const p = [x, 0, c], q = p[0] * S[0] + p[2] * S[2], dark = q < 0 && e * e - q * q < 1; const v = dark ? 0.05 : k; if (!dark || near || d > 1) { paint[o] = k > 0.5 ? 0 : 1; rest[o] = v * 0.95; front[o] = near ? 2 : 1; } } } }
    }
    const limit = new Float32Array(all), other = new Float32Array(all), N = 128, B = blueNoise(), R = rng(spec.seed + 3), blue = (x, y) => B[(y & N - 1) * N + (x & N - 1)];
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = y * size + x; other[o] = blue(x + 53, y + 31);
      limit[o] = dither === 'bayer' ? BAYER[(y & 7) * 8 + (x & 7)] : dither === 'loose' ? clamp(BAYER[(y & 7) * 8 + (x & 7)] * 0.62 + blue(x, y) * 0.38, 0.01, 0.99) : dither === 'white' ? R() : dither === 'none' ? 0.5 : blue(x, y); }
    if (dither === 'lines') { const gap = clamp(r / 46, 2.6, 5) / r; for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) { const o = y * size + x, a = (x + 0.5 - mid) / r, b = (y + 0.5 - mid) / r, d = a * a + b * b, z = d < 1 ? Math.sqrt(1 - d) : 0, v = (b * cr - a * sr) - z * 0.42, t = v / gap - Math.floor(v / gap); limit[o] = clamp(Math.abs(t - 0.5) * 1.7 + 0.08 + (limit[o] - 0.5) * 0.22, 0.02, 0.98); } }      // lines bent around the ball, thicker where there is more light
    const moons = Array.from({ length: spec.moons }, () => ({ far: ring ? ring.to * (0.86 + 0.1 * R()) : 1.28 + 0.16 * R(), r: 0.035 + 0.06 * R(), at: R() * TAU, speed: 0.5 + R(), part: R() < 0.5 ? 0 : 1 }));
    const near = r > 150 ? 2 : 1, sx = Math.round(sun[0] / flat * near), sy = Math.round(sun[1] / flat * near), toSun = sy * size + sx, k = r / near / Math.hypot(sx, sy) * near * 0.03, high = new Float32Array(all), inside = new Uint8Array(all); for (const o of at) inside[o] = 1;
    const part = new Uint8Array(all), level = new Float32Array(all), count = at.length;

    function draw(angle = 0) {
      const { g, h, cloud } = tex, s = ((-angle / TAU % 1) + 1) % 1 * W, drift = ((-angle * 1.25 / TAU % 1) + 1) % 1 * W; part.set(paint); level.set(rest);
      const G = new Float32Array(count);
      for (let i = 0; i < count; i++) { const o = at[i], y = row[i], j = y | 0, v = y - j; let x = lon[i] + s; if (x >= W) x -= W; const a = x | 0, u = x - a, b = a + 1 === W ? 0 : a + 1, p = j * W, q = p + W, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v; G[i] = g[p + a] * w0 + g[p + b] * w1 + g[q + a] * w2 + g[q + b] * w3; high[o] = h[p + a] * w0 + h[p + b] * w1 + h[q + a] * w2 + h[q + b] * w3; }
      for (let i = 0; i < count; i++) {
        const o = at[i]; if (front[o] === 2) continue; let m = 0.5 - G[i] * 0.9 > other[o] ? 1 : 0, l = lit[i]; const n = o + toSun, slope = n >= 0 && n < all && inside[n] ? high[o] - high[n] : 0; l *= clamp(0.86 + slope * k * 2.4 + high[o] * 0.13, 0.12, 1.5);
        if (cloud) { const y = row[i] | 0; let x = lon[i] + drift; if (x >= W) x -= W; const a = x | 0, u = x - a, b = a + 1 === W ? 0 : a + 1, c = cloud[y * W + a] * (1 - u) + cloud[y * W + b] * u; if (c > other[o]) { m = 2; l = lit[i] * clamp(0.7 + c * 0.12, 0, 1.05); } }
        part[o] = m; level[o] = l + limb[i] * lit[i] * 0.7;
      }
      for (const M of moons) { const a = M.at + angle * M.speed, [x, y, z] = back(Math.cos(a) * M.far, 0, Math.sin(a) * M.far), R2 = Math.max(2, M.r * r), cx = mid + x * r, cy = mid + y * r; if (z < 0 && Math.hypot(x, y) < 1) { if (Math.hypot(x, y) + M.r < 1) continue; } for (let Y = Math.max(0, Math.floor(cy - R2)); Y <= Math.min(size - 1, cy + R2); Y++) for (let X = Math.max(0, Math.floor(cx - R2)); X <= Math.min(size - 1, cx + R2); X++) { const p = (X + 0.5 - cx) / R2, q = (Y + 0.5 - cy) / R2, d = p * p + q * q, o = Y * size + X; if (d > 1 || (z < 0 && (inside[o] || front[o] === 2))) continue; part[o] = M.part; level[o] = step(-0.1, 1, p * sun[0] + q * sun[1] + Math.sqrt(1 - d) * sun[2]) * 1.1; } }
      const { ramps } = pal;
      if (dither === 'flow') {      // error diffusion: what a pixel gets wrong is passed on to its neighbours, in turns from the left and from the right
        const err = new Float32Array(all + size + 2); for (let y = 0; y < size; y++) { const way = y & 1 ? -1 : 1; for (let n = 0, x = way > 0 ? 0 : size - 1; n < size; n++, x += way) { const o = y * size + x, p = part[o]; if (p === 255) { px[o] = GROUND; continue; } const want = clamp(level[o] * weight[p]) * steps, v = want + err[o], c = clamp(Math.floor(v + 0.5 + (limit[o] - 0.5) * 0.35), 0, steps), e = clamp(v - c, -0.8, 0.8); px[o] = ramps[p][c]; err[o + way] += e * 0.4375; err[o + size - way] += e * 0.1875; err[o + size] += e * 0.3125; err[o + size + way] += e * 0.0625; } }
      } else for (let o = 0; o < all; o++) { const p = part[o]; if (p === 255) { px[o] = GROUND; continue; } const v = clamp(level[o] * weight[p]) * steps, c = Math.min(steps - 1, v | 0); px[o] = ramps[p][v - c > limit[o] ? c + 1 : c]; }
      ctx.putImageData(im, 0, 0);
    }
    return { canvas, draw, spec };
  }
  return { random, surface, view, palette, TEXTURES, DITHERS, INKS };
})();
if (typeof module !== 'undefined') module.exports = Planet;
