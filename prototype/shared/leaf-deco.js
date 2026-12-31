// Leaf decorations: patterns made only from maths (noise, waves, cells, growth, cellular automata), never images.
// Four choices that multiply: pattern × where it sits × which way it runs × how it treats the veins; plus scale and cover.
// paint() gives, for every point of a leaf, the distance in pixels to the nearest mark (below 0: on a mark).
'use strict';
const LeafDeco = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), hash = LR.hash;
  const PI = Math.PI, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, fr = x => x - Math.floor(x);
  // pattern: [name, family, smallest period in pixels]
  const PATTERNS = {
    none: ['No pattern', '', 0], painted: ['Painted', 'Painted', 8], blotch: ['Blotches', 'Painted', 9],
    maze: ['Maze', 'Grown', 6.5], spots: ['Grown spots', 'Grown', 6.5], worms: ['Worms', 'Grown', 6.5], sponge: ['Sponge', 'Grown', 7],
    stripes: ['Stripes', 'Waves', 5], marble: ['Marble', 'Waves', 6], ripples: ['Ripples', 'Waves', 5.5], contour: ['Contour lines', 'Waves', 6], cross: ['Crossing waves', 'Waves', 7], echo: ['Echo', 'Waves', 5],
    net: ['Net', 'Cells', 8], cracks: ['Cracks', 'Cells', 11], scales: ['Scales', 'Cells', 8], cells: ['Filled cells', 'Cells', 7],
    dots: ['Dots', 'Scattered', 5.5], eyes: ['Eyes', 'Scattered', 10], stars: ['Stars', 'Scattered', 9], splash: ['Splashes', 'Scattered', 8],
    shell: ['Shell triangles', 'Digital', 10], tiles: ['Loops', 'Digital', 7], signs: ['Signs', 'Digital', 7], checks: ['Checks', 'Digital', 5], half: ['Halftone dots', 'Digital', 0], sym: ['Symbols', 'Digital', 0],
  };
  const WHERE = { all: 'everywhere', centre: 'in the centre', edge: 'along the edge', tip: 'at the tip', base: 'at the base', half: 'on one half', patches: 'in patches' };
  const FLOW = { straight: 'straight', along: 'along the leaf', spread: 'spreading from the base' };
  const REL = { under: 'under the veins', away: 'away from the veins', out: 'growing from the veins' };
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w);
  // Most leaves get a pattern. Busy shapes (lace, double feathers…) get calmer ones more often.
  function roll(R, g, opts = {}) {
    const b = g.b, thin = b.out === 'needle', busy = b.holes === 'lace' || b.holes === 'scatter' || g.str === 'feather2' || g.str === 'trio2' || (b.cut > 0.6 && g.str !== 'single');
    const w = { none: 3, painted: 3, blotch: 1.4, maze: 1.8, spots: 1.6, worms: 1.3, sponge: 1, stripes: 1.8, marble: 1.6, ripples: 1.2, contour: 1.3, cross: 1, echo: g.v.lay === 'none' ? 0.8 : 1.6, net: 1.2, cracks: 1, scales: 1, cells: 1.1, dots: 1.7, eyes: 1.2, stars: 0.8, splash: 1.2, shell: 1.1, tiles: 0.9, signs: 0.8, checks: 0.7, half: 1, sym: 0.8 };
    if (g.flesh) Object.assign(w, { none: 7, dots: 3, painted: 4, half: 0.4, sym: 0.3, checks: 0.2, signs: 0.4, cracks: 0.5, tiles: 0.5 });
    if (thin) for (const k in w) w[k] = k === 'none' ? 2 : k === 'painted' ? 2 : k === 'stripes' ? 1 : 0; else if (busy) { w.none = 8; w.painted = 8; }
    const d = { pat: opts.deco || pick(say('leafpattern', w), R('dpat')) }, p = d.pat;
    d.where = opts.where || pick(p === 'painted' ? { centre: 2, edge: 3, tip: 1.6, base: 1.4, half: 1.3 } : { all: 6, centre: 1, edge: 1.3, tip: 0.8, base: 0.9, half: 0.7, patches: 1 }, R('dwhe'));
    if (p === 'painted' && (d.where === 'all' || d.where === 'patches')) d.where = 'edge';
    d.flow = opts.flow || pick(['stripes', 'shell', 'scales', 'marble'].includes(p) ? { straight: 0.8, along: 2, spread: 1.4 } : { straight: 1, along: 1.4, spread: 0.8 }, R('dflo'));
    d.rel = opts.rel || pick(p === 'painted' || p === 'echo' ? { under: 1 } : { under: 1.4, away: 1.6, out: 1 }, R('drel'));
    d.scale = R('dsc') < 0.75 ? R.in('dsc2', 0, 0.45) : R.in('dsc2', 0.45, 1); d.cover = R('dcov'); d.turn = R('dtu') < 0.45 ? 0 : R('dtu') < 0.7 ? PI / 2 : R.in('dtu2', 0.3, 1.25) * (R('dtu3') < 0.5 ? -1 : 1);
    d.stretch = R('dst') < 0.6 ? 1 : R.in('dst2', 1.5, 2.8); d.k = R('dk'); d.lim = R.in('dli', 0.3, 0.62); d.rag = R('drag') < 0.6 ? R.in('dra2', 0.02, 0.15) : R.in('dra2', 0.2, 0.5); d.tiny = pick({ tip: 1.4, half: 1, stripe: 1.4, dot: 1, edge: 0.8 }, R('dtin')); d.seed = g.seed;
    return d;
  }

  // ---------------------------------------------------------------- noise
  function noise(x, y, s) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j, s), hash(i + 1, j, s), f), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), f), g); }
  const fbm = (x, y, s) => noise(x, y, s) * 0.65 + noise(x * 2.1 + 7, y * 2.1, s + 1) * 0.35;
  const V = { a: 0, b: 0, i: 0, j: 0, x: 0, y: 0 };      // nearest and second nearest cell centre
  function cell(x, y, s, jit = 0.75) { const I = Math.floor(x), J = Math.floor(y); V.a = V.b = 9; for (let q = -1; q < 2; q++) for (let p = -1; p < 2; p++) { const X = I + p + 0.5 + jit * (hash(I + p, J + q, s) - 0.5), Y = J + q + 0.5 + jit * (hash(I + p + 500, J + q, s) - 0.5), D = Math.hypot(X - x, Y - y); if (D < V.a) { V.b = V.a; V.a = D; V.i = I + p; V.j = J + q; V.x = x - X; V.y = y - Y; } else if (D < V.b) V.b = D; } }
  const autos = {};       // seashell-like triangles: a row of cells growing by a simple rule
  function automaton(rule, s) { const k = rule + ':' + s; if (autos[k]) return autos[k]; const W = 128, H = 128, a = new Uint8Array(W * H); for (let i = 0; i < W; i++) a[i] = hash(i, 5, s) < 0.12 ? 1 : 0; for (let y = 1; y < H; y++) for (let x = 0; x < W; x++) { const p = (y - 1) * W; a[y * W + x] = rule >> (a[p + (x + W - 1) % W] * 4 + a[p + x] * 2 + a[p + (x + 1) % W]) & 1; } const ks = Object.keys(autos); if (ks.length > 40) delete autos[ks[0]]; return (autos[k] = a); }

  // ---------------------------------------------------------------- patterns: x, y in pixels, p the period, c cover 0..1 → distance to a mark
  const grown = (name, thr, len) => (x, y, p, c) => (mix(thr[0], thr[1], c) - LR.grownAt(name, x * len / p, y * len / p)) * p * 0.45;
  const MAKE = {
    maze: grown('maze', [0.6, 0.38], 10), spots: grown('spots', [0.55, 0.25], 12), worms: grown('worms', [0.6, 0.35], 10), sponge: grown('sponge', [0.9, 0.74], 10),
    stripes: (x, y, p, c, d) => { const t = y / p, i = Math.floor(t), w = mix(0.24, 0.62, c) * (0.6 + 0.8 * hash(i, 3, d.seed)); return (Math.abs(fr(t) - 0.5) - w / 2) * p; },
    marble: (x, y, p, c, d) => { const q = p * 3.2, t = (y + (fbm(x / q, y / q, d.seed) - 0.5) * p * mix(3, 7, d.k)) / p; return (Math.abs(fr(t) - 0.5) - mix(0.26, 0.55, c) / 2) * p * 0.75; },
    contour: (x, y, p, c, d) => { const q = p * 3.4, t = fbm(x / q, y / q, d.seed) * mix(5, 8, d.k); return (Math.abs(fr(t) - 0.5) - mix(0.22, 0.5, c) / 2) * p; },
    cross: (x, y, p, c, d) => { const k = 2 * PI / p, a = mix(0.5, PI / 2, d.k), s = Math.sin(x * k) + Math.sin((x * Math.cos(a) + y * Math.sin(a)) * k * mix(0.8, 1.1, d.cover)) + 0.5 * Math.sin(y * k * 0.63); return (mix(0.9, 0, c) - s) * p * 0.14; },
    net: (x, y, p, c, d) => { cell(x / p, y / p, d.seed); return (V.b - V.a) * p * 0.6 - mix(0.55, p * 0.12, c * c); },
    cracks: (x, y, p, c, d) => { const X = x + (noise(x / 5, y / 5, d.seed) - 0.5) * 6, Y = y + (noise(x / 5 + 9, y / 5, d.seed) - 0.5) * 6; cell(X / p, Y / p, d.seed, 0.95); const a = (V.b - V.a) * p * 0.6 - mix(0.6, 1.2, c); cell(X / p * 2.3, Y / p * 2.3, d.seed + 1, 0.95); return hash(V.i, V.j, d.seed + 2) < 0.55 ? Math.min(a, (V.b - V.a) * p * 0.26 - 0.5) : a; },
    cells: (x, y, p, c, d) => { cell(x / p, y / p, d.seed); const g = (V.b - V.a) * p * 0.6; return hash(V.i, V.j, d.seed + 4) < mix(0.25, 0.6, c) ? 0.8 - g : g + 0.3; },
    scales: (x, y, p, c) => { let best = 9; const j0 = Math.floor(x / p * 1.6); for (let q = 2; q >= -1; q--) { const j = j0 + q, cx = j * p / 1.6, off = (j & 1) * 0.5, i = Math.floor(y / p + off), cy = (i + 0.5 - off) * p, D = Math.hypot(x - cx, y - cy) - p * 0.62; if (D < 0.4) { best = Math.abs(D) - mix(0.55, 1.2, c); break; } } return best; },
    dots: (x, y, p, c, d) => { cell(x / p, y / p, d.seed, 0.6); return V.a * p - p * mix(0.14, 0.34, c) * (0.6 + 0.7 * hash(V.i, V.j, d.seed + 5)); },
    eyes: (x, y, p, c, d) => { cell(x / p, y / p, d.seed, 0.55); if (hash(V.i, V.j, d.seed + 6) < 0.15) return 9; const r = p * mix(0.26, 0.4, hash(V.i, V.j, d.seed + 7)), a = V.a * p, w = mix(0.55, p * 0.07, c); return Math.min(Math.abs(a - r) - w, a - r * mix(0.3, 0.5, d.k), d.k > 0.6 && r > 6 ? Math.abs(a - r * 0.68) - w * 0.8 : 9); },
    stars: (x, y, p, c, d) => { cell(x / p, y / p, d.seed, 0.6); const n = 3 + Math.floor(d.k * 5), a = Math.atan2(V.y, V.x) + hash(V.i, V.j, d.seed + 8) * 6, r = p * mix(0.3, 0.46, c) * (0.65 + 0.5 * hash(V.i, V.j, d.seed + 9)); return V.a * p - r * mix(0.28, 1, Math.abs(fr(a / 2 / PI * n) - 0.5) * 2) ; },
    splash: (x, y, p, c, d) => { const n = noise(x / p * 1.3, y / p * 1.3, d.seed), m = noise(x / p * 3.1, y / p * 3.1, d.seed + 3); return (mix(0.72, 0.52, c) - (n * 0.8 + m * 0.28 - 0.04)) * p * 1.1; },
    blotch: (x, y, p, c, d) => (mix(0.6, 0.46, c) - fbm(x / p / 1.6, y / p / 1.6, d.seed)) * p * 2,
    shell: (x, y, p, c, d) => { const z = Math.max(1.9, p / 6), a = automaton([30, 90, 22, 150, 126, 60, 110][Math.floor(d.k * 7)], d.seed % 97), X = ((Math.floor(x / z) % 128) + 128) % 128, Y = ((Math.floor(y / z) % 128) + 128) % 128; return a[X * 128 + Y] ? -1 : 2; },
    tiles: (x, y, p, c, d) => { const i = Math.floor(x / p), j = Math.floor(y / p); let X = fr(x / p), Y = fr(y / p); if (hash(i, j, d.seed) < 0.5) X = 1 - X; const D = Math.min(Math.abs(Math.hypot(X, Y) - 0.5), Math.abs(Math.hypot(1 - X, 1 - Y) - 0.5)); return D * p - Math.max(0.55, p * mix(0.07, 0.17, c)); },
    signs: (x, y, p, c, d) => { const i = Math.floor(x / p), j = Math.floor(y / p), X = Math.abs(fr(x / p) - 0.5) * p, Y = Math.abs(fr(y / p) - 0.5) * p, k = Math.floor(hash(i, j, d.seed) * 6), r = p * 0.36, w = mix(0.55, p * 0.09, c); if (k < 2) return Math.max(Math.min(X, Y) - w, Math.max(X, Y) - r); if (k < 4) return Math.max(Math.abs(X - Y) * 0.71 - w, Math.max(X, Y) - r * 0.85); if (k === 4) return Math.abs(Math.max(X, Y) - r * 0.75) - w; return 9; },
    checks: (x, y, p, c, d) => { const X = fr(x / p / 2) - 0.5, Y = fr(y / p / 2) - 0.5, e = Math.min(Math.abs(Math.abs(X) - 0.25), Math.abs(Math.abs(Y) - 0.25), 0.25) * p * 2; return (Math.abs(X) < 0.25) === (Math.abs(Y) < 0.25) ? -Math.max(e, 0.1) : Math.max(e, 0.1); },
  };

  // ---------------------------------------------------------------- on the leaf
  function paint(geo, dd) {
    const { w, h, back, H, id, t, e, u, v, hw, d, blades, STALK, vd } = geo; if (dd.pat === 'none' || dd.pat === 'half' || dd.pat === 'sym') return null;
    const SS = 2, out = new Float32Array(w * h).fill(9), far = dd.pat === 'echo' ? (vd ? geo.far() : d) : vd && dd.rel !== 'under' ? geo.far() : null,      // an echo repeats the veins, or the outline when there are none
      f = MAKE[dd.pat];
    const ct = Math.cos(dd.turn), st = Math.sin(dd.turn), min = PATTERNS[dd.pat][2];
    const own = blades.map(b => {
      const L = b.L, ref = Math.min(L, 4.5 * b.D + L * 0.25), p = Math.max(min, ref * mix(0.075, 0.34, dd.scale)), s = b.own, tiny = L < 26 || b.D < 3.2;
      return { L, p, tiny, ox: hash(1, 2, s) * 900 + 50, oy: hash(2, 3, s) * 900 + 50, flip: hash(3, 4, s) < 0.5 ? -1 : 1, half: (hash(4, 5, dd.seed) < 0.5 ? -1 : 1) * b.mirror, lim: dd.lim + (hash(5, 6, s) - 0.5) * 0.12, c: clamp(dd.cover + (hash(6, 7, s) - 0.5) * 0.2), cx: L * mix(-0.1, 0.9, dd.k), cy: b.D * (hash(7, 8, s) - 0.5) * 1.5, s };
    });
    let room = 1e5; if (far && dd.rel === 'away') { let s = 0, n = 0; for (let o = 0; o < far.length; o += 5) if (id[o] && id[o] !== STALK && far[o] < 1e5) { s += Math.max(0, far[o]); n++; } if (n) room = s / n; }      // how much space there is between the veins
    for (let o = 0, j = 0; j < h; j++) for (let i = 0; i < w; i++, o++) {
      const q = id[o]; if (!q || q === STALK) continue; const b = blades[q - 1], z = own[q - 1], L = z.L; if (L < 8) continue;
      const wx = (i + 0.5) / SS - back, wy = (j + 0.5) / SS - H / 2, bx = wx - b.x, by = wy - b.y, x = bx * b.c + by * b.s, y = -bx * b.s + by * b.c, dn = clamp(d[o] / Math.max(1, b.D));
      if (z.tiny) {      // no room for a pattern: one simple mark
        const k = dd.tiny, D = b.D; out[o] = k === 'tip' ? (1 - z.lim * 0.8 - t[o]) * L : k === 'half' ? v[o] * z.half + 0.2 : k === 'stripe' ? Math.abs(v[o]) - Math.max(0.6, D * 0.28) : k === 'dot' ? (D < 1.6 ? 9 : Math.hypot(t[o] - 0.55, v[o] / L) * L - Math.max(0.9, D * 0.42)) : D < 2 ? 9 : d[o] - 1.6; continue;
      }
      // where: 1 inside its zone, 0 outside
      let m = 1; const p = z.p, rag = dd.rag > 0.02 ? (fbm(x / (L * 0.12) + z.ox, y / (L * 0.12), dd.seed) - 0.5) * dd.rag * 2 : 0, W = dd.where, soft = dd.pat === 'painted' ? 0 : 0.35;
      let a = 1; if (W === 'centre') a = dn - z.lim; else if (W === 'edge') a = z.lim * 0.9 - dn; else if (W === 'tip') a = t[o] - z.lim - 0.1; else if (W === 'base') a = z.lim + 0.05 - t[o]; else if (W === 'half') a = v[o] * z.half / L * 2; else if (W === 'patches') a = (noise(x / L * 4.5 + z.ox, y / L * 4.5 + z.oy, dd.seed + 11) - 0.48) * 1.6;
      if (W !== 'all') { a += rag; if (!soft) { out[o] = -a * (W === 'tip' || W === 'base' ? L : W === 'half' ? L * 0.5 : b.D); continue; } m = clamp(0.5 + a / soft); }
      if (far) { const g = far[o]; if (dd.pat === 'echo') { out[o] = (Math.abs(fr(g / p) - 0.5) - mix(0.24, 0.5, z.c) / 2) * p + (1 - m) * p * 0.4; if (g > p * (2 + 3 * dd.k)) out[o] = 9; continue; } if (g < 1e5) m *= dd.rel === 'away' ? clamp((g - Math.min(1.2, room * 0.25)) / Math.min(p * 0.45, room * 0.5)) : clamp(1.5 - Math.max(0, g) / Math.max(4, p * 0.9, b.D * 0.2)); }
      if (m <= 0.02) continue;
      if (dd.pat === 'ripples') { const r = Math.hypot(x - z.cx, y - z.cy) + (noise(x / (p * 3) + z.ox, y / (p * 3), dd.seed) - 0.5) * p * dd.rag * 5; out[o] = (Math.abs(fr(r / p) - 0.5) - mix(0.26, 0.55, z.c) / 2 * m) * p; continue; }
      // which way it runs
      let X, Y; if (dd.flow === 'along') { X = u[o]; Y = b.about.kind === 'long' ? v[o] / hw[o] * b.W * 0.92 : v[o]; } else if (dd.flow === 'spread') { X = Math.hypot(x, y); Y = Math.atan2(y, x) * L * 0.55; } else { X = x; Y = y; }
      const A = (X * ct + Y * st) / dd.stretch + z.ox, B = -X * st + Y * ct + (dd.pat === 'stripes' && !dd.turn ? p * 0.5 : z.oy);
      out[o] = f(A, B, p, z.c, dd) + (1 - m) * p * 0.42;
    }
    return out;
  }
  const NAMES = Object.fromEntries(Object.entries(PATTERNS).map(([k, x]) => [k, x[0]]));
  const describe = d => d.pat === 'none' ? '' : (d.pat === 'painted' ? { centre: 'painted centre', edge: 'painted edge', tip: 'dipped tip', base: 'dark base', half: 'half and half' }[d.where].replace('dark base', 'painted base') : NAMES[d.pat].toLowerCase() + (d.where === 'all' ? '' : ' ' + WHERE[d.where]));
  return { PATTERNS, MAKE, NAMES, WHERE, FLOW, REL, roll, paint, describe, noise, cell, V };
})();
if (typeof module !== 'undefined') module.exports = LeafDeco;
