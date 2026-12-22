// Flower renderer: flat flowers seen from the front, drawn like the leaves.
//   bake(): works out once, for every pixel, which part of the flower is there, how dark it is and which colour it takes
//   draw(): dithers that map on the grid fixed to the screen, each frame
// A flower is a stack of parts, back to front: sepals, rings of petals, a cup, the heart. Hard pixels, a thin dark edge, every shade a dither.
'use strict';
const FlowerRender = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), { hash, ink } = LR;
  const PI = Math.PI, TAU = 2 * PI, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fr = x => x - Math.floor(x), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const wrap = a => { a = (a + PI) % TAU; return a < 0 ? a + PI : a - PI; }, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

  // half-width of a petal from its base (0) to its tip (1), as a share of its widest point
  const PETALS = {
    round: t => Math.pow(Math.sin(PI * Math.pow(t, 1.35)), 0.6), oval: t => Math.pow(Math.sin(PI * Math.pow(t, 0.95)), 0.8), point: t => Math.pow(Math.sin(PI * Math.pow(t, 0.75)), 1.15),
    strap: t => (0.6 + 0.4 * t) * Math.pow(clamp((1 - t) * 6), 0.5), spoon: t => 0.16 + 0.84 * smooth(0.4, 0.8, t) - (t > 0.8 ? 1 - Math.sqrt(Math.max(0, 1 - ((t - 0.8) / 0.2) ** 2)) : 0) * 0.98,
    fan: t => (0.12 + 0.88 * Math.pow(t, 1.3)) * Math.pow(clamp((1 - t) * 14), 0.5), thread: t => 0.75 - 0.35 * t, kite: t => t < 0.62 ? 0.12 + 0.88 * t / 0.62 : (1 - t) / 0.38,
    tail: t => t < 0.55 ? Math.pow(Math.sin(PI * t / 0.62), 0.8) : 0.09 + 0.33 * Math.pow(1 - (t - 0.55) / 0.45, 2), heart: t => Math.pow(Math.sin(PI * Math.pow(t, 0.7)), 0.55),
  };

  // ---- patterns: how much of the second colour a point of the petal takes, 0..1. All regular: they follow the petal.
  const PATTERNS = {
    plain: ['Plain', () => 0], tip: ['Coloured tips', (t, c, p) => smooth(p.a, p.a + p.soft, t)], base: ['Coloured base', (t, c, p) => 1 - smooth(p.a * 0.7, p.a * 0.7 + p.soft, t)],
    stripes: ['Stripes', (t, c, p) => Math.floor((c * 0.5 + 0.5) * (2 * p.n + 1) * 0.999) % 2], band: ['Middle stripe', (t, c, p) => Math.abs(c) < p.w * (1 - t * 0.5) ? 1 : 0],
    rim: ['Coloured rim', (t, c, p) => Math.max(smooth(0.62, 0.62 + p.soft * 0.6, Math.abs(c)) * smooth(0.1, 0.4, t), smooth(0.86 - p.soft * 0.2, 0.92, t))], rings: ['Rings', (t, c, p) => Math.floor(t * (p.n + 1.5)) % 2],
    eye: ['Eye', (t, c, p) => t < p.a * 0.72 + 0.05 * Math.cos(c * PI) ? 1 : 0], arrows: ['Arrows', (t, c, p) => fr((t + Math.abs(c) * 0.22) * (p.n + 0.5)) < 0.42 ? 1 : 0], half: ['Two halves', (t, c) => c > 0 ? 1 : 0], other: ['Every other petal', (t, c, p, i) => i % 2],
    dots: ['Rows of dots', (t, c, p) => { const v = t * (p.n * 2 + 3), k = Math.floor(v), u = (c * 0.5 + 0.5) * (p.n + 1) + (k % 2) * 0.5; return Math.hypot(fr(u) - 0.5, fr(v) - 0.5) < 0.32 * (1.15 - t * 0.6) ? 1 : 0; }], flame: ['Flame', (t, c, p) => smooth(-0.02, p.soft * 0.35, p.a + 0.42 * (1 - Math.abs(c)) - t)],
  };
  // ---- shading inside a petal: 0 shadow .. 1 light. It suggests how the petal curves, as on the leaves.
  const SHADES = {
    soft: ['Soft base', t => 0.35 + 0.65 * smooth(0, 0.55, t)], valley: ['Dark crease', (t, c) => Math.pow(Math.abs(c), 0.8) * 0.75 + 0.35 * t], crease: ['Light crease', (t, c) => Math.pow(1 - Math.abs(c), 0.9) * 0.9 + 0.15], fold: ['Folded', (t, c, s) => (c * s < 0 ? 0.95 : 0.4) * (0.5 + 0.5 * smooth(0, 0.3, t))],
    pleat: ['Pleated', (t, c, s, n) => { const f = fr((c * 0.5 + 0.5) * n); return (f < 0.75 ? 0.35 + f * 0.87 : 1 - (f - 0.75) * 2.6) * (0.55 + 0.45 * smooth(0, 0.35, t)); }], fade: ['Dark tips', t => 1.1 - 0.9 * smooth(0.35, 1, t)], puffy: ['Puffy', (t, c) => 1.15 - Math.pow(Math.hypot(c * 0.95, Math.max(0, Math.abs(2 * t - 1) - 0.35)), 2.4)], flat: ['Flat', () => 0.9],
  };
  // how the whole flower curves: a bowl is lit on its far side, a dome on its near side (the light comes from the top left)
  const FORMS = { flat: 'Flat', bowl: 'Bowl', dome: 'Dome' };

  // one ring of petals, as a test: is the point (r, th: distance in main-petal lengths, angle) on a petal, and where on it?
  function ring(w, f, open, spin) {
    const lens = [], phis = [], wides = [], starts = [], n = w.n, sector = PI / n * 1.03, F = PETALS[w.petal] || PETALS.oval;
    for (let i = 0; i < n; i++) {
      const own = k => hash(i, k, f.seed + w.k * 31), phi = (w.spiral ? i * 2.39996 : TAU * (i + w.phase) / n + (own(1) - 0.5) * w.uneven / n * 3) + spin, down = w.lip ? Math.sin(phi) : 0;
      const g = w.spiral ? mix(1, w.inner, i / n) : 1, lip = w.lip * Math.max(0, down), hood = w.lip * Math.max(0, -down);
      lens.push(w.len * g * (1 + (own(2) - 0.5) * w.uneven) * (1 + 0.6 * lip - 0.3 * hood) * mix(0.3, 1, open)); phis.push(phi); wides.push(w.wide * (1 + 0.6 * lip) * mix(0.55, 1, open)); starts.push(w.r0 * (w.spiral ? mix(1, 0.2, i / n) : 1) * mix(0.4, 1, open));
    }
    const out = { i: -1, t: 0, c: 0, ax: 0, joined: false }; let far = 0; for (let i = 0; i < n; i++) far = Math.max(far, starts[i] + lens[i]);
    return (r, th, px) => {
      let best = 1e9; out.i = -1; if (r > far) return null;
      for (let i = 0; i < n; i++) {
        const L = lens[i], t = (r - starts[i]) / L; if (t < 0 || t > 1) continue;
        const ax = phis[i] + w.twist * Math.pow(t, w.curl), a = wrap(th - ax); if (Math.abs(a) > PI / 2 && !(w.fused > 0)) continue;
        // a curved petal: its width is measured across it, not around the middle
        const bend = w.twist ? r * w.twist * w.curl * Math.pow(Math.max(t, 0.02), w.curl - 1) / L : 0, free = Math.max(F(t) * wides[i] * L, 0.6 / px), cF = r * Math.sin(a) / Math.sqrt(1 + bend * bend) / free, cA = a / sector, j = w.fused >= 1 ? 0 : smooth(w.fused, w.fused + 0.2, t), c = w.fused > 0 ? mix(cA, cF, j) : cF, ac = Math.abs(c);
        if (ac > 1) continue;
        let cut = 1 - w.notch * Math.pow(1 - ac, 1.6) - w.lobe * Math.pow(ac, w.sharp ? 1 : 2.2); if (w.fringe) cut -= w.fringe * (0.5 + 0.5 * Math.cos(PI * c * w.teeth)); if (w.scallop) cut -= w.scallop * (0.5 + 0.5 * Math.cos(PI * c * 3));
        if (t > cut) continue;
        if (w.hole && ((t - 0.6) / 0.14) ** 2 + (c / 0.36) ** 2 < 1) continue;
        // where two petals overlap, each lies over its neighbour on the same side; in spirals and lipped flowers the inner or bigger one is on top
        const score = w.spiral ? -i : w.lip ? -lens[i] : c * w.dir; if (score < best) { best = score; out.i = i; out.t = t; out.c = c; out.ax = ax; out.joined = w.fused > 0 && t < w.fused + 0.03; }
      }
      return out.i >= 0 ? out : null;
    };
  }

  // Small flowers can't hold detail, so they drop it as they shrink (as small leaves do): what is left is the outline, the colours and a simple heart.
  // R: pixels in the main petal's length. Below about 16 most of the fine work goes, below about 9 nearly all of it.
  const BOLD = { stripes: 'band', dots: 'plain', rings: 'tip', arrows: 'tip', flame: 'base', rim: 'tip' }, BOLDER = { band: 'plain', half: 'plain' };
  function simplify(f, R) {
    if (R >= 16) return f;
    if (f.view === 'side') { const tiny = R < 9, s = f.side, st = s.stamens, P = { ...f.paint, k: f.paint.k * (tiny ? 0.45 : 0.7), n: 1, shade: tiny ? 'soft' : f.paint.shade }; let pattern = BOLD[f.pattern] || f.pattern; if (tiny) pattern = BOLDER[pattern] || pattern;
      return { ...f, pattern, paint: P, side: { ...s, sepals: tiny ? 0 : s.sepals, stamens: st && { ...st, n: s.kind === 'tassel' ? Math.min(st.n, tiny ? 6 : 10) : tiny ? 0 : Math.min(st.n, 4) } } }; }
    const tiny = R < 9, H = f.heart, P = { ...f.paint, k: f.paint.k * (tiny ? 0.45 : 0.7), n: 1, shade: tiny ? 'soft' : f.paint.shade }, keep = new Set([0, 8]);      // 8: what holds a floating ring, always kept
    if (f.look === 'layered' || !tiny) keep.add(1); if (!tiny) keep.add(7); if (R >= 11) keep.add(9);
    const whorls = f.whorls.filter(w => keep.has(w.k)).map(w => { let pattern = BOLD[w.pattern] || w.pattern; if (tiny) pattern = BOLDER[pattern] || pattern;
      return { ...w, pattern, wide: w.petal === 'thread' ? Math.max(w.wide, 1.1 / R) : w.wide, fringe: 0, scallop: 0, hole: w.hole && R >= 12, bead: R >= 10 ? w.bead : 0, notch: tiny ? Math.min(w.notch, 0.3) : w.notch, n: w.spiral ? Math.min(w.n, tiny ? 12 : 20) : tiny && w.n > 12 ? 12 : w.n }; });
    const heart = H.kind === 'stamens' || H.kind === 'brush' ? { kind: 'club', r: Math.max(0.14, H.pit || 0), reach: 0, lineInk: H.lineInk } : H.kind === 'disc' ? { ...H, seeds: false } : H.kind === 'star' && tiny ? { kind: 'club', r: H.r * 0.7 } : H.kind === 'orb' ? { ...H, ring: 0 } : H;
    return { ...f, whorls, heart, paint: P };
  }

  // f: a flower from FlowerGen. R: pixels in the main petal's length. o: { open: 0 closed .. 1 open, spin: radians, edge: 'none' | 'inner' (only where parts overlap) | 'full',
  //   bud: 0 all green .. 1 the green has drawn back (left out: a fading flower, which closes but is no bud again), full: its grown size, so a small bud drops no more detail than the flower will }
  function bake(f, R, o = {}) {
    f = simplify(f, o.full || R);
    if (f.view === 'side') { const q = side(f, R, o); return finish(q.parts, q.S, o.edge || 'none', R, o.bud !== undefined && o.open < 1); }
    const open = o.open ?? 1, edges = o.edge || 'none', spin = (o.spin || 0) * (f.lip ? 0.25 : 1), P = f.paint, sh = SHADES[P.shade][1];
    let reach = f.heart.reach || 0; for (const w of f.whorls) reach = Math.max(reach, w.r0 + w.len * (1 + 0.6 * w.lip + w.uneven) + (w.bead || 0)); reach *= mix(0.45, 1, open);
    // a bud: petals folded over the heart. It opens in the middle, and the green around it draws back
    let rb = 0; const young = o.bud !== undefined && open < 1; if (young) { rb = 0.42; for (const w of f.whorls) if (w.petal !== 'thread') rb = Math.max(rb, Math.min(0.6, 0.4 * w.r0 + 0.3 * w.len)); reach = Math.max(reach, rb); }
    const S = Math.ceil(reach * R) + 3, w = 2 * S + 1, h = w, n = w * h;
    const parts = [];      // back to front; each: (x, y in pixels from the middle) → what is there, or null
    f.whorls.forEach((W, q) => {
      const test = ring(W, f, open, spin), pat = PATTERNS[W.pattern || 'plain'][1], role = W.role, main = W.k === 0;
      parts.push((x, y) => {
        const r = Math.hypot(x, y) / R, p = test(r, Math.atan2(y, x), R); if (!p) return null;
        let lum = clamp(sh(p.t, p.c, hash(p.i, 5, f.seed) < 0.5 ? 1 : -1, P.folds));
        if (P.form !== 'flat') lum *= 0.75 + (P.form === 'bowl' ? 0.5 : 0.4) * Math.cos(p.ax - (P.form === 'bowl' ? PI / 4 : -3 * PI / 4)) * smooth(0, 0.5, p.t);
        if (main && P.throat) lum *= mix(1 - P.throat, 1, smooth(0, 0.45, p.t));      // a deep flower is dark toward its middle
        const d = 1 - clamp(lum); return { set: role, d: role === 3 ? clamp(d * 0.8) : P.ground === 'dark' ? clamp(0.3 + d * 0.8) : clamp((d - 0.3) * P.k * 0.9), two: role === 3 ? 0 : pat(p.t, p.c, P, p.i), join: p.joined ? q + 1 : 0 };
      });
    });
    // beads at the tips of thin petals
    f.whorls.forEach(W => { if (W.bead) for (let i = 0; i < W.n; i++) { const a = TAU * (i + W.phase) / W.n + spin + W.twist, L = (W.r0 + W.len) * R * mix(0.3, 1, open); parts.push(ball(Math.cos(a) * L, Math.sin(a) * L, Math.max(1.2, W.bead * R), W.role ? 0 : 1)); } });
    // the heart, in front of everything
    const H = f.heart, g = mix(0.3, 1, open);
    if (H.kind === 'disc' && H.seeds === false) parts.push(ball(0, 0, Math.max(1.5, H.r * R * g), 2));
    else if (H.kind === 'disc') {
      const hr = H.r * R * g, seeds = []; for (let i = 0; i < H.n; i++) { const u = Math.sqrt((i + 0.5) / H.n), a = i * 2.39996 + spin; seeds.push([Math.cos(a) * u * hr, Math.sin(a) * u * hr, hr * 1.1 / Math.sqrt(H.n) * mix(1.3, 0.85, u), u > H.rim ? 1 : 2]); }
      const cell = Math.max(1, hr * 2.7 / Math.sqrt(H.n)), grid = new Map(); seeds.forEach(s => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const k = (Math.floor(s[0] / cell) + a) + ',' + (Math.floor(s[1] / cell) + b); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(ball(...s)); } });
      parts.push((x, y) => { if (Math.hypot(x, y) > hr) return null; for (const s of grid.get(Math.floor(x / cell) + ',' + Math.floor(y / cell)) || []) { const z = s(x, y); if (z) return z; } return { set: 5, d: 1, two: 0 }; });
    } else if (H.kind === 'orb') { parts.push(ball(0, 0, H.r * R * g, 2)); if (H.ring) for (let i = 0; i < H.ring; i++) { const a = TAU * i / H.ring + spin; parts.push(ball(Math.cos(a) * H.r * 1.75 * R * g, Math.sin(a) * H.r * 1.75 * R * g, Math.max(1, H.r * 0.32 * R), 1)); } }
    else if (H.kind === 'stamens' || H.kind === 'brush') {
      const lines = []; for (let i = 0; i < H.n; i++) { const a = TAU * (i + 0.5) / H.n + spin + (hash(i, 9, f.seed) - 0.5) * H.messy, L = H.len * R * g * (1 - 0.4 * (H.lay > 1 ? i % H.lay / H.lay : 0)) * (1 + (hash(i, 8, f.seed) - 0.5) * H.messy * 0.6); let x = 0, y = 0; const p = [[0, 0]]; for (let k = 1; k <= 8; k++) { const A = a + H.curl * k / 8; x += Math.cos(A) * L / 8; y += Math.sin(A) * L / 8; p.push([x, y]); } lines.push(p); }
      const mask = new Uint8Array(n); for (const p of lines) for (let k = 0; k < 8; k++) { const [ax, ay] = p[k], [bx, by] = p[k + 1], m = Math.ceil(Math.hypot(bx - ax, by - ay) * 2) + 1; for (let z = 0; z <= m; z++) { const X = Math.round(mix(ax, bx, z / m)) + S, Y = Math.round(mix(ay, by, z / m)) + S; if (X >= 0 && Y >= 0 && X < w && Y < h) mask[Y * w + X] = 1; } }
      const fil = { set: H.lineInk, d: 0, two: 0, thin: 1 }; parts.push((x, y) => { const X = x + S, Y = y + S; return X >= 0 && Y >= 0 && X < w && Y < h && mask[Y * w + X] ? fil : null; });
      for (const p of lines) parts.push(ball(...p[8], Math.max(1, H.r * R), 2));
      if (H.pit) parts.push(ball(0, 0, Math.max(1.5, H.pit * R * g), 1));
    } else if (H.kind === 'club') parts.push(ball(0, 0, Math.max(1.5, H.r * R * g), 1));
    else if (H.kind === 'star') { const hr = H.r * R * g; parts.push((x, y) => { const r = Math.hypot(x, y) / hr, e = 0.5 + 0.5 * Math.pow(Math.abs(Math.cos((Math.atan2(y, x) - spin) * H.n / 2)), 3); return r < e ? { set: 2, d: smooth(0.2, 1, r / e) * 0.7, two: 0 } : null; }); }

    if (young && open < 0.6) {
      const hole = rb * 1.02 * smooth(0, 0.6, open), lim = mix(-0.45, 1.45, o.bud), n = clamp(f.whorls.length ? f.whorls[0].n : 5, 3, 8), tiny = (o.full || R) < 9;
      parts.push((x, y) => {
        const r = Math.hypot(x, y) / R; if (r > rb || r < hole) return null; const a = Math.atan2(y, x) - spin, q = r / rb, l = 0.72 + 0.3 * (-0.6 * x - 0.8 * y) / (rb * R) - 0.35 * q * q;
        if (q > lim + 0.3 * Math.cos(a * 5)) return { set: 3, d: clamp((1 - l) * 0.8), two: 0 };
        const s = Math.abs(wrap((a + 1.5 * q) * n)) / n * r * R, seam = !tiny && s < 0.55 && r * R > 1.5;      // where one folded petal lies over the next
        return { set: 0, d: seam ? 1 : P.ground === 'dark' ? clamp(0.3 + (1 - l) * 0.8) : clamp((1 - l) * P.k), two: 0 };
      });
    }
    return finish(parts, S, edges, R, young);
  }

  // Works out every pixel from the parts (back to front), then the edges.
  // tidy: a flower that still opens has thinner parts, which can break up on the grid. Specks that hang loose from the rest are left out.
  function finish(parts, S, edges, R, tidy) {
    const w = 2 * S + 1, h = w, n = w * h, id = new Int16Array(n), lv = new Uint8Array(n), tw = new Uint8Array(n), set = new Uint8Array(n), joined = new Uint8Array(n), own = new Array(n);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const o = j * w + i; for (let k = parts.length - 1; k >= 0; k--) { const p = parts[k](i - S, j - S); if (p) { id[o] = k + 1; own[o] = { ...p }; joined[o] = p.join || 0; break; } } }
    if (tidy) {
      const seen = new Uint8Array(n), bits = []; let most = 0;
      for (let s = 0; s < n; s++) if (id[s] && !seen[s]) {
        const bit = [s]; seen[s] = 1;
        for (let k = 0; k < bit.length; k++) { const x = bit[k] % w, y = (bit[k] - x) / w; for (let j = Math.max(0, y - 1); j <= Math.min(h - 1, y + 1); j++) for (let i = Math.max(0, x - 1); i <= Math.min(w - 1, x + 1); i++) { const q = j * w + i; if (id[q] && !seen[q]) { seen[q] = 1; bit.push(q); } } }
        bits.push(bit); most = Math.max(most, bit.length);
      }
      for (const bit of bits) if (bit.length < most * 0.25) for (const q of bit) { id[q] = 0; own[q] = undefined; joined[q] = 0; }
    }
    // the thin dark edge, if wanted: wherever a part's own outline is seen (where its neighbour pixel is no longer on it). Thin threads keep their colour.
    // 'inner' leaves the outside of the flower without one and keeps only the lines where one part lies over another.
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const o = j * w + i, k = id[o]; if (!k) continue; const p = own[o]; let edge = false;
      if (!p.thin && edges !== 'none') for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = i + di, y = j + dj; if (x < 0 || y < 0 || x >= w || y >= h) { if (edges === 'full') { edge = true; break; } continue; } const q = y * w + x; if (id[q] === k) continue; if (!id[q]) { if (edges === 'full') { edge = true; break; } continue; } if (joined[o] && joined[q] === joined[o]) continue; if (!parts[k - 1](x - S, y - S)) { edge = true; break; } }
      set[o] = p.set; lv[o] = edge || p.set === 5 ? 16 : Math.min(15, Math.round(p.d * 16)); tw[o] = Math.round(clamp(p.two) * 16);
    }
    // where the drawn pixels are, from the flower's origin (its middle, or the base of a side flower): pages use it to centre a flower
    let i0 = w, i1 = 0, j0 = h, j1 = 0; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (id[j * w + i]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
    return { w, h, ox: S, oy: S, lv, tw, set, id, R, cx: (i0 + i1) / 2 - S, cy: (j0 + j1) / 2 - S, bw: i1 - i0 + 1, bh: j1 - j0 + 1 };
  }
  // ---- side view: flowers whose shape is their profile (trumpets, bells, tulips…). Every piece is a strip along a curved middle line, with a width
  // that changes from its start (t 0) to its end (t 1); c runs across it from -1 to 1. Tubes are lit as round, petals as nearly flat.
  // Units: the body's length is 1. The flower's base is at (0, 0) and it points along u; +v is its lower side.
  const curve = (n, P) => { const out = []; for (let k = 0; k <= n; k++) out.push(P(k / n)); return out; };
  const bendLine = (u0, v0, a0, L, turn, n = 14) => { let u = u0, v = v0; const p = [[u, v]]; for (let k = 1; k <= n; k++) { const a = a0 + turn * (k - 0.5) / n; u += Math.cos(a) * L / n; v += Math.sin(a) * L / n; p.push([u, v]); } return p; };
  // the bodies: half-width along the body, from base to mouth
  const BODIES = {
    trumpet: (s, b) => b.w0 + (b.w1 - b.w0) * Math.pow(s, b.p), tube: (s, b) => b.w0 + b.bulge * Math.sin(PI * s) + (b.w1 - b.w0) * s * s * s,
    bell: (s, b) => mix(b.w0, b.w1 * 0.82, smooth(0, 0.55, s)) + b.w1 * 0.18 * smooth(0.7, 1, s), urn: (s, b) => b.w0 + b.bulge * Math.pow(Math.sin(PI * Math.min(1, s / 0.9)), 1.1) + b.w1 * smooth(0.86, 1, s),
    lantern: (s, b) => Math.max(b.w0 * 0.6, b.w1 * Math.pow(Math.sin(PI * (0.04 + s * 0.92)), 0.65)), cup: (s, b) => mix(b.w0, b.w1, Math.pow(s, 0.7)),
  };
  function side(f, R, o) {
    const s = f.side, open = o.open ?? 1, P = f.paint, sh = SHADES[P.shade][1], pat = PATTERNS[f.pattern || 'plain'][1], K = R * 1.6, A = o.angle ?? f.rest.angle, g = mix(0.55, 1, open), wg = mix(0.45, 1, open);
    // a bud's mouth is shut to a point, and green reaches up from its base
    const young = o.bud !== undefined && open < 1, shut = young ? 0.92 * (1 - smooth(0, 0.7, open)) : 0, green = young ? mix(1.25, -0.2, o.bud) : 0;
    const pieces = [], balls = [];      // back to front
    const piece = (pts, W, more = {}) => pieces.push({ pts, W, kind: 'tube', role: 0, i: 0, ...more });
    const b = s.body, L = s.len * g, prof = BODIES[s.body.shape] || BODIES.trumpet, axis = (n = 16) => curve(n, t => [t * L, b.bend * t * t * L]);
    // behind the body: the spur, stamens (their base hides inside), petals swept back, the back petals of a tulip
    if (s.spur) piece(bendLine(0.03, -0.01, PI + s.spur.turn0, s.spur.len * g, s.spur.turn), t => mix(b.w0 * 0.9, 0.022, Math.pow(t, 0.7)));
    const st = s.stamens; if (st && st.n) for (let i = 0; i < st.n; i++) { const u = st.n > 1 ? i / (st.n - 1) - 0.5 : 0, a = u * st.spread * open + (hash(i, 3, f.seed) - 0.5) * 0.15, from = st.from * L; const p = bendLine(from, 0, a, (L - from + st.len * open) * mix(0.5, 1, open), st.curl * (u || 0.3)); piece(p, () => 0.55 / K, { thin: true, role: f.lineInk }); balls.push({ u: p[p.length - 1][0], v: p[p.length - 1][1], r: st.r, set: 2 }); }
    if (s.kind === 'swept') for (let j = 0; j < s.petals; j++) { const u = s.petals > 1 ? j / (s.petals - 1) - 0.5 : 0, a = PI - (u * s.spread + s.lean) * mix(0.3, 1, open) - (1 - open) * 2.2 * Math.sign(u || 1); piece(bendLine(0.04, u * 0.06, a + s.curl * 0.5, s.plen * g, -s.curl), t => s.pw * (PETALS[s.petal] || PETALS.oval)(t) * wg, { kind: 'flat', i: j }); }
    if (s.kind === 'tulip') for (const j of [-1, 1]) piece(curve(16, t => [t * L, j * (0.03 + s.spread * Math.pow(t, 1.6) * open)]), t => s.pw * (PETALS[s.petal] || PETALS.point)(t) * wg, { i: j < 0 ? 1 : 2, dark: 0.18 });
    // the body
    if (s.kind === 'tulip') piece(axis(), t => s.pw * 1.08 * (PETALS[s.petal] || PETALS.point)(t) * wg, { i: 0 });
    else if (s.kind === 'swept') piece(axis(), t => mix(b.w0, b.w1, t) * (1 + 0.4 * Math.sin(PI * t)) * (t > 0.7 ? Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.3) ** 2)) : 1) + 0.006, { role: 2 });
    // two lips: one tube whose upper and lower sides open by different amounts into a hood and a lip, split at the mouth
    else if (s.kind === 'snap') piece(axis(), t => (b.w0 + s.puff * smooth(0, 0.6, t) + s.hood * smooth(0.6, 1, t)) * wg, { W2: t => (b.w0 + s.puff * smooth(0, 0.6, t) + s.lip * Math.pow(smooth(0.55, 1, t), 0.8)) * wg, lobes: { round: true, depth: s.gap * mix(0.4, 1, open) }, lowerRole: s.lipRole });
    else piece(axis(), t => prof(t, b) * wg, { lobes: s.lobes });
    if (shut) for (const q of pieces) if (!q.thin) for (const k of ['W', 'W2']) if (q[k]) { const W = q[k]; q[k] = t => W(t) * (1 - shut * smooth(0.35, 1, t)); }
    if (green > 0) for (const q of pieces) if (!q.thin) q.green = green;
    // in front: the green swelling where the flower sits on its stalk, and its sepals
    const sw = Math.max(0.05, (s.kind === 'tulip' ? 0.07 : b.w0) + 0.02), cl = s.calyx || 0.06, stw = s.stalk.w;
    const swell = { pts: curve(10, t => [mix(-0.07, cl, t), 0]), W: t => mix(stw, sw * (s.calyx ? 1.15 : 1), smooth(0, 0.55, t)) * (1 - 0.3 * smooth(0.8, 1, t)) + 0.012 * Math.sin(PI * t), kind: 'tube', role: 3, i: 0, join: 200 };
    if (s.calyx) { const w = sw; for (let j = 0; j < s.sepals; j++) { const v = (j % 2 ? 1 : -1) * w * 0.85; piece(bendLine(s.calyx * 0.6, v, Math.sign(v) * 0.25, s.slen, -Math.sign(v) * 0.15), t => 0.04 * Math.sin(PI * Math.min(1, 0.25 + t * 0.85)) + 0.006, { kind: 'flat', role: 3 }); } }
    if (s.pistil) { const p = bendLine(0.3 * L, 0, 0, L * 0.75 + s.pistil * open, 0.1); piece(p, () => 0.6 / K, { thin: true, role: f.lineInk }); balls.push({ u: p[p.length - 1][0], v: p[p.length - 1][1], r: 0.045, set: 1 }); }
    // the stalk: from where it grows (the origin) to the flower's base, bending softly; the flower sits at its end, turned the way it ends
    const sp = bendLine(0, 0, 0, s.stalk.len * mix(0.7, 1, open), s.stalk.turn, 12), [pu, pv] = sp[12], pa = Math.atan2(pv - sp[11][1], pu - sp[11][0]), pc = Math.cos(pa), ps = Math.sin(pa);
    const stalk = { pts: sp, W: t => stw * (1 + 0.25 * smooth(0.75, 1, t) + 0.2 * (1 - smooth(0, 0.2, t))), kind: 'tube', role: 3, i: 0, stalk: true, join: 200 };
    // the stalk is in front of the petals, except on a swept-back flower, whose petals are thrown back over it
    if (s.kind === 'swept') pieces.unshift(stalk, swell); else pieces.push(swell, stalk);
    for (const q of pieces) if (!q.stalk) q.pts = q.pts.map(([u, v]) => [pu + u * pc - v * ps, pv + u * ps + v * pc]);
    for (const q of balls) [q.u, q.v] = [pu + q.u * pc - q.v * ps, pv + q.u * ps + q.v * pc];
    // to pixels: turned to angle A; one pointing left is mirrored so its lower side stays down, unless the caller fixes the facing (o.flip: 1 or -1)
    const ca = Math.cos(A), sa = Math.sin(A), fl = o.flip || (ca < -0.05 ? -1 : 1), X = (u, v) => (u * ca - v * fl * sa) * K, Y = (u, v) => (u * sa + v * fl * ca) * K;
    let reach = 0; const px = pieces.map(q => { const pts = q.pts.map(([u, v]) => [X(u, v), Y(u, v)]); let mw = 0; for (let k = 0; k <= 10; k++) mw = Math.max(mw, q.W(k / 10) * K, q.W2 ? q.W2(k / 10) * K : 0); for (const [x, y] of pts) reach = Math.max(reach, Math.hypot(x, y) + mw); return { ...q, pts }; });
    for (const q of balls) reach = Math.max(reach, Math.hypot(X(q.u, q.v), Y(q.u, q.v)) + q.r * K + 1);
    const S = Math.ceil(reach) + 3, parts = px.map(q => strip({ ...q, fl }, K, P, sh, pat, f.seed));
    for (const q of balls) parts.push(ball(X(q.u, q.v), Y(q.u, q.v), Math.max(1, q.r * K), q.set));
    return { parts, S };
  }
  // one strip as a test: is the pixel on it, where along and across, how lit, which colour
  function strip(q, K, P, sh, pat, seed) {
    const { pts } = q, m = pts.length - 1, cum = [0]; for (let k = 0; k < m; k++) cum.push(cum[k] + Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1])); const tot = cum[m] || 1;
    let mw = 0; for (let k = 0; k <= 10; k++) mw = Math.max(mw, q.W(k / 10) * K, q.W2 ? q.W2(k / 10) * K : 0); mw = Math.max(mw, 0.6) + 1; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x - mw); x1 = Math.max(x1, x + mw); y0 = Math.min(y0, y - mw); y1 = Math.max(y1, y + mw); }
    const lb = q.lobes, flat = q.kind === 'flat' ? 0.35 : 1, out = { set: q.role, d: 0, two: 0, thin: q.thin ? 1 : 0 }, join = q.join || 0;
    // the strip ends square at both ends: nothing past its first or last point
    const [sx, sy] = pts[0], tsx = pts[1][0] - sx, tsy = pts[1][1] - sy, [qx, qy] = pts[m], tex = qx - pts[m - 1][0], tey = qy - pts[m - 1][1];
    return (x, y) => {
      if (x < x0 || x > x1 || y < y0 || y > y1) return null; if ((x - sx) * tsx + (y - sy) * tsy < 0 || (x - qx) * tex + (y - qy) * tey > 0) return null; let best = 1e9, bt = 0, bs = 0, bk = 0;
      for (let k = 0; k < m; k++) { const [ax, ay] = pts[k], dx = pts[k + 1][0] - ax, dy = pts[k + 1][1] - ay, l2 = dx * dx + dy * dy || 1e-9, r = ((x - ax) * dx + (y - ay) * dy) / l2; const u = clamp(r), ex = x - ax - dx * u, ey = y - ay - dy * u, d2 = ex * ex + ey * ey; if (d2 < best) { best = d2; bt = (cum[k] + u * Math.sqrt(l2)) / tot; bs = ex * -dy + ey * dx; bk = k; } }
      if (best === 1e9) return null; const hw = Math.max((q.W2 && bs * q.fl > 0 ? q.W2 : q.W)(bt) * K, 0.6), dist = Math.sqrt(best); if (dist > hw) return null; const c = (bs < 0 ? -1 : 1) * dist / hw;
      if (lb && lb.round) { const e = 2 * Math.abs(c) - 1; if (bt > 1 - lb.depth * (1 - Math.sqrt(Math.max(0, 1 - e * e)))) return null; }      // two rounded lips
      else if (lb && bt > 1 - lb.depth * Math.pow(Math.abs(Math.sin(PI * (c + 1) * (lb.k - 1) / 2)), lb.sharp ? 0.7 : 2)) return null;      // the mouth's edge: k tips seen from the side
      if (q.thin) return out;
      const [ax, ay] = pts[bk], dx = pts[bk + 1][0] - ax, dy = pts[bk + 1][1] - ay, l = Math.hypot(dx, dy) || 1, nx = -dy / l * c * flat, ny = dx / l * c * flat, nz = Math.sqrt(Math.max(0, 1 - c * c * flat * flat)), nn = Math.hypot(nx, ny, nz) || 1;
      const lit = clamp(0.42 + 0.62 * (nx * -0.48 + ny * -0.66 + nz * 0.58) / nn), lum = clamp(sh(bt, c, hash(q.i, 5, seed) < 0.5 ? 1 : -1, P.folds)) * (0.5 + 0.7 * lit), d = 1 - clamp(lum);
      if (q.role === 3 || q.green && bt < q.green - 0.22 * c * c) return { set: 3, d: clamp(d * 0.8), two: 0, join };
      if (q.role === 2) return { set: 2, d: clamp(d * 0.7), two: 0 };
      const role = q.lowerRole && c * q.fl > 0 && bt > 0.55 ? 1 : q.role;      // a lip in the second colour
      return { set: role, d: clamp((P.ground === 'dark' ? 0.3 + d * 0.8 : (d - 0.22) * P.k) + (q.dark || 0)), two: pat(bt, c, P, q.i) };
    };
  }

  // a ball lit from the top left
  function ball(bx, by, br, s) { return (x, y) => { const dx = (x - bx) / br, dy = (y - by) / br, e = dx * dx + dy * dy; if (e > 1) return null; const dz = Math.sqrt(1 - e), l = 0.5 + 0.75 * (-0.48 * dx - 0.66 * dy + 0.58 * dz); return { set: s, d: br < 2 ? 0 : 1 - clamp(l), two: 0 }; }; }

  // inks: { main, second, heart and their shadows dark, dark2, darkHeart; line; green: [dark, light] } as numbers from ink(). x0, y0: the middle of the flower.
  // A shaded or edge pixel takes the shadow of the colour it sits on.
  function draw(px, W, H, v, x0, y0, I) {
    const X = Math.round(x0) - v.ox, Y = Math.round(y0) - v.oy;
    for (let j = Math.max(0, -Y); j < v.h && j + Y < H; j++) for (let i = Math.max(0, -X); i < v.w && i + X < W; i++) {
      const o = j * v.w + i; if (!v.id[o]) continue; const x = i + X, y = j + Y, s = v.set[o], d = v.lv[o] > BAYER[(y & 3) * 4 + (x & 3)] + 0.5, two = v.tw[o] > BAYER[(x + 1 & 3) * 4 + (y + 2 & 3)] + 0.5;
      px[y * W + x] = s === 3 ? I.green[d ? 0 : 1] : s === 2 || s === 5 ? (d ? I.darkHeart ?? I.dark : I.heart) : s === 4 ? I.line : (s === 1) !== two ? (d ? I.dark2 ?? I.dark : I.second) : d ? I.dark : I.main;
    }
  }
  const NAMES = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[0]]));
  return { PETALS, PATTERNS: NAMES(PATTERNS), SHADES: NAMES(SHADES), FORMS, bake, draw, ink };
})();
if (typeof module !== 'undefined') module.exports = FlowerRender;
