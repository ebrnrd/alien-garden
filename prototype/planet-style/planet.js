// Planet: a planet made only by algorithms and drawn flat, like a map: every zone is one plain colour, nothing is lit or embossed.
//   random(seed):               a description: { seed, ground, craters, ice, clouds, over, cover, deep, tint, pace, soft, shade, flat, air, ring, moons, colours, ... }
//   view(spec, size):           → { canvas, draw(seconds) }: turns, and its clouds drift and change shape
//   GROUNDS, CLOUDS, SHADES:    what there is to choose from, key → name
// The ground is a smooth field e, cut into five zones when it is drawn (0 deep, 1 shallow, 2 shore, 3 low, 4 high). Rivers, craters and ice are fields of their own: above 0 means inside.
'use strict';
const Planet = (() => {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
  const rng = s => { s = Math.imul(s ^ 0x9e3779b9, 0x85ebca6b) >>> 0; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

  // ---- noise in space, so that it closes around the ball without a seam
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; };
  function noise(x, y, z) {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), X = x - i, Y = y - j, Z = z - k, u = X * X * X * (X * (X * 6 - 15) + 10), v = Y * Y * Y * (Y * (Y * 6 - 15) + 10), w = Z * Z * Z * (Z * (Z * 6 - 15) + 10);
    const g = (a, b, c) => { const h = hash(i + a, j + b, k + c) * 12 | 0, p = h < 8 ? X - a : Y - b, q = h < 4 ? Y - b : Z - c; return (h & 1 ? -p : p) + (h & 2 ? -q : q); }, e = (b, c) => { const p = g(0, b, c); return p + (g(1, b, c) - p) * u; }, l = (c) => { const p = e(0, c); return p + (e(1, c) - p) * v; }, n = l(0); return (n + (l(1) - n) * w) * 1.45;
  }
  const fbm = (x, y, z, n) => { let s = 0, a = 1, all = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); all += a; a *= 0.5; x = x * 2.03 + 7.1; y = y * 2.03 + 3.7; z = z * 2.03 + 5.3; } return s / all; };
  function each(W, f) { const H = W / 2; for (let j = 0; j < H; j++) { const la = (j + 0.5) / H * Math.PI, y = -Math.cos(la), r = Math.sin(la); for (let i = 0; i < W; i++) { const lo = i / W * TAU; f(r * Math.cos(lo), y, r * Math.sin(lo), j * W + i); } } }
  const map = (W, f) => { const a = new Float32Array(W * W / 2); each(W, (x, y, z, o) => { a[o] = f(x, y, z, o); }); return a; };
  const direction = R => { const y = R() * 2 - 1, a = R() * TAU, r = Math.sqrt(1 - y * y); return [r * Math.cos(a), y, r * Math.sin(a)]; };
  // the value below which this part of the ball lies
  const below = (a, part) => { const s = []; for (let o = 0; o < a.length; o += 37) s.push(a[o]); s.sort((p, q) => p - q); return s[Math.min(s.length - 1, part * s.length | 0)]; };

  // ---- grounds
  const GROUNDS = { land: 'Continents', rivers: 'Rivers', craters: 'Craters', agate: 'Agate', bands: 'Banded giant', calm: 'Calm giant', haze: 'Hazy giant', deep: 'Stormy giant', ember: 'Glowing veins', rust: 'Dust and canyons', stone: 'Grey stone', basin: 'Pale basin', cracks: 'Cracked ice', vents: 'Volcanoes' };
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
  };
  function ground(spec, W) {
    const R = rng(spec.seed * 7 + 1), q = R() * 90, { size } = spec; let e, river = null, pit = null, ice = null;
    if (MORE[spec.ground]) ({ e, river = null, pit = null } = MORE[spec.ground](W, R, q, size, spec.seed));
    else if (spec.ground === 'land' || spec.ground === 'rivers') { const l = continents(W, q, size * (spec.ground === 'rivers' ? 1.3 : 1), spec.ground === 'rivers' ? Math.min(spec.sea, 0.34) : spec.sea); inland(W, q, size, l); e = l.e; if (spec.ground === 'rivers') river = rivers(W, q, l.h); }
    else if (spec.ground === 'agate') { const k = 5.5 / size; e = map(W, (x, y, z) => { const a = fbm(x * 1.2 + q, y * 1.2, z * 1.2, 2), b = fbm(x * 1.3 + a * 1.3, y * 1.6 + q, z * 1.3 + a, 4), v = b * k; return 2.5 + 1.75 * Math.sin(v * 1.9) + 0.75 * Math.sin(v * 5.3 + 1); }); }
    else { const k = 1.5 / size, h = map(W, (x, y, z) => { const w = 0.5 * fbm(x * 2 + q, y * 2, z * 2, 3); return fbm(x * k + w + q, y * k + w, z * k, 6); }), a = below(h, 0.3), b = below(h, 0.72); e = h.map(v => 3 + clamp((v - a) * 12, -0.5, 0.5) + clamp((v - b) * 12 + 0.5, 0, 1)); }
    const solid = !GIANTS.includes(spec.ground); if (spec.ground === 'craters' || (spec.craters && solid && !pit)) pit = pits(W, spec.seed, size, spec.ground === 'craters' ? 150 : 34);
    if (spec.ice && solid) ice = map(W, (x, y, z) => (Math.abs(y) - 1 + spec.ice + 0.1 * fbm(x * 3.5, y * 3.5 + q, z * 3.5, 5)) * 22);
    return { e, river, pit, ice };
  }

  // ---- clouds. Every layer has two maps, blended in a circle: the shapes grow, join and dissolve for ever, without a jump
  const CLOUDS = { none: 'None', puffs: 'Puffs', flocks: 'Small flocks', heaps: 'Great heaps', streaks: 'Streaks', belts: 'Belts', fronts: 'Long fronts', whirls: 'Whirlwinds', ripples: 'Ripples', veil: 'Broken cover', fog: 'Thin haze' };
  // a, b: size along and across the latitudes. big, mid: broad and middle shapes. bump: how much they are made of round heaps, fine: how small these are
  const KIND = {
    puffs: { bump: 0.42 }, streaks: { a: 0.7, b: 4.6, bump: 0.1, high: 1.06 }, veil: { a: 0.85, b: 1.6, bump: 0.3, high: 1.07, cover: 0.65 },
    flocks: { a: 1, b: 1.2, big: 0.75, mid: 0.4, bump: 0.8, fine: 2.3, high: 1.05, cover: 0.2 }, heaps: { a: 0.75, b: 0.95, big: 0.6, mid: 0.2, bump: 0.95, fine: 0.55, high: 1.16, cover: 0.2 }, belts: { a: 0.8, b: 1.9, big: 0.5, bump: 0.45, belts: 0.62, high: 1.08, cover: 0.3 },
    fronts: { a: 0.8, b: 1.1, ridge: true, mid: 0.3, bump: 0.3, high: 1.08, cover: 0.2 }, whirls: { a: 1.1, b: 1.8, big: 0.7, mid: 0.85, bump: 0.16, eyes: true, high: 1.06, cover: 0.33 }, ripples: { a: 0.8, b: 1, big: 1.1, mid: 0.2, bump: 0, wave: 0.5, high: 1.04, cover: 0.24 }, fog: { a: 0.8, b: 2.6, bump: 0.08, high: 1.03, cover: 0.45, gain: 1.1 },
  };
  function heaps(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let d = 9; for (let c = -1; c <= 1; c++) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const h = hash(i + a, j + b, k + c) * 4096, p = i + a + (h % 1) - x, q = j + b + (h % 16) / 16 - y, r = k + c + h / 4096 - z, e = p * p + q * q + r * r; if (e < d) d = e; } return 1 - Math.min(1, d * 1.5); }
  function weather(spec, W) {
    if (spec.clouds === 'none') return null; const R = rng(spec.seed + 77), q = R() * 90, { a = 1, b = 1.35, big = 1, mid = 0.5, bump = 0.4, fine = 1, belts = 0, ridge = false, eyes = false, wave = 0, gain = 7 } = KIND[spec.clouds], N = W * W / 2;
    // whirlwinds bend the place where a cloud is looked up, so everything around them is drawn into a spiral
    const whirl = eyes ? eyesOf(R, 5 + R() * 4 | 0, 0.2, 0.4, 0.3, 0.7).map(e => (e[3] = Math.abs(e[3]) * Math.sign(e[1] || 1), e)) : null, over = f => whirl ? whirled(W, whirl, 5, q, f) : map(W, f);
    const layer = (k, s) => over((x, y, z) => fbm(x * k * a + s + q, y * k * b, z * k * a, 2)), heap = (k, s) => bump ? over((x, y, z) => heaps(x * k * fine * a + s + q, y * k * fine * b, z * k * fine * a)) : new Float32Array(N), [A, B, C, D, E, F, G, I] = [layer(1.7, 0), layer(1.7, 31), layer(4, 60), layer(4, 97), heap(5.5, 130), heap(5.5, 171), heap(11, 210), heap(11, 260)];
    let where = null, P = null, Q = null; if (belts) { const n = 5 + R() * 5, p = R() * TAU; where = map(W, (x, y, z) => belts * Math.sin(y * n + p + 0.5 * fbm(x * 2 + q, y * 2, z * 2, 2))); }
    if (whirl) where = map(W, (x, y, z) => { let v = 0; for (const [e, f, g, , k] of whirl) { const t = (1 - e * x - f * y - g * z) * k; if (t < 5) v += 0.6 * Math.exp(-t * 0.9) - 2 * Math.exp(-t * 70); } return v; });
    if (wave) { const g = direction(R), f = (x, y, z) => (x * g[0] + y * g[1] + z * g[2]) * 46 / spec.size + 5 * fbm(x * 1.7 + q, y * 1.7, z * 1.7, 2); P = map(W, (x, y, z) => wave * Math.cos(f(x, y, z))); Q = map(W, (x, y, z) => wave * Math.sin(f(x, y, z))); }
    const now = new Float32Array(N), mixed = t => { const w = t * spec.pace, a0 = big * Math.cos(w * 0.045), b0 = big * Math.sin(w * 0.045), a1 = mid * Math.cos(w * 0.09 + 2), b1 = mid * Math.sin(w * 0.09 + 2), s = Math.sin(w * 0.07) ** 2, u = Math.sin(w * 0.11 + 1) ** 2, a2 = bump * (1 - s), b2 = bump * s, a3 = bump * 0.5 * (1 - u), b3 = bump * 0.5 * u, p = Math.cos(w * 0.35), r = Math.sin(w * 0.35);
      for (let o = 0; o < N; o++) { const v = A[o] * a0 + B[o] * b0; now[o] = (ridge ? -2.2 * Math.abs(v) : v) + C[o] * a1 + D[o] * b1 + E[o] * a2 + F[o] * b2 + G[o] * a3 + I[o] * b3; } if (where) for (let o = 0; o < N; o++) now[o] += where[o]; if (P) for (let o = 0; o < N; o++) now[o] += P[o] * p + Q[o] * r; };
    let lim = 0; for (const t of [0, 25, 50]) { mixed(t / spec.pace); lim += below(now, 1 - spec.cover) / 3; }      // the same share of sky all the time
    return t => { mixed(t); for (let o = 0; o < N; o++) now[o] = (now[o] - lim) * gain; return now; };
  }

  // ---- colour: OKLCH. The zones differ in brightness on purpose, so the map reads without telling hues apart
  function colour(L, C, H) {
    for (;; C *= 0.9) { const a = C * Math.cos(H * TAU / 360), b = C * Math.sin(H * TAU / 360), l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3, rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
      if (C < 0.002 || rgb.every(v => v > -0.002 && v < 1.002)) { const [r, g, e] = rgb.map(v => { v = clamp(v); return Math.round(255 * (v < 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055)); }); return (255 << 24 | e << 16 | g << 8 | r) >>> 0; } }
  }
  const ICE = 5, CLOUD = 6, AIR = 7, LOW = 8, UNDER = 9, LIT = 10;      // the inks: five zones, ice, cloud, air, the lower layer of clouds, the underside of clouds; then the same again in the shade
  const TINTS = { white: 'White', tinted: 'Tinted', dark: 'Dark' }, isCloud = i => i === CLOUD || i === LOW || i === UNDER, sky = (tint, h, far) => { const [l, k, H] = { white: [0.965, 0.022, h], tinted: [0.86, 0.085, far], dark: [0.4, 0.035, far] }[tint], low = tint === 'dark' ? 0.09 : -0.09; return [[l, k, H], [l + low, k * 1.2, H], [l - (tint === 'dark' ? 0.09 : 0.14), k * 1.5 + 0.01, H]]; };
  const dusk = (l, k, h) => colour(l * 0.7 + 0.045, k * 0.8 + 0.012, h);
  // the other grounds go from dark to light in five steps; each kind has its own range: [darkest .. lightest], how vivid
  const RANGE = { bands: v => [[0.45 + 0.12 * v, 0.58 + 0.08 * v, 0.7, 0.81, 0.91], 0.7], calm: v => [[0.64, 0.7, 0.76, 0.82, 0.88].map(l => l - 0.12 * v), 0.6], haze: v => [[0.7, 0.735, 0.77, 0.805, 0.86].map(l => l - 0.16 * v), 0.8], deep: v => [[0.3, 0.42, 0.475, 0.53, 0.9].map(l => l + 0.1 * v), 1.2], ember: () => [[0.31, 0.44, 0.57, 0.71, 0.87], 1], rust: v => [[0.33, 0.45, 0.57, 0.65, 0.78].map(l => l + 0.06 * v), 0.85], stone: () => [[0.4, 0.52, 0.64, 0.76, 0.91], 0.25], basin: () => [[0.29, 0.45, 0.6, 0.73, 0.9], 0.5], cracks: () => [[0.4, 0.53, 0.72, 0.83, 0.92], 0.55], vents: () => [[0.27, 0.48, 0.64, 0.78, 0.9], 0.9] };
  function palette(c, kind, tint = 'white') {
    if (RANGE[kind]) { const [L, k] = RANGE[kind](c.hue * 7.13 % 1), odd = Math.abs(c.far) >= 100 && !['haze', 'calm', 'deep'].includes(kind) ? 1 : -1, V = Math.max(c.vivid, 0.07) * k, clouds = sky(tint, c.hue, c.hue + c.far), set = [...L.map((l, i) => [l, V * [0.9, 1, 1, 0.85, 0.45][i], i === odd ? c.hue + c.far : c.hue + c.drift * (i - 1) * 0.6]), [0.94, 0.02, c.hue], clouds[0], [0.8, Math.max(0.06, V), c.hue], clouds[1], clouds[2]]; return Uint32Array.from([...set.map(v => colour(...v)), ...set.map(([l, k, h], i) => isCloud(i) ? dusk(l, k, h) : i === ICE ? colour(0.72, 0.02 + V * 0.2, c.hue) : colour(l * 0.64 + 0.02, k * 0.85, h + 8))]); }
    const L = c.pale ? [0.62, 0.72, 0.93, 0.82, 0.55] : [0.36, 0.47, 0.88, 0.74, 0.56], sea = c.hue, land = c.hue + c.far, clouds = sky(tint, land + c.drift, sea), set = [[L[0], c.vivid, sea], [L[1], c.vivid * 0.95, sea - 8 * Math.sign(c.far)], [L[2], c.vivid * 0.65, land + c.drift * 0.5], [L[3], c.vivid * 0.95, land], [L[4], c.vivid * 0.75, land - c.drift], [0.93, 0.035, sea], clouds[0], [0.8, Math.max(0.06, c.vivid * 0.9), sea], clouds[1], clouds[2]];
    return Uint32Array.from([...set.map(v => colour(...v)), ...set.map(([l, k, h], i) => isCloud(i) ? dusk(l, k, h) : i === ICE ? colour(0.72, 0.02 + c.vivid * 0.15, sea) : colour(l * 0.64 + 0.02, k * 0.85, h + 8))]);
  }
  function random(seed) {
    const R = rng(seed), pick = a => a[R() * a.length | 0], ground = pick(Object.keys(GROUNDS)), giant = GIANTS.includes(ground), clouds = giant || R() < 0.25 ? 'none' : pick(Object.keys(KIND)), share = clouds === 'none' ? 0.2 : KIND[clouds].cover || 0.25;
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
  function view(spec, size) {
    const W = size > 400 ? 1024 : 512, V = 512, tall = k => k === 'none' ? 1 : 1 + ((KIND[k].high || 1.12) - 1) * TALL[spec.deep], G = once(['g', spec.seed, spec.ground, spec.size, spec.sea, spec.craters, spec.ice, W].join(), () => ground(spec, W)), skies = [[spec.clouds, spec.seed, spec.cover, LOW, 1.35], [spec.over, spec.seed + 500, 0.18, CLOUD, 1.75]].filter(([k]) => k !== 'none').map(([clouds, seed, cover, ink, pace], n, all) => { const mine = { ...spec, clouds, seed, cover }; return { at: once(['c', seed, clouds, cover, spec.pace, clouds === 'ripples' && spec.size].join(), () => ({ at: weather(mine, V) })).at, ink: all.length > 1 ? ink : CLOUD, pace, top: tall(clouds) * (n ? 1.02 : 1), map: null }; }), topmost = Math.max(1, ...skies.map(s => s.top));
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = size; const ctx = canvas.getContext('2d'), im = ctx.createImageData(size, size), px = new Uint32Array(im.data.buffer), all = size * size, inks = palette(spec.colours, spec.ground, spec.tint), [RIM, FLOOR] = RANGE[spec.ground] ? [3, 1] : [2, 1], B = blueNoise();
    const { ring } = spec, r = size / 2 / Math.max(1.14, topmost + 0.01, 1 + spec.air * 1.75, ring ? ring.to : 0, spec.moons ? 1.45 : 0), mid = size / 2, cr = Math.cos(spec.roll), sr = Math.sin(spec.roll), ct = Math.cos(spec.tip), st = Math.sin(spec.tip), sx = Math.cos(spec.sun), sy = Math.sin(spec.sun), wide = WIDE[spec.shade];
    const place = (a, b, d, flat, k, W) => { const H = W / 2, t = mix(Math.asin(Math.min(1, d)), d * 1.2, flat), s = d ? Math.sin(t) / d : 0, x = a * s, y = b * s, z = Math.cos(t), p = x * cr + y * sr, q = y * cr - x * sr, Y = q * ct - z * st, Z = q * st + z * ct; k.lon.push(((Math.atan2(Z, p) / TAU + 1) % 1) * W); k.row.push(clamp(Math.acos(clamp(-Y, -1, 1)) / Math.PI * H - 0.5, 0, H - 1.001)); };
    const made = () => ({ at: [], lon: [], row: [], less: [] }), low = made(), high = skies.map(made), air = { at: [], p: [], bin: [] }, BINS = 720, rest = new Uint32Array(all), front = new Uint32Array(all), dim = new Uint8Array(all), grain = new Float32Array(all);
    for (let Y = 0; Y < size; Y++) for (let X = 0; X < size; X++) {
      const o = Y * size + X, n = grain[o] = B[(Y & 127) * 128 + (X & 127)], a = (X + 0.5 - mid) / r, b = (Y + 0.5 - mid) / r, d = Math.hypot(a, b);
      if (wide && Math.hypot(a - sx * wide, b - sy * wide) > 1 + (n - 0.5) * (0.05 + wide * 0.3) + (d > 1 ? 0.075 * wide : 0)) dim[o] = LIT;      // the shade is a second circle laid over the first, not light on a ball
      if (d <= 1) { low.at.push(o); place(a, b, d, spec.flat, low, W); } skies.forEach(({ top }, n) => { if (d < top) { high[n].at.push(o); high[n].less.push(4.5 * clamp((d - 1) / (top - 1)) ** 1.7); place(a, b, d, Math.max(0.85, spec.flat), high[n], V); } });      // clouds are laid over the edge and end there in round heaps
      // air: a shell around the planet. At the edge one looks through most of it, so it veils the ground there, and thins out into space; more of it on the bright side
      if (spec.air) { const deep = 0.1 + spec.air * 3.2, far = spec.air * 1.7, p = (d <= 1 ? clamp((d - 1 + deep) / deep) ** 2.1 : clamp(1 - (d - 1) / far) ** 1.7) * 0.82 * mix(0.28, 1, step(-0.75, 0.65, (a * sx + b * sy) / (d || 1))); if (p > 0.012) { air.at.push(o); air.p.push(p); air.bin.push((Math.atan2(b, a) / TAU + 1) % 1 * BINS | 0); } }
      if (ring) { const y = b * cr - a * sr, x = a * cr + b * sr, c = y / st, e = Math.hypot(x, c); if (e > ring.from && e < ring.to) { const t = (e - ring.from) / (ring.to - ring.from), v = noise(t * 7 + spec.seed % 97, 0.5, 0.5), gap = noise(t * 13 + 40, spec.seed % 97, 0.5) > 0.32; if (!gap) { const ink = inks[v > 0.12 ? 2 : v > -0.25 ? 3 : 4]; if (c * ct > 0) front[o] = ink; else if (d > 1) rest[o] = ink; } } }
    }
    const pack = k => ({ at: Int32Array.from(k.at), lon: Float32Array.from(k.lon), row: Float32Array.from(k.row), less: Float32Array.from(k.less) }), lo = pack(low), his = high.map(pack), airs = { at: Int32Array.from(air.at), p: Float32Array.from(air.p), bin: Uint16Array.from(air.bin) }, thick = new Float32Array(BINS), cloudy = new Uint8Array(all), second = Float32Array.from(grain, (_, o) => B[((o / size | 0) + 31 & 127) * 128 + (o % size + 53 & 127)]), ux = -sx * r * 0.034, uy = -sy * r * 0.034, R = rng(spec.seed + 3), moons = Array.from({ length: spec.moons }, () => ({ far: ring ? ring.to * 0.93 : 1.26 + 0.12 * R(), r: 0.04 + 0.05 * R(), at: R() * TAU, speed: 0.6 + R() * 0.8, ink: R() < 0.5 ? 2 : 4 }));
    const { e, river, pit, ice } = G, soft = spec.soft;
    function draw(time = 0) {
      const angle = time * 0.05, shift = v => ((v / TAU % 1) + 1) % 1 * W, s = shift(-angle); px.set(rest); cloudy.fill(0);
      for (let i = 0, n = lo.at.length; i < n; i++) {
        const o = lo.at[i], y = lo.row[i], j = y | 0, v = y - j; let x = lo.lon[i] + s; if (x >= W) x -= W; const a = x | 0, u = x - a, b = a + 1 === W ? 0 : a + 1, p = j * W, A = p + a, C = p + b, D = A + W, E = C + W, w0 = (1 - u) * (1 - v), w1 = u * (1 - v), w2 = (1 - u) * v, w3 = u * v, g = (grain[o] - 0.5) * soft;
        let z = e[A] * w0 + e[C] * w1 + e[D] * w2 + e[E] * w3 + g * 1.6 | 0; if (z > 4) z = 4; else if (z < 0) z = 0;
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
        const now = S.at(time), hi = his[m], c = shift(-angle * S.pace) * V / W, mark = m + 1;
        for (let i = 0, n = hi.at.length; i < n; i++) { const o = hi.at[i], y = hi.row[i], j = y | 0, v = y - j; let x = hi.lon[i] + c; if (x >= V) x -= V; const a = x | 0, u = x - a, b = a + 1 === V ? 0 : a + 1, p = j * V; if ((now[p + a] * (1 - u) + now[p + b] * u) * (1 - v) + (now[p + V + a] * (1 - u) + now[p + V + b] * u) * v - hi.less[i] > (grain[o] - 0.5) * soft * 2.4 + soft * 0.4) { cloudy[o] = mark; px[o] = inks[S.ink + dim[o]]; } }
        if (spec.deep === 2) for (let i = 0, n = hi.at.length; i < n; i++) { const o = hi.at[i]; if (cloudy[o] !== mark) continue; const k = 0.55 + 0.75 * second[o], q = o + Math.round(uy * k) * size + Math.round(ux * k); if (q < 0 || q >= all || cloudy[q] !== mark) px[o] = inks[UNDER + dim[o]]; }      // towering clouds show a darker underside
      });
      if (spec.air && skies.length) for (let i = 0, n = airs.at.length; i < n; i++) { const o = airs.at[i]; if (cloudy[o] && airs.p[i] * thick[airs.bin[i]] * 0.42 > second[o]) px[o] = inks[AIR + dim[o]]; }      // clouds stand higher, so there is less air in front of them
      if (ring) for (let o = 0; o < all; o++) if (front[o]) px[o] = front[o];
      for (const M of moons) { const a = M.at + time * 0.05 * M.speed, p = Math.cos(a) * M.far, q = Math.sin(a) * M.far, b = q * st, x = p * cr - b * sr, y = p * sr + b * cr, R2 = Math.max(2, M.r * r), cx = mid + x * r, cy = mid + y * r; for (let Y = Math.max(0, Math.floor(cy - R2)); Y <= Math.min(size - 1, cy + R2); Y++) for (let X = Math.max(0, Math.floor(cx - R2)); X <= Math.min(size - 1, cx + R2); X++) { const u = (X + 0.5 - cx) / R2, v = (Y + 0.5 - cy) / R2, o = Y * size + X; if (Math.hypot(u, v) > 1 || (q * ct < 0 && (px[o] >>> 24 || Math.hypot(X + 0.5 - mid, Y + 0.5 - mid) < r))) continue; px[o] = inks[M.ink + (wide && Math.hypot(u - sx * 0.45, v - sy * 0.45) > 1 ? LIT : 0)]; } }
      ctx.putImageData(im, 0, 0);
    }
    return { canvas, draw, spec };
  }
  return { random, ground, view, GIANTS, GROUNDS, CLOUDS, KIND, TINTS, SHADES };
})();
if (typeof module !== 'undefined') module.exports = Planet;
