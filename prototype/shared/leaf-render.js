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
    const [F, K] = { maze: [0.037, 0.06], spots: [0.035, 0.065], worms: [0.054, 0.063], sponge: [0.039, 0.058] }[name];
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
  // geo: a leaf built by LeafShape.build(), instead of one of the simple shapes above
  function bake(spec0) {
    if (spec0.geo) return bakeGeo(spec0);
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

  const grownAt = (name, x, y) => sample(grown(name), x, y);

  // Paints a generated shape. spec.light: the shading (LeafShade), -1 where there is none. Decoration (LeafDeco) comes next, veins (LeafVeins) over it.
  function bakeGeo(spec) {
    const { w, h, back, H, id, d: gd, blades, STALK } = spec.geo, m = new Uint8Array(w * h), k = spec.k ?? 0.6, dark = spec.ground !== 'light', n = w * h, { vd, core, soft, deco } = spec.geo; let sum = 0, cnt = 0;
    const far = vd && soft ? spec.geo.far() : null, lit = spec.light, other = dark ? 0 : 1;
    for (let o = 0; o < n; o++) {
      const q = id[o]; if (!q) continue; const near = gd[o] < 1.3 ? RIM : 0; if (q === STALK) { m[o] = 1 + LEVELS + near; continue; }
      const L = blades[q - 1].L, lum = lit && lit[o] >= 0 ? lit[o] : null;
      const amt = spec.fleshy ? (dark ? 0.75 : 1) : k * (vd && !soft && L >= 24 ? 0.65 : 1) * (deco ? 0.65 : 1); let d = lum === null ? (dark ? 1 : 0) : dark ? 1 - lum * amt : (1 - lum) * amt;      // less shading under crisp veins and patterns
      if (deco) { const z = deco[o]; if (z <= 0) d = other; else if (z < 0.9) d = other ? Math.min(d, 0.06) : Math.max(d, 0.94); }
      if (vd) {
        if (soft) { const f = Math.exp(-Math.pow(Math.max(0, far[o]) / Math.max(1.6, L * 0.022), 1.3)); d += (other - d) * f * 0.95; }
        else if (core[o]) d = other ? Math.min(d, 0.06) : Math.max(d, 0.94);
        else if (vd[o] <= 0) d = other; else if (vd[o] < 1.15) d = other ? Math.min(d, 0.06) : Math.max(d, 0.94);
      }
      if (gd[o] < 1.1 && q > 1) for (const p of [o - 1, o + 1, o - w, o + w, o - 2, o + 2, o - 2 * w, o + 2 * w]) { const z = id[p]; if (z && z !== q && z !== STALK && z < q) { d = 1; break; } }     // a line where a leaflet lies over another
      sum += clamp(d); cnt++; m[o] = 1 + Math.round(clamp(d) * LEVELS) + near;
    }
    return { m, w, h, back, H, screen: SCREENS[spec.geo.print || 'dither'], L: spec.geo.L, stalk: spec.geo.stalk, reach: w / SS - back - 1, tone: cnt ? sum / cnt : 0 };
  }

  // Distance to the nearest vein for every point of the leaf, in pixels.
  function spread({ w, h, id, vd }) {
    const f = new Float32Array(w * h), A = 1 / SS, G = Math.SQRT2 / SS; for (let o = 0; o < f.length; o++) f[o] = vd[o] < 1.2 ? vd[o] : 1e6;
    const near = (o, p, c) => { if (id[p] === id[o] && f[p] + c < f[o]) f[o] = f[p] + c; };
    for (let j = 1; j < h - 1; j++) for (let i = 1, o = j * w + 1; i < w - 1; i++, o++) if (id[o]) { near(o, o - 1, A); near(o, o - w, A); near(o, o - w - 1, G); near(o, o - w + 1, G); }
    for (let j = h - 2; j > 0; j--) for (let i = w - 2, o = j * w + i; i > 0; i--, o--) if (id[o]) { near(o, o + 1, A); near(o, o + w, A); near(o, o + w + 1, G); near(o, o + w - 1, G); }
    return f;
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
  // A leaf drawn smaller than it was prepared has stalks and tips thinner than a pixel, which would fall between the pixels. Is this empty place
  // right beside such a thin part (less than a pixel wide)? Then it is drawn too. gap: how far to look, in pixels; it fades to 0 at full size.
  const GAP = 0.6;
  function besideThin(m, w, h, u, v, ku, kv, gap) {
    const n = Math.ceil(gap * kv / 1.2), on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && m[(b | 0) * w + (a | 0)] > 0;
    for (let i = 1; i <= n; i++) { const g = gap * i / n, a = g * ku, b = g * kv, A = (g + 1) * ku, B = (g + 1) * kv; if (on(u, v + b) && !on(u, v + B) || on(u, v - b) && !on(u, v - B) || on(u + a, v) && !on(u + A, v) || on(u - a, v) && !on(u - A, v)) return true; } return false;
  }

  // px: Uint32Array over W × Ht pixels. scale < 1 draws a leaf that is still growing.
  function draw(px, W, Ht, leaf, bx, by, a, inkDark, inkLight, edge = true, scale = 1, coat = 0) {
    const { m, w, h, H } = leaf, { n, t: lut } = leaf.screen, c = Math.cos(a), s = Math.sin(a), k = SS / scale;
    const xs = [-leaf.back * scale, (w / SS - leaf.back) * scale], hh = H / 2 * scale;
    const x0 = Math.max(0, Math.floor(bx + Math.min(xs[0] * c, xs[1] * c) - hh * Math.abs(s))), x1 = Math.min(W - 1, Math.ceil(bx + Math.max(xs[0] * c, xs[1] * c) + hh * Math.abs(s)));
    const y0 = Math.max(0, Math.floor(by + Math.min(xs[0] * s, xs[1] * s) - hh * Math.abs(c))), y1 = Math.min(Ht - 1, Math.ceil(by + Math.max(xs[0] * s, xs[1] * s) + hh * Math.abs(c)));
    const du = c * k, dv = -s * k, eu = s * k, ev = c * k;
    const at = (u, v) => u >= 0 && v >= 0 && u < w && v < h && m[(v | 0) * w + (u | 0)] > 0;
    for (let l = 0; l <= LEVELS; l++) mix[l] = Math.round(coat < 0 ? l * (1 + coat) : l + (LEVELS - l) * coat);
    const gap = scale < 1 ? GAP * Math.sqrt(1 - scale) : 0, nn = n * n, code = edge ? 0 : -1, uMax = w - 0.001, vMax = h - 0.001;
    for (let y = y0; y <= y1; y++) {
      let u = ((x0 - bx) * c + (y - by) * s) * k + leaf.back * SS, v = (-(x0 - bx) * s + (y - by) * c) * k + h / 2; const row = y % n * n;
      // the stretch of this row that lies on the map
      let i0 = 0, i1 = x1 - x0;
      if (du > 1e-6) { i0 = Math.max(i0, -u / du); i1 = Math.min(i1, (uMax - u) / du); } else if (du < -1e-6) { i0 = Math.max(i0, (uMax - u) / du); i1 = Math.min(i1, -u / du); } else if (u < 0 || u >= w) continue;
      if (dv > 1e-6) { i0 = Math.max(i0, -v / dv); i1 = Math.min(i1, (vMax - v) / dv); } else if (dv < -1e-6) { i0 = Math.max(i0, (vMax - v) / dv); i1 = Math.min(i1, -v / dv); } else if (v < 0 || v >= h) continue;
      i0 = Math.ceil(i0); i1 = Math.floor(i1); if (i1 < i0) continue;
      u += du * i0; v += dv * i0; const o = y * W; let xm = (x0 + i0) % n;
      for (let x = x0 + i0, xe = x0 + i1; x <= xe; x++, u += du, v += dv, xm = xm + 1 === n ? 0 : xm + 1) {
        let q = m[(v | 0) * w + (u | 0)]; if (!q) { if (gap && besideThin(m, w, h, u, v, k, k, gap)) px[o + x] = inkDark; continue; }
        if (q >= RIM) { q -= RIM; if (code === 0 && !(at(u + du, v + dv) && at(u - du, v - dv) && at(u + eu, v + ev) && at(u - eu, v - ev))) { px[o + x] = inkDark; continue; } }
        px[o + x] = lut[mix[q - 1] * nn + row + xm] ? inkDark : inkLight;
      }
    }
  }
  const ink = hex => (255 << 24 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0;
  // ---- bent leaves. The leaf's middle line is two arcs: its stalk, then its blade. pose: { stalk, blade } how far each
  // bends in total (radians), narrow: how wide the leaf looks while it tilts (1 = flat to us).
  const C = { s: 0, ks: 0, kb: 0, px: 0, py: 0, hs: 0, ch: 1, sh: 0, f: 1 }, UV = { u: 0, v: 0, a: 0 };
  function curl(leaf, pose, scale) {
    const s = leaf.stalk * scale, B = Math.max(1, leaf.reach * scale - s), lim = 0.85 / (leaf.H / 2 * scale), cap = x => x < -lim ? -lim : x > lim ? lim : x;      // never tighter than the leaf is wide, or it would fold over itself
    C.s = s; C.ks = s > 2 ? cap(pose.stalk / s) : 0; C.kb = cap((pose.blade + (s > 2 ? 0 : pose.stalk)) / B); C.hs = C.ks * s; C.ch = Math.cos(C.hs); C.sh = Math.sin(C.hs);
    if (Math.abs(C.ks) < 1e-6) { C.px = s; C.py = 0; } else { C.px = C.sh / C.ks; C.py = (1 - C.ch) / C.ks; } C.f = Math.max(0.3, pose.narrow ?? 1);
  }
  // from a point in front of the leaf's base to a place on the flat leaf
  function flatten(x, y) {
    const dx = x - C.px, dy = y - C.py, x2 = dx * C.ch + dy * C.sh, y2 = -dx * C.sh + dy * C.ch; let u = x2, v = y2, k = C.kb;
    if (k > 1e-6 || k < -1e-6) { const R = 1 / k, q = R - y2; u = k > 0 ? Math.atan2(x2, q) * R : Math.atan2(x2, -q) * -R; v = k > 0 ? R - Math.sqrt(x2 * x2 + q * q) : R + Math.sqrt(x2 * x2 + q * q); }
    if (u >= 0) { UV.u = C.s + u; UV.v = v; UV.a = C.hs + k * u; return true; }
    k = C.ks; if (C.s <= 2 || x < 0) { UV.u = C.s <= 2 ? C.s + x2 : x; UV.v = C.s <= 2 ? y2 : y; UV.a = 0; return true; }
    u = x; v = y; if (k > 1e-6 || k < -1e-6) { const R = 1 / k, q = R - y; u = k > 0 ? Math.atan2(x, q) * R : Math.atan2(x, -q) * -R; v = k > 0 ? R - Math.sqrt(x * x + q * q) : R + Math.sqrt(x * x + q * q); }
    if (u > C.s + 0.01) return false; UV.u = u; UV.v = v; UV.a = k * u; return true;
  }
  // how far the leaf reaches to each side in 12 stretches from its back to its tip, measured once
  const PARTS = 12;
  function widths(leaf) {
    const { m, w, h } = leaf, lo = new Float32Array(PARTS).fill(1e6), hi = new Float32Array(PARTS).fill(-1e6), from = 0, len = w;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (m[j * w + i]) { const q = Math.min(PARTS - 1, (i - from) / len * PARTS | 0), v = (j - h / 2) / SS; if (v < lo[q]) lo[q] = v; if (v + 0.5 > hi[q]) hi[q] = v + 0.5; }
    return (leaf.wide = { lo, hi });
  }
  let rowA = new Int32Array(0), rowB = rowA;
  function drawBent(px, W, Ht, leaf, bx, by, a, pose, inkDark, inkLight, edge = true, scale = 1, coat = 0) {
    if (leaf.float) return Floats.draw(px, W, Ht, leaf, bx, by, a, pose, inkDark, inkLight, edge, scale, coat);
    if (Math.abs(pose.stalk) < 0.004 && Math.abs(pose.blade) < 0.004 && pose.narrow > 0.999) return draw(px, W, Ht, leaf, bx, by, a, inkDark, inkLight, edge, scale, coat);
    curl(leaf, pose, scale); const { m, w, h } = leaf, { n, t: lut } = leaf.screen, nn = n * n, c = Math.cos(a), s = Math.sin(a), k = SS / scale, kv = k / C.f, back = leaf.back * SS;
    if (rowA.length < Ht) { rowA = new Int32Array(Ht); rowB = new Int32Array(Ht); } let y0 = 1e6, y1 = -1e6; rowA.fill(1e6, 0, Ht); rowB.fill(-1e6, 0, Ht);
    // which part of each screen row the bent leaf can cover
    const side = (X0, Y0, X1, Y1) => { let A = Math.floor(Math.min(Y0, Y1)) - 1, B = Math.ceil(Math.max(Y0, Y1)) + 1; const lo = Math.floor(Math.min(X0, X1)) - 1, hi = Math.ceil(Math.max(X0, X1)) + 1, dy = Y1 - Y0, sl = Math.abs(dy) > 0.5 ? (X1 - X0) / dy : 0, pad = 2 + Math.min(40, Math.abs(sl)); if (A < 0) A = 0; if (B >= Ht) B = Ht - 1; if (A < y0) y0 = A; if (B > y1) y1 = B;
      for (let y = A; y <= B; y++) { let p = lo, q = hi; if (sl || Math.abs(dy) > 0.5) { const X = X0 + (y - Y0) * sl; p = Math.max(lo, Math.floor(X - pad)); q = Math.min(hi, Math.ceil(X + pad)); } if (p < rowA[y]) rowA[y] = p; if (q > rowB[y]) rowB[y] = q; } };
    let L0 = 0, L1 = 0, R0 = 0, R1 = 0; const N = PARTS, us = -leaf.back * scale, full = w / SS * scale, wide = leaf.wide || widths(leaf), g = scale * C.f;
    // each stretch is a patch with its own width; its corners are placed along the bent middle line
    for (let i = 0; i < N; i++) { if (wide.hi[i] < wide.lo[i]) continue; const l = wide.lo[i] * g - 1, r = wide.hi[i] * g + 1; for (let e = 0; e < 3; e++) {
      const u = us + full * (i + e / 2) / N; let x, y, A; if (u <= 0) { x = u; y = 0; A = 0; } else if (u < C.s) { A = C.ks * u; if (C.ks) { x = Math.sin(A) / C.ks; y = (1 - Math.cos(A)) / C.ks; } else { x = u; y = 0; } } else { const q = u - C.s, z = C.kb * q; let X = q, Y = 0; if (Math.abs(C.kb) > 1e-6) { X = Math.sin(z) / C.kb; Y = (1 - Math.cos(z)) / C.kb; } x = C.px + X * C.ch - Y * C.sh; y = C.py + X * C.sh + Y * C.ch; A = C.hs + z; }
      const nx = -Math.sin(A), ny = Math.cos(A), l0 = bx + (x + nx * l) * c - (y + ny * l) * s, l1 = by + (x + nx * l) * s + (y + ny * l) * c, r0 = bx + (x + nx * r) * c - (y + ny * r) * s, r1 = by + (x + nx * r) * s + (y + ny * r) * c;
      if (e) { side(L0, L1, l0, l1); side(R0, R1, r0, r1); } if (e !== 1) side(l0, l1, r0, r1); L0 = l0; L1 = l1; R0 = r0; R1 = r1;
    } }
    for (let l = 0; l <= LEVELS; l++) mix[l] = Math.round(coat < 0 ? l * (1 + coat) : l + (LEVELS - l) * coat);
    const at = (u, v) => u >= 0 && v >= 0 && u < w && v < h && m[(v | 0) * w + (u | 0)] > 0;
    // the same as flatten(), written out for speed: most points outside are thrown away before the costly part
    const { s: S, ks, kb, px: Px, py: Py, hs, ch, sh } = C, short = S <= 2, r2 = kb ? 1 / kb : 0, r1 = ks ? 1 / ks : 0, bent2 = kb > 1e-6 || kb < -1e-6, bent1 = ks > 1e-6 || ks < -1e-6, vm = h / 2, gap = scale < 1 ? GAP * Math.sqrt(1 - scale) : 0;
    for (let y = y0; y <= y1; y++) {
      const x0 = Math.max(0, rowA[y]), x1 = Math.min(W - 1, rowB[y]), Y = y - by, row = y % n * n, o = y * W;
      for (let x = x0; x <= x1; x++) {
        const X = x - bx, lx = X * c + Y * s, ly = Y * c - X * s, dx = lx - Px, dy = ly - Py, x2 = dx * ch + dy * sh, y2 = dy * ch - dx * sh; let u, v, A;
        if (x2 >= 0 || (bent2 && (r2 - y2) * r2 < 0) || short) {
          u = x2; v = y2; A = hs;
          if (bent2) { const q = r2 - y2, z = Math.sqrt(x2 * x2 + q * q); v = kb > 0 ? r2 - z : r2 + z; if (v * kv >= vm || v * kv < -vm) continue; A = kb > 0 ? arc(x2, q) : -arc(x2, -q); u = A * r2; A += hs; }
          else if (v * kv >= vm || v * kv < -vm) continue;
          if (u < 0 && !short) continue; u += S;
        } else {
          u = lx; v = ly; A = 0;
          if (bent1 && lx > 0) { const q = r1 - ly, z = Math.sqrt(lx * lx + q * q); v = ks > 0 ? r1 - z : r1 + z; if (v * kv >= vm || v * kv < -vm) continue; A = ks > 0 ? arc(lx, q) : -arc(lx, -q); u = A * r1; }
          if (u > S + 0.01) continue;
        }
        u = u * k + back; v = v * kv + vm; if (!(u >= 0 && v >= 0 && u < w && v < h)) continue;
        let q = m[(v | 0) * w + (u | 0)]; if (!q) { if (gap && besideThin(m, w, h, u, v, k, kv, gap)) px[o + x] = inkDark; continue; }
        if (q >= RIM) { q -= RIM; if (edge) { const ca = Math.cos(a + A), sa = Math.sin(a + A), du = ca * k, dv = -sa * kv, eu = sa * k, ev = ca * kv; if (!(at(u + du, v + dv) && at(u - du, v - dv) && at(u + eu, v + ev) && at(u - eu, v - ev))) { px[o + x] = inkDark; continue; } } }
        px[o + x] = lut[mix[q - 1] * nn + row + x % n] ? inkDark : inkLight;
      }
    }
  }
  // atan2 for this job: off by less than 0.00002, several times faster
  function arc(y, x) {
    const p = y < 0 ? -y : y, q = x < 0 ? -x : x, lo = p < q ? p : q, hi = p < q ? q : p, t = hi ? lo / hi : 0, z = t * t;
    let r = t * (0.99997726 + z * (-0.33262347 + z * (0.19354346 + z * (-0.11643287 + z * (0.05265332 - z * 0.01172120))))); if (p > q) r = 1.5707963267948966 - r; if (x < 0) r = Math.PI - r; return y < 0 ? -r : r;
  }
  // Is there leaf within r pixels of a point on screen? Fills out with the place on the leaf and the way it points there.
  const STRAIGHT = { stalk: 0, blade: 0, narrow: 1 };
  function locate(leaf, bx, by, a, pose, x, y, r, out, scale = 1) {
    if (leaf.float) { const f = Floats.origin(leaf, bx, by, a, pose, scale); bx = f.x; by = f.y; a = f.a; pose = STRAIGHT; }
    curl(leaf, pose, scale); const k = SS / scale, c = Math.cos(a), s = Math.sin(a), { m, w, h } = leaf;
    for (let q = 0, all = scale < 1 ? 25 : 9; q < all; q++) { const z = q * PI4, d = !q ? 0 : q < 9 ? r : q < 17 ? r * 0.35 : r * 0.7,      // a small bud could slip between the middle and the outer ring
      X = x + (q ? Math.cos(z) * d : 0) - bx, Y = y + (q ? Math.sin(z) * d : 0) - by; if (!flatten(X * c + Y * s, Y * c - X * s)) continue; const u = UV.u * k + leaf.back * SS, v = UV.v * k / C.f + h / 2; if (u >= 0 && v >= 0 && u < w && v < h && m[(v | 0) * w + (u | 0)]) { out.u = Math.max(0, UV.u); out.v = UV.v; out.head = a + UV.a; return true; } }
    return false;
  }
  const PI4 = Math.PI / 4;

  return { SS, LEVELS, RIM, SHAPES, DECOS, SHADES, SCREENS, COATS, FLESHY_COAT, bake, draw, coats, coatAt, drawBent, locate, grownAt, spread, ink, hash, simplify };
})();
if (typeof module !== 'undefined') module.exports = LeafRender;
