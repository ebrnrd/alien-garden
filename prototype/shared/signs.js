// Signs: what a plant shows when something is wrong right now. One sign per problem, the same on every species (docs/plant_generation.md, "Signs of trouble").
// Four are postures: they come and go with the care. A leaf can only hold one posture, so only the strongest shows. Six are marks on the surface; they can lie over each other.
// Nothing here is rolled into the plant: without signs, or at strength 0, PlantView draws exactly what it drew before.
//   attach(C):           gives a grown plant (PlantView.create, with a care diary) its signs → C.signs;  set(C, { cold: 0.5 }): how strong each one is, 0..1
//   begin, turn, leaf, onLeaf, stems, over: called by PlantView while it draws;  restless(C): true while it has to be redrawn (a posture still moves)
//   follow(C, levels, atOnce): the game's way to set them, from Case.trouble
'use strict';
const Signs = (() => {
  const LR = LeafRender, { SS, LEVELS, RIM, hash, ink } = LR, { noise } = LeafDeco, PI = Math.PI, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const KEYS = ['dark', 'dry', 'cold', 'dryair', 'bright', 'hot', 'wet', 'damp', 'poor', 'rich'], POSTURES = KEYS.slice(0, 4), CORNER = -PI / 4, DOWN = PI / 2, UP = -PI / 2;      // CORNER: where the light comes from, for a plant that reaches
  const c = { wet: ink('#10191c'), tide: ink('#b9b08a'), pale: ink('#f0ebcf'), mould: ink('#eceee4'), mouldMid: ink('#b3bba9'), mouldDark: ink('#66705f'), salt: 0xffffffff, saltDark: ink('#8d959c') };
  // Colours made from the plant's own: the same hue, only brighter, darker, or turned toward the cold
  const hsl = v => { const R = (v & 255) / 255, G = (v >> 8 & 255) / 255, B = (v >> 16 & 255) / 255, M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  const color = (h, q, l) => { const a = q * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return (255 << 24 | f(4) << 16 | f(8) << 8 | f(0)) >>> 0; };
  const bright = v => { const [h, q] = hsl(v); return color(h, Math.min(1, q * 1.2), 0.95); }, scorched = v => { const [h, q, l] = hsl(v); return color(h, Math.min(0.75, q * 1.1), Math.min(0.13, l * 0.5)); };
  const chilled = v => { const [h, q, l] = hsl(v); return color(q > 0.2 && h > 190 && h < 240 ? 275 : 215, 0.38, clamp(l * 0.86, 0.2, 0.74)); };      // a dull slate blue; dull violet on a plant that is blue already
  const blend = (a, b, k) => (255 << 24 | Math.round(mix(a >> 16 & 255, b >> 16 & 255, k)) << 16 | Math.round(mix(a >> 8 & 255, b >> 8 & 255, k)) << 8 | Math.round(mix(a & 255, b & 255, k))) >>> 0;
  const D4 = LR.SCREENS.dither, dith = (x, y, k) => D4.t[Math.round(clamp(k) * LEVELS) * 16 + (y & 3) * 4 + (x & 3)] === 1;

  const strength = C => C.p.life ? Math.round(C.p.life.life.s * 50) / 50 : 1;
  const isDark = (S, v) => S.dark.has(v) || !S.light.has(v) && 0.3 * (v & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v >> 16 & 255) < 128;      // which of the two inks a stem's pixel has, also after something changed its colour
  // what depends on how far the plant has grown: which leaves are oldest, how tall it is, where marks sit, how far it can bend
  function replan(C, S) {
    const { p } = C, { segs } = p, young = C.t < 1, here = young ? [...C.early, ...C.list].filter(l => l.birth < C.t && !(l.gone < C.t)) : C.list, was = p.droop; S.t0 = C.t; S.fits = {}; for (const l of [...C.list, ...(young ? C.early : [])]) l.age = 0;
    const born = [...here].sort((a, b) => a.birth - b.birth || b.y - a.y); born.forEach((l, i) => { l.age = 1 - i / Math.max(1, born.length - 1); });      // age: 1 the oldest leaf
    p.droop = null; const ps = pose(p, C.t, false); p.droop = was; S.top = Math.min(GROUND - 4, ...Array.from(ps.ey).filter((_, i) => !segs[i].stub && ps.g[i] > 0), ...here.map(l => young ? LeafPlan.spot(p, ps, l)[1] - l.L * 0.4 : l.y + Math.min(0, Math.sin(l.a) * l.L))); S.anchors = anchors(C, S, ps); S.spores = spores(C, S, ps);
  }
  function attach(C) {
    const lg = C.p.lg.c, inks = (D, L) => ({ D, L, bright: bright(L), hot: scorched(D), coldD: chilled(D), coldL: chilled(L) });
    const { p } = C, S = { on: Object.fromEntries(KEYS.map(k => [k, 0])), now: { dark: 0, dry: 0, cold: 0, dryair: 0 }, soil: { dry: 0, wet: 0, poor: 0, rich: 0 }, C, seed: h32(p.seed + ':signs') % 1e6, last: 0, wk: p.segs.map(s => s.wk || 1), layer: null, fits: {} }, { segs } = p;
    S.kinds = C.list.length < 4 ? ['fleshy', 'woody', 'herbaceous'] : ['fleshy']; S.fleshy = segs.some(s => S.kinds.includes(s.kind) && !s.stub);      // whose stems carry marks: fleshy ones, and any on a plant with hardly any leaves
    S.inks = s => {      // a weak plant loses its colour, and its marks with it
      const dull = v => s < 1 ? Life.dull(v, s) : v, all = q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, dull(v)])); S.inkAt = s; S.leafInk = all(inks(ink(lg.dark), ink(lg.light))); S.stemInk = {}; S.dark = new Set(); S.light = new Set();
      for (const k of new Set(segs.map(s => s.kind))) { const q = C.p.look[k].c; S.stemInk[k] = all(inks(ink(q.dark), ink(q.light))); S.dark.add(S.stemInk[k].D); S.light.add(S.stemInk[k].L); } };
    S.inks(strength(C)); replan(C, S);
    S.api = { begin: () => begin(C, S), turn: l => turn(C, S, l), leaf: (l, m, map, D, L) => leaf(C, S, l, m, map, D, L), onLeaf: (px, l, m, map) => onLeaf(C, S, px, l, m, map), stems: (px, draw) => stems(C, S, px, draw), over: (px, g) => over(C, S, px, g), roots: () => roots(C, S), S }; C.signs = S.api; C.hang = PlantView.hangs(C); return C;
  }
  // the game: how strong each sign is on this plant (Case.trouble). at once: without moving there
  function follow(C, levels, atOnce) {
    const { S } = C.signs, k = clamp((C.p.life ? C.p.life.life.s : 1) / 0.15); let same = true; for (const q of KEYS) { const v = ((levels && levels[q]) || 0) * k, to = v < 0.03 ? 0 : v; if (S.on[q] !== to) { S.on[q] = to; same = false; } }      // a dead plant shows only that it is dead
    if (atOnce) { for (const M of [S.now, S.soil]) for (const q in M) M[q] = S.on[q]; } if (!same) PlantView.wake(C);
  }
  function set(C, on) { Object.assign(C.signs.S.on, on); PlantView.wake(C); }

  // ---- places on thick, fleshy stems, where marks can sit that other plants carry on their leaves
  function anchors(C, S, ps) {
    if (!S.fleshy) return []; const { segs } = C.p, out = [], from = GROUND - 4; let n = 0;
    segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0) || !S.kinds.includes(s.kind)) return; const w = s.shape ? 2 * blobHalf(s, 0.5, 1, ps.w[i]) : ps.w[i], many = s.len * Math.min(1, ps.g[i]) * w / 90 + hash(i, 11, S.seed); for (let q = 0; q < Math.floor(many); q++) out.push({ seg: i, v: hash(i, q * 3, S.seed), f: 1.5 * (hash(i, q * 3 + 1, S.seed) - 0.5), w, id: n++, at: hash(i, q * 3 + 2, S.seed) }); });
    const y = a => ps.ay[a.seg] + (ps.ey[a.seg] - ps.ay[a.seg]) * a.v, ys = out.map(y), hi = Math.min(...ys); for (const [i, a] of out.entries()) a.up = clamp((from - ys[i]) / Math.max(1, from - hi)); return out.filter((a, i) => ys[i] < from);
  }
  // where mould takes hold: some places along any stem, a few at least
  function spores(C, S, ps) {
    const { segs } = C.p, all = [], many = 3 + Math.floor(hash(1, 95, S.seed) * 3), old = (S.spores || []).filter(a => !a.l && ps.g[a.seg] > 0); segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0) || (ps.ay[i] + ps.ey[i]) / 2 > GROUND - 5) return; const w = s.shape ? 2 * blobHalf(s, 0.5, 1, ps.w[i]) : ps.w[i]; for (let q = 0, n = Math.max(1, Math.round(s.len * w / 260)); q < n; q++) all.push({ seg: i, v: hash(i, q * 2 + 60, S.seed), f: 1.7 * (hash(i, q * 2 + 61, S.seed) - 0.5), w, len: s.len, id: all.length, at: hash(i, q + 90, S.seed) }); });
    all.sort((a, b) => a.at / Math.sqrt(a.len * a.w + 1) - b.at / Math.sqrt(b.len * b.w + 1)); const out = old.map(a => ({ ...a, x: mix(ps.ax[a.seg], ps.ex[a.seg], a.v), y: mix(ps.ay[a.seg], ps.ey[a.seg], a.v) })); for (const a of all) { if (out.length >= many) break; if (old.some(b => b.seg === a.seg && b.v === a.v)) continue; const x = mix(ps.ax[a.seg], ps.ex[a.seg], a.v), y = mix(ps.ay[a.seg], ps.ey[a.seg], a.v); if (out.every(b => Math.hypot(b.x - x, b.y - y) > 9 + a.w * 0.9)) out.push({ ...a, x, y }); }      // where mould sits already it stays
    if (!out.length) C.list.filter(l => l.birth < C.t).slice(-3).forEach((l, i) => out.push({ l, seg: l.seg, w: 9, id: i }));      // no stem to see: at the foot of its front leaves
    return out;
  }
  const spot = (C, a) => { const [x, y] = LeafPlan.spot(C.p, C.ps, { seg: a.seg, t: a.v, f: a.f }); return [x * C.PX, y * C.PX]; };

  // ---- postures. For each one, how far every stem piece and leaf goes at full strength: worked out once, and less where the case has no room
  const inside = (x, y) => x > 2 && x < CW - 2 && y > CEIL && y < GROUND - 1;
  function bends(C, S, key) {
    const { p } = C, { segs } = p, n = segs.length, rest = pose({ ...p, segs, P: p.P, droop: null, life: null, maxW: p.maxW, wTip: p.wTip, care: null, beat: p.beat }, C.t, false), of = new Map(), nth = new Int32Array(n); segs.forEach((s, i) => { if (s.stub) return; nth[i] = of.get(s.axis) || 0; of.set(s.axis, nth[i] + 1); });
    const goal = { dark: CORNER, dry: DOWN, cold: UP }[key]; let best = null; if (goal === undefined) return { droop: null, ps: rest };
    for (const f of [1, 0.7, 0.45, 0.25, 0.12]) {
      const d = new Float32Array(n), abs = new Float32Array(n); segs.forEach((s, i) => {
        const pa = s.parent < 0 ? UP : abs[s.parent], a = pa + s.rel; let k = 0;
        if (!s.stub && !s.pinned && !s.anchored && !p.stilt) { const many = of.get(s.axis), u = many > 1 ? (nth[i] + 1) / many : 1, w = rest.w[i], soft = s.kind === 'woody' ? 0.5 / (1 + w * w * 0.2) : s.kind === 'fleshy' ? 1 : 1 / (1 + w * 0.06);
          if (key === 'dark') k = (s.shape ? 0.22 : ease((u - 0.25) / 0.75) * 1.7 / Math.max(1, many * 0.5)) * soft; else if (key === 'dry') k = s.kind === 'herbaceous' ? ease((u - 0.3) / 0.7) * 0.9 / Math.max(1, many * 0.5) : 0; else k = s.order > 0 && s.kind !== 'woody' ? 0.5 / many : 0; }
        d[i] = clamp(k, 0, 0.6) * f * wrap(goal - a); abs[i] = a + d[i]; });
      const was = p.droop; p.droop = d; const ps = pose(p, C.t, false); p.droop = was; let ok = true; for (let i = 0; i < n && ok; i++) if (!segs[i].stub && !inside(ps.ex[i], ps.ey[i]) && inside(rest.ex[i], rest.ey[i])) ok = false; if (ok) { best = { droop: d, ps }; break; }
    }
    return best || { droop: null, ps: rest };
  }
  function fit(C, S, key) {
    if (S.fits[key]) return S.fits[key]; const F = S.fits[key] = bends(C, S, key), { PX, W, SOIL } = C; F.leaf = new Map(); if (key === 'dryair') return F;
    for (const l of C.t < 1 ? [...C.early, ...C.list] : C.list) {
      const [x0, y0] = LeafPlan.spot(C.p, F.ps, l), a0 = F.ps.abs[l.seg] + l.rel, out = l.map.stalk > 2 ? l.map.stalk : 0; let turn = 0, blade = 0;
      if (key === 'dark') { const d = wrap(CORNER - a0); turn = clamp(d * 0.55, -1.35, 1.35); blade = clamp(d - turn, -1, 1); }
      else if (key === 'dry') { let d = wrap(DOWN - a0); if (Math.abs(d) > 2.7) d = (l.i % 2 ? 1 : -1) * Math.abs(d); turn = d * 0.4; blade = clamp(d - turn, -1.5, 1.5); }
      else { const d = -wrap(l.rel); turn = clamp(d * 0.82, -1.9, 1.9); blade = clamp(d * 0.3, -0.5, 0.5); }
      const far = k => { let x = x0 * PX, y = y0 * PX, a = a0 + turn * k, q = 0; const B = l.map.reach - out; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = stalk ? out / 4 : B / 8; a += stalk ? (out ? l.mv.restS : 0) / 4 : (l.mv.restB + (out ? 0 : l.mv.restS) + blade * k) / 8; x += Math.cos(a) * d; y += Math.sin(a) * d; q = Math.max(q, y - SOIL + 3, -x, x - W, -y); } return q; };
      const base = Math.max(0, far(0)); let k = 1; while (k > 0.05 && far(k) > base + 2) k -= 0.12; k = Math.max(0, k); F.leaf.set(l, { turn: turn * k, blade: blade * k });
    }
    return F;
  }
  // Each posture moves toward its own strength. Where they pull at the same thing, light comes first, then cold, then thirst: share() is what each one gets of a stem or a leaf's turn
  const share = N => { const dark = N.dark, cold = N.cold * (1 - dark); return { dark, cold, dry: N.dry * (1 - dark) * (1 - N.cold) }; }, BENDS = ['dark', 'cold', 'dry'];
  function begin(C, S) {
    const T = performance.now(), dt = clamp((T - S.last) / 1000, 0, 0.05), N = S.now; S.last = T; S.moving = false; S.step = S.still ? 1 : 1 - Math.exp(-dt * 4);
    if (C.t !== S.t0 && (Math.abs(C.t - S.t0) > 0.008 || C.t === 1)) replan(C, S); if (strength(C) !== S.inkAt) S.inks(strength(C));
    for (const M of [N, S.soil]) for (const k in M) { const goal = S.on[k]; M[k] += (goal - M[k]) * (S.still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(M[k] - goal) < 0.004) M[k] = goal; if (M[k] !== goal) S.moving = true; }      // roots follow their soil the same way
    const { p } = C, { segs } = p, q = S.share = share(N), F = BENDS.filter(k => q[k] > 0).map(k => [settled(S, k, fit(C, S, k).droop), q[k]]).filter(f => f[0]), was = S.bent; S.bent = F.length > 0;
    if (S.bent) { S.droop ??= new Float32Array(segs.length); S.droop.fill(0); for (const [d, k] of F) for (let i = 0; i < segs.length; i++) S.droop[i] += d[i] * k; p.droop = S.droop; } else if (was) p.droop = C.load || null;
    const thin = N.dry; if (thin || S.thin) { S.thin = thin; segs.forEach((s, i) => { if (s.kind === 'fleshy') s.wk = S.wk[i] * (1 - 0.26 * thin * (s.shape ? 1 : clamp((GROUND - C.ps.ey[i]) / 16))); }); }
    if (S.bent || thin || S.was) C.ps = pose(p, C.t, true); S.was = S.bent || !!thin;
  }
  // a growing plant finds more or less room to bend: it moves there, it doesn't jump
  const near = (S, a, b) => { const v = a + (b - a) * S.step; if (Math.abs(v - b) < 0.004) return b; S.moving = true; return v; };
  function settled(S, key, to) { S.bows ??= {}; const a = S.bows[key]; if (!a) return to && (S.bows[key] = to.slice()); for (let i = 0; i < a.length; i++) a[i] = near(S, a[i], to ? to[i] : 0); return a; }
  const restless = C => { const S = C.signs && C.signs.S; return !!S && (S.moving); };
  function turn(C, S, l) {      // how far this leaf turns at its foot, and how far its blade bends
    const N = S.now, q = S.share, on = BENDS.filter(k => N[k] > 0); l.bend = 0; if (!on.length) return; const f = k => { const to = fit(C, S, k).leaf.get(l); if (!to) return to; const a = (l.fits ??= {})[k]; if (!a) return l.fits[k] = { ...to }; a.turn = near(S, a.turn, to.turn); a.blade = near(S, a.blade, to.blade); return a; };
    if (on.length === 1) { const a = f(on[0]); if (a) { l.A += a.turn * N[on[0]]; l.bend = a.blade * N[on[0]]; } return; }
    // several at once: the foot follows light and cold, and a thirsty blade hangs down from wherever that leaves it
    let foot = 0, blade = 0; for (const k of on) { const a = f(k); if (!a) return; foot += a.turn * q[k]; if (k !== 'dry') blade += a.blade * q[k]; } if (N.dry) { let d = wrap(DOWN - l.A - foot); if (Math.abs(d) > 2.7) d = (l.i % 2 ? 1 : -1) * Math.abs(d); blade = mix(blade, clamp(d, -1.5, 1.5), N.dry); }
    const { PX, W, SOIL } = C, out = l.map.stalk > 2 ? l.map.stalk : 0, B = l.map.reach - out, z = Math.max(0.04, l.k), far = k => { let x = l.X, y = l.Y, a = l.A + foot * k, v = 0; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = (stalk ? out / 4 : B / 8) * z; a += stalk ? (out ? l.mv.restS : 0) / 4 : (l.mv.restB + (out ? 0 : l.mv.restS) + blade * k) / 8; x += Math.cos(a) * d; y += Math.sin(a) * d; v = Math.max(v, y - SOIL + 3, -x, x - W, -y); } return v; };
    const base = Math.max(0, far(0)) + 2; let k = 1; if (far(1) > base) { let lo = 0; for (let i = 0; i < 7; i++) { const m = (lo + k) / 2; if (far(m) > base) k = m; else lo = m; } k = lo; } l.A += foot * k; l.bend = blade * k;
  }

  // ---- one leaf: its posture and its two inks. m: the pose it is drawn with
  const OUT = { map: null, D: 0, L: 0 };
  function leaf(C, S, l, m, map, D, L) {
    const N = S.now, b = l.bend || 0; OUT.map = map; OUT.D = D; OUT.L = L;
    if (N.dark || N.dry || N.cold || N.dryair) {
      m.blade += b; if (N.cold && l.map.stalk < 3) m.narrow *= 1 - 0.3 * N.cold;      // a long thin stalk would break up
      if (N.dryair) { const g = l.v.g, one = g.str === 'single' && g.b.kind !== 'radial', q = Math.round(N.dryair * 14) / 14; if (!l.roll || l.roll.q !== q || l.roll.of !== map) l.roll = { q, of: map, map: rolled(map, one && !g.flesh ? 'scroll' : 'book', q, l) }; OUT.map = l.roll.map; }
      l.now = { map: OUT.map === map ? null : OUT.map, scale: Math.max(0.04, l.k), stalk: 0, blade: b };
    }
    const f = faded(S, l); if (f) { OUT.D = blend(D, c.pale, 0.42 * f); OUT.L = blend(L, c.pale, 0.85 * f); }
    const w = soaked(C, S, l); if (w) { OUT.D = blend(OUT.D, c.wet, 0.7 * w); OUT.L = blend(OUT.L, c.wet, 0.38 * w); } return OUT;
  }
  function rolled(map, way, q, l) {      // folded like a young leaf; without the bare line the rib would leave where the map is empty past the tip
    const f = LeafGrow.fold(map, way, 1 - 0.95 * q, Math.cos(l.a) >= 0 ? -1 : 1, null); if (f === map) return map; const { m, w, h } = map; let end = 0; for (let o = 0; o < m.length; o++) if (m[o] && o % w > end) end = o % w;
    for (let j = 0; j < f.h; j++) f.m.fill(0, j * f.w + Math.min(f.w, end + 1), (j + 1) * f.w); return f;
  }
  const faded = (S, l) => S.on.poor && l.age !== undefined ? ease((S.on.poor * 0.8 + 0.05 - (1 - l.age)) / 0.25) * Math.min(1, S.on.poor * 2.5) : 0;
  const rise = (C, S) => S.on.wet * Math.max(12, (GROUND - S.top) * 0.5) * C.PX;      // how high the soaked stain stands
  const soaked = (C, S, l) => S.on.wet ? ease((Math.max(l.Y, l.Y + Math.sin(l.A) * l.map.reach * l.k * 0.6) - (C.SOIL - rise(C, S))) / (10 * C.PX) + 0.3) : 0;

  // ---- marks on a leaf: a second map over the leaf's own, with inks of its own, so they turn and bend with it
  const shot = q => Math.ceil(q * 16) / 16;
  function mask(l, map, kind, q, make) { l.marks ??= {}; const o = l.marks[kind]; if (o && o.of === map && o.q === q) return o.map; const m = make(new Uint8Array(map.w * map.h)); l.marks[kind] = { of: map, q, map: m && { ...map, m, wide: null, sides: null, near: null, polar: null } }; return l.marks[kind].map; }
  // how far every place is from the leaf's edge, in pixels
  function edge(map) {
    if (map.rim) return map.rim; const { m, w, h } = map, d = new Float32Array(w * h), A = 1 / SS, G = Math.SQRT2 / SS; for (let o = 0; o < d.length; o++) d[o] = m[o] ? 1e6 : 0;
    const at = (o, i, j, a, b, q) => { const x = i + a, y = j + b, v = x < 0 || y < 0 || x >= w || y >= h ? q : d[y * w + x] + q; if (v < d[o]) d[o] = v; };
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) if (m[o]) { at(o, i, j, -1, 0, A); at(o, i, j, 0, -1, A); at(o, i, j, -1, -1, G); at(o, i, j, 1, -1, G); } for (let j = h - 1, o = w * h - 1; j >= 0; j--) for (let i = w - 1; i >= 0; i--, o--) if (m[o]) { at(o, i, j, 1, 0, A); at(o, i, j, 0, 1, A); at(o, i, j, 1, 1, G); at(o, i, j, -1, 1, G); } return (map.rim = d);
  }
  function thinLeaf({ m }) { let all = 0, inner = 0; for (let o = 0; o < m.length; o++) if (m[o]) { all++; if (m[o] < RIM) inner++; } return inner < all * 0.4; }      // hardly wider than its own outline
  function bleached(S, l, map, q, Z) {      // irregular patches that run together; the leaf keeps its outline
    return mask(l, map, 'bright', q, out => { const { m, w, h } = map, s = S.seed + l.i * 7, z = clamp(map.reach / 9, 3.5 * Z, 8 * Z) * SS, lim = mix(0.86, 0.5, q), slim = thinLeaf(map); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || m[o] >= RIM && !slim || i < (map.back + map.stalk) * SS + 2) continue; const v = noise(i / z + 9, j / z + 9, s) * 0.8 + noise(i / z * 2.3 + 40, j / z * 2.3, s) * 0.2; if (v > lim) out[o] = v > lim + 0.05 ? 1 : 1 + LEVELS; } return out; });
  }
  function burnt(S, l, map, q, Z) {      // eats in from the edge, further at the tip
    return mask(l, map, 'hot', q, out => { const { m, w, h } = map, d = edge(map), s = S.seed + l.i * 11, from = (map.back + map.stalk) * SS, len = Math.max(1, w - from), z = 5 * Z * SS, wide = map.H / 2; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || i < from + 1) continue; const u = (i - from) / len, deep = q * Math.min(wide * 0.42, 1.2 * Z + map.reach * 0.05) * (0.1 + 1.5 * noise(i / z + 5, j / z + 5, s)) * (0.45 + 0.75 * u) + q * map.reach * 0.16 * Math.max(0, (u - 0.8) / 0.2) * noise(j / z + 3, 7.5, s) * 1.4; if (d[o] <= deep) out[o] = 1 + LEVELS; else if (d[o] <= deep + 1.6 * Math.sqrt(Z)) out[o] = 1 + (LEVELS >> 1); } return out; });
  }
  function numb(S, l, map, q, Z, wide) {      // cold creeps in from the tip and the edges: the leaf's own pattern, for other inks
    return mask(l, map, wide ? 'cold2' : 'cold1', q, out => { const { m, w, h } = map, d = edge(map), s = S.seed + l.i * 5, from = (map.back + map.stalk) * SS, len = Math.max(1, w - from), z = 7 * Z * SS, half = Math.max(1, map.H / 4), lim = mix(1.15, 0.5, q) - (wide ? 0.12 : 0); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o]) continue; const u = (i - from) / len, v = u * 0.8 + 0.35 * (1 - Math.min(1, d[o] / half)); if (v + 0.126 <= lim) continue; if (v - 0.126 > lim || v + 0.25 * (noise(i / z + 3, j / z + 3, s) - 0.5) > lim) out[o] = m[o] >= RIM ? 1 + LEVELS : m[o]; } return out; });
  }
  function ribs(C, l, map) {      // the leaf's own veins; a leaf without any gets plain ones
    return mask(l, map, 'poor', 1, out => {
      const { g, size, leaf } = l.map.src, own = !['none', 'midrib'].includes(g.v.lay) && g.v.style !== 'soft', geo = LeafShape.build({ ...g, v: own ? g.v : { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.flesh || g.b.out === 'needle' ? 'midrib' : 'feather', style: 'fine' } }, size, leaf); if (!geo.vd || geo.w !== map.w || geo.h !== map.h) return null;
      for (let o = 0; o < out.length; o++) if (map.m[o] && geo.id[o] && geo.vd[o] <= 0.15) out[o] = 1 + LEVELS; return out; });
  }
  function onLeaf(C, S, px, l, m, map) {
    const { on } = S, Z = C.PX / 3, dry = (v, dark) => l.dry > 0 ? Life.dry(v, l.dry, dark) : v, put = (q, D, L, coat = 0) => { if (q) LR.drawBent(px, C.W, C.H, q, l.X, l.Y, l.A + m.turn, m, dry(D, true), dry(L, false), false, Math.max(0.04, l.k), coat); }, own = hash(l.i, 21, S.seed);
    if (l.age === undefined) return; const f = faded(S, l), w = soaked(C, S, l), worn = (v, a, b) => blend(blend(v, c.pale, a * f), c.wet, b * w);      // what hunger and water did to a colour
    if (S.now.cold) { const q = shot(S.now.cold), K = S.leafInk, cD = worn(K.coldD, 0.42, 0.7), cL = worn(K.coldL, 0.7, 0.38), coat = Math.max(-0.75, Math.min(0.75, l.coat + m.tint)); if (q) { put(numb(S, l, map, q, Z, true), blend(worn(K.D, 0.42, 0.7), cD, 0.5), blend(worn(K.L, 0.85, 0.38), cL, 0.5), coat); put(numb(S, l, map, q, Z, false), cD, cL, coat); } }
    if (f > 0.25 && l.k > 0.5) { const D = S.leafInk.D; put(ribs(C, l, map), blend(D, c.pale, 0.12), D); }
    if (on.bright) { const high = 1 - (l.down ?? 0), q = shot(clamp(on.bright * 1.15 - (1 - high) * 1.35 + (own - 0.5) * 0.3 + 0.1) * Math.min(1, on.bright * 3)); if (q) put(bleached(S, l, map, q, Z), blend(S.leafInk.L, S.leafInk.D, 0.35), S.leafInk.bright); }
    if (on.hot) { const q = shot(clamp(on.hot * (0.7 + 0.45 * own) * (1 - 0.35 * on.bright))); if (q) put(burnt(S, l, map, q, Z), S.leafInk.hot, S.leafInk.L); }
  }

  // ---- marks on the stems. They are drawn on a sheet of their own first, so a mark never leaves the stem
  function stems(C, S, px, draw) {
    const { on, now } = S, wrinkle = now.dry, crack = now.dryair, cold = now.cold; if (!(on.wet || on.damp || crack || cold || S.fleshy && (on.bright || on.hot || on.poor || wrinkle))) return draw(px);
    const { W, H, PX, SOIL } = C, Z = PX / 3, Q = S.layer ??= new Uint32Array(W * H); Q.fill(0); draw(Q);
    if (cold) chill(C, S, Q, cold); if (crack) for (const [i, q] of C.p.segs.entries()) if (!q.stub && q.kind === 'woody') bark(C, S, Q, i, crack);
    if (S.fleshy) {
      if (on.poor) { const top = SOIL - on.poor * (GROUND - S.top) * PX * 0.72; for (let y = Math.max(0, Math.floor(top - 20 * Z)); y < H; y++) for (let x = 0, o = y * W; x < W; x++, o++) if (Q[o] && dith(x, y, (y - top) / (34 * Z) + 0.5 + (noise(x / 14 / Z, 3.5, S.seed) - 0.5))) Q[o] = blend(Q[o], c.pale, isDark(S, Q[o]) ? 0.45 : 0.85); }
      if (wrinkle) for (const [i, s] of C.p.segs.entries()) if (!s.stub && s.kind === 'fleshy') folds(C, S, Q, i, wrinkle);
      if (crack) for (const a of S.anchors) if (a.at < 0.25 + 0.7 * crack && (C.p.segs[a.seg].kind !== 'woody' || a.w < 2.2)) split(C, S, Q, a, crack);
      if (on.bright) { outline(S, Q); for (const a of S.anchors) { const k = clamp(on.bright * 1.5 - (1 - a.up) * 1.6 - a.at * (S.anchors.length < 8 ? 0.3 : 0.75)); if (k > 0.02) blot(C, S, Q, a, a.w * PX * mix(0.1, S.anchors.length < 8 ? 0.19 : 0.25, k), 1.5); } }
      if (on.hot) scorch(C, S, Q, on.hot);
    }
    if (on.wet) { const top = SOIL - rise(C, S); for (let y = Math.max(0, Math.floor(top - 12 * Z)); y < H; y++) for (let x = 0, o = y * W; x < W; x++, o++) { if (!Q[o]) continue; const e = y - top + (noise(x / 7 / Z, 5.5, S.seed) - 0.5) * 18 * Z; if (e < 0) continue; if (e < 2 * Z) Q[o] = c.tide; else Q[o] = blend(Q[o], c.wet, isDark(S, Q[o]) ? 0.72 : 0.42); } }
    if (on.damp) { const D = S.far ??= new Float32Array(W * H); for (let o = 0; o < D.length; o++) D[o] = Q[o] ? 0 : 99; }      // where the stems are, for the mould
    for (let o = 0; o < Q.length; o++) if (Q[o]) px[o] = Q[o];
  }
  const outline = (S, Q) => { const old = S.copy ??= new Uint8Array(Q.length); for (let o = 0; o < old.length; o++) old[o] = Q[o] ? 1 : 0; return old; };      // where the stems are, before marks
  function blot(C, S, Q, a, r, long = 1) {      // a patch with a wavering outline, lengthwise on its stem
    const [x0, y0] = spot(C, a), A = C.ps.abs[a.seg], ca = Math.cos(A), sa = Math.sin(A), R = r * long * 1.4, { W, H } = C, old = S.copy, K = S.stemInk[C.p.segs[a.seg].kind], fill = K.bright, rim = blend(K.L, K.bright, 0.5); for (let y = Math.max(0, Math.floor(y0 - R)); y <= Math.min(H - 1, y0 + R); y++) for (let x = Math.max(0, Math.floor(x0 - R)); x <= Math.min(W - 1, x0 + R); x++) { const o = y * W + x; if (!old[o] || !old[o - 2] || !old[o + 2] || !old[o - 2 * W] || !old[o + 2 * W]) continue; const u = ((x - x0) * ca + (y - y0) * sa) / long, v = -(x - x0) * sa + (y - y0) * ca, d = Math.hypot(u, v) - r * (0.55 + 0.9 * noise(u / r * 1.7 + 20, v / r * 1.7 + 20, S.seed + a.id)); if (d < -2.5) Q[o] = fill; else if (d < 2 && Q[o] !== fill) Q[o] = dith(x, y, (2 - d) / 4.5) ? fill : d < 0 ? rim : Q[o]; }
  }
  // burnt: from the tips down, and in from both sides of the upper parts
  function scorch(C, S, Q, k) {
    const { W, H, PX } = C, Z = PX / 3, { segs } = C.p, deep = k * 7 * Z * (1 - 0.35 * S.on.bright), hot = S.stemInk[S.kinds.find(q => S.stemInk[q])].hot;
    const old = outline(S, Q), free = (x, y) => x < 0 || y < 0 || x >= W || y >= H || !old[y * W + x], end = Math.min(H, C.SOIL - 10 * PX);
    for (let y = 0; y < end; y++) for (let x = 0; x < W; x++) { if (free(x, y)) continue; const n = deep * 1.7 * Math.max(0, noise(x / 9 / Z, y / 13 / Z, S.seed) - 0.12) * mix(0.35, 1.1, 1 - (y - S.top * PX) / (end - S.top * PX)), up = n * 1.7; let d = 99; for (let i = 1; i <= up + 5; i++) { if (i <= n + 5 && (free(x - i, y) || free(x + i, y))) { d = i / Math.max(0.01, n); break; } if (free(x, y - i)) { d = i / Math.max(0.01, up); break; } } if (n > 0.8 && d <= 1) Q[y * W + x] = hot; else if (n > 0.8 && d <= 1 + 4 / n && dith(x, y, 0.75 - (d - 1) * n / 5)) Q[y * W + x] = hot; }
  }
  function line(C, Q, pts, D, L) {      // a 1 px dark line with a light one beside it, so it shows on any stem
    const { W, H } = C, dot = (x, y, v) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < W && y < H && Q[y * W + x]) Q[y * W + x] = v; }; for (const [dx, v] of [[1, L], [0, D]]) for (let i = 1; i < pts.length; i++) { const [a, b] = pts[i - 1], [x, y] = pts[i], n = Math.ceil(Math.max(Math.abs(x - a), Math.abs(y - b), 1)); for (let q = 0; q <= n; q++) dot(a + (x - a) * q / n + dx, b + (y - b) * q / n + dx, v); }
  }
  function split(C, S, Q, a, k) {      // a jagged crack along the stem, with one side branch
    const [x0, y0] = spot(C, a), A = C.ps.abs[a.seg], len = k * a.w * C.PX * mix(0.45, 0.95, hash(a.id, 1, S.seed)), n = 7, R = (q, z) => hash(a.id * 31 + q, z, S.seed) - 0.5, K = S.stemInk[C.p.segs[a.seg].kind], pts = []; for (let i = 0; i <= n; i++) { const u = (i / n - 0.5) * len, v = R(i, 2) * len * 0.26; pts.push([x0 + Math.cos(A) * u - Math.sin(A) * v, y0 + Math.sin(A) * u + Math.cos(A) * v]); } line(C, Q, pts, K.D, K.L);
    const j = 2 + Math.floor((R(1, 9) + 0.5) * 3), [bx, by] = pts[j], B = A + (R(2, 9) < 0 ? 0.9 : -0.9), l2 = len * 0.32; line(C, Q, [[bx, by], [bx + Math.cos(B) * l2 * 0.5, by + Math.sin(B) * l2 * 0.5], [bx + Math.cos(B + 0.4) * l2, by + Math.sin(B + 0.4) * l2]], K.D, K.L);
  }
  function folds(C, S, Q, i, k) {      // a body that lost its water: short creases reaching in from both sides
    const s = C.p.segs[i], { PX } = C, w = s.shape ? 2 * blobHalf(s, 0.5, 1, C.ps.w[i]) : C.ps.w[i], step = clamp(w * 0.3, 3, 7), n = Math.floor(s.len / step + hash(i, 40, S.seed)); if (w < 3) return;
    for (let q = 0; q < n; q++) for (const f of [-1, 1]) { const r = z => hash(i * 50 + q, z + (f > 0 ? 10 : 0), S.seed), v = (q + 0.2 + 0.6 * r(1)) / n, far = k * mix(0.35, 0.95, r(2)); if (r(3) > 0.35 + 0.6 * k) continue; const pts = []; for (let z = 0; z <= 5; z++) { const t = z / 5, [x, y] = spot(C, { seg: i, v: clamp(v), f: f * (1 - t * far) * 1.05 }), sag = Math.sin(t * PI * 0.5) * w * 0.12 * PX * k; pts.push([x - Math.cos(C.ps.abs[i]) * sag, y - Math.sin(C.ps.abs[i]) * sag]); } line(C, Q, pts, blend(S.stemInk.fleshy.D, S.stemInk.fleshy.hot, 0.35), S.stemInk.fleshy.L); }
  }

  // wood in dry air splits: open slits along the grain, widest in the middle, with a bright lip on one side
  function bark(C, S, Q, i, k) {
    const s = C.p.segs[i], w = C.ps.w[i], K = S.stemInk.woody, slit = blend(K.D, K.hot, 0.4), { PX, W, H } = C; if (s.shape || w < 2.2) return; const many = s.len * w / 75 + hash(i, 70, S.seed) * 0.9;
    for (let q = 0; q < Math.floor(many); q++) { const r = z => hash(i * 40 + q, z + 71, S.seed); if (r(0) > 0.2 + 0.8 * k) continue; const [x0, y0] = spot(C, { seg: i, v: r(1), f: 1.3 * (r(2) - 0.5) }), A = C.ps.abs[i], ca = Math.cos(A), sa = Math.sin(A), len = k * PX * clamp(w * mix(0.7, 1.5, r(3)), 3, 13), fat = Math.max(0.7, k * PX * clamp(w * 0.07, 0.25, 0.9));
      for (let u = -len / 2; u <= len / 2; u += 0.5) { const t = 2 * u / len, open = fat * (1 - t * t), sway = Math.sin(u / 5 + r(4) * 6) * 1.2; for (let v = -open; v <= open + 1.4; v += 0.5) { const X = Math.round(x0 + ca * u - sa * (v + sway)), Y = Math.round(y0 + sa * u + ca * (v + sway)), o = Y * W + X; if (X >= 0 && Y >= 0 && X < W && Y < H && Q[o]) Q[o] = v > open ? K.L : slit; } } }
  }
  // cold ends: the tips of soft stems take on the cold colour, their pattern stays
  function chill(C, S, Q, k) {
    const { W, H, PX } = C, { segs } = C.p, tip = new Map(), long = new Map(), Z = PX / 3; segs.forEach((s, i) => { if (s.stub || s.kind === 'woody' && !S.kinds.includes('woody')) return; tip.set(s.axis, i); long.set(s.axis, (long.get(s.axis) || 0) + s.len); }); const done = S.cold ??= new Uint8Array(W * H); done.fill(0);
    for (const [axis, i] of tip) { const K = S.stemInk[segs[i].kind], wide = segs[i].shape ? 2 * blobHalf(segs[i], 0.5, 1, C.ps.w[i]) : C.ps.w[i], x0 = C.ps.ex[i] * PX, y0 = C.ps.ey[i] * PX, R = k * PX * Math.max(wide * 0.8, long.get(axis) * 0.32), lim = R + 9 * Z; if (y0 > C.SOIL - 3 * PX) continue;
      for (let y = Math.max(0, Math.floor(y0 - lim)); y <= Math.min(H - 1, C.SOIL, y0 + lim); y++) for (let x = Math.max(0, Math.floor(x0 - lim)); x <= Math.min(W - 1, x0 + lim); x++) { const o = y * W + x; if (!Q[o] || done[o]) continue; const d = Math.hypot(x - x0, y - y0) + (noise(x / 11 / Z, y / 11 / Z, S.seed) - 0.5) * 12 * Z; if (d < R + 6 * Z && dith(x, y, (R + 6 * Z - d) / (16 * Z))) { Q[o] = isDark(S, Q[o]) ? K.coldD : K.coldL; done[o] = 1; } } }
  }

  // ---- roots only tell about the soil: water and food. Drawn by RootRender; here only how bad it is, and the colours of rot and burn, from the roots' own
  function roots(C, S) {
    const on = S.soil, q = k => Math.ceil(on[k] * 100) / 100; if (!(on.dry || on.wet || on.poor || on.rich)) return null; const r = C.p.roots.c;
    if (!S.rootInk) { const tone = (v, l, q) => { const [h, s] = hsl(ink(v)); return color(h, Math.min(q, s), l); }; S.rootInk = [[tone(r.light, 0.44, 0.14), tone(r.dark, 0.2, 0.18)], [tone(r.light, 0.24, 0.5), tone(r.dark, 0.09, 0.5)]]; }
    return { dry: q('dry'), wet: q('wet'), poor: q('poor'), rich: q('rich'), young: 1 - C.t, seed: S.seed, inks: S.rootInk, key: [q('dry'), q('wet'), q('poor'), q('rich')].join() };
  }
  const SALT = 0.6;      // one step too rich stays below this (Case.trouble: 0.55), two steps go to 1
  function saltTips(C, S, px, k) {      // salt gathers around the burnt tips, one after another
    const tips = C.rootMem && C.rootMem.layer && C.rootMem.layer.tips; if (!tips) return; const { W, H, PX, SOIL } = C, put = (x, y, v) => { if (x >= 0 && x < W && y > SOIL && y < H) px[y * W + x] = v; }, done = [];
    for (const t of [...tips].sort((a, b) => b.r - a.r)) { if (done.length >= 22) break; if (hash(t.id, 41, S.seed) > 0.85 * k || done.some(o => Math.hypot(o.x - t.x, o.y - t.y) < 9 * PX)) continue; done.push(t); for (let i = 0, n = 2 + Math.floor(hash(t.id, 42, S.seed) * 3); i < n; i++) { const a = hash(t.id, 43 + i, S.seed) * 2 * PI, d = (1.6 + 2.2 * hash(t.id, 53 + i, S.seed)) * PX; crystal(put, Math.round(t.x + Math.cos(a) * d), Math.round(t.y + Math.sin(a) * d), Math.max(1, Math.round((0.35 + 0.5 * hash(t.id, 63 + i, S.seed)) * PX * (0.5 + 0.5 * k)))); } }
  }

  // ---- what lies on top
  function over(C, S, px, g) { const { on } = S; if (g && (on.wet || on.poor && S.fleshy)) buried(C, S, px, g); if (on.rich > SALT) saltTips(C, S, px, (on.rich - SALT) / (1 - SALT)); if (on.damp) mould(C, S, px, on.damp); }
  function buried(C, S, px, g) {      // the stain and the fading go on a little below the surface
    const Z = C.PX / 3, wet = !!S.on.wet, k = wet ? S.on.wet : S.on.poor, to = Math.min(C.H, C.SOIL + Math.round(14 * Z)); for (let y = C.SOIL - Math.round(4 * Z); y < to; y++) for (let x = 0, o = y * C.W; x < C.W; x++, o++) if (y >= g.top[x] && px[o] !== g.back[o] && px[o] !== c.tide && dith(x + 1, y, k * (1.1 - (y - C.SOIL) / (14 * Z)))) px[o] = blend(px[o], wet ? c.wet : c.pale, y < C.SOIL ? 0 : 0.75);
  }
  // mould: a lumpy mass that grows over parts of the stems and stands out at their sides. It lies over whatever grows there
  function mould(C, S, Q, k) {
    const { W, H, PX, SOIL } = C, Z = PX / 3, size = W * H, D = S.far, M = S.mass ??= new Float32Array(size); M.fill(0);
    for (let y = 1, o = W; y < H - 1; y++) for (let x = 0; x < W; x++, o++) { const v = Math.min(D[o - 1] + 1, D[o - W] + 1, D[o - W - 1] + 1.41, D[o - W + 1] + 1.41); if (v < D[o]) D[o] = v; } for (let o = size - W - 1; o >= W; o--) { const v = Math.min(D[o + 1] + 1, D[o + W] + 1, D[o + W + 1] + 1.41, D[o + W - 1] + 1.41); if (v < D[o]) D[o] = v; }
    S.spores.forEach((a, i) => {
      const grown = clamp(k * 1.6 - i / S.spores.length * 0.6); if (grown < 0.05) return; const l = a.l, out = l ? l.map.reach * l.k * 0.3 : 0, [x0, y0] = l ? [l.X + Math.cos(l.A) * out, l.Y + Math.sin(l.A) * out] : spot(C, a), A = l ? l.A : C.ps.abs[a.seg], ca = Math.cos(A), sa = Math.sin(A), g = Math.sqrt(grown), across = g * PX * clamp(a.w * 0.42, 3.4, 9), along = across * mix(1, 1.6, hash(a.id, 1, S.seed)) + PX * g, thick = g * PX * clamp(1.6 + a.w * 0.1, 1.9, 3.2), R = Math.max(across, along) * 1.5;
      for (let y = Math.max(1, Math.floor(y0 - R)); y <= Math.min(SOIL, y0 + R); y++) for (let x = Math.max(1, Math.floor(x0 - R)); x <= Math.min(W - 2, x0 + R); x++) { const o = y * W + x, off = l ? 0 : D[o]; if (off > thick * 1.6) continue; const u = ((x - x0) * ca + (y - y0) * sa) / along, v = (-(x - x0) * sa + (y - y0) * ca) / across, n = noise(x / 6 / Z + a.id * 9, y / 6 / Z, S.seed), e = Math.min(1.25 - Math.hypot(u, v) - (1 - n) * 0.7, (thick * (0.5 + 1.1 * n) - off) / across + 0.02); if (e > M[o]) M[o] = e; }
    });
    // lit from the top left; a dark outline all around
    for (let y = 2; y <= Math.min(H - 3, SOIL); y++) for (let x = 2, o = y * W + 2; x < W - 2; x++, o++) { if (!(M[o] > 0)) continue; if (!(M[o - 1] > 0 && M[o + 1] > 0 && M[o - W] > 0 && M[o + W] > 0)) { Q[o] = c.mouldDark; continue; } const up = noise((x - 2) / 5 / Z, (y - 2) / 5 / Z, S.seed + 5) - noise((x + 2) / 5 / Z, (y + 2) / 5 / Z, S.seed + 5), low = !(M[o + 2 * W + 2] > 0) ? 0.35 : 0, shade = clamp(0.22 - up * 1.1 + low); Q[o] = dith(x, y, shade) ? c.mouldMid : c.mould; }
  }
  // a small crystal, a diamond with one side in the shade, standing on (x, y)
  function crystal(on, x, y, r) { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const e = Math.abs(i) + Math.abs(j); if (e <= r) on(x + i, y - r + j, e === r ? c.saltDark : i > 0 ? 0xffe9e4df : c.salt); } }

  return { KEYS, POSTURES, attach, set, follow, restless };
})();
if (typeof module !== 'undefined') module.exports = Signs;
