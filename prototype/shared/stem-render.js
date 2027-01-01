// Stem renderer in the leaf style: hard pixels, two inks, a dither grid fixed to the screen.
// A stem = body × outline × skin × shading × coat.
//   body:    the skeleton from stem-engine.js (its curve and its width at every node), untouched
//   outline: what the edge does: knots, rings, warts, rough bark, sinews, a flaring foot
//   skin:    the pattern on the surface, wrapped around the stem like on a cylinder, always crisp
//   shading: how round the stem is, turned into pixels by the dither
//   coat:    each branch evenly darker or lighter, so branches that cross stay apart
// Every stem is a strip of cross-sections. For each pixel we know how far along the stem it is (u) and how far across (c, -1..1),
// so the skin bends and sways with the stem while the dots stay fixed to the screen, as on leaves.
'use strict';
const StemRender = (() => {
  const LR = LeafRender, { hash } = LR, { noise, cell, V, MAKE } = LeafDeco, PI = Math.PI, SS = 2, LEVELS = 16;
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, fr = x => x - Math.floor(x), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };
  const KINDS = ['woody', 'herbaceous', 'fleshy'];
  // The least distance between two marks grows with the stem's width (R: half of it once grown, in pixels), or fine patterns on a boulder look like noise. Thin stems and patterns that are
  // large already stay as they are. "A little larger", approved by the user on 2027-01-01 on the page ../wide. FINER: patterns whose marks are smaller than their distance says, or larger
  const WIDE = 0.38, FINER = { shell: 1.7, contour: 1.4, scales: 1.8, maze: 0.75, worms: 0.75, spots: 0.75 }, least = (l, R, px) => (R / px) ** 0.7 * px * WIDE * (FINER[l.skin] || 1) * mix(0.8, 1.3, l.scale);

  // ---------------------------------------------------------------- traits
  // [name, weight on woody, soft, fleshy stems, smallest period in pixels]
  const SKINS = {
    none: ['Plain', 0, 0, 0, 0],
    cracks: ['Cracked bark', 2.4, 0.1, 0.4, 9], grain: ['Wood grain', 2.2, 0.6, 0.5, 5], dashes: ['Bark dashes', 2, 0.6, 0.3, 8], rings: ['Rings', 1.6, 0.8, 1, 6], peel: ['Peeling', 1.3, 0.2, 0.2, 10],
    scales: ['Scales', 1.3, 0.3, 1, 8], scars: ['Leaf scars', 1.4, 0.5, 0.9, 0], bands: ['Banded nodes', 0.8, 1.6, 0.8, 0],
    ribs: ['Ribs', 0.7, 1.1, 2.6, 0], spiral: ['Spiral stripes', 0.7, 0.8, 0.8, 9],
    maze: ['Maze', 0.8, 0.3, 1.2, 7], worms: ['Worms', 0.7, 0.4, 0.8, 7], spots: ['Grown spots', 0.6, 0.8, 1.2, 7], dots: ['Dots', 0.5, 1.2, 1.3, 6], net: ['Net', 0.8, 0.3, 1, 8], eyes: ['Eyes', 0.5, 0.2, 0.7, 10],
    contour: ['Contour lines', 0.7, 0.3, 0.7, 6], shell: ['Shell triangles', 0.4, 0.2, 0.5, 10], half: ['Halftone dots', 0.4, 0.2, 0.5, 0],
  };
  const SKINNED = [0.55, 0.4, 0.5];      // how many woody, soft and fleshy stems have a skin at all: fewer than leaves (about 3 in 4)
  const FORMS = { side: ['Lit from the side', 4, 3, 3], round: ['Round', 2, 1.5, 4], facets: ['Angular', 1.2, 0.6, 0.8], twist: ['Twisted', 1.2, 0.5, 0.5], steps: ['Stepped at the nodes', 1, 1, 0.8], core: ['Glowing edges', 0.6, 0.6, 0.6], flat: ['Flat', 0.8, 2, 0.2] };
  const EDGES = { smooth: ['Smooth', 1.6, 6, 4], knots: ['Knotty', 2, 1.4, 0.7], rough: ['Rough', 2, 0.1, 0.2], ringed: ['Ringed', 1, 0.8, 1.2], warts: ['Warty', 0.8, 0.2, 1], sinew: ['Sinewy', 1.6, 0.3, 0.6] };
  const WHERE = { all: 'everywhere', old: 'on the older parts', patches: 'in patches' };
  const PAIRS = { wood: 'Dark wood', shared: 'Leaf dark, own light', own: 'Its own pair', leaf: 'Same as the leaves' };
  const names = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[0]])), col = (o, i) => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[i + 1]]));

  // Wood: two quiet colours close to each other, but far from both leaf colours. Any hue, no favourites; mostly dark, now and then bright. Tries a few and keeps the first that stands apart, else the best.
  const lab = ([L, C, h]) => [L, C * Math.cos(h * PI / 180), C * Math.sin(h * PI / 180)], apart = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  function wood(R, leafC, leafGround) {
    const main = leafGround === 'light' ? leafC.L : leafC.D, other = leafGround === 'light' ? leafC.D : leafC.L; const tone = R('woodtone'), [lo, hi] = tone < 0.65 ? [0.22, 0.34] : tone < 0.87 ? [0.34, 0.47] : [0.58, 0.7]; let best = null, top = -1;
    for (let i = 0; i < 16; i++) {
      const v = (k, a, b) => a + (b - a) * R('wood' + k + i), h = v('h', 0, 360), C = v('c', 0.025, 0.085), cap = (L, C, h) => Math.min(C, LeafColor.most(L, h) * 0.95);
      const L = v('l', lo, hi), gap = v('g', 0.16, 0.23), D = [L, cap(L, C, h), h], h2 = h + v('s', -25, 25), T = [L + gap, cap(L + gap, C * v('t', 0.8, 1.2), h2), h2], mid = [L + gap * 0.4, C, h];
      const score = Math.min(apart(mid, main) / 0.24, apart(mid, other) / 0.13); if (score > top) { top = score; best = { dark: LeafColor.hex(...D), light: LeafColor.hex(...T), D, L: T, wood: true }; } if (score >= 1) break;
    }
    return best;
  }

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w), chance = (what, p, w, none) => typeof PlantGen === 'undefined' ? p : PlantGen.chance(what, p, w, none);
  // One look per stem kind, so soft shoots on a woody trunk get their own. R: keyed randomness. leafC: the plant's leaf colours.
  function roll(R, main, leafC, leafGround, opts = {}) {
    const look = { main, seed: Math.floor(R('sseed') * 1e6) };
    KINDS.forEach((kind, i) => {
      const r = k => R(kind + k), on = (k, a, b) => a + (b - a) * r(k), l = look[kind] = { kind };
      l.skin = opts.skin || (r('has') < chance('surface', SKINNED[i], col(SKINS, i)) ? pick(say('surface', col(SKINS, i)), r('skin')) : 'none'); l.form = opts.form || pick(say('sform', col(FORMS, i)), r('form')); l.edge = opts.edge || pick(say('sedge', col(EDGES, i)), r('edge'));
      if (!opts.form && ['maze', 'worms', 'net', 'shell', 'eyes', 'half'].includes(l.skin) && l.form === 'twist') l.form = 'side';      // one star per stem
      l.where = pick(kind === 'woody' ? { all: 4, old: 4, patches: 1 } : { all: 6, old: 1.5, patches: 1.5 }, r('where'));
      l.ground = opts.ground || (r('ground') < [0.75, 0.5, 0.22][i] ? 'dark' : 'light');
      l.scale = r('sc') < 0.7 ? on('sc2', 0, 0.4) : on('sc2', 0.4, 1); l.cover = r('cov'); l.k = r('k'); l.n = r('n'); l.turn = r('turn') * 6.28; l.amt = on('amt', 0.62, 0.95); l.rough = on('ro', 0.5, 1); l.hand = r('hand') < 0.5 ? -1 : 1;
      l.flare = kind === 'woody' ? on('fl', 0, 1) ** 1.5 * 0.85 : 0; l.age = r('age') < 0.5 ? on('age2', 0.2, 0.5) : 0;
    });
    const own = LeafColor.roll(Object.assign(k => R('own' + k), { in: (k, a, b) => R.in('own' + k, a, b) }), { strength: 'calm', stem: true });
    const shared = () => {      // a quiet, pale light colour next to the leaves' dark one
      const [L, C, h] = own.L, c = Math.min(C, 0.05); let q = Math.max(0.76, L); const make = () => ({ dark: leafC.dark, D: leafC.D, L: [q, c, h], light: LeafColor.hex(q, c, h) });
      let p = make(); for (let i = 0; i < 20 && LeafColor.contrast(p) < LeafColor.RATIO; i++) { q = Math.min(0.945, q + 0.01); p = make(); } return p;
    };
    // wood always has its own colours; soft and fleshy parts lean on the leaves'
    const pair = { woody: 'wood', herbaceous: pick({ shared: 1.5, own: 0.5, leaf: 8 }, R('spair')), fleshy: pick({ shared: 3.5, own: 2.5, leaf: 4 }, R('spair')) };
    for (const k of KINDS) { const p = opts.stemPair || pair[k]; look[k].c = p === 'wood' ? wood(R, leafC, leafGround) : p === 'leaf' ? leafC : p === 'own' ? own : shared(); }
    return look;
  }
  const describe = (look, kinds = [look.main]) => kinds.map(k => { const l = look[k]; return (kinds.length > 1 ? { woody: 'woody parts ', herbaceous: 'soft parts ', fleshy: 'fleshy parts ' }[k] : '') + [EDGES[l.edge][0], SKINS[l.skin][0] + (l.skin === 'none' || l.where === 'all' ? '' : ' ' + WHERE[l.where]), FORMS[l.form][0], l.ground + ' stem', l.c.wood ? LeafColor.describe(l.c).split(' and ')[0] + ' wood' : LeafColor.describe(l.c)].join(', ').toLowerCase(); }).join('; ');

  // ---------------------------------------------------------------- skins
  // X along, Y around the stem in pixels, p the period → distance to the nearest mark (below 0: on it)
  const PAINT = {
    cracks: (X, Y, p, l, s) => { const x = X + (noise(X / 7, Y / 4, s) - 0.5) * 7, y = Y + (noise(X / 9 + 9, Y / 5, s + 1) - 0.5) * 6; cell(x / p / 3.2, y / p, s, 0.95); return (V.b - V.a) * p * 0.62 - mix(0.55, 1.5, l.cover); },
    grain: (X, Y, p, l, s) => { const t = Y / p + (noise(X / p / 5, Y / p / 2, s) - 0.5) * mix(1.5, 4, l.k), i = Math.floor(t); return (Math.abs(fr(t) - 0.5) - mix(0.12, 0.26, l.cover)) * p + (noise(X / p / 2.2, i * 7.3, s + 2) < 0.34 ? 2 : 0); },
    dashes: (X, Y, p, l, s) => { cell(X / p, Y / p / 1.7, s, 0.8); return Math.max(Math.abs(V.x) * p - mix(0.6, 1.3, l.cover), Math.abs(V.y) * p * 1.7 - p * mix(0.3, 0.75, hash(V.i, V.j, s))); },
    rings: (X, Y, p, l, s) => { const t = X / p + (noise(Y / 9, X / 30, s) - 0.5) * 0.6 + noise(X / p / 3, 5, s) * 1.2; return (Math.abs(fr(t) - 0.5) - mix(0.1, 0.24, l.cover)) * p; },
    peel: (X, Y, p, l, s) => (mix(0.62, 0.46, l.cover) - noise(X / p / 2.6, Y / p, s) * 0.7 - noise(X / 6, Y / 3.5, s + 1) * 0.3) * p * 1.6,
    spiral: (X, Y, p, l) => { const w = p * mix(1.3, 2.4, l.k), t = (X + Y * l.hand * mix(0.7, 1.6, l.n)) / w; return (Math.abs(fr(t) - 0.5) - mix(0.12, 0.27, l.cover)) * w * 0.75; },
  };
  for (const k of ['scales', 'maze', 'worms', 'spots', 'dots', 'net', 'eyes', 'contour', 'shell']) PAINT[k] = (X, Y, p, l, s) => MAKE[k](X, Y, p, l.cover, { seed: s, k: l.k, cover: l.cover });

  // ---------------------------------------------------------------- canvas-sized scratch
  // tone: darkness 0..16 of every stem pixel (255: no stem); bare: the same without the edge line; owner: which stem drew it
  let size = 0, stamp, U, C, Q, SI, tone, bare, owner, kindOf, list, cur = 0;
  // part: only this part of the canvas is worked out, with a few pixels around it for the edges: { x0, y0, x1, y1 }, all of them inside
  let part = null; const SEAM = 4;
  function room(n, W) {
    if (size !== n) { size = n; stamp = new Int32Array(n); U = new Float32Array(n); C = new Float32Array(n); Q = new Float32Array(n); SI = new Uint16Array(n); tone = new Uint8Array(n); bare = new Float32Array(n); owner = new Int16Array(n); kindOf = new Uint8Array(n); list = new Int32Array(n); cur = 0; }
    if (part) for (let y = part.Y0; y <= part.Y1; y++) { tone.fill(255, y * W + part.X0, y * W + part.X1 + 1); owner.fill(-1, y * W + part.X0, y * W + part.X1 + 1); } else { tone.fill(255); owner.fill(-1); }
  }

  // A strip: cross-sections with a middle point, two edges, and what the shading needs.
  // q: how much the surface leans toward the tip (1) or the base (-1); lt, ln: how much light falls along and across; f: place between two nodes
  const strip = () => ({ n: 0, x: [], y: [], lx: [], ly: [], rx: [], ry: [], u: [], q: [], hw: [], lt: [], ln: [], f: [] });
  function cut(S, x, y, a, hl, hr, u, q, f, ra = a, hang = 0) {      // ra: the angle at rest, for the light; hang: how far the middle hangs back (a notched tip)
    const nx = -Math.sin(a), ny = Math.cos(a), c = Math.cos(ra), s = Math.sin(ra);
    S.x.push(x - Math.cos(a) * hang); S.y.push(y - Math.sin(a) * hang); S.lx.push(x + nx * hl); S.ly.push(y + ny * hl); S.rx.push(x - nx * hr); S.ry.push(y - ny * hr);
    S.u.push(u); S.q.push(clamp(q, -1, 1)); S.hw.push((hl + hr) / 2); S.lt.push(-0.6 * c - 0.8 * s); S.ln.push(0.6 * s - 0.8 * c); S.f.push(f); S.n++;
  }
  // fills one triangle, carrying u, c and q to every pixel
  function tri(W, H, k, x0, y0, u0, c0, q0, x1, y1, u1, c1, q1, x2, y2, u2, c2, q2, n) {
    const D = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0); if (Math.abs(D) < 1e-4) return n; const d = 1 / D, e = -0.002;
    const X0 = Math.max(part ? part.X0 : 0, Math.ceil(Math.min(x0, x1, x2) - 0.5)), X1 = Math.min(part ? part.X1 : W - 1, Math.floor(Math.max(x0, x1, x2) - 0.5)), Y0 = Math.max(part ? part.Y0 : 0, Math.ceil(Math.min(y0, y1, y2) - 0.5)), Y1 = Math.min(part ? part.Y1 : H - 1, Math.floor(Math.max(y0, y1, y2) - 0.5));
    // Most triangles are long, thin and slanted: in each row only the few pixels between its sides are looked at, one more on each side for rounding
    const bx = (y2 - y0) * d, gx = (y0 - y1) * d, hx = -bx - gx;
    for (let Y = Y0; Y <= Y1; Y++) { const py = Y + 0.5 - y0, sx = 0.5 - x0, b0 = (sx * (y2 - y0) - (x2 - x0) * py) * d, g0 = ((x1 - x0) * py - sx * (y1 - y0)) * d, h0 = 1 - b0 - g0; let A = X0, B = X1;
      if (bx > 1e-9) A = Math.max(A, Math.floor((e - b0) / bx) - 1); else if (bx < -1e-9) B = Math.min(B, Math.ceil((e - b0) / bx) + 1);
      if (gx > 1e-9) A = Math.max(A, Math.floor((e - g0) / gx) - 1); else if (gx < -1e-9) B = Math.min(B, Math.ceil((e - g0) / gx) + 1);
      if (hx > 1e-9) A = Math.max(A, Math.floor((e - h0) / hx) - 1); else if (hx < -1e-9) B = Math.min(B, Math.ceil((e - h0) / hx) + 1);
      for (let X = A; X <= B; X++) {
      const px = X + 0.5 - x0, b = (px * (y2 - y0) - (x2 - x0) * py) * d; if (b < e) continue; const g = ((x1 - x0) * py - px * (y1 - y0)) * d; if (g < e || b + g > 1 - e) continue;
      const o = Y * W + X, a = 1 - b - g; if (stamp[o] !== cur) { stamp[o] = cur; list[n++] = o; } U[o] = a * u0 + b * u1 + g * u2; C[o] = a * c0 + b * c1 + g * c2; Q[o] = a * q0 + b * q1 + g * q2; SI[o] = k;
    } }
    return n;
  }
  function raster(S, W, H) {      // gives how many pixels it covers; they are in list
    let n = 0; cur++;
    for (let k = 0; k < S.n - 1; k++) { const j = k + 1; for (let h = 0; h < 2; h++) {
      const ex = h ? S.rx : S.lx, ey = h ? S.ry : S.ly, c = h ? -1 : 1;
      n = tri(W, H, k, S.x[k], S.y[k], S.u[k], 0, S.q[k], ex[k], ey[k], S.u[k], c, S.q[k], ex[j], ey[j], S.u[j], c, S.q[j], n);
      n = tri(W, H, k, S.x[k], S.y[k], S.u[k], 0, S.q[k], ex[j], ey[j], S.u[j], c, S.q[j], S.x[j], S.y[j], S.u[j], 0, S.q[j], n);
    } }
    return n;
  }

  // ---------------------------------------------------------------- outlines: pixels added to the half-width along the stem
  function edgeAt(l, s, side, u, near, i, hw) {      // near: pixels to the nearest node, i: which node
    const big = clamp((hw - 1.5) / 4);
    if (l.edge === 'knots') { const own = hash(i, side + 3, s), w = Math.max(4, hw * 0.75); return hw * big * mix(0.05, 0.5, own * own) * Math.exp(-near * near / w / w); }
    if (l.edge === 'ringed') { const p = Math.max(6, hw * mix(0.5, 1.1, l.n)); return -hw * big * 0.17 * Math.pow(1 - Math.abs(Math.sin(PI * u / p)), 1.6); }
    if (l.edge === 'warts') { const p = Math.max(8, hw * 0.8), t = u / p, k = Math.floor(t), m = hash(k, side + 5, s), x = (fr(t) - 0.5) * 2; return m < 0.5 ? 0 : big * Math.min(6, hw * 0.35) * m * Math.sqrt(Math.max(0, 1 - x * x)); }
    if (l.edge === 'sinew') return hw * big * 0.67 * (noise(u / Math.max(16, hw * 2.4) + 40, side * 7 + 20, s) - 0.5);
    return 0;
  }
  const roughAt = (l, s, side, u, hw) => l.edge === 'rough' ? (noise(u / 3.2 + 50, side * 9 + 30, s) - 0.5) * Math.min(4.5, hw * 0.5) * l.rough : 0;

  // ---------------------------------------------------------------- strips from the skeleton (px: screen pixels in a plant pixel)
  function chain(plant, ps, ids, l, s, px) {
    const { segs } = plant, first = segs[ids[0]], P = [], thin = { woody: 0.8, herbaceous: 1.1, fleshy: 1.6 }[first.kind], rest = i => segs[i].ang ?? ps.abs[i]; let u = 0, tw = 0;
    for (let k = 0; k < ids.length; k++) {
      const i = ids[k]; if (ps.g[i] <= 0) break; const nx = ids[k + 1], grown = nx != null && ps.g[nx] > 0;
      if (!k) P.push({ x: ps.ax[i] * px, y: ps.ay[i] * px, w: ps.w[i] * px / 2, u: 0, a: rest(i) });
      u += segs[i].len * ps.g[i] * px; const z = P[P.length - 1], q = { x: ps.ex[i] * px, y: ps.ey[i] * px, w: 0, u, a: rest(i) };
      tw = mix(tw, ps.w[i] * (segs[i].wFix ? 0.92 : 0.6), ps.g[i]); q.w = (grown ? mix(tw, (ps.w[i] + ps.w[nx]) / 2, ps.g[nx]) : tw) * px / 2;      // tw: the width of the tip, passed on smoothly from piece to piece
      if (Math.hypot(q.x - z.x, q.y - z.y) < 1.2 && k < ids.length - 1) { if (ps.g[i] < 1 && P.length > 1) P[P.length - 1] = q; else z.w = Math.max(z.w, q.w); } else P.push(q);
    }
    if (P.length < 2) return null;
    // a smooth curve through the nodes, one cross-section every pixel and a half
    const S = strip(), beads = String(plant.P.taper).includes('beaded'), rooted = first.parent < 0, M = [], pi = first.parent, up = rooted || segs[pi].shape || segs[pi].noLoad ? 1e9 : ps.w[pi] * px / 2 * (plant.stemMem && plant.stemMem.ends.has(pi) ? 0.62 : 1);      // up: half the width of the stem it grows from, there where it starts
     S.nodes = P.map(p => p.u);
    for (let k = 0; k < P.length - 1; k++) {
      const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)], sub = Math.max(1, Math.ceil(Math.hypot(p2.x - p1.x, p2.y - p1.y) / 1.6)), du = p2.u - p1.u;
      for (let j = 0; j < sub + (k === P.length - 2 ? 1 : 0); j++) {
        const t = j / sub, t2 = t * t, t3 = t2 * t, F = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
        M.push({ x: F(p0.x, p1.x, p2.x, p3.x), y: F(p0.y, p1.y, p2.y, p3.y), w: Math.max(thin, mix(p1.w, p2.w, ease(t))), u: p1.u + du * t, i: t < 0.5 ? k : k + 1, near: du * Math.min(t, 1 - t), f: t, a: p1.a + Math.atan2(Math.sin(p2.a - p1.a), Math.cos(p2.a - p1.a)) * t });
      }
    }
    const n = M.length, end = M[n - 1].u, w0 = M[0].w, flare = rooted ? l.flare : first.kind === 'herbaceous' ? 0.15 : 0.45;      // a trunk spreads at the soil, a branch at its collar
    for (const m of M) {
      let w = m.w * (1 + flare * Math.exp(-m.u / Math.max(3, w0 * (rooted ? 1.5 : 1.1))));
      if (beads) { const b = Math.max(3, m.w * 1.1); w *= 1 + 0.75 * Math.exp(-m.near * m.near / b / b); }
      if (up < 1e8) w = Math.min(w, Math.max(thin, up) + m.u * 0.3);      // never wider than its parent at the foot; from there it swells
      m.l = Math.max(thin, w + edgeAt(l, s, 1, m.u, m.near, m.i, w)); m.r = Math.max(thin, w + edgeAt(l, s, -1, m.u, m.near, m.i, w));
    }
    if (rooted) { const m = M[0], b = M[Math.min(3, n - 1)], A = Math.atan2(b.y - m.y, b.x - m.x), D = Math.max(m.l, m.r); for (let k = 8; k >= 1; k--) { const t = k / 8, z = Math.sqrt(1 - t * t); cut(S, m.x - Math.cos(A) * D * t, m.y - Math.sin(A) * D * t, A, m.l * z, m.r * z, D * t, 0, m.f, m.a); } }      // a round foot, sunk in the soil
    else { const m = M[0], b = M[Math.min(2, n - 1)], A = Math.atan2(b.y - m.y, b.x - m.x), D = Math.min(m.l, m.r); m.l = m.r = D; for (let k = Math.max(2, Math.ceil(D / 1.5)), K = k; k >= 1; k--) { const t = k / K, z = Math.sqrt(1 - t * t); cut(S, m.x - Math.cos(A) * D * t, m.y - Math.sin(A) * D * t, A, D * z, D * z, 0, 0, m.f, m.a); } }      // a branch: a round foot inside its parent, never a square end
    M.forEach((m, k) => {      // where the stem gets thinner its surface leans toward the tip, so knots and beads catch the light
      const a = M[Math.max(0, k - 2)], b = M[Math.min(n - 1, k + 2)], q = -(b.l + b.r - a.l - a.r) / 2 / Math.max(2, b.u - a.u) * 0.75, e = Math.min(1, (end - m.u) / 6); m.A = Math.atan2(b.y - a.y, b.x - a.x);
      cut(S, m.x, m.y, m.A, Math.max(thin, m.l + roughAt(l, s, 1, m.u, m.l) * e), Math.max(thin, m.r + roughAt(l, s, -1, m.u, m.r) * e), m.u, clamp(q, -0.75, 0.75), m.f, m.a);
    });
    const m = M[n - 1], h = Math.min(m.l, m.r), tip = (first.gene || {}).tip || 'round';
    if (tip !== 'flat') { const len = tip === 'point' ? h * 1.6 : h, K = Math.max(3, Math.ceil(len / 1.2)); for (let k = 1; k <= K; k++) { const t = k / K, z = tip === 'point' ? 1 - t : Math.sqrt(1 - t * t); cut(S, m.x + Math.cos(m.A) * len * t, m.y + Math.sin(m.A) * len * t, m.A, m.l * z, m.r * z, m.u + len * t, tip === 'point' ? t * 0.6 : t, m.f, m.a); } }
    S.len = end; S.w0 = w0; S.R = 1; for (const q of M) S.R = Math.max(S.R, q.l, q.r); return S;
  }
  // pads, globes and swollen bases: one lumpy body
  function blob(plant, ps, i, l, s, px) {
    const z = plant.segs[i], a = ps.abs[i], L = z.len * ps.g[i], W = z.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i]; if (L < 0.3) return null;
    const S = strip(), ca = Math.cos(a), sa = Math.sin(a), K = Math.max(8, Math.ceil(L * px / 1.6)), notch = notched(z), T = notch ? NOTCH_END : 1; S.nodes = [0, L * px]; S.R = 1;
    for (let k = 0; k <= K; k++) {
      const t = k / K * T, b = blobBend(z, t, L), u = L * px * t, m = Math.min(1, Math.min(t, 1 - t) * 6), v = 2 * t - 1, H = [1, -1].map(sd => { const h = blobHalf(z, t, sd, W) * px * (t > 0.92 && !notch ? 1 - 0.45 * ((t - 0.92) / 0.08) ** 2 : 1); S.R = Math.max(S.R, h); return Math.max(0, h + (edgeAt(l, s, sd, u, 99, 0, h) * 0.6 + roughAt(l, s, sd, u, h)) * m); });
      cut(S, (ps.ax[i] + ca * L * t - sa * b) * px, (ps.ay[i] + sa * L * t + ca * b) * px, a, H[0], H[1], u, v * Math.pow(Math.abs(v), 0.9) * 0.98, 0.5, z.ang ?? a, L * px * blobNotch(z, t));
    }
    S.len = L * px; S.w0 = S.R; S.blob = true; return S;
  }

  // ---------------------------------------------------------------- painting one strip into the tone map
  // o: { l: look, seed, coat, id, order, fuse: [[x, y, radius]] where it melts into what is below, cache, soil: first soil row or 0, least: least distance between marks, in pixels }
  const ASIN = new Float32Array(513); for (let i = 0; i <= 512; i++) ASIN[i] = Math.asin(clamp(i / 256 - 1, -0.985, 0.985));
  function paint(S, W, H, n, o) {
    const { l, seed: s, coat, id, fuse, soil } = o, dark = l.ground === 'dark', other = dark ? 0 : 1, skin = l.skin, f = PAINT[skin], R = o.R || S.R, p = Math.max(SKINS[skin][4], Math.min(R * 2.2, 46) * mix(0.17, 0.5, l.scale));
    const G = Math.max(1, (o.least || 0) / (skin === 'scars' && S.blob ? 20 : p)), facet = PI / (3 + Math.floor(l.n * 3)), rib = PI / (3 + Math.round(l.n * 6 + Math.min(4, R / 14))), pitch = Math.max(14, R * mix(2.2, 5, l.k)) * l.hand, ox = hash(1, 5, s) * 400 + 60, oy = hash(2, 5, s) * 400 + 60, nodes = S.nodes, kn = KINDS.indexOf(l.kind);
    // the skin is worked out once per point and kept: it belongs to the stem, not to the screen
    let tex = null, tw = 0, th = 0;
    if (f) { const c = o.cache, w = Math.ceil((S.full || S.len + S.R * 2) * SS) + 4, h = Math.ceil(R * PI / 2 * SS) + 2; if (!c.tex || c.w < w || c.h < h) { c.w = Math.max(w, c.w || 0); if (!(c.h >= h)) c.h = Math.ceil(h * 1.2); c.tex = new Uint8Array(c.w * c.h * 2); } tex = c.tex; tw = c.w; th = c.h; }
    const melt = (x, y) => { let g = 1; for (let i = 0; i < fuse.length; i++) { const f = fuse[i], dx = x - f[0], dy = y - f[1]; if (dx * dx + dy * dy < f[2] * f[2] * 1.01) g = Math.min(g, ease((Math.hypot(dx, dy) / f[2] - 0.45) / 0.55)); } return g; };      // further away nothing melts
    if (soil) for (let k = 0; k < n; k++) if (list[k] >= soil * W) stamp[list[k]] = 0;
    const { hw: HW, lt: LT, ln: LN, blob: blob_ } = S, { form, turn, amt: amount, where } = l;      // the same for every pixel
    for (let k = 0; k < n; k++) {
      const O = list[k]; if (stamp[O] !== cur) continue; const y = O / W | 0, x = O - y * W, i = SI[O], hw = HW[i], u = U[O], c = C[O], q = Q[O], c2 = c * Math.sqrt(1 - q * q), nz = Math.sqrt(Math.max(0, 1 - q * q - c2 * c2)), phi = ASIN[(c + 1) * 256 | 0];
      // ---- shading: 0 shadow .. 1 light
      let lum = null; const lit = 0.1 + 0.62 * (q * LT[i] + c2 * LN[i]) + 0.52 * nz;
      if (hw >= 1.9) {
        if (form === 'side') lum = clamp(lit);
        else if (form === 'round') lum = Math.pow(clamp((nz - 0.18) * 1.3), 1.2);
        else if (form === 'facets') { const a = (Math.floor((phi + turn) / facet) + 0.5) * facet - turn; lum = clamp(0.42 + 0.62 * (q * LT[i] + Math.sin(a) * LN[i]) + 0.12 * Math.cos(a)); }
        else if (form === 'twist') lum = clamp(0.5 + 0.55 * Math.sin(phi * 2 + u / pitch * 2 * PI)) * (0.35 + 0.65 * nz);
        else if (form === 'steps') lum = clamp(lit) * (0.25 + 0.75 * S.f[i]);
        else if (form === 'core') lum = clamp(1.05 - nz);
      }
      const amt = amount * (dark ? Math.min(0.92, clamp((hw - 1.4) / 4)) : clamp((hw - 0.8) / 3.5)) * (skin !== 'none' && hw > 5 ? 0.75 : 1);
      let d = hw < 1.5 ? 1 : lum === null ? (dark ? 1 : 0) : dark ? 1 - lum * amt : (1 - lum) * amt;
      // ---- skin: only where the stem is wide enough to hold it; it thins out toward the twigs
      if (skin !== 'none' && skin !== 'half' && hw > 3.2) {
        let z = 9;
        if (tex) { const a = clamp(u * SS | 0, 0, tw - 1), b = clamp(phi * hw * SS + th | 0, 0, th * 2 - 1), t = b * tw + a; let v = tex[t]; if (!v) v = tex[t] = clamp(Math.round(f(a / SS / G + ox, (b - th) / SS / G + oy, p, l, s) * G * 24) + 128, 1, 255); z = (v - 128) / 24; }
        else if (skin === 'ribs') { if (Math.abs(phi) < 1.25) z = Math.abs(fr((phi + turn + 0.1 * Math.sin(u / 40 + s)) / rib) - 0.5) * rib * hw * Math.cos(phi) - mix(0.5, 0.8, l.cover); }
        else if (blob_) { cell(u / 20 / G + ox, phi * hw / 20 / G + oy, s, 0.6); z = (Math.abs(V.a * 20 - 5) - 0.7) * G; }
        else {      // marks at the nodes
          let j = 0, D = 1e9; for (let m = 0; m < nodes.length; m++) { const e = Math.abs(nodes[m] - u); if (e < D) { D = e; j = m; } }
          if (skin === 'bands') z = Math.abs(u - nodes[j] - hw * 0.16 * c * c) - mix(0.7, 2.6, l.cover);
          else { const r = Math.min(9, hw * mix(0.3, 0.5, l.k)), e = Math.hypot((u - nodes[j]) * 1.5, (phi - (hash(j, 9, s) - 0.5) * 1.9) * hw); z = Math.min(Math.abs(e - r) - 0.7, e - r * 0.3); }
        }
        z += Math.max(0, 6.5 - hw) * 0.32;
        if (where === 'old') z += Math.max(0, u / S.len * 1.5 - 0.55 + o.order * 0.3) * p * G * 0.35; else if (where === 'patches') z += Math.max(0, 0.52 - noise(u / 26 / Math.sqrt(G) + ox, phi * 1.3 + 9, s + 4)) * p * G * 2.2;
        if (z <= 0) d = other; else if (z < 0.9) d = other ? Math.min(d, 0.06) : Math.max(d, 0.94);
      }
      // ---- coat, and on some plants young parts lighter than old ones
      let co = coat + (l.age && !blob_ ? l.age * (0.35 - 0.7 * clamp(u / S.len * 0.7 + o.order * 0.25)) : 0); if (S.pale) co += S.pale[clamp(u / 4 | 0, 0, S.pale.length - 1)]; co = clamp(hw < 1.9 ? Math.max(0, co) : co, -0.5, 0.5); d = clamp(co < 0 ? d * (1 + co) : d + (1 - d) * co);
      // ---- the base melts into what it grows from; everywhere else a thin dark edge
      const g = tone[O] === 255 ? 1 : melt(x, y); if (g < 1) d = mix(bare[O], d, g);
      const line = g >= 0.8 && ((x > 0 && stamp[O - 1] !== cur) || (x < W - 1 && stamp[O + 1] !== cur) || (y > 0 && stamp[O - W] !== cur) || (y < H - 1 && stamp[O + W] !== cur && !(soil && y + 1 >= soil)));
      // crossing another stem: a dark one gets a light rim there, a light one drops a small shadow
      if (line) for (let e = 0; e < 7; e++) {
        const E = O + (e === 0 ? -1 : e === 1 ? 1 : e === 2 ? -W : e === 3 ? W : e === 4 ? 2 : e === 5 ? W + 1 : 2 * W); if (E < 0 || E >= size || stamp[E] === cur || tone[E] === 255 || owner[E] === id || melt(E % W, E / W | 0) < 1) continue;
        if (dark || hw < 1.9) { if (e < 4) tone[E] = 0; } else tone[E] = Math.min(LEVELS, tone[E] + 5);
      }
      bare[O] = d; tone[O] = line ? LEVELS : Math.round(d * LEVELS); owner[O] = id; kindOf[O] = S.dry && S.dry[clamp(u / 4 | 0, 0, S.dry.length - 1)] > hash(x, y, 11) ? kn + 3 : kn;      // dried stretches change colour dot by dot
    }
  }

  // ---------------------------------------------------------------- thorns: small tapering strips, always in the dark colour
  // a spine is one pixel wide: a plain line, because there can be hundreds
  function spine(W, H, x, y, a, len, soil, id, kn) {
    if (outside(x, y, Math.abs(len) + 2)) return;
    const dx = Math.cos(a), dy = Math.sin(a), m = Math.max(Math.abs(dx), Math.abs(dy)), n = Math.ceil(len * m);
    for (let k = 0; k <= n; k++) { const X = Math.floor(x + dx / m * k), Y = Math.floor(y + dy / m * k); if (X < 0 || Y < 0 || X >= W || Y >= (soil || H)) continue; const O = Y * W + X; tone[O] = LEVELS; bare[O] = 1; owner[O] = id; kindOf[O] = kn; }
  }
  const outside = (x, y, far) => part && (x + far < part.X0 || x - far > part.X1 || y + far < part.Y0 || y - far > part.Y1);
  function thorn(W, H, x, y, a, len, w, bend, soil, id, kn) {
    if (outside(x, y, Math.abs(len) * 1.3 + w + 2)) return;
    const S = strip(), K = Math.max(4, Math.ceil(len / 1.2)); let A = a; for (let k = 0; k <= K; k++) { const t = k / K, h = Math.max(0.55, w * Math.pow(1 - t, 1.25)); cut(S, x, y, A, h, h, 0, 0, 0); A += bend / K; x += Math.cos(A) * len / K; y += Math.sin(A) * len / K; }
    const n = raster(S, W, H); for (let k = 0; k < n; k++) { const O = list[k]; if (soil && O >= soil * W) continue; tone[O] = LEVELS; bare[O] = 1; owner[O] = id; kindOf[O] = kn; }
  }
  const dried = (plant, i, v) => plant.life && Life.dryAt(plant, i, v) > 0.5 ? 3 : 0;
  function arm(plant, ps, ar, t, W, H, px, soil, id) {
    const i = ar.seg, s = plant.segs[i], kn = KINDS.indexOf(s.kind) + dried(plant, i, ar.t); const out01 = ar.dur ? ease((t - ar.birth) / ar.dur) : t < ar.birth ? 0 : 1; if (out01 <= 0 || ps.g[i] <= 0) return; const a = ps.abs[i], v = ar.v ?? fr(ar.t * 97.13 + i * 0.618);
    let x = mix(ps.ax[i], ps.ex[i], ar.t), y = mix(ps.ay[i], ps.ey[i], ar.t), hw = ps.w[i] / 2;
    if (s.shape) { const L = s.len * ps.g[i], b = blobBend(s, ar.t, L); hw = blobHalf(s, ar.t, ar.side, s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i]); x = ps.ax[i] + Math.cos(a) * L * ar.t - Math.sin(a) * b; y = ps.ay[i] + Math.sin(a) * L * ar.t + Math.cos(a) * b; }
    const out = a + ar.side * PI / 2, r = hw * 0.75, X = (x + Math.cos(out) * r) * px, Y = (y + Math.sin(out) * r) * px, inn = (hw - r) * px, z = (0.85 + 0.3 * v) * px * out01, sd = -ar.side;      // starts inside the body, which then covers its foot
    if (ar.type === 'prickle') thorn(W, H, X, Y, out - sd * 0.25, inn + 3.2 * z, 1.4 * z, -sd * 1.1, soil, id, kn);
    else if (ar.type === 'thorn') thorn(W, H, X, Y, out + sd * 0.35, inn + 5.4 * z, 0.95 * z, sd * 0.25, soil, id, kn);
    else if (ar.type === 'hook') thorn(W, H, X, Y, out + sd * 0.7, inn + 5.6 * z, 0.95 * z, -sd * 2.7, soil, id, kn);
    else for (let q = 0, m = 1 + Math.floor(v * 3); q < m; q++) spine(W, H, X, Y, out + (q - (m - 1) / 2) * 0.55 + sd * 0.2 + (fr(v * 7.3 + q * 0.37) - 0.5) * 0.4, inn + 4.4 * px * out01 * (0.6 + 0.8 * fr(v * 13.7 + q * 3.1)), soil, id, kn);
  }

  // ---------------------------------------------------------------- the whole plant
  // things that never change: the drawing order, each branch's coat, its thorns, its skin
  function prepare(plant, look) {
    const { segs } = plant, groups = new Map(), stubs = [], arms = new Map(), key = new Map(), cache = new Map();
    segs.forEach((s, i) => { if (s.stub) return void stubs.push(i); if (!groups.has(s.axis)) groups.set(s.axis, []); groups.get(s.axis).push(i); });
    for (const ar of plant.arms) { const a = segs[ar.seg].axis; if (!arms.has(a)) arms.set(a, []); arms.get(a).push(ar); }
    const first = a => segs[groups.get(a)[0]], order = [...groups.keys()].sort((a, b) => first(a).id - first(b).id);
    for (const a of order) { const p = first(a).parent, pa = p >= 0 ? segs[p].axis : null, z = hash(a, 3, look.seed); key.set(a, pa !== null && key.has(pa) ? key.get(pa) + 0.01 + z : z); cache.set(a, {}); }      // after its parent; brothers in random order
    const ends = new Set([...groups.values()].map(g => g[g.length - 1]));      // the last piece of each stem, drawn tapering
    order.sort((a, b) => key.get(a) - key.get(b)); const mains = order.filter(a => first(a).parent < 0).length;
    const coat = new Map(order.map((a, i) => [a, first(a).parent < 0 && mains < 2 ? 0 : mix(0.26, -0.26, i / Math.max(1, order.length - 1)) + (hash(a, 4, look.seed) - 0.5) * 0.24]));      // the back ones darker
    return (plant.stemMem = { look, ends, groups, stubs, arms, order, coat, cache });
  }
  // stretches that grew in poor light stay paler: how much, every 4 pixels along the stem
  function paleness(care, segs, ps, ids, S, t, px) {
    const out = new Float32Array(Math.ceil((S.len + S.R * 2) / 4) + 3), of = i => Care.mean(care, 'pale', 'stem', segs[i].birth, segs[i].dur, t); let u = 0, k = 0, last = of(ids[0]);
    for (const i of ids) { if (ps.g[i] <= 0) break; const next = of(i), L = Math.max(0.01, segs[i].len * ps.g[i] * px), u0 = u; u += L; for (; k < out.length && k * 4 < u; k++) out[k] = mix(last, next, clamp((k * 4 - u0) / Math.min(L, 24))); last = next; } out.fill(last, k); return out;
  }
  // out: Uint32Array of W × H pixels; px: screen pixels in a plant pixel; soilRow: main stems are cut there
  // The box around one stem with its thorns, in pixels. With room to spare: nothing of it may lie outside
  function boxOf(plant, ps, ids, px, box = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 }) {
    for (const i of ids) { const e = (ps.w[i] * 1.6 + (plant.segs[i].shape ? plant.segs[i].len : 0) + 9) * px; box.x0 = Math.min(box.x0, ps.ax[i] * px - e, ps.ex[i] * px - e); box.x1 = Math.max(box.x1, ps.ax[i] * px + e, ps.ex[i] * px + e); box.y0 = Math.min(box.y0, ps.ay[i] * px - e, ps.ey[i] * px - e); box.y1 = Math.max(box.y1, ps.ay[i] * px + e, ps.ey[i] * px + e); } return box;
  }
  const apartFrom = (a, b) => a.x1 < b.X0 || a.x0 > b.X1 || a.y1 < b.Y0 || a.y0 > b.Y1;
  // only: just this part of the picture, the rest of out stays as it is
  function draw(out, W, H, plant, ps, look, t, px, soilRow, only) {
    if (!only) return drawAll(out, W, H, plant, ps, look, t, px, soilRow);
    part = { ...only, X0: Math.max(0, only.x0 - SEAM), Y0: Math.max(0, only.y0 - SEAM), X1: Math.min(W - 1, only.x1 + SEAM), Y1: Math.min(H - 1, only.y1 + SEAM) };
    try { drawAll(out, W, H, plant, ps, look, t, px, soilRow); } finally { part = null; }
  }
  function drawAll(out, W, H, plant, ps, look, t, px, soilRow) {
    if (plant.beat) t = Rhythm.at(plant, 'stem', t);
    room(W * H, W); const { segs } = plant, mem = plant.stemMem && plant.stemMem.look === look ? plant.stemMem : prepare(plant, look);
    // how thick each stem is once grown: it sets the scale of its skin and light, so the pattern doesn't jump as the stem thickens
    if (mem.px !== px) { mem.px = px; mem.R = new Map(); const end = pose({ ...plant, care: null, life: null, segs: plant.segs0 || segs, P: plant.P, droop: null, maxW: plant.maxW, wTip: plant.wTip }, 1, false); for (const a of mem.order) { const ids = mem.groups.get(a), s = segs[ids[0]], l = look[s.kind], q = (s.shape ? blob(plant, end, ids[0], l, look.seed + a * 131, px) : chain(plant, end, ids, l, look.seed + a * 131, px)); mem.R.set(a, q ? q.R : 0); } }
    for (const a of mem.order) {
      const ids = mem.groups.get(a); if (part && apartFrom(boxOf(plant, ps, ids, px), part)) continue;
      const i0 = ids[0], s0 = segs[i0], l = look[s0.kind], seed = look.seed + a * 131, rooted = s0.parent < 0, soil = rooted ? soilRow : 0;
      for (const ar of mem.arms.get(a) || []) arm(plant, ps, ar, t, W, H, px, soil, a);
      const S = s0.shape ? blob(plant, ps, i0, l, seed, px) : chain(plant, ps, ids, l, seed, px); if (!S) continue;
      const care = plant.care && plant.care.on ? plant.care : null; if (care) S.pale = paleness(care, segs, ps, ids, S, t, px); if (plant.life) S.dry = Life.along(plant, ps, ids, S, px);
      S.full = ids.reduce((q, i) => q + (plant.segs0 || segs)[i].len, 0) * (care ? care.room : 1) * px + (mem.R.get(a) || S.R) * 2;
      const apart = least(l, mem.R.get(a) || S.R, px), pw = rooted ? S.w0 : Math.min(ps.w[s0.parent] * px / 2, S.w0 * 2.2), r = s0.shape ? Math.min(S.R * 0.35, 9) : Math.max(pw, S.w0 * 0.7) + S.w0 * 0.9;
      paint(S, W, H, raster(S, W, H), { l, seed, coat: mem.coat.get(a), id: a, order: s0.order, cache: mem.cache.get(a), R: mem.R.get(a), least: apart, soil, fuse: [[ps.ax[i0] * px, ps.ay[i0] * px, r + 2.5]] });
      if (plant.fins && plant.fins.axis === a) plant.fins.dry = S.dry ? [S.dry[0]] : null, RootRender.fins(plant.fins, W, H, l, seed, t, px, mem.coat.get(a), apart);      // buttress roots are part of the trunk
    }
    for (const i of mem.stubs) if (ps.g[i] > 0 && ps.g[segs[i].parent] >= 1) thorn(W, H, ps.ax[i] * px, ps.ay[i] * px, ps.abs[i], segs[i].len * ps.g[i] * px, Math.max(0.8, ps.w[i] * px * 0.4), 0, 0, segs[i].axis, KINDS.indexOf(segs[i].kind) + dried(plant, i, 1));
    // fused crossings and rungs
    (plant.links || []).forEach((k, j) => {
      if (ps.g[k.a] < 1 || ps.g[k.b] < 1) return; const go = k.dur ? clamp((t - k.birth) / k.dur) : 1, far = ease(go / 0.7), fat = go < 1 ? mix(0.5, 1, go) : 1; if (far <= 0) return;      // a rung reaches across, then thickens
      const h = Math.max(1.1, Math.min(ps.w[k.a], ps.w[k.b]) * 0.4 * (k.wk || 1) * px), x1 = ps.ex[k.a] * px, y1 = ps.ey[k.a] * px, x2 = ps.ex[k.b] * px, y2 = ps.ey[k.b] * px, L = Math.hypot(x2 - x1, y2 - y1), sag = (k.sag || 0) * L, S = strip(), K = Math.max(2, Math.ceil(L / 1.6)); if (L < 1) return;
      for (let i = 0; i <= K; i++) { const T = i / K * far, e = h * fat * (far < 1 ? Math.sqrt(1 - i / K * 0.9) : 1) * (1 + 0.5 * Math.exp(-Math.min(T, 1 - T) * L / h / 1.3)); cut(S, mix(x1, x2, T), mix(y1, y2, T) + 2 * sag * T * (1 - T), Math.atan2(y2 - y1 + 2 * sag * (1 - 2 * T), x2 - x1), e, e, T * L, 0, 0.5); }
      S.len = L; S.R = h * 1.5; S.nodes = [0, L]; if (plant.life) S.dry = [Math.max(Life.dryAt(plant, k.a), Life.dryAt(plant, k.b))]; const key = 'link' + j; if (!mem.cache.has(key)) mem.cache.set(key, {});
      paint(S, W, H, raster(S, W, H), { l: look[segs[k.a].kind], seed: look.seed + 9000 + j, coat: 0, id: 20000 + j, order: 1, cache: mem.cache.get(key), soil: 0, fuse: [[x1, y1, h * 2 + 2], [x2, y2, h * 2 + 2]] });
    });
    print(out, W, H, look, plant.life && plant.life.life.s);
  }
  // tones to pixels, on the screen-fixed grid
  function print(out, W, H, look, s) {      // s: how strong the plant is (Life)
    const { n, t: lut } = look[look.main].skin === 'half' ? LR.SCREENS.half : LR.SCREENS.dither, nn = n * n, ink = KINDS.flatMap(k => [LR.ink(look[k].c.light), LR.ink(look[k].c.dark)]); if (s != null) { const dry = ink.map((c, i) => Life.dry(c, 1, i % 2)); if (s < 1) ink.forEach((c, i) => { ink[i] = Life.dull(c, s); }); ink.push(...dry); }
    const { x0, y0, x1, y1 } = part || { x0: 0, y0: 0, x1: W - 1, y1: H - 1 }; for (let y = y0; y <= y1; y++) { const r = y % n * n; for (let x = x0, o = y * W + x0; x <= x1; x++, o++) { const q = tone[o]; if (q !== 255) out[o] = ink[kindOf[o] * 2 + lut[q * nn + r + x % n]]; } }
  }
  // a loose piece of stem for the sample sheet: from (x, y) up, len long, w thick, in pixels
  function sample(out, W, H, x, y, len, w, bend, look, seed) {
    const kind = look.main, K = 7, segs = [], ps = { g: [], w: [], ax: [], ay: [], ex: [], ey: [], abs: [] }, l = look[kind], y0 = y; let a = -PI / 2 - bend / 2;
    for (let i = 0; i < K; i++) { a += bend / K; const L = len / K; segs.push({ id: i, parent: -1, kind, len: L, axis: 0, order: 0, ang: a }); ps.g.push(1); ps.w.push(w * mix(1, kind === 'fleshy' ? 0.85 : 0.62, i / (K - 1))); ps.ax.push(x); ps.ay.push(y); x += Math.cos(a) * L; y += Math.sin(a) * L; ps.ex.push(x); ps.ey.push(y); ps.abs.push(a); }
    room(W * H); const S = chain({ segs, P: { taper: 'even' } }, ps, segs.map(s => s.id), l, seed, 1); paint(S, W, H, raster(S, W, H), { l, seed, coat: 0, id: 0, order: 0, cache: {}, soil: Math.round(y0), fuse: [] }); print(out, W, H, look);
  }
  return { SKINS: names(SKINS), FORMS: names(FORMS), EDGES: names(EDGES), PAIRS, roll, describe, draw, boxOf, sample,
    // the strip tools, for other round things (roots): get() gives the scratch arrays of the last raster
    mesh: { room, strip, cut, raster, paint, print, PAINT, get: () => ({ U, C, Q, SI, stamp, list, cur, tone }) } };
})();
if (typeof module !== 'undefined') module.exports = StemRender;
