// Leaf renderer: hard pixels, two inks. A leaf = shape × decoration × shading.
//   decoration: what is on the surface (veins, maze, net…), drawn in the leaf's other ink, always crisp
//   shading:    how the surface curves, turned into pixels by a dither grid fixed to the screen
//   coat:       the whole leaf evenly darker or lighter, a different amount on each, so leaves that overlap stay apart
// bake() works out each leaf once: a map of how dark every point is. draw() only rotates that map and dithers it, each frame.
// Never cache finished pixels: the dither must not turn or move with the leaf.
'use strict';
const LeafRender = (() => {
  const SS = 2;            // map texels per pixel: thin veins stay unbroken when the leaf turns
  const LEVELS = 16, RIM = 32;
  const clamp = x => x < 0 ? 0 : x > 1 ? 1 : x;
  function hash(a, b, s) { let h = 2166136261 ^ Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(s, 2246822519); h = Math.imul(h ^ h >>> 13, 1274126177); h ^= h >>> 16; h = Math.imul(h, 2654435761); return ((h ^ h >>> 15) >>> 0) / 4294967296; }

  // ---- shapes: half-width along the leaf, as a share of its length; back = lobes reaching behind the stalk
  const SHAPES = {
    oval:  { w: 0.27, f: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 0.85) },
    lance: { w: 0.15, f: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.75)), 0.9) },
    round: { w: 0.45, f: t => Math.sqrt(Math.max(0, 1 - (2 * t - 1) ** 2)) },
    heart: { w: 0.4, f: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.5)), 0.75), back: 0.34 },
    spoon: { w: 0.24, f: t => 0.18 * (1 - t) + 0.9 * Math.pow(Math.sin(Math.PI * Math.pow(t, 1.6)), 0.8) },
    oak:   { w: 0.36, f: t => Math.pow(Math.sin(Math.PI * Math.pow(t, 0.9)), 0.6) * (0.66 + 0.34 * Math.cos(2 * Math.PI * (4.2 * t + 0.35))) },
  };
  const DECOS = { none: 'None', dashes: 'Dashed midrib', veins: 'Veins', maze: 'Maze', spots: 'Spots', net: 'Net', half: 'Halftone dots', sym: 'Symbols' };
  const SHADES = { flat: 'Flat', valley: 'Dark crease', crease: 'Light crease', fold: 'Folded', quilt: 'Puffy between veins', bulge: 'Fleshy bulge', base: 'Dark base' };

  // ---- grown patterns (reaction-diffusion), one tile each, made on first use
  const N = 96, tiles = {};
  function grown(name) {
    if (tiles[name]) return tiles[name];
    const [F, K] = name === 'maze' ? [0.037, 0.06] : [0.035, 0.065];
    let u = new Float32Array(N * N).fill(1), v = new Float32Array(N * N), u2 = new Float32Array(N * N), v2 = new Float32Array(N * N);
    for (let q = 0; q < 60; q++) { const x = hash(q, 1, 5) * N | 0, y = hash(q, 2, 5) * N | 0; for (let j = 0; j < 5; j++) for (let i = 0; i < 5; i++) { const k = (y + j) % N * N + (x + i) % N; u[k] = 0.5; v[k] = 0.25 + hash(i + q * 9, j, 6) * 0.1; } }
    for (let s = 0; s < 3000; s++) {
      for (let y = 0; y < N; y++) { const a = (y + N - 1) % N * N, b = (y + 1) % N * N, c = y * N;
        for (let x = 0; x < N; x++) { const l = c + (x ? x - 1 : N - 1), g = c + (x < N - 1 ? x + 1 : 0), k = c + x, U = u[k], V = v[k], w = U * V * V;
          u2[k] = U + 0.16 * (u[a + x] + u[b + x] + u[l] + u[g] - 4 * U) - w + F * (1 - U);
          v2[k] = V + 0.08 * (v[a + x] + v[b + x] + v[l] + v[g] - 4 * V) + w - (F + K) * V; } }
      [u, u2] = [u2, u]; [v, v2] = [v2, v];
    }
    const o = Float32Array.from(v).sort(), m = o[N * N * 0.03 | 0], M = o[N * N * 0.97 | 0];
    return (tiles[name] = v.map(z => (z - m) / (M - m || 1)));
  }
  function sample(t, x, y) { x = (x % N + N) % N; y = (y % N + N) % N; const i = x | 0, j = y | 0, f = x - i, g = y - j, I = (i + 1) % N, J = (j + 1) % N;
    return (t[j * N + i] * (1 - f) + t[j * N + I] * f) * (1 - g) + (t[J * N + i] * (1 - f) + t[J * N + I] * f) * g; }

  // ---- screens: how a darkness level becomes pixels. LUT[level][y % n * n + x % n] = 1 for the dark ink.
  function screen(n, dark) { const t = []; for (let l = 0; l <= LEVELS; l++) { const m = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) m[y * n + x] = l === 0 ? 0 : l === LEVELS ? 1 : dark(l / LEVELS, x, y) ? 1 : 0; t.push(m); } const f = new Uint8Array((LEVELS + 1) * n * n); t.forEach((m, l) => f.set(m, l * n * n)); return { n, t: f }; }
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const GLYPHS = ['....../....../....../....../....../......', '....../....../..#.../....../....../......', '....../.#..../..#.../...#../....../......', '....../..#.../.###../..#.../....../......', '....../.###../.#.#../.###../....../......', '....../####../###.../##..../#...../......', '.###../#####./#####./#####./.###../......', '#####./#####./#####./#####./#####./......'].map(g => g.split('/'));
  const SCREENS = {
    dither: screen(4, (l, x, y) => l > (BAYER[y * 4 + x] + 0.5) / 16),
    half: screen(8, (l, x, y) => { const d = Math.min(...[[1.5, 1.5], [5.5, 5.5], [9.5, 1.5], [1.5, 9.5], [9.5, 9.5], [5.5, -2.5], [-2.5, 5.5]].map(([a, b]) => Math.hypot(x - a, y - b))); return d < Math.sqrt(l) * 3.3; }),
    sym: screen(6, (l, x, y) => GLYPHS[Math.min(7, Math.floor(l * 8))][y][x] === '#'),
  };

  // Small leaves can't hold detail: drop the decoration first, then the shading.
  function simplify(spec) {
    if (spec.simplify === false) return spec;
    const s = { ...spec };
    if (s.L < 28 && s.deco !== 'none') s.deco = s.L < 16 ? 'none' : s.deco === 'veins' || s.deco === 'dashes' ? 'dashes' : s.deco === 'spots' ? 'spots' : 'none';
    if (s.L < 13) s.shade = s.shade === 'bulge' ? 'bulge' : 'flat';
    return s;
  }

  // spec: { L, shape, deco, shade, ground: 'dark'|'light', k: shading strength 0..1, pat: pattern size, seed, angle: resting angle, wide }
  function bake(spec0) {
    const spec = simplify(spec0), { L, deco, shade, seed } = spec, S = SHAPES[spec.shape], k = spec.k ?? 0.6, pat = spec.pat ?? 1, R = q => hash(q, 77, seed);
    const back = (S.back || 0) * L, wk = (0.88 + R(1) * 0.24) * (spec.wide ?? 1), bend = (R(2) - 0.5) * 0.2 * L, lop = (R(3) - 0.5) * 0.16;
    const nv = Math.max(2, Math.min(8, Math.round(L / (8.5 * pat)) + (R(4) < 0.5 ? 0 : 1))), slant = 0.7 + R(5) * 0.7, ox = R(6) * N, oy = R(7) * N;
    const H = 2 * Math.ceil(S.w * L * wk * 1.1 + Math.abs(bend) + 2), w = Math.ceil((L + back + 2) * SS), h = H * SS, m = new Uint8Array(w * h); let sum = 0, cnt = 0;
    // light from the top left, judged at the leaf's resting angle: which half of a folded leaf is lit
    const a = spec.angle ?? 0, lit = Math.sin(a) * 0.6 - Math.cos(a) * 0.8, dark = spec.ground !== 'light';
    const inside = (u, v) => {
      const t = u / L; if (t >= 1 || u <= -back) return null;
      let T = t; if (S.back) { T = (t + S.back * 0.45) / (1 + S.back * 0.45); if (T <= 0 || Math.abs(v) / L < -t * 0.9) return null; } else if (t <= 0) return null;
      const hw = S.w * L * wk * S.f(T) * (1 + (v < 0 ? lop : -lop));
      return Math.abs(v) <= Math.max(hw, 0.6) ? hw : null;
    };
    const tex = deco === 'maze' || deco === 'spots' ? grown(deco) : null, big = L >= 16, tile = deco === 'half' || deco === 'sym';
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / SS - back - 1, t0 = clamp(u / L), v = (j + 0.5) / SS - H / 2 - bend * Math.sin(Math.PI * t0), hw = inside(u, v);
      if (hw === null) continue;
      const av = Math.abs(v), e = Math.min(1, av / Math.max(hw, 1)), t = t0;
      const q = (t * nv - av / L * slant * nv * 1.6 + 20) % 1, vd = Math.min(q, 1 - q) * L / nv / Math.hypot(1, slant * 1.6) * 1.25;   // distance to the nearest side vein
      // ---- shading: lum 0 (shadow) .. 1 (light)
      let lum = null;
      if (shade === 'valley') lum = Math.pow(e, 1.2) * (0.6 + 0.4 * Math.min(1, t * 2.2));
      else if (shade === 'crease') lum = Math.pow(1 - e, 1.5) * (1 - t * 0.3);
      else if (shade === 'fold') lum = clamp(0.5 + 0.5 * (v < 0 ? -1 : 1) * Math.max(-1, Math.min(1, lit * 1.6))) * (0.45 + 0.55 * e);
      else if (shade === 'quilt') lum = Math.min(1, Math.min(vd / (L / nv) * 2.6, av / (0.12 * L))) * (1 - e * e * 0.5);
      else if (shade === 'bulge') { const end = Math.max(0, Math.abs(2 * t - 1) - 0.62) / 0.38, r = clamp((Math.hypot(e, end * end) - (0.85 - k * 0.75)) / (0.17 + k * 0.75)); lum = 1 - Math.pow(r, 1.35); }
      else if (shade === 'base') lum = clamp(t * 1.25 - 0.1);
      if (lum === null && tile) lum = 1 - e * 0.5 - t * 0.2;
      // dots of the other ink on the ground: light on a dark leaf, dark on a light one. Less of them under a decoration, so it stays readable.
      const amt = shade === 'bulge' ? (dark ? 0.75 : 1) : tile ? 0.35 + 0.6 * k : k * (deco === 'none' || deco === 'dashes' ? 1 : 0.65);
      let d = lum === null ? (dark ? 1 : 0) : dark ? 1 - lum * amt : (1 - lum) * amt;
      // ---- decoration: marks in the other ink, with a thin clear band of ground around lines
      let md = 9;   // distance to the nearest mark
      const mid = big && t < 0.94 ? av : 9;
      if (deco === 'veins') md = Math.min(mid, hw > 3 && e < 0.92 ? vd : 9);
      else if (deco === 'dashes') { const p = t * L / 11 + R(8), c = Math.floor(p), f = p - c, s0 = hash(c, 8, seed) * 0.4; if (t < 0.88 && hash(c, 11, seed) > 0.18 && f > s0 && f < s0 + 0.2 + 0.35 * hash(c, 12, seed)) md = mid; }
      else if (deco === 'net') {
        const c = 6.5 * pat, X = u / c + ox, Y = v / c + oy, I = Math.floor(X), J = Math.floor(Y); let a1 = 9, a2 = 9;
        for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) { const D = Math.hypot(I + x + 0.15 + 0.7 * hash(I + x, J + y, seed) - X, J + y + 0.15 + 0.7 * hash(I + x + 500, J + y, seed) - Y); if (D < a1) { a2 = a1; a1 = D; } else if (D < a2) a2 = D; }
        md = (a2 - a1) * c * 0.6;
      } else if (tex) { const z = sample(tex, ox + u * 1.7 / pat, oy + v * 1.7 / pat); md = z > (deco === 'maze' ? 0.42 : 0.3) ? 0 : 9; }
      const other = dark ? 0 : 1;
      if (md < 0.58) d = other; else if (md < 1.5) d = other ? Math.min(d, 0.06) : Math.max(d, 0.94);
      const near = (hw - av < 3.5 || t < 0.12 || t > 0.88 || spec.shape === 'oak') && (inside(u - 1.2, v) === null || inside(u + 1.2, v) === null || inside(u, v - 1.2) === null || inside(u, v + 1.2) === null || t > 1 - 1.5 / L);
      sum += clamp(d); cnt++;
      m[j * w + i] = 1 + Math.round(clamp(d) * LEVELS) + (near ? RIM : 0);
    }
    return { m, w, h, back: back + 1, H, screen: deco === 'half' ? SCREENS.half : deco === 'sym' ? SCREENS.sym : SCREENS.dither, L, tone: cnt ? sum / cnt : 0 };
  }

  // The coat makes a whole leaf darker (above 0) or lighter (below 0): ground, dots and marks all fade toward that ink. Applied while drawing, on the same dither grid.
  const COATS = 5, FLESHY_COAT = 0.35;   // steps from the lightest coat to the darkest; how much of it a fleshy leaf can take
  // The coat at place f (0 lightest .. 1 darkest). A leaf that is already all dark can only go lighter and the other way round, so its steps are all spent on the side with room.
  function coatAt(f, tone, max, fleshy, dir = 'both') {
    const lo = dir === 'darker' ? 0 : Math.min(1, tone * 2), hi = dir === 'lighter' ? 0 : Math.min(1, (1 - tone) * 2);
    return (f * (lo + hi) - lo) * max * (fleshy ? FLESHY_COAT : 1);
  }
  // Picks each leaf's coat so it differs from the leaves it overlaps; leaves at the back lean to the darker steps.
  // list: [{ x, y (middle of the leaf at rest), L, back, fleshy, tone (from bake) }] in drawing order; gives a coat -max..max for each
  function coats(list, max, seed, dir) {
    const step = [];
    return list.map((p, i) => {
      const cost = new Float64Array(COATS), aim = p.back ? 0.75 : 0.35;
      for (let s = 0; s < COATS; s++) cost[s] = Math.abs(s / (COATS - 1) - aim) * 0.7 + hash(i, s, seed) * 0.5;
      for (let j = 0; j < i; j++) { const q = list[j], r = (p.L + q.L) * 0.42, dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy; if (d2 >= r * r) continue; const near = 1 - Math.sqrt(d2) / r, s = step[j]; cost[s] += near * 3; if (s) cost[s - 1] += near; if (s < COATS - 1) cost[s + 1] += near; }
      step[i] = cost.indexOf(Math.min(...cost));
      return coatAt(step[i] / (COATS - 1), p.tone, max, p.fleshy, dir);
    });
  }
  const mix = new Uint8Array(LEVELS + 1);

  // px: Uint32Array over W × Ht pixels. scale < 1 draws a leaf that is still growing.
  function draw(px, W, Ht, leaf, bx, by, a, inkDark, inkLight, edge = true, scale = 1, coat = 0) {
    const { m, w, h, H } = leaf, { n, t: lut } = leaf.screen, c = Math.cos(a), s = Math.sin(a), k = SS / scale;
    const xs = [-leaf.back * scale, (w / SS - leaf.back) * scale], hh = H / 2 * scale;
    const x0 = Math.max(0, Math.floor(bx + Math.min(xs[0] * c, xs[1] * c) - hh * Math.abs(s))), x1 = Math.min(W - 1, Math.ceil(bx + Math.max(xs[0] * c, xs[1] * c) + hh * Math.abs(s)));
    const y0 = Math.max(0, Math.floor(by + Math.min(xs[0] * s, xs[1] * s) - hh * Math.abs(c))), y1 = Math.min(Ht - 1, Math.ceil(by + Math.max(xs[0] * s, xs[1] * s) + hh * Math.abs(c)));
    const du = c * k, dv = -s * k, eu = s * k, ev = c * k;
    const at = (u, v) => u >= 0 && v >= 0 && u < w && v < h && m[(v | 0) * w + (u | 0)] > 0;
    for (let l = 0; l <= LEVELS; l++) mix[l] = Math.round(coat < 0 ? l * (1 + coat) : l + (LEVELS - l) * coat);
    const nn = n * n, code = edge ? 0 : -1, uMax = w - 0.001, vMax = h - 0.001;
    for (let y = y0; y <= y1; y++) {
      let u = ((x0 - bx) * c + (y - by) * s) * k + leaf.back * SS, v = (-(x0 - bx) * s + (y - by) * c) * k + h / 2; const row = y % n * n;
      // the stretch of this row that lies on the map
      let i0 = 0, i1 = x1 - x0;
      if (du > 1e-6) { i0 = Math.max(i0, -u / du); i1 = Math.min(i1, (uMax - u) / du); } else if (du < -1e-6) { i0 = Math.max(i0, (uMax - u) / du); i1 = Math.min(i1, -u / du); } else if (u < 0 || u >= w) continue;
      if (dv > 1e-6) { i0 = Math.max(i0, -v / dv); i1 = Math.min(i1, (vMax - v) / dv); } else if (dv < -1e-6) { i0 = Math.max(i0, (vMax - v) / dv); i1 = Math.min(i1, -v / dv); } else if (v < 0 || v >= h) continue;
      i0 = Math.ceil(i0); i1 = Math.floor(i1); if (i1 < i0) continue;
      u += du * i0; v += dv * i0; const o = y * W; let xm = (x0 + i0) % n;
      for (let x = x0 + i0, xe = x0 + i1; x <= xe; x++, u += du, v += dv, xm = xm + 1 === n ? 0 : xm + 1) {
        let q = m[(v | 0) * w + (u | 0)]; if (!q) continue;
        if (q >= RIM) { q -= RIM; if (code === 0 && !(at(u + du, v + dv) && at(u - du, v - dv) && at(u + eu, v + ev) && at(u - eu, v - ev))) { px[o + x] = inkDark; continue; } }
        px[o + x] = lut[mix[q - 1] * nn + row + xm] ? inkDark : inkLight;
      }
    }
  }
  const ink = hex => (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
  return { SHAPES, DECOS, SHADES, COATS, FLESHY_COAT, bake, draw, coats, coatAt, ink, hash, simplify };
})();
if (typeof module !== 'undefined') module.exports = LeafRender;
