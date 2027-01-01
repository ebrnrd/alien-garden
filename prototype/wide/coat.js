// TEST COPY of ../shared/coat.js for the page index.html: pieces grow with their stem (p.wide). Everything changed is marked TEST; without p.wide it draws the same pixels.
// Coat: wool, hairs, crystals or a crust on a plant's stems. Only plants that ask for one have it: p.coat = { kind, heavy, pale } (from a recipe).
// Approved by the user on 2026-12-30, on the page ../coat. PlantView calls it, if the page loads it:
//   put(C, coat): gives a drawn plant (PlantView.create) its coat → C.coat; null takes it off
//   draw(px, C, stems): draws it, right after the stems. stems(px) draws only them
//   brush(C, x, y, vx, vy, dt), step(C, dt): the cursor goes over it; it moves on, true while it still moves
// A coat is made of many small pieces. Each is stuck to a fixed place on a stem, so it moves and grows with it. What a piece looks like (its light side, how far out the
// stem's edge is, whether another stem hides it) is worked out once for each moment of growth, so nothing flickers while the plant moves.
// Wool and hairs feel the cursor: every tuft and hair has a small spring of its own. Crystals and crust are hard and only ride along; a crust also makes its stem stiffer.
// Same look as the rest: hard 1 px dots, two colours, the dither grid fixed to the screen. It fades and dries with its stem (Life).
'use strict';
const Coat = (() => {
  const LR = LeafRender, { LEVELS, hash } = LR, PI = Math.PI, D4 = LR.SCREENS.dither, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
  const KINDS = { wool: 'Wool', hairs: 'Hairs', crystals: 'Crystals', crust: 'Crust' };
  // pixels between two pieces, at the edge and on the surface, light and heavy. At 3 pixels to a plant pixel, as in the game. Crystals: times their own length
  const GAPS = { wool: { edge: [5, 3.6], face: [15, 5.5] }, hairs: { edge: [3.6, 2], face: [9, 5] }, crystals: { edge: [3.6, 1.9], face: [4.6, 2.6] } }, TUFT = [2.6, 4.6];
  const HAIR = [2.5, 8.5];      // how long a plant's hairs can be; most plants are on the short side
  const STIFF = [0.55, 0.3];      // how much a stem under a crust, light or heavy, still bends (1 = as without). Leaves and flowers move as always
  const crystal = q => clamp(2.5 + q * 0.6, 3, 13);      // how long a crystal is on a stem this wide (half its width)
  // TEST: how many times larger the pieces are on a stem this wide (q: half its width, at 3 pixels to a plant pixel). 1 = as in the generator. Crystals and crust already grow a bit, so they need less
  const LESS = { crystals: 0.45, crust: 0.6 }, grow = (w, kind, q) => w && w.coat ? Math.max(1, q / 3 / w.from) ** (w.coat * (LESS[kind] || 1)) : 1;
  let W = 0, H = 0, px = null, floor = 0;
  const dot = (x, y, c) => { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < W && y < floor) px[y * W + x] = c; };
  const dith = (x, y, k) => D4.t[Math.round(clamp(k) * LEVELS) * 16 + (y & 3) * 4 + (x & 3)] === 1;
  const paler = c => { const f = (v, t) => Math.round(v + (t - v) * 0.6); return (255 << 24 | f(c >> 16 & 255, 246) << 16 | f(c >> 8 & 255, 250) << 8 | f(c & 255, 250)) >>> 0; };
  const disc = (x, y, r, f) => { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) { const d = (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2; if (d <= r * r) f(i, j); } };
  // a tuft's outline: only the ring around it, because the tufts themselves cover the rest
  function ring({ x, y, r, D }) {
    const R = r + 1, RR = R * R, rr = r * r; for (let j = Math.max(0, Math.floor(y - R)), J = Math.min(floor - 1, Math.floor(y + R)); j <= J; j++) {
      const v = j + 0.5 - y, h2 = RR - v * v; if (h2 < 0) continue; const h = Math.sqrt(h2), i2 = rr - v * v, g = i2 > 0 ? Math.sqrt(i2) : 0, o = j * W;
      for (let i = Math.max(0, Math.ceil(x - h - 0.5)), I = Math.min(W - 1, Math.floor(x + h - 0.5)); i <= I; i++) { const u = i + 0.5 - x; if (u > 1 - g && u < g - 1) { i = Math.max(i, Math.floor(x + g - 1.5)); continue; } px[o + i] = D; }
    }
  }
  function ball({ x, y, r, D, L }) {
    const rr = r * r, t = D4.t, k = 0.55 / r, top = LEVELS / 2; for (let j = Math.max(0, Math.floor(y - r)), J = Math.min(floor - 1, Math.floor(y + r)); j <= J; j++) {
      const v = j + 0.5 - y, h2 = rr - v * v; if (h2 < 0) continue; const h = Math.sqrt(h2), o = j * W, m = (j & 3) * 4, b = (j - y) * 0.9 * k - 0.05;
      for (let i = Math.max(0, Math.ceil(x - h - 0.5)), I = Math.min(W - 1, Math.floor(x + h - 0.5)); i <= I; i++) { const q = (i - x) * 0.45 * k + b; px[o + i] = t[(q <= 0 ? 0 : q >= 0.5 ? top : Math.round(q * LEVELS)) * 16 + m + (i & 3)] === 1 ? D : L; }
    }
  }
  const line = (x0, y0, x1, y1, c) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let i = 0; i <= n; i++) dot(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); };
  function poly(P, f) {      // a filled polygon, corners in order
    let a = 1e9, b = -1e9; for (const p of P) { a = Math.min(a, p[1]); b = Math.max(b, p[1]); }
    for (let y = Math.floor(a); y <= b; y++) { const Y = y + 0.5, xs = []; for (let i = 0; i < P.length; i++) { const [x0, y0] = P[i], [x1, y1] = P[(i + 1) % P.length]; if ((y0 <= Y) !== (y1 <= Y)) xs.push(x0 + (Y - y0) / (y1 - y0) * (x1 - x0)); } xs.sort((p, q) => p - q); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.ceil(xs[i] - 0.5); x + 0.5 <= xs[i + 1]; x++) f(x, y); }
  }
  const rim = (P, c) => P.forEach((p, i) => { const q = P[(i + 1) % P.length]; line(p[0], p[1], q[0], q[1], c); });
  const patch = (u, v, seed) => { const i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, e = x => x * x * (3 - 2 * x); return mix(mix(hash(i, j, seed), hash(i + 1, j, seed), e(f)), mix(hash(i, j + 1, seed), hash(i + 1, j + 1, seed), e(f)), e(g)); };

  // ---- where the pieces sit. seg: which piece of the skeleton, t: how far along it, f: how far from its middle line (1 = the edge, below 0 = the other side), tip: on the round end, turned by this much
  // h, g, k: its own chances. The rest is its spring
  function places(p, kind, heavy, Z, wide) {
    const end = pose(Object.assign(Object.create(p), { care: null, life: null, droop: null, segs: p.segs0 || p.segs }), 1, false), out = [], G = GAPS[kind], tips = new Set(); const last = new Map(); p.segs.forEach((s, i) => { if (!s.stub) last.set(s.axis, i); }); for (const i of last.values()) tips.add(i);
    let big = 1; const add = (seg, t, f, edge, n, tip) => out.push({ big, seg, t, f, edge, tip, h: hash(seg, n, 31), g: hash(seg, n, 32), k: hash(seg, n, 33), a: 0, va: 0, dx: 0, dy: 0, vx: 0, vy: 0 });
    (p.segs0 || p.segs).forEach((s, i) => {
      if (s.stub) return; const len = s.len * Z * 3, hw = Math.max(0.5, (s.shape ? blobHalf(s, 0.5, 1, end.w[i]) : end.w[i] / 2) * Z * 3), own = (big = grow(wide, kind, hw / Z)) * (kind === 'crystals' ? crystal(hw / Z) : 1), e = G.edge[+heavy] * own * Z, f = G.face[+heavy] * own * Z * (big > 1 && kind === 'wool' ? 0.85 : 1), a = s.shape ? 0.04 : 0; let n = 0;
      const many = (x, k) => Math.floor(x) + (hash(i, k, 43) < x % 1 ? 1 : 0);      // a short piece has a chance of one, so pieces don't crowd where the skeleton is finely cut
      for (const side of [-1, 1]) for (let k = 0, m = kind === 'crystals' ? many(len / e, side + 5) : Math.max(1, Math.round(len / e)); k < m; k++, n++) { const t = clamp((k + hash(i, n, 41)) / m, a, 1 - a); if (kind === 'wool' && !heavy && patch((i * 40 + t * len) / 14, side, 9) < 0.3) continue; add(i, t, side, true, n); }
      if (hw > 1.6 * Z) for (let k = 0, m = many(len * hw * 2 / (f * f), 1); k < m; k++) add(i, (k + hash(i, k, 44)) / m, big > 1 ? ((k * 0.618034 + hash(i, 1, 45) + hash(i, k, 46) * 0.12) % 1 * 2 - 1) * 0.92 : (hash(i, k, 45) < 0.5 ? -1 : 1) * hash(i, k, 46) * 0.92, false, 5000 + k);      // TEST: large pieces are spread evenly, or bare holes would show between them
      if (tips.has(i) && hw > 1.6 * Z) { const r = Math.max(kind === 'crystals' ? 1 : 2, Math.round(hw * 2.6 / e)); for (let k = 0; k < r; k++) add(i, 1, 1, true, 9000 + k, ((k + 0.5) / r - 0.5) * 2.8); if (!s.shape) for (let k = 0, m = many(hw * hw * 1.5 / f / f, 2); k < m; k++) add(i, 1, Math.sqrt(hash(i, k, 56)) * 0.9, false, 9500 + k, (hash(i, k, 55) - 0.5) * 2.8); }
    });
    return out.sort((a, b) => b.edge - a.edge || a.h - b.h);
  }
  // A place on the plant as it stands now → { x, y, q: half the stem's width, a: which way the stem runs, nx, ny: which way is out }
  const at = { x: 0, y: 0, q: 0, a: 0, nx: 0, ny: 0 };
  function find(p, ps, PX, z) {
    const s = p.segs[z.seg], i = z.seg, a = at.a = ps.abs[i], ca = Math.cos(a), sa = Math.sin(a), len = s.len * ps.g[i] * PX, side = z.f < 0 ? -1 : 1; let q, b = 0;
    if (s.shape) { const w = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i], t = z.tip === undefined ? z.t : 0.96; q = blobHalf(s, t, side, w) * PX; b = blobBend(s, t, s.len * ps.g[i]) * PX; } else q = ps.w[i] * PX / 2;
    const cut = s.shape && notched(s), al = len * (cut ? Math.min(z.t, NOTCH_END) - blobNotch(s, z.t, z.tip === undefined ? z.f ?? Math.sin(z.phi || 0) : Math.sin(z.tip) * 0.8) : z.t);      // a notched tip is drawn back in the middle
    at.q = q; at.x = ps.ax[i] * PX + ca * al - sa * b; at.y = ps.ay[i] * PX + sa * al + ca * b;
    if (z.tip === undefined) { at.nx = -sa * side; at.ny = ca * side; } else if (s.shape) { const v = Math.sin(z.tip); at.x += -sa * v * q * 0.8 - ca * len * 0.03; at.y += ca * v * q * 0.8 - sa * len * 0.03; at.nx = ca; at.ny = sa; at.q = 1; } else { at.nx = Math.cos(a + z.tip); at.ny = Math.sin(a + z.tip); } return at;
  }

  // ---- once for each moment of growth, on the resting plant: how far out the edge really is, and what other stems hide
  let mask = new Uint32Array(0);
  function settle(S, p, ps, t, PX, stems) {
    if (mask.length !== W * H) mask = new Uint32Array(W * H); mask.fill(0); stems(mask); const on = (x, y) => { x = Math.floor(x); y = Math.floor(y); return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] !== 0; };
    const rank = new Map(p.stemMem.order.map((a, i) => [a, i])), solid = []; p.segs.forEach((s, i) => { if (!s.stub && ps.g[i] > 0) solid.push({ x: ps.ax[i] * PX, y: ps.ay[i] * PX, dx: (ps.ex[i] - ps.ax[i]) * PX, dy: (ps.ey[i] - ps.ay[i]) * PX, r: ps.w[i] * PX / 2, axis: s.axis, up: rank.get(s.axis) }); });
    S.hidden = (x, y, axis) => { const mine = rank.get(axis); for (const o of solid) if (o.up > mine) { const l = o.dx * o.dx + o.dy * o.dy, u = l ? clamp(((x - o.x) * o.dx + (y - o.y) * o.dy) / l) : 0; if ((x - o.x - o.dx * u) ** 2 + (y - o.y - o.dy * u) ** 2 < o.r * o.r) return true; } return false; };
    S.reach = (x, y, nx, ny, q, from = 0.4) => { let r = q * from; const most = q * (p.wide ? 2 : 1.7) + 4;      // TEST: beaded stems bulge further than 1.7, so their sides stayed bare
      while (r < most && on(x + nx * r, y + ny * r)) r += 0.7; return r < most && on(x, y) ? Math.max(0.3, r - 0.7) / Math.max(0.3, q) : 1; };
    S.end = (nx, ny) => { const x = at.x - Math.cos(at.a) * 2, y = at.y - Math.sin(at.a) * 2; return on(x, y) ? Math.max(0.05, S.reach(x, y, nx, ny, at.q, 0) - 2 / Math.max(2, at.q) * Math.max(0, nx * Math.cos(at.a) + ny * Math.sin(at.a))) : 0.05; };      // the same from the last node of a stem, which can be cut off flat there
         // as a part of the width; where another stem runs behind it, the width itself
    for (const z of S.all) { z.off = !(ps.g[z.seg] > 0.02); if (z.off) continue; find(p, ps, PX, z); z.wide = z.tip !== undefined && p.segs[z.seg].shape ? 1 : z.tip !== undefined ? S.end(at.nx, at.ny) : S.reach(at.x, at.y, at.nx, at.ny, at.q); const r = at.q * z.wide * Math.abs(z.f); z.off = S.hidden(at.x + at.nx * r * 0.9, at.y + at.ny * r * 0.9, p.segs[z.seg].axis); z.rest = p.segs[z.seg].ang ?? at.a; }
    S.t = t; S.plates = null;
  }
  // a place on the shell. over: how far along the round end of a stem, in half widths
  function onShell(p, ps, PX, z) { find(p, ps, PX, z); if (z.over) { at.x += Math.cos(at.a) * at.q * z.over; at.y += Math.sin(at.a) * at.q * z.over; } return at; }
  const spot = (p, ps, PX, z) => { find(p, ps, PX, z); const r = at.q * z.wide * Math.abs(z.f); at.x += at.nx * r; at.y += at.ny * r; return at; };

  // a stem's two colours, as weak or as dry as it is right now
  function inks(S, p) {
    const s = p.life ? p.life.life.s : 1; if (S.ink && S.inkAt === s) return; S.inkAt = s; const pair = (d, l, dark) => ({ D: d, L: l, dark });
    S.ink = {}; for (const k of ['woody', 'herbaceous', 'fleshy']) if (p.look[k]) { const { c, ground } = p.look[k], D = LR.ink(c.dark), L0 = LR.ink(c.light), L = S.pale ? paler(L0) : L0, dark = ground === 'dark'; S.ink[k] = p.life ? pair(Life.dull(D, s), Life.dull(L, s), dark) : pair(D, L, dark); if (p.life) S.ink[k].dry = pair(Life.dry(D, 1, true), Life.dry(L, 1, false), dark); }
  }
  const tint = (S, p, z) => { const c = S.ink[p.segs[z.seg].kind]; return c.dry && Life.dryAt(p, z.seg, z.t) > 0.5 ? c.dry : c; };

  const size = (S, p, a) => a.big > 1 ? Math.min(a.big, grow(p.wide, S.kind, at.q / S.Z)) : 1;      // TEST: of a piece just found. While its stem is still thin, it is small too

  // ---- the four coats
  const DRAW = {
    // one soft mass: all outlines first, then all tufts, so only its outer edge stays dark. Each tuft is shaded from below and has a curl
    wool(S, p, ps, PX) {
      const z = TUFT[+S.heavy] * S.Z, T = [];
      for (const a of S.all) { if (a.off) continue; spot(p, ps, PX, a); const c = tint(S, p, a), s = clamp(0.4 + at.q / (9 * S.Z), 0.45, 1) * size(S, p, a), push = Math.hypot(a.dx, a.dy) / S.Z / a.big, r = z * s * mix(0.7, 1.3, a.h) * (1 - 0.22 * Math.min(1, push / 5)), o = a.edge ? r * mix(0.1, 0.55, a.g) : 0; T.push({ x: at.x + at.nx * o + a.dx, y: at.y + at.ny * o + a.dy, r, g: a.g, h: a.h, k: a.k, D: c.D, L: c.L }); }
      for (const t of T) ring(t); for (const t of T) ball(t);      // TEST: the same pixels as before, drawn faster
      for (const t of T) if (t.r > 2.4 && t.k < 0.6) { const n = Math.ceil(t.r * 3), dir = t.h < 0.5 ? 1 : -1; for (let i = 0; i < n; i++) { const q = i / n, A = t.g * 6.28 + dir * q * 4.4, R = t.r * mix(0.7, 0.2, q); dot(t.x + Math.cos(A) * R, t.y + Math.sin(A) * R, t.D); } }
    },
    // thin and soft: they stand out from the edge; on the surface they lie flat along the stem. One length for the whole plant
    hairs(S, p, ps, PX) {
      for (const a of S.all) {
        if (a.off) continue; spot(p, ps, PX, a); const c = tint(S, p, a), len = S.hair * S.Z * size(S, p, a) * clamp(0.55 + at.q / (7 * S.Z), 0.6, 1) * mix(0.75, 1.2, a.h) * (a.edge ? 1 : 0.7); let A = (a.edge ? Math.atan2(at.ny, at.nx) : at.a) + (a.g - 0.5) * 0.9 + a.a * 0.45, x = at.x, y = at.y; const bend = (a.k - 0.5) * 0.1 + a.a * 0.9 / Math.max(2, len), ink = a.edge || !c.dark ? c.D : c.L;
        for (let i = 0; i < len; i++) { dot(x, y, ink); A += bend; x += Math.cos(A); y += Math.sin(A); }
      }
    },
    // blunt stones with one light and one dark face, as big as their stem allows. The light face is the one that is lit at rest, and stays so
    crystals(S, p, ps, PX) {
      for (const a of S.all) {
        if (a.off) continue; spot(p, ps, PX, a); const c = tint(S, p, a), out = a.edge ? Math.atan2(at.ny, at.nx) : at.a, x = Math.round(at.x), y = Math.round(at.y), whole = crystal(at.q / S.Z) * S.Z * size(S, p, a);      // whole pixels and small steps of turning: it keeps its shape while it moves
        for (let q = 0, n = a.k < 0.45 && whole > 5 ? 2 : 1; q < n; q++) {
          const own = (a.g - 0.5) * (a.edge ? 0.8 : 6) + (q ? (a.h < 0.5 ? 0.8 : -0.8) : 0), A = Math.round((out + own) / 0.09) * 0.09, rest = out - at.a + a.rest + own, ca = Math.cos(A), sa = Math.sin(A), big = whole * mix(0.75, 1.25, a.h) * (q ? 0.65 : 1), w = Math.max(1.6 * S.Z, big * mix(0.2, 0.28, a.g)), L = Math.max(3.5 * S.Z, big), top = L * mix(0.72, 0.84, a.g), P = (l, v) => [x + ca * l - sa * v, y + sa * l + ca * v];
          const T = P(L, w * (a.h - 0.5) * 1.6), l1 = P(-1, w), l2 = P(top, w), r1 = P(-1, -w), r2 = P(top, -w), lit = Math.cos(rest) - 0.45 * Math.sin(rest) > 0 ? -1 : 1, B = P(-1, 0); poly([l1, l2, T, r2, r1], (i, j) => dot(i, j, c.L)); if (w > 2.2) poly(lit > 0 ? [B, r1, r2, T] : [B, l1, l2, T], (i, j) => dot(i, j, c.D)); rim([l1, l2, T, r2, r1], c.D);
        }
      }
    },
    // a thin dry shell, cracked into small plates like dry rock, with jagged edges that fit together, broken off in places. It hugs the stem instead of standing out
    crust(S, p, ps, PX) {
      S.plates ??= shell(S, p, ps, PX);
      for (const c of S.plates) {
        const P = c.at.map(z => { onShell(p, ps, PX, z); const r = (at.q * z.wide + 0.9 * S.Z * z.out) * Math.sin(z.phi); return [at.x + at.nx * r, at.y + at.ny * r]; }), k = tint(S, p, c.at[0]);
        poly(P, (i, j) => dot(i, j, dith(i, j, c.tone) ? k.D : k.L)); rim(P, k.D);
      }
    },
  };
  // the plates: rows around the stem, each cut at other places than its neighbours. Every crack is one jagged line that belongs to both plates beside it, so they fit
  function shell(S, p, ps, PX) {
    const out = [], Z = S.Z, axes = new Map(); p.segs.forEach((s, i) => { if (!s.stub && ps.g[i] > 0) { if (!axes.has(s.axis)) axes.set(s.axis, []); axes.get(s.axis).push(i); } });
    const jag = (x, id, seed) => { const i = Math.floor(x), f = x - i; return mix(hash(i, id, seed), hash(i + 1, id, seed), f) - 0.5; };      // a zig-zag line: straight between random points
    for (const [axis, ids] of axes) {
      const s0 = p.segs[ids[0]], end = ids[ids.length - 1], L = ids.map(i => p.segs[i].len * ps.g[i] * PX), body = L.reduce((a, b) => a + b, 0), wide = (s0.shape ? blobHalf(s0, 0.5, 1, ps.w[ids[0]]) : (Math.max(...ids.map(i => ps.w[i])) + ps.w[ids[0]]) / 4) * PX; if (wide < 1.1 * Z) continue;
      let cap = 0; const tip = { seg: end, t: 1, f: 1 }; if (!s0.shape) { find(p, ps, PX, tip); cap = Math.min(1.7, S.end(Math.cos(at.a), Math.sin(at.a))); } const qTip = s0.shape ? 0 : at.q, all = body + cap * qTip;      // cap: how far the round end reaches beyond the last node
      const big = grow(p.wide, 'crust', wide / Z), step = clamp(5 + wide / Z * 0.13, 5.5, 11) * Z * big, rows = Math.max(1, Math.round(all / step)), cols = Math.max(1, Math.round(wide * 2.5 / step)), bit = 2.6 * Z * big, a0 = axis * 100;
      const place = (u, x) => {      // u: pixels along the stem, x: 0..1 around it
        u = clamp(u, 0.01 * all, s0.shape ? 0.985 * all : all * 0.995); const z = { t: 1, f: 1, phi: (clamp(x) - 0.5) * PI, over: 0, out: 1 }; if (u > body) { z.seg = end; z.over = (u - body) / Math.max(0.01, qTip); } else { let k = 0; while (k < ids.length - 1 && u > L[k]) u -= L[k++]; z.seg = ids[k]; z.t = clamp(u / Math.max(0.01, L[k])); }
        onShell(p, ps, PX, z); const side = z.phi < 0 ? -1 : 1, round = z.over ? Math.sqrt(Math.max(0, 1 - (z.over / cap) ** 2)) : 1; z.wide = z.over ? Math.min(1, round) : S.reach(at.x, at.y, at.nx * side, at.ny * side, at.q); z.out = z.over ? round : 1; return z;
      };
      const around = wide * PI / bit, high = step / bit, level = (r, x) => r <= 0 ? 0 : r >= rows ? all : (r + jag(x * 2.2 + r * 5, r, a0 + 71) * 0.5 + jag(x * around, r, a0 + 72) * 0.5) * all / rows;      // the crack below row r
      const cut = (r, c, v) => c <= 0 ? 0 : c >= cols + (r & 1) ? 1 : (c - (r & 1 ? 0.5 : 0) + (hash(r, c, a0 + 73) - 0.5) * 0.45 + jag(v * high, r * 64 + c, a0 + 74) * 0.5) / cols;      // the crack left of plate c, v: how far up the row
      for (let r = 0; r < rows; r++) for (let c = 0, n = cols + (r & 1); c < n; c++) {
        if (patch(r / 4, c / 3 + 7, a0 + 75) < (S.heavy ? 0.34 : 0.54) || hash(r, c, a0 + 76) < 0.05) continue;
        const z = [], line = (x0, x1, row) => { const k = Math.max(1, Math.ceil(Math.abs(x1 - x0) * around)); for (let i = 0; i < k; i++) { const x = mix(x0, x1, i / k); z.push([level(row, x), x]); } }, up = (col, back) => { const k = Math.max(1, Math.ceil(high)); for (let i = 0; i < k; i++) { const v = back ? 1 - i / k : i / k, x = cut(r, col, v); z.push([mix(level(r, x), level(r + 1, x), v), x]); } };
        line(cut(r, c, 0), cut(r, c + 1, 0), r); up(c + 1, false); line(cut(r, c + 1, 1), cut(r, c, 1), r + 1); up(c, true);
        const m = place((r + 0.5) / rows * all, (cut(r, c, 0.5) + cut(r, c + 1, 0.5)) / 2); onShell(p, ps, PX, m); const v = Math.sin(m.phi) * at.q * m.wide; if (S.hidden(at.x + at.nx * v, at.y + at.ny * v, axis)) continue;
        const tone = hash(r, c, a0 + 77); out.push({ at: z.map(q => place(q[0], q[1])), tone: tone < 0.25 ? 0.3 : tone < 0.55 ? 0.14 : 0 });
      }
    }
    return out;
  }

  // ---- touch. x, y: where the cursor is, vx, vy: how fast it goes
  const FEEL = {
    // a tuft gives way: it is pressed aside and in, and comes back slowly
    wool: {
      brush(S, a, x, y, vx, vy, dt) { const R = (18 + 4 * (a.big - 1)) * S.Z, dx = a.X + a.dx - x, dy = a.Y + a.dy - y, d = Math.hypot(dx, dy); if (d > R) return; const k = 1 - d / R, n = Math.max(0.5, d); a.vx += (dx / n * 2800 * k * S.Z + clamp(vx, -900, 900) * 4.1 * k) * dt; a.vy += (dy / n * 2800 * k * S.Z + clamp(vy, -900, 900) * 4.1 * k) * dt; },
      step(S, a, mx, my, dt) {
        a.dx -= mx * 0.35; a.dy -= my * 0.35; const k = 88, c = 9; a.vx += (-k * a.dx - c * a.vx) * dt; a.vy += (-k * a.dy - c * a.vy) * dt; a.dx += a.vx * dt; a.dy += a.vy * dt; const Z = S.Z;
        // it never leaves its stem: outward only as far as the edge and a little more, inward to the other side, along the stem a few pixels. What stops it takes its speed
        let o = a.dx * a.nx + a.dy * a.ny, l = a.dy * a.nx - a.dx * a.ny; const o1 = clamp(o, -a.width * (1 + a.part), a.width * (1 - a.part) + 1.2 * Z * a.big), l1 = clamp(l, -4.5 * Z * a.big, 4.5 * Z * a.big); if (o1 !== o || l1 !== l) { a.dx = o1 * a.nx - l1 * a.ny; a.dy = o1 * a.ny + l1 * a.nx; if (o1 !== o) { const v = a.vx * a.nx + a.vy * a.ny; a.vx -= v * a.nx; a.vy -= v * a.ny; } if (l1 !== l) { const v = a.vy * a.nx - a.vx * a.ny; a.vx += v * a.ny; a.vy -= v * a.nx; } } const d = Math.hypot(a.dx, a.dy);
        if (d < 0.12 && Math.hypot(a.vx, a.vy) < 1.5) { a.dx = a.dy = a.vx = a.vy = 0; return false; } return true;
      },
    },
    // a hair is combed over by the cursor and springs back
    hairs: {
      brush(S, a, x, y, vx, vy, dt) { const len = S.hair * S.Z * a.big, R = 7 * S.Z + len * 0.5, hx = a.X + a.nx * len * 0.5, hy = a.Y + a.ny * len * 0.5, d = Math.hypot(hx - x, hy - y); if (d > R) return; const turn = a.nx * vy - a.ny * vx; a.va += clamp(turn, -900, 900) * (1 - d / R) * dt * 1.7; },
      step(S, a, mx, my, dt, turned) { a.a -= turned * 0.5 + (a.nx * my - a.ny * mx) * 0.03; a.va += (-190 * a.a - 11 * a.va) * dt; a.a = clamp(a.a + a.va * dt, -1.5, 1.5); if (Math.abs(a.a) < 0.015 && Math.abs(a.va) < 0.15) { a.a = a.va = 0; return false; } return true; },
    },
  };
  const track = (S, C, a) => { spot(C.p, C.ps, C.PX, a); a.X = at.x; a.Y = at.y; a.width = at.q * a.wide; a.part = Math.abs(a.f); if (a.edge || S.kind === 'wool') { a.nx = at.nx; a.ny = at.ny; } else { a.nx = Math.cos(at.a); a.ny = Math.sin(at.a); } a.A = at.a; };
  function brush(C, x, y, vx, vy, dt) { const S = C.coat, F = FEEL[S.kind]; if (!F || S.t === undefined) return; for (const a of S.all) if (!a.off) { if (a.X === undefined) track(S, C, a); F.brush(S, a, x, y, vx, vy, dt); } }
  function step(C, dt) {
    const S = C.coat, F = FEEL[S.kind]; let busy = false; if (!F || S.t === undefined) return busy;
    for (const a of S.all) if (!a.off) { const x = a.X, y = a.Y, A = a.A, has = x !== undefined; track(S, C, a); if (F.step(S, a, has ? a.X - x : 0, has ? a.Y - y : 0, dt, has ? a.A - A : 0)) busy = true; } return busy;
  }

  function draw(out, C, stems) {
    const S = C.coat, { p, ps, PX } = C; W = C.W; H = C.H; px = out; floor = C.SOIL; inks(S, p);
    S.all ??= S.kind === 'crust' ? [] : places(p, S.kind, S.heavy, S.Z, p.wide); if (S.t !== C.t) settle(S, p, ps, C.t, PX, stems); DRAW[S.kind](S, p, ps, PX);
  }
  function put(C, coat = C.p.coat) {
    C.coat = coat && coat.kind in KINDS ? { kind: coat.kind, heavy: !!coat.heavy, pale: !!coat.pale, Z: C.PX / 3, hair: mix(...HAIR, hash(C.p.numb, 3, 61) ** 1.5), loose: coat.kind === 'crust' ? STIFF[+!!coat.heavy] : 1 } : null; return C;
  }
  return { KINDS, put, draw, brush, step };
})();
if (typeof module !== 'undefined') module.exports = Coat;
