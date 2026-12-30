// Planet: a planet made only by algorithms and drawn flat, like a map: every zone is one plain colour, nothing is lit or embossed.
//   random(seed):               a description: { seed, ground, craters, ice, clouds, over, cover, deep, tint, pace, soft, shade, flat, air, ring, moons, colours, ... }
//                               and, set only by rules.js: plants (share of the land), belt, burn, bolts, spin (0..2), wind, tide, frost, cold: 'night', moon (their size)
//   view(spec, size, W):        → { canvas, draw(seconds) }: turns, and its clouds drift and change shape. W: how fine the ground is worked out, 512 or 1024
//   GROUNDS, CLOUDS, SHADES:    what there is to choose from, key → name
// The ground is a smooth field e, cut into five zones when it is drawn (0 deep, 1 shallow, 2 shore, 3 low, 4 high). Rivers, craters and ice are fields of their own: above 0 means inside.
'use strict';
const Planet = (() => {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = s => { s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // ---- noise in space, so that it closes around the ball without a seam
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  // the same hash, written out corner by corner, because nothing is called more often. Each corner has one of twelve directions
  const lean = (h, X, Y, Z) => { h = Math.imul(h ^ h >>> 13, 1103515245); h = ((h ^ h >>> 16) >>> 0) / 4294967296 * 12 | 0; const p = h < 8 ? X : Y, q = h < 4 ? Y : Z; return (h & 1 ? -p : p) + (h & 2 ? -q : q); };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), X = x - i, Y = y - j, Z = z - k, u = X * X * X * (X * (X * 6 - 15) + 10), v = Y * Y * Y * (Y * (Y * 6 - 15) + 10), w = Z * Z * Z * (Z * (Z * 6 - 15) + 10);
    const X1 = X - 1, Y1 = Y - 1, Z1 = Z - 1, a = Math.imul(i, 374761393), a1 = a + 374761393 | 0, b = Math.imul(j, 668265263), b1 = b + 668265263 | 0, c = Math.imul(k, 1274126177), c1 = c + 1274126177 | 0, bc = b + c | 0, b1c = b1 + c | 0, bc1 = b + c1 | 0, b1c1 = b1 + c1 | 0;
    const p = lean(a + bc | 0, X, Y, Z), q = lean(a + b1c | 0, X, Y1, Z), r = lean(a + bc1 | 0, X, Y, Z1), s = lean(a + b1c1 | 0, X, Y1, Z1);
    const e = p + (lean(a1 + bc | 0, X1, Y, Z) - p) * u, f = q + (lean(a1 + b1c | 0, X1, Y1, Z) - q) * u, g = r + (lean(a1 + bc1 | 0, X1, Y, Z1) - r) * u, h = s + (lean(a1 + b1c1 | 0, X1, Y1, Z1) - s) * u, n = e + (f - e) * v;
    return (n + (g + (h - g) * v - n) * w) * 1.45;
  }
  const fbm = (x, y, z, n) => { let s = 0, a = 1, all = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); all += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / all; };
  function each(W, f) { const H = W / 2; for (let j = 0; j < H; j++) { const la = (j + 0.5) / H * Math.PI, y = -Math.cos(la), r = Math.sin(la); for (let i = 0; i < W; i++) { const lo = i / W * TAU; f(r * Math.cos(lo), y, r * Math.sin(lo), j * W + i); } } }
  const map = (W, f) => { const a = new Float32Array(W * W / 2); each(W, (x, y, z, o) => { a[o] = f(x, y, z, o); }); return a; };
  const direction = R => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };
  // the value below which this part of the ball lies
  const below = (a, part) => { const s = []; for (let o = 0; o < a.length; o += 37) s.push(a[o]); s.sort((p, q) => p - q); return s[Math.min(s.length - 1, part * s.length | 0)]; };

  // ---- grounds
  const GROUNDS = { land: 'Continents', rivers: 'Rivers', craters: 'Craters', agate: 'Agate', bands: 'Banded giant', calm: 'Calm giant', haze: 'Hazy giant', deep: 'Stormy giant', ember: 'Glowing veins', rust: 'Dust and canyons', stone: 'Grey stone', basin: 'Pale basin', cracks: 'Cracked ice', vents: 'Volcanoes', dunes: 'Dunes' };
  const GIANTS = ['bands', 'calm', 'haze', 'deep'];      // no solid ground: no ice and no craters
  function continents(W, q, size, sea) {      // coasts broken by smaller and smaller bays; inland, dry and green follow their own pattern
    const k = 1.35 / size, h = map(W, (x, y, z) => { const a = 0.55 * fbm(x * 1.7 + q, y * 1.7, z * 1.7, 3), b = 0.55 * fbm(x * 1.7, y * 1.7 + q + 20, z * 1.7, 3); return fbm(x * k + a + q, y * k + b, z * k + a - b, 6); }), s = below(h, sea);
    return { h: Float32Array.from(h, v => v - s), e: h.map(v => Math.max(0.2, 2 + (v - s) / 0.075)) };
  }
  function inland(W, q, size, land) { const k = 2.1 / size; each(W, (x, y, z, o) => { const v = land.h[o]; if (v < 0) return; const w = 0.7 * fbm(x * 2 + q, y * 2, z * 2 + 9, 2), dry = fbm(x * k + w + q + 40, y * k * 1.5, z * k + w, 5); land.e[o] = 2 + clamp(v / 0.03 + dry * 1.1, 0, 1.5) + step(0.03, 0.09, v) * clamp((dry + v * 0.9 - 0.02) * 9 + 0.5, 0, 1); }); }
  // where rain would flow: from the sea upwards every place learns its way down, then the water of all places is added up
  function rivers(W, q, h) {
    const w = 512, H = w / 2, N = w * H, f = W / w, g = new Float32Array(N), next = new Int32Array(N).fill(-1), seen = new Uint8Array(N), order = [], heap = [], R = rng(q * 1000 | 0);
    each(w, (x, y, z, o) => { const j = o / w | 0, i = o % w; g[o] = h[Math.min(W / 2 - 1, j * f | 0) * W + (i * f | 0)] + 0.09 * fbm(x * 9 + q, y * 9, z * 9, 3) + 0.03 * R(); });
    const up = o => { let i = heap.length; heap.push(o); while (i) { const p = i - 1 >> 1; if (g[heap[p]] <= g[o]) break; heap[i] = heap[p]; i = p; } heap[i] = o; }, down = () => { const top = heap[0], o = heap.pop(), n = heap.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && g[heap[c + 1]] < g[heap[c]]) c++; if (g[heap[c]] >= g[o]) break; heap[i] = heap[c]; i = c; } heap[i] = o; } return top; };
    const sea = o => h[Math.min(W / 2 - 1, (o / w | 0) * f | 0) * W + (o % w * f | 0)] < 0; for (let o = 0; o < N; o++) if (sea(o)) { seen[o] = 1; up(o); }
    while (heap.length) { const o = down(), i = o % w, j = o / w | 0; order.push(o); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const J = j + b; if (J < 0 || J >= H) continue; const p = J * w + (i + a + w) % w; if (seen[p]) continue; seen[p] = 1; next[p] = o; if (g[p] < g[o]) g[p] = g[o] + 1e-6; up(p); } }
    const water = Float32Array.from({ length: N }, (_, o) => Math.sin(((o / w | 0) + 0.5) / H * Math.PI)); for (let n = order.length - 1; n >= 0; n--) if (next[order[n]] >= 0) water[next[order[n]]] += water[order[n]];
    const out = new Float32Array(N * f * f).fill(-3), near = (a, b) => a - Math.round((a - b) / w) * w, LEAST = 42;
    let xs = Float32Array.from({ length: N }, (_, o) => o % w), ys = Float32Array.from({ length: N }, (_, o) => o / w | 0); const list = order.filter(o => next[o] >= 0 && water[o] > LEAST), from = new Int32Array(N).fill(-1); for (const o of list) { const n = next[o]; if (from[n] < 0 || water[o] > water[from[n]]) from[n] = o; }
    for (let t = 0; t < 5; t++) { const X = xs.slice(), Y = ys.slice(); for (const o of list) { const n = next[o], p = from[o]; if (p < 0) continue; X[o] = (xs[o] * 2 + near(xs[n], xs[o]) + near(xs[p], xs[o])) / 4; Y[o] = (ys[o] * 2 + ys[n] + ys[p]) / 4; } xs = X; ys = Y; }      // no more corners
    const WW = w * f, HH = H * f; for (const o of list) { const n = next[o], r = Math.min(2.6, 0.42 + 0.055 * Math.sqrt(water[o] - LEAST)) * f * 0.62, ex = near(xs[n], xs[o]); for (let t = 0; t < 1; t += 0.34) { const cx = mix(xs[o], ex, t) * f, cy = mix(ys[o], ys[n], t) * f, s = Math.max(0.15, Math.sin((cy + 0.5) / HH * Math.PI)), v = r + 2.5, u = v / s; for (let y = Math.max(0, Math.ceil(cy - v)); y <= Math.min(HH - 1, cy + v); y++) for (let x = Math.ceil(cx - u); x <= cx + u; x++) { const d = r - Math.hypot((x - cx) * s, y - cy), p = y * WW + (x % WW + WW) % WW; if (d > out[p]) out[p] = d; } } }
    for (let o = 0; o < out.length; o++) out[o] = Math.min(out[o] / f * 1.6, h[o] * 60); return out;
  }
  function pits(W, seed, size, many) {      // rims, floors and the dark side of the floor, small craters over large ones
    const R = rng(seed + 5), q = R() * 90, N = W * W / 2, rim = new Float32Array(N).fill(-1), floor = new Float32Array(N).fill(-1), dark = new Float32Array(N).fill(-1), g = 26;
    const all = Array.from({ length: many }, () => { const r = Math.min(0.36, 0.024 * size / Math.pow(R(), 0.6)), c = direction(R), l = Math.hypot(c[0], c[2]) || 1, a = r * 0.3, s = [c[0] + c[2] / l * a, c[1] + a * 0.5, c[2] - c[0] / l * a], m = Math.hypot(...s); return { c, r, s: s.map(v => v / m), far: Math.cos(r * 1.35) }; }).sort((a, b) => b.r - a.r);
    each(W, (x, y, z, o) => { const n = fbm(x * 7 + q, y * 7, z * 7, 3); for (const { c, r, s, far } of all) { const d = c[0] * x + c[1] * y + c[2] * z; if (d < far) continue; const t = Math.acos(Math.min(1, d)), w = 1 + 0.16 * n, out = (r - t * w) * g, inn = (r * 0.8 - t * w) * g, off = (Math.acos(Math.min(1, s[0] * x + s[1] * y + s[2] * z)) * w - r * 0.74) * g; rim[o] = Math.max(rim[o], out); floor[o] = Math.max(Math.min(floor[o], -out), inn); dark[o] = Math.max(Math.min(dark[o], -out), Math.min(inn, off)); } });
    return { rim, floor, dark };
  }

  // ---- giants: bands of gas along the latitudes
  // the brightness from pole to pole: bands of uneven width, light and dark in turns
  function profile(R, n, low, high, blend) {
    const cut = [], N = 2048, t = new Float32Array(N + 1); let y = -1; while (y < 1) { y += (2 / n) * (0.35 + 1.5 * R() ** 1.5); cut.push(y); } const val = cut.map((_, i) => mix(low, high, i & 1 ? 0.55 + 0.45 * R() : 0.5 * R())); val.push(mix(low, high, R()));
    for (let i = 0; i <= N; i++) { const p = i / N * 2 - 1; let v = val[0]; cut.forEach((c, k) => { v += (val[k + 1] - val[k]) * step(c - blend / n, c + blend / n, p); }); t[i] = v; } return p => { const v = clamp((p + 1) / 2) * N, i = Math.min(N - 1, v | 0); return mix(t[i], t[i + 1], v - i); };
  }
  // whirls: every point is followed back to where its gas came from. f gets the point it came from, then the point itself
  function whirled(W, eyes, jets, q, f) {
    const w = W / 2, h = w / 2, from = [0, 1, 2].map(() => new Float32Array(w * h)), T = 22;
    each(w, (x, y, z, o) => { for (let t = 0; t < T; t++) { const j = 0.022 * Math.sin(y * jets + q); let vx = z * j, vy = 0, vz = -x * j; for (const [a, b, c, k, d] of eyes) { const e = (a * x + b * y + c * z - 1) * d; if (e < -6) continue; const p = k * Math.exp(e); vx += p * (b * z - c * y); vy += p * (c * x - a * z); vz += p * (a * y - b * x); } x -= vx; y -= vy; z -= vz; const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; } from[0][o] = x; from[1][o] = y; from[2][o] = z; });
    return map(W, (x, y, z, o) => { const j = o / W | 0, i = o % W, a = i >> 1, b = i & 1 ? (a + 1) % w : a, v = clamp((j - 0.5) / 2, 0, h - 1), c = v | 0, d = Math.min(h - 1, c + 1), t = v - c, k = i & 1 ? 0.5 : 0, at = m => mix(mix(m[c * w + a], m[c * w + b], k), mix(m[d * w + a], m[d * w + b], k), t); return f(at(from[0]), at(from[1]), at(from[2]), x, y, z); });
  }
  const eyesOf = (R, n, small, large, force, reach) => Array.from({ length: n }, () => { const y = (R() * 2 - 1) * reach, a = R() * TAU, r = Math.sqrt(1 - y * y), w = mix(small, large, R() ** 2); return [r * Math.cos(a), y, r * Math.sin(a), (R() < 0.5 ? -1 : 1) * force * (0.6 + 0.7 * R()), 2 / (w * w)]; });
  // ovals: storms that stay in their band. near(x, y, z) → the closest one and how far from its middle, 1 at its edge
  const ovalsOf = (R, n, small, large, reach) => Array.from({ length: n }, () => ({ lat: (R() * 2 - 1) * reach, lon: R() * TAU, a: mix(small, large, R()), thin: 0.42 + 0.25 * R(), tone: R() }));
  function near(ovals, x, y, z) { let best = null, t = 9, up = 0; const lat = Math.asin(clamp(y, -1, 1)), lon = Math.atan2(z, x), c = Math.sqrt(1 - Math.min(0.9999, y * y)); for (const o of ovals) { let l = lon - o.lon; l -= Math.round(l / TAU) * TAU; const v = Math.hypot(l * c / o.a, (lat - o.lat) / (o.a * o.thin)); if (v < t) { t = v; best = o; up = lat - o.lat; } } return [best, t, up]; }
  const arcs = (R, n) => Array.from({ length: n }, () => ({ n: direction(R), off: (R() - 0.5) * 0.9, w: 0.003 + 0.009 * R() ** 2, s: R() * 50 }));

  const MORE = {
    bands(W, R, q, size) {
      const P = profile(R, (9 + 7 * R()) / size, 0.4, 4.7, 0.28), wild = 0.7 + 0.9 * R(), eyes = eyesOf(R, 24 + R() * 26 | 0, 0.04, 0.15, 0.24, 0.75), ovals = [...ovalsOf(R, R() < 0.75 ? 1 : 2, 0.16, 0.3, 0.5), ...ovalsOf(R, 3 + R() * 8 | 0, 0.03, 0.07, 0.9)];
      return { e: whirled(W, eyes, 9 + 8 * R(), q, (x, y, z, X, Y, Z) => { const [o, t, up] = near(ovals, X, Y, Z), push = o ? Math.sign(up) * o.a * o.thin * 0.55 * Math.exp(-t * t * 0.55) : 0, w = 0.03 * wild * fbm(x * 3.2 + q, y * 9, z * 3.2, 4), v = P(y - push + w) + 0.95 * wild * fbm(x * 2.2 + q, (y + w) * 24 / size, z * 2.2, 3); if (t > 1.3) return v; const inner = o.tone < 0.6 ? 1.1 + 0.9 * Math.sin(t * 7) : 4.3 - 0.9 * t, rim = o.tone < 0.6 ? 4.4 : 1.4; return mix(mix(inner, rim, step(0.78, 0.92, t)), v, step(1.08, 1.25, t)); }) };
    },
    calm(W, R, q, size) { const P = profile(R, (13 + 12 * R()) / size, 0.7, 4.4, 0.8), P2 = profile(R, 60 / size, -0.45, 0.45, 0.5), k = 0.012 + 0.02 * R(); return { e: map(W, (x, y, z) => { const v = y + k * fbm(x * 1.4 + q, y * 3, z * 1.4, 2); return P(v) + P2(v) + 0.25 * fbm(x * 1.2, y * 14 + q, z * 1.2, 2); }) }; },
    haze(W, R, q, size) { const lean = (R() < 0.5 ? -1 : 1) * (0.9 + 1.1 * R()), belt = (R() - 0.5) * 1.8, at = (R() - 0.5) * 0.8, wide = 0.18 + 0.25 * R(), flecks = R() < 0.6 ? ovalsOf(R, 1 + R() * 3 | 0, 0.03, 0.08, 0.8) : []; return { e: map(W, (x, y, z) => { const v = 2.5 + lean * y + belt * Math.exp(-(((y - at) / wide) ** 2)) + 0.55 * fbm(x * 0.9 + q, y * 4 / size, z * 0.9, 2), [, t] = near(flecks, x, y, z); return t < 1.4 ? mix(4.6, v, step(0.8, 1.3, t)) : v; }) }; },
    deep(W, R, q, size) {
      const P = profile(R, (4 + 4 * R()) / size, 1.1, 3.3, 1.1), ovals = ovalsOf(R, 2 + R() * 3 | 0, 0.14, 0.3, 0.6), thin = 0.36 + 0.12 * R(), eyes = ovals.map(o => { const r = Math.cos(o.lat); return [r * Math.cos(o.lon), Math.sin(o.lat), r * Math.sin(o.lon), 0.05, 2 / (o.a * o.a)]; });
      return { e: whirled(W, eyes, 6, q, (x, y, z, X, Y, Z) => { const [o, t, up] = near(ovals, X, Y, Z), v = P(y + 0.03 * fbm(x * 2 + q, y * 5, z * 2, 3)) + 0.5 * fbm(x * 1.3 + q, y * 11 / size, z * 1.3, 3), wisp = fbm(x * 2.4 + q, y * 21 / size, z * 2.4 + 7, 4) + 0.55 * Math.exp(-(((t - 1.25) / 0.3) ** 2)) * (up < 0 ? 1 : 0.35) - thin - 0.12; const base = t < 1.2 ? mix(0.35, v, step(0.82, 1.15, t)) : v; return Math.max(base, Math.min(4.7, 4 + wisp * 16)); }) };
    },

    // ---- rocky and icy worlds
    ember(W, R, q, size) {      // bright threads, thick in some regions and rare in others
      const k = 1.5 / size, share = (R() - 0.5) * 0.4; return { e: map(W, (x, y, z) => { const a = 0.6 * fbm(x * 1.8 + q, y * 1.8, z * 1.8, 4), b = 0.6 * fbm(x * 1.8, y * 1.8 + q + 9, z * 1.8, 4), X = x + a, Y = y + b, Z = z + a - b; let r = 0, m = 1, f = k * 1.6, all = 0; for (let i = 0; i < 4; i++) { const n = 1 - Math.abs(noise(X * f + q, Y * f + i * 9, Z * f)) * 1.9; r += m * Math.max(0, n) ** 2; all += m; m *= 0.62; f *= 2.1; } const where = step(-0.35, 0.45, fbm(x * 1.1 + q, y * 1.9 + 40, z * 1.1, 3) + share); return 0.9 + 4.6 * (r / all) * (0.35 + 1.05 * where) + 1.1 * fbm(x * 3 + q, y * 3, z * 3 + 60, 4); }) };
    },
    rust(W, R, q, size) {      // wide dusty plains, dark regions drawn out by the wind, a canyon or two and a few old volcanoes
      const k = 1.1 / size, part = 0.15 + 0.17 * R(), h = map(W, (x, y, z) => { const w = 0.6 * fbm(x * 1.6 + q, y * 1.6, z * 1.6, 5); return fbm(x * k + w + q, y * k * 1.9 + w * 0.6, z * k, 6); }), a = below(h, part), top = below(h, 0.8), river = new Float32Array(W * W / 2).fill(-3), cones = Array.from({ length: R() * 5 | 0 }, () => [...direction(R), 0.05 + 0.07 * R()]);
      const cuts = Array.from({ length: 2 + R() * 3 | 0 }, () => { const c = direction(R); c[1] *= 0.45; const l = Math.hypot(...c), m = c.map(v => v / l), g = direction(R), t = g[0] * m[0] + g[1] * m[1] + g[2] * m[2], u = [g[0] - t * m[0], (g[1] - t * m[1]) * 0.35, g[2] - t * m[2]], n = Math.hypot(...u), v = u.map(p => p / n); return { m, v, side: [m[1] * v[2] - m[2] * v[1], m[2] * v[0] - m[0] * v[2], m[0] * v[1] - m[1] * v[0]], long: 0.4 + 0.45 * R(), wide: 0.022 + 0.024 * R() }; });
      const e = map(W, (x, y, z, o) => { let v = 3 + clamp((h[o] - top) * 5, 0, 1.4) + clamp((h[o] - a) * 13, -2.3, 0.5) + 0.35 * fbm(x * 6 + q, y * 6, z * 6, 3); for (const [p, r, s, w] of cones) { const d = p * x + r * y + s * z; if (d < 1 - w * w) continue; const t = Math.acos(Math.min(1, d)) / w; if (t < 1) v = t < 0.22 ? 1.5 : 4.4; }
        for (const { m, v: V, side, long, wide } of cuts) { const f = x * m[0] + y * m[1] + z * m[2]; if (f < 0.3) continue; const u = (x * V[0] + y * V[1] + z * V[2]) / long, s = x * side[0] + y * side[1] + z * side[2] + 0.1 * fbm(x * 3 + q, y * 3, z * 3 + 9, 4), w = wide * (1 - u * u) + 0.02 * fbm(x * 13, y * 13 + q, z * 13, 3); if (Math.abs(u) < 1) river[o] = Math.max(river[o], (w - Math.abs(s)) * 90, (w * 0.35 - Math.abs(s - wide * 1.9 - 0.02 * u)) * 90); } return v; }); return { e, river };
    },
    stone(W, R, q, size, seed) {      // mottled grey, many small craters, and young ones that threw bright dust far around
      const k = 2.6 / size, young = Array.from({ length: 5 + R() * 9 | 0 }, () => ({ c: direction(R), far: 0.18 + 0.5 * R() ** 2, s: R() * 60 })), e = map(W, (x, y, z) => { let v = 2.45 + 1.7 * fbm(x * k + q, y * k, z * k, 6) + 1.5 * fbm(x * 1.1, y * 1.1 + q, z * 1.1, 2) + 0.9 * fbm(x * 15 + q, y * 15, z * 15, 2); for (const { c, far, s } of young) { const d = c[0] * x + c[1] * y + c[2] * z; if (d < Math.cos(far)) continue; const t = Math.acos(Math.min(1, d)) / far, X = x - c[0] * d, Y = y - c[1] * d, Z = z - c[2] * d, l = Math.hypot(X, Y, Z) || 1; v += 3.4 * (1 - t) ** 1.3 * clamp(0.25 + 1.7 * noise(X / l * 4.5 + s, Y / l * 4.5, Z / l * 4.5) + (t < 0.16 ? 1 : 0), 0, 1); } return v; }); return { e, pit: pits(W, seed, size * 0.8, 120) };
    },
    basin(W, R, q, size, seed) {      // one great smooth pale plain with a ragged shore, and dark land along the equator
      const c = direction(R); c[1] *= 0.6; const m = Math.hypot(...c), mid = c.map(v => v / m), lobes = Array.from({ length: 2 + R() * 3 | 0 }, () => { const p = direction(R).map((v, i) => mid[i] + v * 0.38), l = Math.hypot(...p); return [...p.map(v => v / l), 0.34 + 0.26 * R()]; }), dark = R() * 0.24 - 0.1, pit = pits(W, seed, size * 0.8, 46), pale = map(W, (x, y, z) => { let v = -1; for (const [a, b, d, r] of lobes) v = Math.max(v, r - Math.acos(clamp(a * x + b * y + d * z, -1, 1))); return v + 0.2 * fbm(x * 3 + q, y * 3, z * 3, 6); });
      const e = map(W, (x, y, z, o) => { const w = fbm(x * 2 + q, y * 2, z * 2, 5), land = 2.4 + 1.9 * w + 0.9 * fbm(x * 11 + q, y * 11, z * 11, 3) - 3.2 * step(0.02, 0.22, fbm(x * 1.5 + q, y * 2 + 30, z * 1.5, 5) + dark - 1.1 * y * y); return mix(land, 4.55 + 0.5 * Math.min(0, fbm(x * 4, y * 4 + q, z * 4, 2)), step(-0.012, 0.012, pale[o])); }); for (let o = 0; o < e.length; o++) if (pale[o] > -0.02) pit.rim[o] = -1; return { e, pit };
    },
    cracks(W, R, q, size) {      // ice under tension: long bent lines that cross each other, and stained fields
      const lines = arcs(R, Math.round((26 + 22 * R()) / size)), stain = (R() - 0.5) * 0.3, river = new Float32Array(W * W / 2); const e = map(W, (x, y, z, o) => { const w = 0.16 * fbm(x * 1.7 + q, y * 1.7, z * 1.7, 3), v = 0.012 * noise(x * 14 + q, y * 14, z * 14); let b = -3; for (const l of lines) { const d = Math.abs(l.n[0] * x + l.n[1] * y + l.n[2] * z - l.off + w + v), t = l.w - d; if (t < -0.02) continue; const on = noise(x * 1.1 + l.s, y * 1.1, z * 1.1 + l.s); b = Math.max(b, Math.min(t * 170, (on + 0.25) * 9)); } river[o] = b; return 3.5 + 1.1 * fbm(x * 2.2 + q, y * 2.2, z * 2.2, 5) - 1.9 * step(0.05, 0.3, fbm(x * 1.4, y * 1.4 + q, z * 1.4 + 20, 6) + stain) * (0.7 + 0.6 * fbm(x * 13, y * 13 + q, z * 13, 2)); }); return { e, river };
    },
    vents(W, R, q, size) {      // dark mouths, each with the ring of what it threw out
      const all = Array.from({ length: Math.round(46 / size) }, () => { const r = (0.05 + 0.2 * R() ** 3) * size; return { c: direction(R), r, ring: R() < 0.5 ? 1.5 : R() < 0.5 ? 4.6 : 0.6, open: 0.18 + 0.2 * R(), far: Math.cos(r * 1.5) }; }).sort((a, b) => b.r - a.r); return { e: map(W, (x, y, z) => { let v = 3 + 1.5 * fbm(x * 1.6 + q, y * 1.6, z * 1.6, 5) + 0.7 * fbm(x * 7, y * 7 + q, z * 7, 3); const n = 1 + 0.55 * fbm(x * 5 + q, y * 5, z * 5 + 9, 4); for (const { c, r, ring, open, far } of all) { const d = c[0] * x + c[1] * y + c[2] * z; if (d < far) continue; const t = Math.acos(Math.min(1, d)) / r * n; v = mix(v, ring, step(1, 0.88, t) * step(0.42, 0.54, t)); v = mix(v, 0.4, step(open + 0.05, open - 0.05, t)); } return v; }) };
    },
    dunes(W, R, q, size) {      // long crests across the wind, a slow side and a short steep one; they fade into plains, and dark rock comes through
      const g = direction(R); g[1] = 0.35 * g[1]; const l = Math.hypot(...g), [a, b, c] = g.map(v => v / l), many = 17 / size, rock = 0.16 + 0.12 * R();
      return { e: map(W, (x, y, z) => {
        const broad = fbm(x * 1.3 + q, y * 1.3, z * 1.3, 4), p = (a * x + b * y + c * z) * many + 4.2 * fbm(x * 1.5 + q, y * 1.5 + 8, z * 1.5, 3) + 0.5 * fbm(x * 7, y * 7 + q, z * 7, 2), t = p - Math.floor(p), up = t < 0.74 ? t / 0.74 : (1 - t) / 0.26;
        const high = step(-0.3, 0.12, broad + 0.22 * noise(x * 5 + q, y * 5, z * 5 + 30)), v = 2.9 + 1.5 * broad + 2.3 * high * (up - 0.45); return mix(v, 0.7, step(rock, rock + 0.03, fbm(x * 2 + q, y * 2 + 50, z * 2, 6)));
      }) };
    },
  };
  // the middle of the night side, for a planet that doesn't turn (see place in view)
  const night = s => { const a = -Math.cos(s.sun), b = -Math.sin(s.sun), p = a * Math.cos(s.roll) + b * Math.sin(s.roll), q = b * Math.cos(s.roll) - a * Math.sin(s.roll); return [p, q * Math.cos(s.tip), q * Math.sin(s.tip)]; };
  // plants: patches on dry land. They keep away from the poles where it is cold and from the equator where it is hot (belt); if one side is always dark, they live along its border
  function growth(spec, W, q, e, ice, dark) {
    const wet = spec.ground === 'land' || spec.ground === 'rivers', free = o => !(wet && e[o] < 2) && !(ice && ice[o] > -1), f = map(W, (x, y, z, o) => !free(o) ? -99 : fbm(x * 2.3 + q + 70, y * 2.3, z * 2.3, 6) + 0.3 * fbm(x * 12, y * 12 + q, z * 12, 3) + (dark ? -0.8 * Math.abs(x * dark[0] + y * dark[1] + z * dark[2] + 0.1) : (spec.belt || 0) * Math.abs(y)) - 0.05 * Math.max(0, e[o] - 3.5));
    const lim = below(f.filter(v => v > -50), 1 - spec.plants); return f.map(v => v < -50 ? -9 : (v - lim) * 13);
  }
  // fires: each scar has its own moment in a slow circle of burning and growing back
  function fires(spec, W, q, e, green) {
    const R = rng(spec.seed + 9), H = W / 2, N = W * H, scar = new Float32Array(N).fill(-1), when = new Float32Array(N), all = [], many = 26 * spec.burn;
    for (let t = 0; t < 900 && all.length < many; t++) { const c = direction(R), o = Math.min(H - 1, Math.acos(-c[1]) / Math.PI * H | 0) * W + ((Math.atan2(c[2], c[0]) / TAU + 1) % 1 * W | 0); if (green ? green[o] < 0.4 : e[o] < 2) continue; const g = direction(R), d = g[0] * c[0] + g[1] * c[1] + g[2] * c[2], u = g.map((v, i) => v - d * c[i]), l = Math.hypot(...u), r = 0.1 + 0.17 * R(); all.push({ c, u: u.map(v => v / l), r, far: Math.cos(r * 1.9), at: (all.length * 0.618 + 0.1 * R()) % 1 }); }
    each(W, (x, y, z, o) => { for (const { c, u, r, far, at } of all) { const d = c[0] * x + c[1] * y + c[2] * z; if (d < far) continue; const t = Math.acos(Math.min(1, d)), a = u[0] * x + u[1] * y + u[2] * z, b = Math.sqrt(Math.max(0, t * t - a * a)) * 1.9, v = 1 - Math.hypot(a, b) / r * (1 + 1.1 * fbm(x * 9 + q, y * 9, z * 9 + 20, 4)); if (v > scar[o]) { scar[o] = v; when[o] = at; } } });
    return { scar, when };
  }
  function ground(spec, W) {
    const R = rng(spec.seed * 7 + 1), q = R() * 90, { size } = spec; let e, river = null, pit = null, ice = null;
    if (MORE[spec.ground]) ({ e, river = null, pit = null } = MORE[spec.ground](W, R, q, size, spec.seed));
    else if (spec.ground === 'land' || spec.ground === 'rivers') { const l = continents(W, q, size * (spec.ground === 'rivers' ? 1.3 : 1), spec.ground === 'rivers' ? Math.min(spec.sea, 0.34) : spec.sea); inland(W, q, size, l); e = l.e; if (spec.ground === 'rivers') river = rivers(W, q, l.h); }
    else if (spec.ground === 'agate') { const k = 5.5 / size; e = map(W, (x, y, z) => { const a = fbm(x * 1.2 + q, y * 1.2, z * 1.2, 2), b = fbm(x * 1.3 + a * 1.3, y * 1.6 + q, z * 1.3 + a, 4), v = b * k; return 2.5 + 1.75 * Math.sin(v * 1.9) + 0.75 * Math.sin(v * 5.3 + 1); }); }
    else { const k = 1.5 / size, h = map(W, (x, y, z) => { const w = 0.5 * fbm(x * 2 + q, y * 2, z * 2, 3); return fbm(x * k + w + q, y * k + w, z * k, 6); }), a = below(h, 0.3), b = below(h, 0.72); e = h.map(v => 3 + clamp((v - a) * 12, -0.5, 0.5) + clamp((v - b) * 12 + 0.5, 0, 1)); }
    const solid = !GIANTS.includes(spec.ground); if (spec.ground === 'craters' || (spec.craters && solid && !pit)) pit = pits(W, spec.seed, size, spec.ground === 'craters' ? 150 : 34);
    const dark = spec.cold === 'night' ? night(spec) : null; if (spec.ice && solid) ice = map(W, (x, y, z) => ((dark ? (x * dark[0] + y * dark[1] + z * dark[2]) * 0.62 + 0.38 : Math.abs(y)) - 1 + spec.ice + 0.1 * fbm(x * 3.5, y * 3.5 + q, z * 3.5, 5)) * 22);
    const green = spec.plants && solid ? growth(spec, W, q, e, ice, dark) : null, burnt = spec.burn && solid ? fires(spec, W, q, e, green) : null;
    return { e, river, pit, ice, green, burnt };
  }

  // ---- moons: nothing lives there. The same flat zones as the planets, but only a few large shapes, because a moon is a few pixels wide: no rim or crack is thinner than one of them
  // → { at(x, y, z): the zone 0..4, inks: five zones, then the same in the shade }
  const MOONS = { craters: 'Craters', seas: 'Dark plains and craters', ice: 'Cracked ice' };
  function moonscape(seed, radius, hue) {
    const R = rng(seed), kind = Object.keys(MOONS)[[0, 0, 1, 1, 2][R() * 5 | 0]], q = R() * 90, W = 192, thin = 1.15 / radius, room = clamp((radius - 5) / 20), n = kind === 'ice' ? 2 : Math.round(mix(9, kind === 'seas' ? 18 : 34, room)), pits = [];
    for (let t = 0; t < 400 && pits.length < n; t++) { const r = Math.max(2.1 * thin, mix(0.5, 0.13 + 0.42 * R() ** 2, 0.45 + 0.55 * Math.min(1, pits.length / 4))), c = direction(R); if (pits.some(p => Math.acos(clamp(p.c[0] * c[0] + p.c[1] * c[1] + p.c[2] * c[2], -1, 1)) < (p.r + r) * 0.92)) continue; pits.push({ c, r, s: direction(R) }); }
    const lines = kind === 'ice' ? Array.from({ length: Math.round(mix(4, 9, room)) }, () => ({ n: direction(R), off: (R() - 0.5) * 0.9 })) : [], zone = new Uint8Array(W * W / 2), dark = 0.02 + 0.16 * R();
    each(W, (x, y, z, o) => {
      const v = fbm(x * 1.3 + q, y * 1.3, z * 1.3, 4), w = 1 + 0.35 * noise(x * 4 + q, y * 4, z * 4 + 9); let k = kind === 'seas' ? (v > 0.06 - dark * 0.5 ? 1 : v > 0.02 - dark * 0.5 ? 2 : 3) : kind === 'ice' ? (v > 0.16 ? 3 : 4) : v > 0.1 ? 2 : 3;
      for (const l of lines) if (Math.abs(l.n[0] * x + l.n[1] * y + l.n[2] * z - l.off + 0.3 * noise(x * 1.6 + q, y * 1.6, z * 1.6)) < thin * 0.55) k = 1;
      for (const { c, r, s } of pits) {
        const d = Math.acos(clamp(c[0] * x + c[1] * y + c[2] * z, -1, 1)) * w;
        if (d < r) k = d > r - Math.max(thin, r * 0.2) ? (kind === 'ice' ? 2 : 4) : d + 0.35 * r * noise(x * 3 + s[0] * 9, y * 3 + s[1] * 9, z * 3) > r * 0.52 ? 1 : 0;
      }
      zone[o] = k;
    });
    const tone = kind === 'ice' ? 0.06 : (R() - 0.6) * 0.16, vivid = [0.006, 0.018, 0.03][R() * 3 | 0], h = R() < 0.5 ? hue : 60, set = [0.36, 0.5, 0.64, 0.75, 0.9].map((l, i) => [Math.min(0.95, l + tone), vivid * (i === 4 ? 0.5 : 1), h]);
    return { kind, inks: Uint32Array.from([...set.map(v => colour(...v)), ...set.map(([l, k, h]) => colour(l * 0.55 + 0.02, k * 0.85, h + 8))]), at: (x, y, z, turn) => zone[Math.min(W / 2 - 1, Math.acos(clamp(-y, -1, 1)) / Math.PI * W / 2 | 0) * W + (((Math.atan2(z, x) - turn) / TAU % 1 + 1) % 1 * W | 0) % W] };
  }

  // ---- clouds
  const CLOUDS = { none: 'None', puffs: 'Puffs', flocks: 'Small flocks', heaps: 'Great heaps', streaks: 'Streaks', belts: 'Belts', fronts: 'Long fronts', whirls: 'Whirlwinds', ripples: 'Ripples', veil: 'Broken cover', fog: 'Thin haze' };
  // a, b: size along and across the latitudes. big, mid: broad and middle shapes. bump: how much they are made of round heaps, fine: how small these are
  const KIND = {
    puffs: { bump: 0.42 }, streaks: { a: 0.7, b: 4.6, bump: 0.1, high: 1.06 }, veil: { a: 0.85, b: 1.6, bump: 0.3, high: 1.07, cover: 0.65 },
    flocks: { a: 1, b: 1.2, big: 0.75, mid: 0.4, bump: 0.8, fine: 2.3, high: 1.05, cover: 0.2 }, heaps: { a: 0.75, b: 0.95, big: 0.6, mid: 0.2, bump: 0.95, fine: 0.55, high: 1.16, cover: 0.2 }, belts: { a: 0.8, b: 1.9, big: 0.5, bump: 0.45, belts: 0.62, high: 1.08, cover: 0.3 },
    fronts: { a: 0.8, b: 1.1, ridge: true, mid: 0.3, bump: 0.3, high: 1.08, cover: 0.2 }, whirls: { a: 1.1, b: 1.8, big: 0.7, mid: 0.85, bump: 0.16, eyes: true, high: 1.06, cover: 0.33 }, ripples: { a: 0.8, b: 1, big: 1.1, mid: 0.2, bump: 0, wave: 0.5, high: 1.04, cover: 0.24 }, fog: { a: 0.8, b: 2.6, bump: 0.08, high: 1.03, cover: 0.45, gain: 1.1 },
  };
  // Every kind is a sum of noises, and each noise travels through its own space, half of them one way and half the other: shapes swell, split, join and dissolve, and never come back.
  // The sky is worked out every few seconds and blended in between. The next one is prepared a little at a time, so no frame has to wait for it.
  function weather(spec, W) {
    if (spec.clouds === 'none') return null; const R = rng(spec.seed + 77), q = R() * 90, { a = 1, b = 1.35, big = 1, mid = 0.5, bump = 0.4, fine = 1, belts = 0, ridge = false, eyes = false, wave = 0, gain = 7 } = KIND[spec.clouds], H = W / 2, N = W * H, w = W / 2, M = w * H, EVERY = 2.4;
    const lon = Array.from({ length: W }, (_, i) => i / W * TAU), CX = Float32Array.from(lon, Math.cos), CZ = Float32Array.from(lon, Math.sin), RY = Float32Array.from({ length: H }, (_, j) => -Math.cos((j + 0.5) / H * Math.PI)), RR = Float32Array.from({ length: H }, (_, j) => Math.sin((j + 0.5) / H * Math.PI));
    // whirlwinds bend the place where a cloud is looked up. Kept at six moments of winding up; two layers take turns, and each starts afresh with other clouds while it can't be seen
    const whirl = eyes ? eyesOf(R, 5 + R() * 4 | 0, 0.2, 0.4, 0.3, 0.7).map(e => (e[3] = Math.abs(e[3]) * Math.sign(e[1] || 1), [...e, R() * TAU])) : null, TURNS = [12, 16, 20, 24, 28, 32], TURN = 56, wound = whirl ? winding(whirl, 5) : null;
    function winding(eyes, jets) {
      const g = w / 2, out = TURNS.map(() => [0, 1, 2].map(() => new Float32Array(w * g)));
      each(w, (x, y, z, o) => { for (let t = 1, c = 0; c < TURNS.length; t++) { const j = 0.022 * Math.sin(y * jets + q); let vx = z * j, vy = 0, vz = -x * j; for (const [a, b, c, k, d] of eyes) { const e = (a * x + b * y + c * z - 1) * d; if (e < -6) continue; const p = k * Math.exp(e); vx += p * (b * z - c * y); vy += p * (c * x - a * z); vz += p * (a * y - b * x); } x -= vx; y -= vy; z -= vz; const l = 1 / Math.sqrt(x * x + y * y + z * z); x *= l; y *= l; z *= l; if (t === TURNS[c]) { const m = out[c++]; m[0][o] = x; m[1][o] = y; m[2][o] = z; } } }); return out;
    }
    const P0 = [0, 0, 0]; function source(age, i, j) {      // where the cloud at this place came from, age 0..1
      const g = w / 2, v = clamp((j - 0.5) / 2, 0, g - 1), c = v | 0, d = Math.min(g - 1, c + 1), t = v - c, n = age * (TURNS.length - 1), k = Math.min(TURNS.length - 2, n | 0), s = n - k, A = wound[k], B = wound[k + 1], p = c * w + i, r = d * w + i; for (let m = 0; m < 3; m++) P0[m] = mix(mix(A[m][p], A[m][r], t), mix(B[m][p], B[m][r], t), s); return P0;
    }
    const bands = belts ? { n: 5 + R() * 5, p: R() * TAU } : null, g = wave ? direction(R) : null;
    const soft = new Float32Array(M), lumps = new Float32Array(N), one = new Float32Array(N);

    // round heaps: every one is a point in space with a ball around it, drawn where the ball cuts the planet; as the points travel, heaps swell and shrink
    function heaped(k, s, dx, dz, weight, jobs) {
      if (weight < 0.004) return; const K = k * fine * a, L = k * fine * b, ox = s + q + dx, oy = q, oz = dz, reach = 0.817, slack = 2.6 / Math.min(K, L), from = Math.floor(-L + oy) - 1, to = Math.floor(L + oy) + 1, part = Math.max(1, Math.ceil((to - from) / 6));
      jobs.push(() => one.fill(0)); for (let J = from; J <= to; J += part) jobs.push(() => {
        for (let j = J; j < Math.min(to + 1, J + part); j++) for (let c = Math.floor(-K + oz) - 1; c <= K + oz + 1; c++) for (let i = Math.floor(-K + ox) - 1; i <= K + ox + 1; i++) {
          const near = Math.hypot((i + 0.5 - ox) / K, (j + 0.5 - oy) / L, (c + 0.5 - oz) / K); if (near > 1 + slack || near < 1 - slack) continue;
          const h = hash(i, j, c) * 4096, x = i + h % 1 - ox, y = j + (h % 16) / 16 - oy, z = c + h / 4096 - oz, far = Math.hypot(x, z), mid = Math.atan2(z, x), up = clamp((y - reach) / L, -1, 1), low = clamp((y + reach) / L, -1, 1), j0 = Math.max(0, Math.floor(Math.acos(-up) / Math.PI * H - 0.5)), j1 = Math.min(H - 1, Math.ceil(Math.acos(-low) / Math.PI * H));
          for (let r = j0; r <= j1; r++) {
            const dy = y - RY[r] * L, left = 2 / 3 - dy * dy; if (left <= 0) continue; const ring = RR[r] * K, all = ring * ring + far * far, cut = (all - left) / (2 * ring * far + 1e-9); if (cut >= 1) continue;
            const half = cut <= -1 ? H : Math.min(H, Math.ceil(Math.acos(cut) / TAU * W)), at = Math.round(mid / TAU * W), base = 1 - 1.5 * (all + dy * dy); for (let u = at - half; u <= at + half; u++) { const n = u & W - 1, v = base + 3 * ring * (CX[n] * x + CZ[n] * z), o = r * W + n; if (v > one[o]) one[o] = v; }
          }
        }
      }); jobs.push(() => { for (let o = 0; o < N; o++) lumps[o] += one[o] * weight; });
    }
    // the sky at one moment, as a list of small jobs
    function moment(n, out) {
      const t = n * EVERY, jobs = [() => lumps.fill(0)], s = Math.sin(t * 0.07) ** 2, u = Math.sin(t * 0.11 + 1) ** 2, slow = t * 0.03, quick = t * 0.055, puff = t * 0.075, turn = t / TURN, age = [turn - Math.floor(turn), turn + 0.5 - Math.floor(turn + 0.5)], fresh = [Math.floor(turn) * 17.3 % 400, Math.floor(turn + 0.5) * 17.3 % 400 + 7];
      const a0 = big * (whirl ? Math.sin(Math.PI * age[0]) : Math.cos(t * 0.045)), b0 = big * (whirl ? Math.sin(Math.PI * age[1]) : Math.sin(t * 0.045)), a1 = mid * (whirl ? Math.sin(Math.PI * age[0]) : Math.cos(t * 0.09 + 2)), b1 = mid * (whirl ? Math.sin(Math.PI * age[1]) : Math.sin(t * 0.09 + 2));
      if (bump) { heaped(5.5, 130, puff, 0, bump * (1 - s), jobs); heaped(5.5, 171, 0, puff, bump * s, jobs); heaped(11, 210, -puff * 1.5, 0, bump * 0.5 * (1 - u), jobs); heaped(11, 260, 0, -puff * 1.5, bump * 0.5 * u, jobs); }
      const live = whirl ? whirl.map(e => 0.62 + 0.38 * Math.sin(t * 0.075 + e[5])) : null, W1 = 1.7 * a, W2 = 4 * a, crest = Math.cos(t * 0.35), trough = Math.sin(t * 0.35), ROWS = 8;      // storms gain strength and lose it, each in its own time
      for (let J = 0; J < H; J += ROWS) jobs.push(() => {
        for (let j = J; j < J + ROWS; j++) for (let i = 0; i < w; i++) {
          const x = RR[j] * CX[i * 2], y = RY[j], z = RR[j] * CZ[i * 2]; let v = 0, small = 0;
          if (whirl) {
            for (let m = 0; m < 2; m++) { const A = m ? b0 : a0, C = m ? b1 : a1, [X, Y, Z] = source(age[m], i, j), f = fresh[m]; if (Math.abs(A) > 0.01) { v += A * fbm(X * W1 + q + f + slow, Y * 1.7 * b, Z * W1, 2); small += C * fbm(X * W2 + 60 + q + f, Y * 4 * b, Z * W2 + quick, 2); } }
            const [X, Y, Z] = source(age[age[0] < 0.25 || age[0] > 0.75 ? 1 : 0], i, j); small += lumps[Math.min(H - 1, Math.acos(clamp(-Y, -1, 1)) / Math.PI * H | 0) * W + ((Math.atan2(Z, X) / TAU + 1) % 1 * W | 0)];
            for (let n = 0; n < whirl.length; n++) { const e = whirl[n], t = (1 - e[0] * x - e[1] * y - e[2] * z) * e[4]; if (t < 5) small += live[n] * (0.6 * Math.exp(-t * 0.9) - 2 * Math.exp(-t * 70)); }
          } else {
            v = a0 * fbm(x * W1 + q + slow, y * 1.7 * b, z * W1, 2) + b0 * fbm(x * W1 + 31 + q - slow, y * 1.7 * b, z * W1, 2); small = a1 * fbm(x * W2 + 60 + q, y * 4 * b, z * W2 + quick, 2) + b1 * fbm(x * W2 + 97 + q, y * 4 * b, z * W2 - quick, 2);
            if (bands) small += belts * Math.sin(y * bands.n + bands.p + 0.5 * fbm(x * 2 + q, y * 2, z * 2 + slow, 2));
            if (g) { const f = (x * g[0] + y * g[1] + z * g[2]) * 46 / spec.size + 5 * fbm(x * 1.7 + q + slow, y * 1.7, z * 1.7, 2); small += wave * (Math.cos(f) * crest + Math.sin(f) * trough); }
          }
          soft[j * w + i] = (ridge ? -2.2 * Math.abs(v) : v) + small;
        }
      });
      jobs.push(() => { for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < w; i++) { const p = soft[j * w + i], r = soft[j * w + (i + 1 === w ? 0 : i + 1)]; out[o] = p + (whirl ? 0 : lumps[o]); o++; out[o] = (p + r) / 2 + (whirl ? 0 : lumps[o]); o++; } });
      jobs.push(() => { const lim = below(out, 1 - spec.cover); for (let o = 0; o < N; o++) out[o] = (out[o] - lim) * gain; });      // the same share of sky all the time
      return { n, out, jobs, done: 0 };
    }
    const now = new Float32Array(N), work = (m, until) => { while (m.done < until) m.jobs[m.done++](); return m; }, finish = m => work(m, m.jobs.length); let A = null, B = null, next = null, before = null, spare = null;
    return time => {
      if (time === before) return now; const u = time * spec.pace / EVERY, n = Math.floor(u), f = u - n;
      if (!B || B.n !== n + 1) { if (B && B.n === n) { const old = A.out; A = B; B = finish(next || moment(n + 1, spare)); spare = old; next = null; } else { next = null; A = finish(moment(n, new Float32Array(N))); B = finish(moment(n + 1, new Float32Array(N))); spare = new Float32Array(N); } }
      else if (before !== null) { if (!next) next = moment(n + 2, spare); work(next, Math.min(next.jobs.length, Math.ceil(next.jobs.length * f * 1.08))); }
      before = time; const p = A.out, r = B.out; for (let o = 0; o < N; o++) now[o] = p[o] + (r[o] - p[o]) * f; return now;
    };
  }

  // ---- colour: OKLCH. The zones differ in brightness on purpose, so the map reads without telling hues apart
  function colour(L, C, H) {
    for (;; C *= 0.9) { const a = C * Math.cos(H * TAU / 360), b = C * Math.sin(H * TAU / 360), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (C < 0.002 || rgb.every(v => v > -0.002 && v < 1.002)) { const [r, g, e] = rgb.map(v => { v = clamp(v); return Math.round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }); return (255 << 24 | e << 16 | g << 8 | r) >>> 0; } }
  }
  const ICE = 5, CLOUD = 6, AIR = 7, LOW = 8, UNDER = 9, PLANT = 10, THICK = 11, SCAR = 12, FIRE = 13, GLOW = 14, BOLT = 15, LIT = 16;      // the inks: five zones, ice, cloud, air, the lower layer of clouds, the underside of clouds, plants, thick growth, burnt land, fire, a lit cloud, lightning; then the same again in the shade
  const TINTS = { white: 'White', tinted: 'Tinted', dark: 'Dark' }, isCloud = i => i === CLOUD || i === LOW || i === UNDER, sky = (tint, h, far) => { const [l, k, H] = { white: [0.965, 0.022, h], tinted: [0.86, 0.085, far], dark: [0.4, 0.035, far] }[tint], low = tint === 'dark' ? 0.09 : -0.09; return [[l, k, H], [l + low, k * 1.2, H], [l - (tint === 'dark' ? 0.09 : 0.14), k * 1.5 + 0.01, H]]; };
  const dusk = (l, k, h) => colour(l * 0.7 + 0.045, k * 0.8 + 0.012, h);
  // the other grounds go from dark to light in five steps; each kind has its own range: [darkest .. lightest], how vivid
  const RANGE = { bands: v => [[0.45 + 0.12 * v, 0.58 + 0.08 * v, 0.7, 0.81, 0.91], 0.7], calm: v => [[0.64, 0.7, 0.76, 0.82, 0.88].map(l => l - 0.12 * v), 0.6], haze: v => [[0.7, 0.735, 0.77, 0.805, 0.86].map(l => l - 0.16 * v), 0.8], deep: v => [[0.3, 0.42, 0.475, 0.53, 0.9].map(l => l + 0.1 * v), 1.2], ember: () => [[0.31, 0.44, 0.57, 0.71, 0.87], 1], rust: v => [[0.33, 0.45, 0.57, 0.65, 0.78].map(l => l + 0.06 * v), 0.85], stone: () => [[0.4, 0.52, 0.64, 0.76, 0.91], 0.25], basin: () => [[0.29, 0.45, 0.6, 0.73, 0.9], 0.5], cracks: () => [[0.4, 0.53, 0.72, 0.83, 0.92], 0.55], vents: () => [[0.27, 0.48, 0.64, 0.78, 0.9], 0.9], dunes: v => [[0.36, 0.55, 0.66, 0.76, 0.87].map(l => l + 0.04 * v), 0.9] };
  const extra = (c, tint) => { const { hue, vivid, light } = c.plant || { hue: c.hue + 150, vivid: 0.09, light: 0.44 }; return [[light, vivid, hue], [light - 0.1, vivid * 0.9, hue + 8], [0.2, 0.02, hue], [0.84, 0.16, 65], tint === 'dark' ? [0.72, 0.06, 285] : [0.93, 0.11, 100], [0.985, 0.03, 100]]; }, shines = i => i === FIRE || i === GLOW || i === BOLT;      // what shines is as bright in the shade
  function palette(c, kind, tint = 'white') {
    const far = c.cloud ?? null;
    if (RANGE[kind]) { const [L, k] = RANGE[kind](c.hue * 7.13 % 1), odd = Math.abs(c.far) >= 100 && !['haze', 'calm', 'deep'].includes(kind) ? 1 : -1, V = Math.max(c.vivid, 0.07) * k, clouds = sky(tint, c.hue, far ?? c.hue + c.far), set = [...L.map((l, i) => [l, V * [0.9, 1, 1, 0.85, 0.45][i], i === odd ? c.hue + c.far : c.hue + c.drift * (i - 1) * 0.6]), [0.94, 0.02, c.hue], clouds[0], [0.8, Math.max(0.06, V), c.hue], clouds[1], clouds[2], ...extra(c, tint)]; return Uint32Array.from([...set.map(v => colour(...v)), ...set.map(([l, k, h], i) => shines(i) ? colour(l, k, h) : isCloud(i) ? dusk(l, k, h) : i === ICE ? colour(0.72, 0.02 + V * 0.2, c.hue) : colour(l * 0.64 + 0.02, k * 0.85, h + 8))]); }
    const L = c.pale ? [0.62, 0.72, 0.93, 0.82, 0.55] : [0.36, 0.47, 0.88, 0.74, 0.56], sea = c.hue, land = c.hue + c.far, clouds = sky(tint, land + c.drift, far ?? sea), set = [[L[0], c.vivid, sea], [L[1], c.vivid * 0.95, sea - 8 * Math.sign(c.far)], [L[2], c.vivid * 0.65, land + c.drift * 0.5], [L[3], c.vivid * 0.95, land], [L[4], c.vivid * 0.75, land - c.drift], [0.93, 0.035, sea], clouds[0], [0.8, Math.max(0.06, c.vivid * 0.9), sea], clouds[1], clouds[2], ...extra(c, tint)];
    return Uint32Array.from([...set.map(v => colour(...v)), ...set.map(([l, k, h], i) => shines(i) ? colour(l, k, h) : isCloud(i) ? dusk(l, k, h) : i === ICE ? colour(0.72, 0.02 + c.vivid * 0.15, sea) : colour(l * 0.64 + 0.02, k * 0.85, h + 8))]);
  }
  function random(seed) {
    const R = rng(seed), pick = a => a[R() * a.length | 0], ground = pick(Object.keys(GROUNDS).filter(k => k !== 'dunes')), giant = GIANTS.includes(ground), clouds = giant || R() < 0.25 ? 'none' : pick(Object.keys(KIND)), share = clouds === 'none' ? 0.2 : KIND[clouds].cover || 0.25;
    return { seed, ground, size: pick([0.75, 1, 1, 1.35]), sea: 0.3 + 0.4 * R(), craters: ground !== 'craters' && !giant && R() < 0.18, ice: !giant && R() < 0.35 ? 0.05 + 0.14 * R() : 0, clouds, cover: share * (0.6 + 0.8 * R()), pace: 1, soft: 0.25, shade: 'thin', flat: 0.6,
      colours: { hue: R() * 360, far: pick([-1, 1]) * pick([35, 60, 100, 140, 180]), drift: pick([-1, 1]) * (15 + 40 * R()), vivid: pick([0.05, 0.08, 0.11, 0.14, 0.18]), pale: R() < 0.25 }, air: R() < 0.4 ? pick([0.03, 0.06, 0.06, 0.12]) : 0, ring: R() < (giant ? 0.4 : 0.1) ? { from: 1.35 + 0.2 * R(), to: 1.75 + 0.4 * R() } : null, moons: R() < 0.25 ? 1 + (R() * 2 | 0) : 0, roll: (R() - 0.5) * 0.9, tip: (R() < 0.5 ? -1 : 1) * (0.16 + 0.24 * R()), sun: Math.PI * (1.12 + 0.26 * R()), deep: pick([0, 1, 1, 1, 2]), tint: pick(['white', 'white', 'white', 'white', 'tinted', 'dark']), over: clouds !== 'none' && R() < 0.22 ? pick(['streaks', 'flocks', 'ripples', 'fog'].filter(k => k !== clouds)) : 'none' };
  }

  let even = null;
  function blueNoise() {      // void and cluster: every new dot goes where there is the most room, so there is neither a grid nor a clump
    if (even) return even; const N = 128, M = N * N, R = rng(5), room = new Float32Array(M), rank = new Float32Array(M), used = new Uint8Array(M), D = 7, bump = []; for (let y = -D; y <= D; y++) for (let x = -D; x <= D; x++) bump.push([x, y, Math.exp(-(x * x + y * y) / 4.5)]);
    const put = (o, s) => { const X = o % N, Y = o / N | 0; for (const [x, y, v] of bump) room[(Y + y & N - 1) * N + (X + x & N - 1)] += s * v; used[o] = s > 0 ? 1 : 0; }, best = (u, sign) => { let b = -1, v = Infinity; for (let o = 0; o < M; o++) if (used[o] === u && room[o] * sign < v) { v = room[o] * sign; b = o; } return b; };
    const first = M / 10 | 0; let n = 0; while (n < first) { const o = R() * M | 0; if (!used[o]) { put(o, 1); n++; } } for (let i = 0; i < 4000; i++) { const a = best(1, -1); put(a, -1); const b = best(0, 1); put(b, 1); if (a === b) break; }
    const start = used.slice(), was = room.slice(); for (let i = first - 1; i >= 0; i--) { const o = best(1, -1); put(o, -1); rank[o] = i; } used.set(start); room.set(was); for (let i = first; i < M; i++) { const o = best(0, 1); put(o, 1); rank[o] = i; } return even = rank.map(v => (v + 0.5) / M);
  }

  const SHADES = { none: 'None', thin: 'Thin edge', wide: 'Wide', night: 'Night side' }, WIDE = { none: 0, thin: 0.16, wide: 0.42, night: 0.95 }, TALL = [0.3, 1, 1.75], kept = new Map();
  const once = (key, f) => { let v = kept.get(key); if (!v) { v = f(); if (kept.size > 70) kept.delete(kept.keys().next().value); kept.set(key, v); } return v; };
  function view(spec, size, W = size > 400 ? 1024 : 512) {
    const V = 512, tall = k => k === 'none' ? 1 : 1 + ((KIND[k].high || 1.12) - 1) * TALL[spec.deep], G = once(['g', spec.seed, spec.ground, spec.size, spec.sea, spec.craters, spec.ice, spec.plants, spec.belt, spec.burn, spec.cold && [spec.sun, spec.roll, spec.tip], W].join(), () => ground(spec, W)), skies = [[spec.clouds, spec.seed, spec.cover, LOW, 1.35], [spec.over, spec.seed + 500, 0.18, CLOUD, 1.75]].filter(([k]) => k !== 'none').map(([clouds, seed, cover, ink, pace], n, all) => { const mine = { ...spec, clouds, seed, cover }; return { at: once(['c', seed, clouds, cover, spec.pace, clouds === 'ripples' && spec.size].join(), () => ({ at: weather(mine, V) })).at, ink: all.length > 1 ? ink : CLOUD, pace, top: tall(clouds) * (n ? 1.02 : 1), map: null }; }), topmost = Math.max(1, ...skies.map(s => s.top));
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const ctx = canvas.getContext('2d'), im = ctx.createImageData(size, size), px = new Uint32Array(im.data.buffer), all = size * size, inks = palette(spec.colours, spec.ground, spec.tint), [RIM, FLOOR] = RANGE[spec.ground] ? [3, 1] : [2, 1], B = blueNoise();
    if (spec.cold === 'night') inks[LIT + ICE] = colour(0.4, 0.045, 250);      // ice that never sees the sun
    const { ring } = spec, R = rng(spec.seed + 3), moons = Array.from({ length: spec.moons }, () => { const far = ring ? ring.to * 0.93 : 1.26 + 0.12 * R(), r = (0.055 + 0.05 * R()) * (spec.moon || 1), at = R() * TAU, speed = 0.6 + R() * 0.8; R(); return { far, r, at, speed }; }), r = size / 2 / Math.max(1.14, topmost + 0.01, 1 + spec.air * 1.75, ring ? ring.to + 0.09 : 0, spec.moons ? Math.max(1.45, ...moons.map(m => m.far + m.r + 0.01)) : 0), mid = size / 2, cr = Math.cos(spec.roll), sr = Math.sin(spec.roll), ct = Math.cos(spec.tip), st = Math.sin(spec.tip), sx = Math.cos(spec.sun), sy = Math.sin(spec.sun), wide = WIDE[spec.shade];
    const place = (a, b, d, flat, k, W) => { const H = W / 2, t = mix(Math.asin(Math.min(1, d)), d * 1.2, flat), s = d ? Math.sin(t) / d : 0, x = a * s, y = b * s, z = Math.cos(t), p = x * cr + y * sr, q = y * cr - x * sr, Y = q * ct - z * st, Z = q * st + z * ct; k.lon.push(((Math.atan2(Z, p) / TAU + 1) % 1) * W); k.row.push(clamp(Math.acos(clamp(-Y, -1, 1)) / Math.PI * H - 0.5, 0, H - 1.001)); };
    const made = () => ({ at: [], lon: [], row: [], less: [] }), low = made(), high = skies.map(made), air = { at: [], p: [], bin: [] }, BINS = 720, LANES = 56, HAZE = 0.1, wideRing = ring ? ring.to - ring.from : 1, STEPS = 1024, part = () => ({ at: [], p: [], mist: [], ink: [], lane: [], turn: [] }), near = part(), behind = part(), dim = new Uint8Array(all), grain = new Float32Array(all);
    for (let Y = 0; Y < size; Y++) for (let X = 0; X < size; X++) {
      const o = Y * size + X, n = grain[o] = B[(Y & 127) * 128 + (X & 127)], a = (X + 0.5 - mid) / r, b = (Y + 0.5 - mid) / r, d = Math.hypot(a, b);
      if (wide && Math.hypot(a - sx * wide, b - sy * wide) > 1 + (n - 0.5) * (0.05 + wide * 0.3) + (d > 1 ? 0.075 * wide : 0)) dim[o] = LIT;      // the shade is a second circle laid over the first, not light on a ball
      if (d <= 1) { low.at.push(o); place(a, b, d, spec.flat, low, W); } skies.forEach(({ top }, n) => { if (d < top) { high[n].at.push(o); high[n].less.push(4.5 * clamp((d - 1) / (top - 1)) ** 1.7); place(a, b, d, Math.max(0.85, spec.flat), high[n], V); } });      // clouds are laid over the edge and end there in round heaps
      // air: a shell around the planet. At the edge one looks through most of it, so it veils the ground there, and thins out into space; more of it on the bright side
      if (spec.air) { const deep = 0.1 + spec.air * 3.2, far = spec.air * 1.7, p = (d <= 1 ? clamp((d - 1 + deep) / deep) ** 2.1 : clamp(1 - (d - 1) / far) ** 1.7) * 0.82 * mix(0.28, 1, step(-0.75, 0.65, (a * sx + b * sy) / (d || 1))); if (p > 0.012) { air.at.push(o); air.p.push(p); air.bin.push((Math.atan2(b, a) / TAU + 1) % 1 * BINS | 0); } }
      if (ring) { const y = b * cr - a * sr, x = a * cr + b * sr, c = y / st, e = Math.hypot(x, c); if (e > ring.from - HAZE && e < ring.to + HAZE && (c * ct > 0 || d > 1)) {      // how dense the ring is here: soft at both ends and around the gaps
        const t = (e - ring.from) / (ring.to - ring.from), v = noise(t * 7 + spec.seed % 97, 0.5, 0.5), p = step(-HAZE / wideRing, 0.34, t) * step(1 + HAZE / wideRing, 0.6, t) * (1 - 0.5 * step(-0.05, 0.45, noise(t * 9 + 40, spec.seed % 97, 0.5))) * (0.74 + 0.5 * v), k = c * ct > 0 ? near : behind, mist = 0.55 * step(-HAZE / wideRing, 0.45, t) * step(1 + HAZE / wideRing, 0.5, t), w = v + (B[((Y + 77) & 127) * 128 + ((X + 19) & 127)] - 0.5) * 0.7;
        if (p > 0.01 || mist > 0.01) { k.at.push(o); k.p.push(p); k.mist.push(mist); k.ink.push(w > 0.12 ? 2 : w > -0.25 ? 3 : 4); k.lane.push(clamp(t, 0, 0.999) * LANES | 0); k.turn.push((Math.atan2(c, x) / TAU + 1) % 1 * STEPS); } } }
    }
    const pack = k => ({ at: Int32Array.from(k.at), lon: Float32Array.from(k.lon), row: Float32Array.from(k.row), less: Float32Array.from(k.less) }), lo = pack(low), his = high.map(pack), airs = { at: Int32Array.from(air.at), p: Float32Array.from(air.p), bin: Uint16Array.from(air.bin) }, thick = new Float32Array(BINS), cloudy = new Uint8Array(all), second = Float32Array.from(grain, (_, o) => B[((o / size | 0) + 31 & 127) * 128 + (o % size + 53 & 127)]), ux = -sx * r * 0.034, uy = -sy * r * 0.034;
    // the ring is made of loose pieces in lanes, the inner lanes faster than the outer ones. pieces: how much there is at each place of a lane, clumps and single pieces
    const pieces = ring ? new Float32Array(LANES * STEPS) : null, speed = ring ? Float32Array.from({ length: LANES }, (_, i) => 0.03 * (ring.from / mix(ring.from, ring.to, i / LANES)) ** 1.5) : null;
    if (ring) { const R = rng(spec.seed + 21); for (let i = 0; i < LANES; i++) for (let j = 0; j < STEPS; j++) { const a = j / STEPS * TAU, one = R(); pieces[i * STEPS + j] = one > 0.985 ? 9 : 0.72 + 0.4 * one + 0.6 * noise(Math.cos(a) * 5 + 50, Math.sin(a) * 5, i * 0.35); } }
    // the mist lies over the pieces: it knows no bands and no gaps, and has one colour between those of the bands
    const third = ring ? Float32Array.from(grain, (_, o) => B[((o / size | 0) + 90 & 127) * 128 + (o % size + 101 & 127)]) : null, between = [0, 8, 16].reduce((s, b) => s | Math.round(((inks[2] >>> b & 255) + (inks[3] >>> b & 255) * 2 + (inks[4] >>> b & 255)) / 4) << b, 255 << 24) >>> 0;
    function rings(k, time) {
      for (let i = 0, n = k.at.length; i < n; i++) { const o = k.at[i], l = k.lane[i]; if (k.mist[i] > third[o]) { px[o] = between; continue; } const v = pieces[l * STEPS + ((k.turn[i] - time * speed[l] / TAU * STEPS) & STEPS - 1)]; if (v === 9 ? k.p[i] > 0.06 : k.p[i] * v > second[o]) px[o] = inks[v === 9 ? 2 : k.ink[i]]; }
    }
    moons.forEach((m, i) => { m.land = moonscape(spec.seed * 3 + i * 71 + 11, Math.max(2, m.r * r), spec.colours.hue); });
    const { e, river, pit, ice, green, burnt } = G, soft = spec.soft, spin = clamp(spec.spin ?? 1, 0, 2), wind = spec.wind ?? 1, { tide = 0, frost } = spec;      // never faster than one turn a minute
    // lightning: now and then a cloud lights up from inside, with a bolt across it. Each place flashes at most once every few seconds, and softly
    const storms = Array.from({ length: spec.bolts ? 4 : 0 }, (_, i) => ({ every: 2.2 + 0.9 * i, slot: -1, i, spot: null }));
    function lightning(time) {
      for (const S of storms) {
        const v = time / S.every + S.i * 0.37, slot = Math.floor(v), u = (v - slot) * S.every; if (u > 0.7) continue;
        if (S.slot !== slot) { S.slot = slot; S.spot = null; const R = rng(spec.seed + slot * 13 + S.i * 997); for (let t = 0; t < 40 && !S.spot; t++) { const a = R() * TAU, d = Math.sqrt(R()) * 0.9 * r, x = mid + d * Math.cos(a) | 0, y = mid + d * Math.sin(a) | 0; if (cloudy[y * size + x]) S.spot = { x, y, R: r * (0.13 + 0.1 * R()), lines: bolt(R, x, y, r * (0.16 + 0.12 * R())) }; } }
        if (!S.spot) continue; const { x, y, R, lines } = S.spot, power = u < 0.12 ? u / 0.12 : 1 - (u - 0.12) / 0.58;
        for (let Y = Math.max(0, y - R | 0); Y < Math.min(size, y + R); Y++) for (let X = Math.max(0, x - R | 0); X < Math.min(size, x + R); X++) { const o = Y * size + X; if (cloudy[o] && power * 1.25 * (1 - ((X - x) ** 2 + (Y - y) ** 2) / (R * R)) > second[o]) px[o] = inks[GLOW]; }
        if (u < 0.4) for (const o of lines) px[o] = inks[BOLT];
      }
    }
    function bolt(R, x, y, long) {      // a crooked line with a branch or two, two pixels wide
      const out = [], walk = (x, y, a, long, forks) => { let gone = 0; while (gone < long) { const s = long * (0.1 + 0.12 * R()), b = a + (R() - 0.5) * 1.9; for (let t = 0; t < s; t += 0.5) { const X = x + t * Math.cos(b) | 0, Y = y + t * Math.sin(b) | 0; if (Math.hypot(X - mid, Y - mid) < r) out.push(Y * size + X, Y * size + X + 1); } x += s * Math.cos(b); y += s * Math.sin(b); gone += s; if (forks && R() < 0.4) { forks--; walk(x, y, a + (R() < 0.5 ? -0.9 : 0.9), long * 0.35, 0); } } }, a = R() * TAU; walk(x - long * 0.4 * Math.cos(a), y - long * 0.4 * Math.sin(a), a, long, 2); return out;
    }
    function draw(time = 0) {
      const angle = time * 0.05 * spin, shift = v => ((v / TAU % 1) + 1) % 1 * W, s = shift(-angle); px.fill(0); cloudy.fill(0); if (ring) rings(behind, time);
      for (let i = 0, n = lo.at.length; i < n; i++) {
        const o = lo.at[i], y = lo.row[i], j = y | 0, v = y - j; let x = lo.lon[i] + s; if (x >= W) x -= W; const a = x | 0, u = x - a, b = a + 1 === W ? 0 : a + 1, p = j * W, A = p + a, C = p + b, D = A + W, E = C + W, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, g = (grain[o] - 0.5) * soft;
        let raw = e[A] * w0 + e[C] * w1 + e[D] * w2 + e[E] * w3 + g * 1.6; if (tide && raw < 2.6) raw += tide * Math.sin(time * 0.4); let z = raw | 0; if (z > 4) z = 4; else if (z < 0) z = 0;
        if (frost && dim[o] && raw > 2.2) z = ICE;      // the night freezes, the morning thaws
        if (green) {
          const n = (grain[o] - 0.5) * 1.5, v = green[A] * w0 + green[C] * w1 + green[D] * w2 + green[E] * w3; if (v > n && !(tide && raw < 2)) z = v > 2.6 + n ? THICK : PLANT;
        }
        if (burnt && (!green || green[A] > -2.5)) {
          const S = burnt.scar, v = S[A] * w0 + S[C] * w1 + S[D] * w2 + S[E] * w3 + g * 0.2, t = (time / 110 + burnt.when[A]) % 1, edge = 1 - Math.min(1, t / 0.25); if (v > 0 && v > edge && second[o] > step(0.55, 1, t)) z = t < 0.25 && v < edge + 0.09 ? FIRE : SCAR;
        }
        if (river && river[A] * w0 + river[C] * w1 + river[D] * w2 + river[E] * w3 > g) z = 1;
        if (pit) { const { rim, floor, dark } = pit, k = g * 0.9; if (rim[A] * w0 + rim[C] * w1 + rim[D] * w2 + rim[E] * w3 > k) z = dark[A] * w0 + dark[C] * w1 + dark[D] * w2 + dark[E] * w3 > k ? 0 : floor[A] * w0 + floor[C] * w1 + floor[D] * w2 + floor[E] * w3 > k ? FLOOR : RIM; }
        if (ice && ice[A] * w0 + ice[C] * w1 + ice[D] * w2 + ice[E] * w3 > g * 2) z = ICE;
        px[o] = inks[z + dim[o]];
      }
      if (spec.air) {      // swells and thins slowly, and wanders around the edge
        for (let i = 0; i < BINS; i++) { const a = i / BINS * TAU - time * 0.04, x = Math.cos(a), y = Math.sin(a); thick[i] = clamp(0.95 + 1.1 * noise(x * 1.6 + 7, y * 1.6, time * 0.13) + 0.6 * noise(x * 5, y * 5 + 30, time * 0.24), 0.2, 1.8); }
        for (let i = 0, n = airs.at.length; i < n; i++) { const o = airs.at[i]; if (airs.p[i] * thick[airs.bin[i]] > second[o]) px[o] = inks[AIR + dim[o]]; }
      }
      skies.forEach((S, m) => {
        const now = S.at(time), hi = his[m], c = shift(-time * 0.05 * (spin + (S.pace - 1) * wind)) * V / W, mark = m + 1;
        for (let i = 0, n = hi.at.length; i < n; i++) { const o = hi.at[i], y = hi.row[i], j = y | 0, v = y - j; let x = hi.lon[i] + c; if (x >= V) x -= V; const a = x | 0, u = x - a, b = a + 1 === V ? 0 : a + 1, p = j * V; if ((now[p + a] * (1 - u) + now[p + b] * u) * (1 - v) + (now[p + V + a] * (1 - u) + now[p + V + b] * u) * v - hi.less[i] > (grain[o] - 0.5) * soft * 2.4 + soft * 0.4) { cloudy[o] = mark; px[o] = inks[S.ink + dim[o]]; } }
        if (spec.deep === 2) for (let i = 0, n = hi.at.length; i < n; i++) { const o = hi.at[i]; if (cloudy[o] !== mark) continue; const k = 0.55 + 0.75 * second[o], q = o + Math.round(uy * k) * size + Math.round(ux * k); if (q < 0 || q >= all || cloudy[q] !== mark) px[o] = inks[UNDER + dim[o]]; }      // towering clouds show a darker underside
      });
      if (storms.length) lightning(time);
      if (spec.air && skies.length) for (let i = 0, n = airs.at.length; i < n; i++) { const o = airs.at[i]; if (cloudy[o] && airs.p[i] * thick[airs.bin[i]] * 0.42 > second[o]) px[o] = inks[AIR + dim[o]]; }      // clouds stand higher, so there is less air in front of them
      if (ring) rings(near, time);
      for (const M of moons) { const a = M.at + time * 0.05 * M.speed, p = Math.cos(a) * M.far, q = Math.sin(a) * M.far, b = q * st, x = p * cr - b * sr, y = p * sr + b * cr, R2 = Math.max(2, M.r * r), cx = mid + x * r, cy = mid + y * r; for (let Y = Math.max(0, Math.floor(cy - R2)); Y <= Math.min(size - 1, cy + R2); Y++) for (let X = Math.max(0, Math.floor(cx - R2)); X <= Math.min(size - 1, cx + R2); X++) { const u = (X + 0.5 - cx) / R2, v = (Y + 0.5 - cy) / R2, o = Y * size + X; if (Math.hypot(u, v) > 1 || (q * ct < 0 && (px[o] >>> 24 || Math.hypot(X + 0.5 - mid, Y + 0.5 - mid) < r))) continue; 
        const d = Math.hypot(u, v), t = mix(Math.asin(Math.min(1, d)), d * 1.2, spec.flat), s = d ? Math.sin(t) / d : 0, A = (u * cr + v * sr) * s, C = (v * cr - u * sr) * s, D = Math.cos(t);      // it always turns the same side to its planet
        px[o] = M.land.inks[M.land.at(A, C * ct - D * st, C * st + D * ct, a) + (wide && Math.hypot(u - sx * 0.45, v - sy * 0.45) > 1 + (grain[o] - 0.5) * 0.22 ? 5 : 0)]; } }
      ctx.putImageData(im, 0, 0);
    }
    return { canvas, draw, spec };
  }
  return { random, ground, weather, moonscape, view, GIANTS, GROUNDS, CLOUDS, KIND, TINTS, SHADES, MOONS, tools: { rng, noise, fbm, blueNoise, colour } };      // tools: for star.js
})();
if (typeof module !== 'undefined') module.exports = Planet;
