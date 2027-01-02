// New signs: five signs of trouble on trial (test page only; nothing in the game uses this file).
// It wraps what Signs (../shared/signs.js) gives a plant, so the real signs and the plants themselves stay untouched.
//   attach(C):          after Signs.attach(C)
//   show(C, { veins: 1 }): how strong each new sign is, 0..1
//   can(C):             which of them this plant's body can show
// veins: the veins turn dark, the blade between them pales a little      drops: clear drops hang from tips and edges
// dieback: the ends of stems shrivel into thin, dry twigs      roots: short pale roots grow out of the stem      sap: dark sap runs down from small wounds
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
    N.can = { veins: C.list.length > 0 && !p.lg.flesh && !p.lg.float && wide >= 3, drops: C.list.length > 0 && !p.lg.float, dieback: N.ends.length > 0, roots: N.places.length > 2, sap: N.wounds.some(a => a.w >= 1.6) };
    const { begin, turn, leaf, onLeaf, stems, over } = api;
    api.begin = () => {
      const T = performance.now(), dt = clamp((T - N.last) / 1000, 0, 0.05); N.last = T; let moving = false; for (const k of KEYS) { const g = N.can[k] ? N.goal[k] : 0; N.now[k] += (g - N.now[k]) * (S.still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(N.now[k] - g) < 0.004) N.now[k] = g; if (N.now[k] !== g) moving = true; }
      if (N.mine && p.droop === N.mine) p.droop = N.old; if (N.thin) for (const e of N.ends) for (const q of e.segs) segs[q.i].wk = N.wk[q.i]; const was = N.thin; begin(); if (moving) S.moving = true; N.thin = N.now.dieback > 0;
      if (N.thin) shrivel(C, N); else if (was) C.ps = pose(p, C.t, true); };
    api.turn = l => { turn(l); const k = N.now.dieback; if (k && N.lost.has(l)) l.k *= 1 - ease((k - N.lost.get(l) * 0.5) / 0.4); };
    api.leaf = (l, m, map, D, L) => { const o = leaf(l, m, map, D, L), k = N.now.veins * part(N, l); if (k) { const pale = blend(L, WHITE, 0.25 * k); o.D = blend(o.D, pale, 0.62 * k); o.L = blend(o.L, pale, k); } return o; };      // the blade pales and its pattern steps back, so dark veins show on a dark leaf too
    api.onLeaf = (px, l, m, map) => { onLeaf(px, l, m, map); if (N.now.veins) veins(C, S, N, px, l, m, map); if (N.now.drops) drops(C, S, N, px, l, m, map); };
    api.stems = (px, draw) => { if (!(N.now.dieback || N.now.sap || N.now.roots)) return stems(px, draw); const Q = N.layer ??= new Uint32Array(C.W * C.H); Q.fill(0); stems(Q, draw); if (N.now.dieback) dead(C, S, N, Q); if (N.now.sap) sap(C, S, N, Q); for (let o = 0; o < Q.length; o++) if (Q[o]) px[o] = Q[o]; if (N.now.roots) airRoots(C, N, px); };
    C.fresh = N; return C;
  }
  const show = (C, q) => { for (const k of KEYS) C.fresh.goal[k] = q[k] || 0; PlantView.wake(C); }, can = C => C.fresh.can;
  const part = (N, l) => clamp(0.8 + 0.4 * hash(l.i, 5, N.seed));
  function breadth(map) { const { m, w, h } = map; let best = 0; for (let i = 0; i < w; i += 2) { let run = 0; for (let j = 0; j < h; j++) { if (m[j * w + i]) { if (++run > best) best = run; } else run = 0; } } return best / SS; }

  // ---- dark veins. The leaf's own ones; a leaf without any gets plain ones. They darken from the stalk outward and bleed a little into the blade
  function veinMap(C, l, map, q, Z) {
    const c = l.veined; if (c && c.of === map && c.q === q) return c.map; const { m, w, h } = map, src = l.map.src, d = new Float32Array(w * h).fill(99); let geo = null;
    if (src && map === l.map) { const { g, size, leaf } = src, own = !['none', 'midrib', 'ribs', 'wander'].includes(g.v.lay); geo = LeafShape.build({ ...g, v: { ...(own ? g.v : { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.b.out === 'needle' ? 'midrib' : 'feather', n: Math.min(g.v.n, 0.5) }), style: 'fine' } }, size, leaf); if (!geo.vd || geo.w !== w || geo.h !== h) geo = null; }
    let any = false; if (geo) for (let o = 0; o < d.length; o++) if (m[o] && geo.id[o] && geo.vd[o] <= 0.15) { d[o] = 0; any = true; } if (!any && l.v.g.str === 'single') for (let i = 0, j = h >> 1; i < w; i++) { if (m[j * w + i]) d[j * w + i] = 0; } else if (!any) for (let i = 0; i < w; i++) for (let j = 0, from = -1; j <= h; j++) { const on = j < h && m[j * w + i]; if (on && from < 0) from = j; if (!on && from >= 0) { if (j - from > 2) d[((from + j) >> 1) * w + i] = 0; from = -1; } }      // too small for veins: a line along its middle
    const A = 1 / SS, G = Math.SQRT2 / SS, at = (o, r, v) => { if (d[r] + v < d[o]) d[o] = d[r] + v; }; for (let j = 1; j < h; j++) for (let i = 1, o = j * w + 1; i < w - 1; i++, o++) { at(o, o - 1, A); at(o, o - w, A); at(o, o - w - 1, G); at(o, o - w + 1, G); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2, o = j * w + i; i > 0; i--, o--) { at(o, o + 1, A); at(o, o + w, A); at(o, o + w + 1, G); at(o, o + w - 1, G); }
    const out = new Uint8Array(w * h), from = (map.back + map.stalk) * SS, all = m.reduce((n, v) => n + (v ? 1 : 0), 0); let big = clamp(breadth(map) / 26, 0.3, 1.25) * Z; for (let t = 0; t < 5; t++) { const lim = 0.3 + 0.75 * big; let n = 0; for (let o = 0; o < d.length; o++) if (m[o] && d[o] <= lim) n++; if (n < all * 0.34) break; big *= 0.6; }      // never so wide that the leaf is mostly dark
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || (geo ? geo.id[o] === geo.STALK : i < from)) continue; const k = ease((q * 1.5 - Math.abs(i - from) / (w - from)) / 0.5); if (k <= 0) continue; const core = (0.3 + 0.75 * big) * k, soft = 1.9 * big * k; if (d[o] <= core) out[o] = 1 + LEVELS; else if (d[o] < core + soft) out[o] = 1 + Math.round(LEVELS * 0.62 * (1 - (d[o] - core) / soft)); }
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
  function drops(C, S, N, px, l, m, map) {
    const k = N.now.drops, Z = C.PX / 3; if (l.k < 0.3) return;
    if (!l.hangs || l.hangs.of !== map) {      // the places where water would gather: wherever the leaf reaches lowest, and its tip. Chosen once, so they stay where they are while the leaf swings
      const { m: M, w, h } = map, rim = [], from = (map.back + map.stalk) * SS + 3; let tip = null; for (let j = 1; j < h - 1; j++) for (let i = Math.ceil(from); i < w; i++) { const o = j * w + i; if (!M[o] || i < w - 1 && M[o - 1] && M[o + 1] && M[o - w] && M[o + w]) continue; const [x, y] = onScreen(map, l, m, i, j); rim.push({ i, j, x, y }); if (!tip || i > tip.i) tip = rim[rim.length - 1]; }
      const step = Math.max(7 * Z, map.reach * l.k / 6), low = new Map(); for (const q of rim) { const b = Math.floor((q.x - l.X) / step), o = low.get(b); if (!o || q.y > o.y) low.set(b, q); } const many = clamp(Math.round(map.reach / (15 * Z)), 1, 7), rest = [...low.values()].sort((a, b) => hash(a.i, a.j, N.seed + l.i) - hash(b.i, b.j, N.seed + l.i)), at = []; for (const q of tip ? [tip, ...rest] : rest) if (at.length < many && at.every(o => Math.hypot(o.x - q.x, o.y - q.y) > step * 0.9)) at.push(q);
      l.hangs = { of: map, at }; }
    const D = blend(S.leafInk.D, BLACK, 0.6); l.hangs.at.forEach((q, n) => { const own = hash(l.i * 9 + n, 7, N.seed), g = clamp((k * 1.35 - own * 0.75) / 0.6); if (g < 0.12 || own > 0.25 + 0.75 * k && n) return; const [x, y] = onScreen(map, l, m, q.i, q.j); drop(C, px, x, y - 0.5 * Z, Z * mix(1.3, clamp(2.3 + map.reach / Z / 40, 2.3, 4.6), g * (0.7 + 0.3 * own)), D, blend(S.leafInk.L, WHITE, 0.82)); });
  }
  // one hanging drop: a thin neck, a round belly, a dark rim and a glint
  function drop(C, px, x, y, r, D, L) {
    const { W, H, SOIL } = C, cy = y + r * 1.7, e = Math.max(1, 0.75 * C.PX / 3), inside = (X, Y, f) => { const d = Y - cy; if (d >= -r * 0.35) return Math.hypot(X - x, d) <= r + f; const t = clamp((cy - r * 0.35 - Y) / (r * 1.35)); return Y >= y - f && Math.abs(X - x) <= mix(r * 0.93, 0.3, t ** 0.75) + f; };
    for (let Y = Math.max(0, Math.floor(y - e)); Y <= Math.min(SOIL - 1, H - 1, cy + r + e); Y++) for (let X = Math.max(0, Math.floor(x - r - e)); X <= Math.min(W - 1, x + r + e); X++) { const a = inside(X, Y, 0); if (a || inside(X, Y, e)) px[Y * W + X] = a ? X - x > r * 0.15 && Y - cy > r * 0.1 && Math.hypot(X - x, Y - cy) > r * 0.55 ? blend(D, L, 0.5) : L : D; }
  }

  // ---- stem tips die back
  function ends(C, N) {      // the last stretch of stems that carry nothing further, about half of them
    const p = C.p, { segs } = p, ps = pose(p, 1, false), axes = new Map(); segs.forEach((s, i) => { if (!s.stub && ps.g[i] > 0) { if (!axes.has(s.axis)) axes.set(s.axis, []); axes.get(s.axis).push(i); } }); const all = [], blooms = new Set((p.buds || []).map(b => b.seg));
    for (const ids of axes.values()) { const last = ids[ids.length - 1]; if (segs[last].kids.some(c => !segs[c].stub) || ps.ey[last] > GROUND - 8 || segs[last].pinned || segs[last].anchored) continue; let sum = 0; for (const i of ids) sum += segs[i].len; if (sum < 12) continue; if (segs[last].shape && ids.length < 2 && half(segs[last], ps.w[last]) > 14) continue; all.push({ ids, len: sum, rank: hash(last, 3, N.seed) + (blooms.has(last) ? 0.5 : 0) }); }
    all.sort((a, b) => a.rank - b.rank); const picked = all.slice(0, Math.max(1, Math.ceil(all.length * 0.55))); N.lost = new Map();
    for (const far of [26, 18, 12, 8]) {      // never so much that the plant would lose most of its leaves
      N.lost.clear(); picked.forEach((e, n) => { e.at = picked.length > 1 ? n / picked.length : 0; e.far = Math.min(far, e.len * 0.55); e.segs = []; let to = 0; for (const i of [...e.ids].reverse()) { const L = segs[i].len; if (to < e.far) e.segs.push({ i, to, L }); to += L; } for (const l of C.list) { const q = e.segs.find(q => q.i === l.seg || segs[l.seg].stub && segs[l.seg].parent === q.i); if (q && q.to + q.L * (1 - (l.seg === q.i ? l.t ?? 1 : 1)) < e.far * 0.85) N.lost.set(l, e.at); } });
      if (N.lost.size <= Math.max(2, C.list.length * 0.4)) break; }
    return picked;
  }
  const dies = (N, e) => ease((N.now.dieback - e.at * 0.5) / 0.5);
  function shrivel(C, N) {
    const p = C.p, { segs } = p, n = segs.length; N.old = p.droop || null; const d = N.mine ??= new Float32Array(n); if (N.old && N.old !== d) d.set(N.old); else { N.old = null; d.fill(0); }
    for (const e of N.ends) { const k = dies(N, e); if (!k) continue; e.segs.forEach((q, z) => { const s = segs[q.i], near = clamp(1 - (q.to + q.L * 0.4) / e.far); s.wk = N.wk[q.i] * mix(1, s.shape ? 0.62 : s.kind === 'fleshy' ? 0.3 : 0.42, k * ease(near * 1.6)); if (!s.shape && !p.stilt) d[q.i] += k * near * 0.34 * ((z & 1 ? -0.7 : 1) * (hash(e.ids[0], 9, N.seed) < 0.5 ? -1 : 1)); }); }      // thin and a little crooked, like a dry twig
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
    nodes.forEach((a, n) => { const many = 2 + Math.floor(hash(n, 50, N.seed) * 2.4); for (let q = 0; q < many; q++) out.push({ ...a, v: clamp(a.v + (hash(n, q + 60, N.seed) - 0.5) * 3.4 / Math.max(3, segs[a.i].len)), side: q & 1 ? -1 : 1, len: mix(4.5, 10, hash(n, q + 70, N.seed)), tilt: hash(n, q + 80, N.seed) - 0.5, wave: hash(n, q + 90, N.seed), at: n / nodes.length * 0.5 + q * 0.06 }); }); return out;
  }
  function airRoots(C, N, px) {
    const { W, H, PX, ps, SOIL } = C, Z = PX / 3, r = C.p.roots && C.p.roots.c, L = r ? blend(ink(r.light), WHITE, 0.72) : ink('#ece6d6'), D = r ? blend(ink(r.dark), BLACK, 0.35) : BLACK, lay = [[], []];
    for (const a of N.places) {
      const g = ease((N.now.roots - a.at) / 0.4); if (g < 0.06) continue; const [mx, my] = LeafPlan.spot(C.p, ps, { seg: a.i, t: a.v, f: 0 }), [x0, y0] = LeafPlan.spot(C.p, ps, { seg: a.i, t: a.v, f: a.side * 0.8 }); let out = Math.atan2(y0 - my, x0 - mx); if (Math.hypot(x0 - mx, y0 - my) < 0.05) out = ps.abs[a.i] + a.side * PI / 2; out += a.tilt * 0.9; if (Math.sin(out) < -0.5) out += wrap(DOWN - out) * 0.35;
      let x = x0 * PX, y = y0 * PX; const n = Math.ceil(a.len * g * PX / 0.6), full = a.len * PX / 0.6; for (let q = 0; q <= n; q++) { const t = q / full, h = out + wrap(DOWN - out) * 0.72 * ease(t * 1.15) + Math.sin(t * 7 + a.wave * 6) * 0.28; if (y > SOIL - 2 || x < 2 || x > W - 3) break; lay[0].push([x, y, Math.max(0.55, mix(1.35, 0.6, q / Math.max(1, n)) * Z)]); x += Math.cos(h) * 0.6; y += Math.sin(h) * 0.6; }
    }
    const disc = (x, y, r, c) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r) px[Y * W + X] = c; }; for (const [x, y, r] of lay[0]) disc(x, y, r + Math.max(0.9, 0.9 * Z), D); for (const [x, y, r] of lay[0]) disc(x, y, r, L);
  }

  // ---- sap
  function wounds(C, N) {
    const p = C.p, { segs } = p, ps = pose(p, 1, false), all = []; segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0)) return; const w = 2 * half(s, ps.w[i]); if (w < 0.7) return; const n = Math.max(1, Math.round(s.len * Math.max(1, w / 8) / 7)); for (let q = 0; q < n; q++) { const v = 0.1 + 0.8 * hash(i, q + 11, N.seed), y = mix(ps.ay[i], ps.ey[i], v); if (GROUND - y < 9) continue; all.push({ i, v, f: 1.1 * (hash(i, q + 12, N.seed) - 0.5), w, x: mix(ps.ax[i], ps.ex[i], v), y, rank: 0.6 * hash(i, q + 13, N.seed) - Math.min(w, 8) / 6 + 0.45 * Math.min(2, hidden(C, mix(ps.ax[i], ps.ex[i], v), y)) - Math.min(40, GROUND - y) / 90, long: mix(0.6, 1, hash(i, q + 14, N.seed)) }); } });
    all.sort((a, b) => a.rank - b.rank); const out = []; for (const a of all) if (out.length < 4 && out.every(b => Math.abs(a.y - b.y) > 30 || Math.abs(a.x + a.f * a.w * 0.46 - b.x - b.f * b.w * 0.46) > 5)) out.push({ ...a, n: out.length }); return out;
  }
  // it follows the stem as water would: straight down, sliding along the lower side where the stem leans, and hangs where the stem ends
  function sap(C, S, N, Q) {
    const { W, H, PX, SOIL } = C, Z = PX / 3, mask = N.mask ??= new Uint8Array(W * H), on = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x]; }; for (let o = 0; o < mask.length; o++) mask[o] = Q[o] ? 1 : 0;
    const dots = []; for (const a of N.wounds) { const g = ease((N.now.sap - a.n * 0.09) / 0.55); if (g < 0.05) continue; const [sx, sy] = LeafPlan.spot(C.p, C.ps, { seg: a.i, t: a.v, f: a.f }), thick = Z * clamp(1.15 + a.w * 0.07, 1.2, 2.1), many = Math.round(g * a.long * PX * clamp(16 + a.w * 1.4, 16, 34)); let x = sx * PX, y = sy * PX, hang = 0, path = [[x, y]]; dots.push([x, y, thick * 1.5]);
      for (let q = 0; q < many && y < SOIL - 3; q++) { y += 1; if (!on(x, y)) { let to = 0; for (let z = 1; z <= 3 * Z + 1 && !to; z++) to = on(x - z, y) ? -z : on(x + z, y) ? z : 0; if (to) x += Math.sign(to) * Math.min(1, Math.abs(to)); else if (++hang > 3.5 * Z) break; } else x += Math.cos(q / (9 * Z) + a.n * 2) * 0.12; path.push([x, y]); }
      const end = path.length - 1; path.forEach(([x, y], q) => { const left = (end - q) / Z; dots.push([x, y, thick * (mix(1, 0.62, q / path.length) + 0.95 * clamp(1 - left / 4.5) ** 0.7), q > end * 0.15 && left > 7 && Math.sin(q / (3.2 * Z) + a.n) > -0.3, q === end]); }); }
    const ring = Math.max(0.9, 0.85 * Z), put = (x, y, r, c, only) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r && (!only || mask[Y * W + X])) Q[Y * W + X] = c; }, K = Object.values(S.stemInk)[0], edge = blend(K.L, WHITE, 0.45), glint = blend(BLACK, WHITE, 0.6);
    for (const [x, y, r] of dots) put(x, y, r + ring, edge, true); for (const [x, y, r] of dots) put(x, y, r, BLACK); for (const [x, y, r, shine, last] of dots) if (last) put(x - r * 0.3, y - r * 0.3, Math.max(0.7, r * 0.34), WHITE); else if (shine) put(x - r * 0.35, y, Math.max(0.5, 0.35 * Z), glint);      // a pale edge, so it shows on dark stems; a glint, because it is wet
  }

  return { KEYS, NAMES, attach, show, can };
})();
