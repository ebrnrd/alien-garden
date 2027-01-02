// New signs: five signs of trouble on trial (test page only; nothing in the game uses this file).
// It wraps what Signs (../shared/signs.js) gives a plant, so the real signs and the plants themselves stay untouched.
//   attach(C):          after Signs.attach(C)
//   show(C, { veins: 1 }): how strong each new sign is, 0..1
//   can(C):             which of them this plant's body can show
// veins: the veins turn dark but stay fine, the blade between them pales a little      drops: small see-through beads lie on the leaves, and a few drops hang from them
// dieback: the ends of stems shrivel into thin, dry twigs and lose their leaves, flowers and fruit      roots: short pale roots grow out of the stem      sap: dark sap runs down from small wounds
'use strict';
const NewSigns = (() => {
  const LR = LeafRender, { SS, LEVELS, RIM, hash, ink } = LR, PI = Math.PI, DOWN = PI / 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const KEYS = ['veins', 'drops', 'dieback', 'roots', 'sap'], NAMES = { veins: 'Dark veins', drops: 'Drops on leaves', dieback: 'Stem tips die back', roots: 'Roots grow from the stem', sap: 'Sap runs down the stem' };
  const lum = v => (0.3 * (v & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v >> 16 & 255)) / 255, D4 = LR.SCREENS.dither, dith = (x, y, k) => D4.t[Math.round(clamp(k) * LEVELS) * 16 + (y & 3) * 4 + (x & 3)] === 1;
  const blend = (a, b, k) => (255 << 24 | Math.round(mix(a >> 16 & 255, b >> 16 & 255, k)) << 16 | Math.round(mix(a >> 8 & 255, b >> 8 & 255, k)) << 8 | Math.round(mix(a & 255, b & 255, k))) >>> 0;
  const WHITE = 0xffffffff, BLACK = ink('#0d0f10'), half = (s, w) => s.shape ? blobHalf(s, 0.5, 1, w) : w / 2;

  // ---- once per plant
  function attach(C) {
    const api = C.signs, { S } = api, p = C.p, { segs } = p, N = { now: {}, goal: {}, last: 0, seed: h32(p.seed + ':new signs') % 1e6, wk: segs.map(s => s.wk || 1), mine: null, old: null, layer: null }; for (const k of KEYS) N.now[k] = N.goal[k] = 0;
    N.ends = ends(C, N); N.places = places(C, N); N.wounds = wounds(C, N); const wide = C.list.map(l => breadth(l.map)).sort((a, b) => a - b)[C.list.length >> 1] || 0;
    N.can = { veins: C.list.length > 0 && !p.lg.flesh && !p.lg.float && wide >= 3, drops: C.list.length > 0 && !p.lg.float, dieback: N.ends.length > 0, roots: N.places.length > 2, sap: N.wounds.length > 0 };
    const { begin, turn, leaf, onLeaf, stems, over } = api;
    api.begin = () => {
      const T = performance.now(), dt = clamp((T - N.last) / 1000, 0, 0.05); N.last = T; let moving = false; for (const k of KEYS) { const g = N.can[k] ? N.goal[k] : 0; N.now[k] += (g - N.now[k]) * (S.still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(N.now[k] - g) < 0.004) N.now[k] = g; if (N.now[k] !== g) moving = true; }
      if (N.mine && p.droop === N.mine) p.droop = N.old; if (N.thin) for (const e of N.ends) for (const q of e.segs) segs[q.i].wk = N.wk[q.i]; const was = N.thin; begin(); if (moving) S.moving = true; N.thin = N.now.dieback > 0;
      if (N.thin) shrivel(C, N); else if (was) C.ps = pose(p, C.t, true); };
    api.turn = l => { turn(l); const k = N.now.dieback; if (k && N.lost.has(l)) l.k *= 1 - gone(k, N.lost.get(l)); };
    C.shed = g => { const k = N.now.dieback, at = k ? N.bare(g) : null; return at === null ? 0 : gone(k, at); };      // flowers and fruit go with the leaves
    api.leaf = (l, m, map, D, L) => { const o = leaf(l, m, map, D, L), k = N.now.veins * part(N, l); if (k) { const pale = blend(L, WHITE, 0.25 * k); o.D = blend(o.D, pale, 0.62 * k); o.L = blend(o.L, pale, k); } return o; };      // the blade pales and its pattern steps back, so dark veins show on a dark leaf too
    api.onLeaf = (px, l, m, map) => { onLeaf(px, l, m, map); if (N.now.veins) veins(C, S, N, px, l, m, map); if (N.now.drops) { const q = l.held ??= {}; q.map = map; q.turn = m.turn; q.stalk = m.stalk; q.blade = m.blade; q.narrow = m.narrow; q.k = l.k; beads(C, S, N, px, l); } };      // how the leaf is held, for its drops
    api.over = (px, g) => { over(px, g); if (N.now.drops) drops(C, S, N, px); };
    api.stems = (px, draw) => { if (!(N.now.dieback || N.now.sap || N.now.roots)) return stems(px, draw); const Q = N.layer ??= new Uint32Array(C.W * C.H); Q.fill(0); stems(Q, draw); if (N.now.dieback) dead(C, S, N, Q); if (N.now.sap) sap(C, S, N, Q); for (let o = 0; o < Q.length; o++) if (Q[o]) px[o] = Q[o]; if (N.now.roots) airRoots(C, N, px); };
    C.fresh = N; return C;
  }
  const show = (C, q) => { for (const k of KEYS) C.fresh.goal[k] = q[k] || 0; PlantView.wake(C); }, can = C => C.fresh.can;
  const part = (N, l) => clamp(0.8 + 0.4 * hash(l.i, 5, N.seed));
  function breadth(map) { const { m, w, h } = map; let best = 0; for (let i = 0; i < w; i += 2) { let run = 0; for (let j = 0; j < h; j++) { if (m[j * w + i]) { if (++run > best) best = run; } else run = 0; } } return best / SS; }

  // ---- dark veins. The leaf's own ones; a leaf without any gets plain ones. They darken from the stalk outward and bleed a little into the blade
  function veinMap(C, l, map, q, Z) {
    const c = l.veined; if (c && c.of === map && c.q === q) return c.map; const { m, w, h } = map, src = l.map.src, d = new Float32Array(w * h).fill(99); let geo = null;
    if (src && map === l.map) { const { g, size, leaf } = src, own = !['none', 'midrib', 'ribs', 'wander'].includes(g.v.lay); geo = LeafShape.build({ ...g, v: { ...(size < 70 ? { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.b.out === 'needle' ? 'midrib' : 'feather', n: 0, sub: false } : own ? g.v : { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.b.out === 'needle' ? 'midrib' : 'feather', n: Math.min(g.v.n, 0.5) }), style: 'fine' } }, size, leaf); if (!geo.vd || geo.w !== w || geo.h !== h) geo = null; }
    let any = false; if (geo) for (let o = 0; o < d.length; o++) if (m[o] && geo.id[o] && geo.vd[o] <= 0.15) { d[o] = 0; any = true; } if (!any && l.v.g.str === 'single') for (let i = 0, j = h >> 1; i < w; i++) { if (m[j * w + i]) d[j * w + i] = 0; } else if (!any) for (let i = 0; i < w; i++) for (let j = 0, from = -1; j <= h; j++) { const on = j < h && m[j * w + i]; if (on && from < 0) from = j; if (!on && from >= 0) { if (j - from > 2) d[((from + j) >> 1) * w + i] = 0; from = -1; } }      // too small for veins: a line along its middle
    const A = 1 / SS, G = Math.SQRT2 / SS, at = (o, r, v) => { if (d[r] + v < d[o]) d[o] = d[r] + v; }; for (let j = 1; j < h; j++) for (let i = 1, o = j * w + 1; i < w - 1; i++, o++) { at(o, o - 1, A); at(o, o - w, A); at(o, o - w - 1, G); at(o, o - w + 1, G); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2, o = j * w + i; i > 0; i--, o--) { at(o, o + 1, A); at(o, o + w, A); at(o, o + w + 1, G); at(o, o + w - 1, G); }
    const out = new Uint8Array(w * h), from = (map.back + map.stalk) * SS, all = m.reduce((n, v) => n + (v ? 1 : 0), 0); let big = clamp(breadth(map) / 26, 0.3, 1.25) * Z; for (let t = 0; t < 5; t++) { const lim = 0.2 + 0.14 * big; let n = 0; for (let o = 0; o < d.length; o++) if (m[o] && d[o] <= lim) n++; if (n < all * 0.34) break; big *= 0.6; }      // never so wide that the leaf is mostly dark
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || (geo ? geo.id[o] === geo.STALK : i < from)) continue; const k = ease((q * 1.5 - Math.abs(i - from) / (w - from)) / 0.5); if (k <= 0) continue; const core = (0.2 + 0.14 * big) * k, soft = 0.3 * big * k; if (d[o] <= core) out[o] = 1 + LEVELS; else if (d[o] < core + soft) out[o] = 1 + Math.round(LEVELS * 0.62 * (1 - (d[o] - core) / soft)); }
    l.veined = { of: map, q, map: { ...map, m: out, wide: null, sides: null, near: null, polar: null } }; return l.veined.map;
  }
  function veins(C, S, N, px, l, m, map) {
    const k = N.now.veins * part(N, l), q = Math.ceil(k * 16) / 16; if (!q || l.k < 0.3) return; const K = S.leafInk, L = blend(blend(K.L, WHITE, 0.25 * k), K.L, 1 - k); LR.drawBent(px, C.W, C.H, veinMap(C, l, map, q, C.PX / 3), l.X, l.Y, l.A + m.turn, m, blend(K.D, K.hot, 0.8), L, false, Math.max(0.04, l.k), 0);
  }

  // ---- drops. From a place on the flat leaf to the screen, the same bend as LeafRender.drawBent
  function onScreen(map, l, m, i, j) {
    const scale = Math.max(0.04, l.k), s = map.stalk * scale, B = Math.max(1, map.reach * scale - s), lim = 0.85 / (map.H / 2 * scale), cap = x => clamp(x, -lim, lim), ks = s > 2 ? cap(m.stalk / s) : 0, kb = cap((m.blade + (s > 2 ? 0 : m.stalk)) / B), arc = (u, k) => k ? [Math.sin(k * u) / k, (1 - Math.cos(k * u)) / k] : [u, 0];
    const u = (i / SS - map.back) * scale, v = (j - map.h / 2) / SS * scale * Math.max(0.3, m.narrow ?? 1); let x = u, y = 0, a = 0; if (u > 0 && u < s) { [x, y] = arc(u, ks); a = ks * u; } else if (u >= s) { const [px, py] = arc(s, ks), [X, Y] = arc(u - s, kb), h = ks * s; x = px + X * Math.cos(h) - Y * Math.sin(h); y = py + X * Math.sin(h) + Y * Math.cos(h); a = h + kb * (u - s); }
    x -= Math.sin(a) * v; y += Math.cos(a) * v; const A = l.A + m.turn, c = Math.cos(A), q = Math.sin(A); return [l.X + x * c - y * q, l.Y + x * q + y * c];
  }
  // Most are beads lying on the leaves, a few hang from an edge. Chosen once for the whole plant, only where a leaf can be seen, and never too close: so neither many tiny leaves nor a few large ones decide how many there are
  const MANY = 70, APART = 6, HANG = 4, FAR = 24;
  function wet(C, N) {
    const { PX, W, SOIL } = C, all = [], tips = [], seen = (l, x, y) => { const q = PlantView.pick(C, x, y, 0); return !!q && q.item.l === l; }, far = (list, a, d) => list.every(b => Math.hypot(a.x - b.x, a.y - b.y) > d * PX);
    for (const l of C.list) {
      const q = l.held; if (!q || l.k < 0.5) continue; const { m: M, w, h, back, stalk } = q.map, from = (back + stalk) * SS + 2, d = depth(q.map), cell = Math.max(2, 4 * PX * SS), best = new Map(); let tip = null;
      for (let j = 1; j < h - 1; j++) for (let i = Math.ceil(from); i < w - 1; i++) { const o = j * w + i; if (!M[o]) continue; if (!tip || i > tip.i) tip = { l, i, j }; const a = Math.floor(i / cell), b = Math.floor(j / cell), key = a * 999 + b, v = Math.min(d[o], 1.3 * PX) + PX * 1.2 * hash(i, j, N.seed + l.i), z = best.get(key); if (!z || v > z.v) best.set(key, { l, i, j, v, room: d[o] }); }      // somewhere in every little field of the leaf, away from its edge
      for (const z of best.values()) { [z.x, z.y] = onScreen(q.map, l, q, z.i, z.j); if (z.y < SOIL - 2 * PX) all.push({ ...z, rank: hash(l.i * 50 + z.i, z.j, N.seed + 1) }); }
      if (tip) { [tip.x, tip.y] = onScreen(q.map, l, q, tip.i, tip.j); if (Math.sin(l.A + m0(q)) > -0.1 && tip.x > 3 && tip.x < W - 4 && tip.y < SOIL - 6 * PX) tips.push({ ...tip, rank: hash(l.i, 8, N.seed) }); }
    }
    const order = (a, b) => a.rank - b.rank, beads = [], hung = []; for (const a of all.sort(order)) { if (beads.length >= MANY) break; if (far(beads, a, APART) && seen(a.l, a.x, a.y)) beads.push(a); } for (const a of tips.sort(order)) { if (hung.length >= HANG) break; if (far(hung, a, FAR)) hung.push(a); }
    const on = new Map(); beads.forEach((a, n) => { const o = hash(a.l.i * 7 + a.i, a.j, N.seed + 4), z = { ...a, at: n / beads.length * 0.6, r: Math.min(mix(1, 2.3, o * o), Math.max(0.9, a.room / PX * 1.05)) }; if (!on.has(a.l)) on.set(a.l, []); on.get(a.l).push(z); }); return { on, hung: hung.map((a, n) => ({ ...a, at: 0.25 + n * 0.1, r: mix(0.85, 1.1, hash(n, 6, N.seed)) })) };
  }
  const m0 = q => q.turn + (q.stalk || 0) + (q.blade || 0);
  function depth({ m, w, h }) { const d = new Float32Array(w * h), A = 1 / SS, G = Math.SQRT2 / SS; for (let o = 0; o < d.length; o++) d[o] = m[o] ? 1e6 : 0; const at = (o, x, y, v) => { const z = (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]) + v; if (z < d[o]) d[o] = z; }; for (let y = 0, o = 0; y < h; y++) for (let x = 0; x < w; x++, o++) if (m[o]) { at(o, x - 1, y, A); at(o, x, y - 1, A); at(o, x - 1, y - 1, G); at(o, x + 1, y - 1, G); } for (let y = h - 1, o = w * h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--, o--) if (m[o]) { at(o, x + 1, y, A); at(o, x, y + 1, A); at(o, x + 1, y + 1, G); at(o, x - 1, y + 1, G); } return d; }
  const size = (N, a) => ease((N.now.drops - a.at) / 0.4);
  const big = C => Math.max(C.PX, 2.3);      // on a small picture the drops stay a little larger than true, or they would vanish
  function beads(C, S, N, px, l, only) {
    const list = N.wet && N.wet.on.get(l); if (!list || l.k < 0.3) return; const q = l.held; for (const a of list) { const g = size(N, a); if (g < 0.15) continue; const [x, y] = onScreen(q.map, l, q, a.i, a.j); bead(C, px, x, y, Math.max(1, big(C) * a.r * mix(0.5, 1, g) * l.k), S.leafInk.D, S.leafInk.L, only); }
  }
  function drops(C, S, N, px) {
    if (!N.wet) { N.wet = wet(C, N); for (const l of N.wet.on.keys()) beads(C, S, N, px, l, (x, y) => { const q = PlantView.pick(C, x, y, 0); return !!q && q.item.l === l; }); C.map = null; }      // in this first picture the leaves are already painted, so the beads must keep behind whatever covers them
    for (const a of N.wet.hung) { const g = size(N, a), q = a.l.held; if (g < 0.1 || a.l.k < 0.3 || !q) continue; const [x, y] = onScreen(q.map, a.l, q, a.i, a.j); drop(C, px, x, y - 0.3 * C.PX, big(C) * a.r * mix(0.5, 1, g), S.leafInk.D, S.leafInk.L); }
  }
  // one bead: round and smooth, so it stands out from the dots of the leaf, which shine through. Darker below, a glint above
  function bead(C, px, x, y, r, D, L, only) {
    const { W, H, SOIL } = C, x0 = Math.round(x), y0 = Math.round(y), R = Math.round(r * 2) / 2; for (let Y = Math.max(0, Math.floor(y0 - R)); Y <= Math.min(SOIL - 1, H - 1, y0 + R); Y++) for (let X = Math.max(0, Math.floor(x0 - R)); X <= Math.min(W - 1, x0 + R); X++) { const e = Math.hypot(X - x0, Y - y0); if (e > R + 0.25 || only && !only(X, Y)) continue; const o = Y * W + X, was = px[o], low = X - x0 + Y - y0; px[o] = e > R - 0.8 && (R > 1.4 || low > 0) ? blend(was, D, low > 0 ? 0.85 : 0.5) : blend(blend(was, L, 0.6), WHITE, low > 0 ? 0.75 : 0.45); }
    const gx = Math.round(x0 - R * 0.35), gy = Math.round(y0 - R * 0.35); if (R >= 2 && gx >= 0 && gy >= 0 && gx < W && gy < Math.min(H, SOIL) && !(only && !only(gx, gy))) px[gy * W + gx] = WHITE;
  }
  // one hanging drop: a thin neck and a round belly. What lies behind it shows through, a little paler in the middle and darker at the rim
  function drop(C, px, x, y, r, D, L) {
    const { W, H, SOIL } = C, cy = y + r * 1.7, tint = blend(L, D, 0.3), inside = (X, Y, f) => { const d = Y - cy; if (d >= -r * 0.35) return Math.hypot(X - x, d) <= r - f; const t = clamp((cy - r * 0.35 - Y) / (r * 1.35)); return Y >= y && Math.abs(X - x) <= Math.max(0.5, mix(r * 0.93, 0.3, t ** 0.75) - f); };
    for (let Y = Math.max(0, Math.floor(y)); Y <= Math.min(SOIL - 1, H - 1, cy + r); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) { if (!inside(X, Y, 0)) continue; const o = Y * W + X, was = px[o]; px[o] = inside(X, Y, 1) ? lum(was) > 0.6 ? blend(was, tint, 0.3) : blend(was, WHITE, 0.42) : blend(was, D, Y > cy ? 0.66 : 0.48); }
    const gx = Math.round(x - r * 0.4), gy = Math.round(cy - r * 0.25); if (r > 1.6 && gx >= 0 && gy >= 0 && gx < W && gy < SOIL) px[gy * W + gx] = WHITE;
  }

  // ---- stem tips die back
  function ends(C, N) {      // the last stretch of stems that carry nothing further, about half of them
    const p = C.p, { segs } = p, ps = pose(p, 1, false), axes = new Map(); segs.forEach((s, i) => { if (!s.stub && ps.g[i] > 0) { if (!axes.has(s.axis)) axes.set(s.axis, []); axes.get(s.axis).push(i); } }); const all = [], blooms = new Set((p.buds || []).map(b => b.seg));
    for (const ids of axes.values()) { const last = ids[ids.length - 1]; if (segs[last].kids.some(c => !segs[c].stub) || ps.ey[last] > GROUND - 8 || segs[last].pinned || segs[last].anchored) continue; let sum = 0; for (const i of ids) sum += segs[i].len; if (sum < 12) continue; if (segs[last].shape && ids.length < 2 && half(segs[last], ps.w[last]) > 14) continue; all.push({ ids, len: sum, rank: hash(last, 3, N.seed) + (blooms.has(last) ? 0.5 : 0) }); }
    all.sort((a, b) => a.rank - b.rank); const on = (e, l) => { const q = e.segs.find(q => q.i === l.seg || segs[l.seg].stub && segs[l.seg].parent === q.i); return !!q && q.to + q.L * (1 - (l.seg === q.i ? l.t ?? 1 : 1)) < e.far; }, picked = all.slice(0, Math.max(1, Math.ceil(all.length * 0.55))); N.lost = new Map();
    for (const far of [26, 18, 12, 8]) {      // never so much that the plant would lose most of its leaves
      N.lost.clear(); picked.forEach((e, n) => { e.at = picked.length > 1 ? n / picked.length : 0; e.far = Math.min(far, e.len * 0.55); e.segs = []; let to = 0; for (const i of [...e.ids].reverse()) { const L = segs[i].len; if (to < e.far) e.segs.push({ i, to, L }); to += L; } for (const l of C.list) if (on(e, l)) N.lost.set(l, e.at); });
      if (N.lost.size <= Math.max(2, C.list.length * 0.4)) break; }
    N.bare = g => { const e = g.seg >= 0 && picked.find(e => on(e, g)); return e ? e.at : null; }; return picked;
  }
  const gone = (k, at) => ease((k - at * 0.5) / 0.4);
  const dies = (N, e) => ease((N.now.dieback - e.at * 0.5) / 0.5);
  function shrivel(C, N) {
    const p = C.p, { segs } = p, n = segs.length; N.old = p.droop || null; const d = N.mine ??= new Float32Array(n); if (N.old && N.old !== d) d.set(N.old); else { N.old = null; d.fill(0); }
    for (const e of N.ends) { const k = dies(N, e); if (!k) continue; let before = 0; const flip = hash(e.ids[0], 9, N.seed) < 0.5 ? -1 : 1; for (let z = e.segs.length - 1; z >= 0; z--) { const q = e.segs[z], s = segs[q.i], near = clamp(1 - (q.to + q.L * 0.4) / e.far), w = C.ps.w[q.i]; s.wk = N.wk[q.i] * mix(1, s.shape ? 0.62 : s.kind === 'fleshy' ? 0.3 : 0.42, k * ease(near * 1.6)); if (s.shape || p.stilt) continue; const to = flip * (z & 1 ? 1 : -1) * k * mix(0.5, 1, Math.sqrt(near)) * mix(0.55, 0.95, hash(q.i, 10, N.seed)) / (1 + Math.max(0, w - 3) * 0.12); d[q.i] += to - before; before = to; } }      // thin, and it turns sharply from side to side, like a dry twig
    p.droop = d; C.ps = pose(p, C.t, true);
  }
  function dead(C, S, N, Q) {
    const { W, H, PX, ps } = C, { segs } = C.p; for (const e of N.ends) { const k = dies(N, e); if (k) for (const q of e.segs) {
      const i = q.i, x0 = ps.ax[i] * PX, y0 = ps.ay[i] * PX, x1 = ps.ex[i] * PX, y1 = ps.ey[i] * PX, L = Math.hypot(x1 - x0, y1 - y0) || 1, c = (x1 - x0) / L, s = (y1 - y0) / L, r = (half(segs[i], ps.w[i]) + 1.2) * PX + 1;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y <= Math.min(H - 1, Math.max(y0, y1) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x <= Math.min(W - 1, Math.max(x0, x1) + r); x++) {
        const o = y * W + x; if (!Q[o]) continue; const u = (x - x0) * c + (y - y0) * s, v = Math.abs(-(x - x0) * s + (y - y0) * c); if (u < -1 || u > L + r || v > r) continue; const to = q.to * PX + L - u, line = e.far * PX * k; if (!dith(x, y, (line - to) / (5 * PX / 3) + 0.5)) continue; const was = Q[o]; if (was === DRY || was === DRYL) continue; Q[o] = S.dark.has(was) || lum(was) < 0.42 ? DRY : DRYL; } } }
  }
  const DRY = Life.dry(ink('#2b2622'), 1, true), DRYL = Life.dry(ink('#cfc6b4'), 1, false);

  // how much of this place is behind leaves: marks sit where they can be seen
  const hidden = (C, x, y) => C.list.reduce((n, l) => { if (!l.front) return n; const r = l.map.reach / C.PX, mx = l.x + Math.cos(l.a) * r * 0.55, my = l.y + Math.sin(l.a) * r * 0.55; return n + (Math.hypot(x - mx, y - my) < Math.max(3, r * 0.5) ? 1 : 0); }, 0);

  // ---- roots from the stem, in little groups, outward first and then down
  function places(C, N) {
    const p = C.p, { segs } = p, ps = pose(p, 1, false), all = []; segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0)) return; const n = Math.max(1, Math.round(s.len / 5)); for (let q = 0; q < n; q++) { const v = (q + 0.2 + 0.6 * hash(i, q, N.seed)) / n, y = mix(ps.ay[i], ps.ey[i], v), up = GROUND - y; if (up < 7) continue; all.push({ i, v, up, y, x: mix(ps.ax[i], ps.ex[i], v), rank: hash(i, q + 40, N.seed) + up / 70 + (s.order > 1 ? 0.4 : 0) + 0.5 * Math.min(2, hidden(C, mix(ps.ax[i], ps.ex[i], v), y)) }); } });
    all.sort((a, b) => a.rank - b.rank); const nodes = []; for (const a of all) if (nodes.length < 7 && nodes.every(b => Math.hypot(a.x - b.x, a.y - b.y) > 7)) nodes.push(a); const out = [];
    nodes.forEach((a, n) => { const many = 2 + Math.floor(hash(n, 50, N.seed) * 2.4); for (let q = 0; q < many; q++) out.push({ ...a, v: clamp(a.v + (hash(n, q + 60, N.seed) - 0.5) * 3.4 / Math.max(3, segs[a.i].len)), side: q & 1 ? -1 : 1, len: mix(4.5, 10, hash(n, q + 70, N.seed)), ...way(p, ps, a, q & 1 ? -1 : 1, hash(n, q + 80, N.seed) - 0.5), wave: hash(n, q + 90, N.seed), at: n / nodes.length * 0.5 + q * 0.06 }); }); return out;
  }
  // which way a root leaves the stem and how it bends down, worked out once at rest. Both follow the stem when it moves, so a root never flips over
  function way(p, ps, a, side, tilt) {
    const [mx, my] = LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f: 0 }), [x, y] = LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f: side * 0.8 }); let out = Math.hypot(x - mx, y - my) < 0.05 ? ps.abs[a.i] + side * PI / 2 : Math.atan2(y - my, x - mx); out += tilt * 0.9; if (Math.sin(out) < -0.5) out += wrap(DOWN - out) * 0.35; return { rel: out - ps.abs[a.i], bend: wrap(DOWN - out) * 0.72 };
  }
  function airRoots(C, N, px) {
    const { W, H, PX, ps, SOIL } = C, Z = PX / 3, r = C.p.roots && C.p.roots.c, L = r ? blend(ink(r.light), WHITE, 0.72) : ink('#ece6d6'), D = r ? blend(ink(r.dark), BLACK, 0.35) : BLACK, lay = [[], []];
    for (const a of N.places) {
      const g = ease((N.now.roots - a.at) / 0.4); if (g < 0.06) continue; const [x0, y0] = LeafPlan.spot(C.p, ps, { seg: a.i, t: a.v, f: a.side * 0.8 }), out = ps.abs[a.i] + a.rel;
      let x = x0 * PX, y = y0 * PX; const n = Math.ceil(a.len * g * PX / 0.6), full = a.len * PX / 0.6; for (let q = 0; q <= n; q++) { const t = q / full, h = out + a.bend * ease(t * 1.15) + Math.sin(t * 7 + a.wave * 6) * 0.28; if (y > SOIL - 2 || x < 2 || x > W - 3) break; lay[0].push([x, y, Math.max(0.55, mix(1.35, 0.6, q / Math.max(1, n)) * Z)]); x += Math.cos(h) * 0.6; y += Math.sin(h) * 0.6; }
    }
    const disc = (x, y, r, c) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r) px[Y * W + X] = c; }; for (const [x, y, r] of lay[0]) disc(x, y, r + Math.max(0.9, 0.9 * Z), D); for (const [x, y, r] of lay[0]) disc(x, y, r, L);
  }

  // ---- sap
  const THIN = 4.5;      // a stem thinner than this has no face to run down on: there the sap runs along its edge, outside
  // the way along a thin stem, downhill, on the side that hangs lower
  function run(p, ps, a) {
    const { segs } = p, at = [], s0 = segs[a.i], down = ps.ey[a.i] > ps.ay[a.i] + 0.01, low = f => LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f })[1], side = Math.abs(low(1) - low(-1)) < 0.02 ? (a.f < 0 ? -1 : 1) : low(1) > low(-1) ? 1 : -1, all = 11 + 9 * a.long; let i = a.i, v = a.v, gone = 0;
    while (gone < all) { const s = segs[i], y = mix(ps.ay[i], ps.ey[i], v); if (GROUND - y < 3) break; at.push({ seg: i, v, side }); const d = 0.35 / Math.max(0.5, s.len); v += down ? d : -d; gone += 0.35; if (v >= 0 && v <= 1) continue; const next = down ? s.kids.find(c => !segs[c].stub && segs[c].axis === s0.axis) : s.parent; if (next === undefined || next < 0 || segs[next].stub || segs[next].axis !== s0.axis || ps.w[next] >= THIN * 1.5) break; i = next; v = down ? 0 : 1; } return at;
  }
  function wounds(C, N) {
    const p = C.p, { segs } = p, ps = pose(p, 1, false), all = []; segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0)) return; const w = 2 * half(s, ps.w[i]); if (w < 0.6) return; const n = Math.max(1, Math.round(s.len * Math.max(1, w / 8) / 7)); for (let q = 0; q < n; q++) { const v = 0.1 + 0.8 * hash(i, q + 11, N.seed), y = mix(ps.ay[i], ps.ey[i], v); if (GROUND - y < 9) continue; all.push({ i, v, f: 1.1 * (hash(i, q + 12, N.seed) - 0.5), w, x: mix(ps.ax[i], ps.ex[i], v), y, rank: 0.6 * hash(i, q + 13, N.seed) - Math.min(w, 8) / 6 + 0.45 * Math.min(2, hidden(C, mix(ps.ax[i], ps.ex[i], v), y)) - Math.min(40, GROUND - y) / 90, long: mix(0.6, 1, hash(i, q + 14, N.seed)) }); } });
    all.sort((a, b) => a.rank - b.rank); const out = []; for (const a of all) if (out.length < 4 && out.every(b => Math.abs(a.y - b.y) > 30 || Math.abs(a.x + a.f * a.w * 0.46 - b.x - b.f * b.w * 0.46) > 5)) out.push({ ...a, n: out.length, run: a.w < THIN ? run(p, ps, a) : null }); return out;
  }
  // it follows the stem as water would: straight down, sliding along the lower side where the stem leans, and hangs where the stem ends
  function sap(C, S, N, Q) {
    const { W, H, PX, SOIL } = C, Z = PX / 3, mask = N.mask ??= new Uint8Array(W * H), on = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x]; }; for (let o = 0; o < mask.length; o++) mask[o] = Q[o] ? 1 : 0;
    const dots = [], lip = []; for (const a of N.wounds) { const g = ease((N.now.sap - a.n * 0.09) / 0.55); if (g < 0.05) continue; if (a.run) { edgeRun(C, N, a, g, lip); continue; } const [sx, sy] = LeafPlan.spot(C.p, C.ps, { seg: a.i, t: a.v, f: a.f }), thick = Z * clamp(1.15 + a.w * 0.07, 1.2, 2.1), many = Math.round(g * a.long * PX * clamp(16 + a.w * 1.4, 16, 34)); let x = sx * PX, y = sy * PX, hang = 0, path = [[x, y]]; dots.push([x, y, thick * 1.5]);
      for (let q = 0; q < many && y < SOIL - 3; q++) { y += 1; if (!on(x, y)) { let to = 0; for (let z = 1; z <= 3 * Z + 1 && !to; z++) to = on(x - z, y) ? -z : on(x + z, y) ? z : 0; if (to) x += Math.sign(to) * Math.min(1, Math.abs(to)); else if (++hang > 3.5 * Z) break; } else x += Math.cos(q / (9 * Z) + a.n * 2) * 0.12; path.push([x, y]); }
      const end = path.length - 1; path.forEach(([x, y], q) => { const left = (end - q) / Z; dots.push([x, y, thick * (mix(1, 0.62, q / path.length) + 0.95 * clamp(1 - left / 4.5) ** 0.7), q > end * 0.15 && left > 7 && Math.sin(q / (3.2 * Z) + a.n) > -0.3, q === end]); }); }
    const disc = (x, y, r, f) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r) f(Y * W + X); }, put = (x, y, r, c) => disc(x, y, r, o => { Q[o] = c; }), glint = blend(BLACK, WHITE, 0.6), ring = Math.max(0.9, 0.8 * Z), soft = blend(Object.values(S.stemInk)[0].L, Object.values(S.stemInk)[0].D, 0.25);
    for (const [x, y, r] of dots) disc(x, y, r + ring, o => { if (mask[o] === 1) { mask[o] = 2; if (lum(Q[o]) < 0.5) Q[o] = blend(Q[o], soft, 0.6); } });      // on a dark stem the sap needs a quiet lighter edge; on a light one nothing
    for (const [x, y, r] of [...dots, ...lip]) put(x, y, r, BLACK); for (const [x, y, r, shine, last] of [...dots, ...lip]) if (last) put(x - r * 0.3, y - r * 0.3, Math.max(0.7, r * 0.34), WHITE); else if (shine) put(x - r * 0.35, y, Math.max(0.5, 0.35 * Z), glint);      // a glint, because it is wet
  }
  function edgeRun(C, N, a, g, out) {
    const { PX } = C, Z = PX / 3, end = Math.floor((a.run.length - 1) * g), thick = Z * 1.5; let last = null; for (let q = 0; q <= end; q++) { const b = a.run[q], [x, y] = LeafPlan.spot(C.p, C.ps, { seg: b.seg, t: b.v, f: b.side }), [mx, my] = LeafPlan.spot(C.p, C.ps, { seg: b.seg, t: b.v, f: 0 }), L = Math.hypot(x - mx, y - my) || 1, t = q / Math.max(1, end), r = thick * mix(1, 0.7, t) * (1 + 0.3 * Math.sin(q * 0.62 + a.n * 2)), to = [x * PX + (x - mx) / L * r * 0.75, y * PX + (y - my) / L * r * 0.75]; if (!q) out.push([to[0], to[1], thick * 1.45]); if (last) { const n = Math.ceil(Math.hypot(to[0] - last[0], to[1] - last[1])); for (let z = 1; z <= n; z++) out.push([mix(last[0], to[0], z / n), mix(last[1], to[1], z / n), r, q < end - 4 && Math.sin(q * 0.62 + a.n * 2) > 0.5]); } last = to; if (q === Math.floor(a.run.length * 0.45) && end > q + 6) { const n = Math.ceil(4 * Z * g); for (let z = 1; z <= n; z++) out.push([to[0], to[1] + z, thick * mix(0.6, 1.1, z / n), false, z === n]); } }      // a second drop on the way
    if (last) { const n = Math.ceil(2.6 * Z * g); for (let z = 1; z <= n; z++) out.push([last[0], last[1] + z, thick * mix(0.8, 1.6, z / n), false, z === n]); }      // and hangs as a drop at its end
  }

  return { KEYS, NAMES, attach, show, can };
})();
