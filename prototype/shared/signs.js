// Signs: what a plant shows when something is wrong right now.
// A problem has several signs, and most signs belong to several problems (docs/plant_generation.md, "Signs of trouble"). Every plant has its own few for each problem, always the same ones:
// the first comes at once, often one that could mean something else too, the others follow as it gets worse.
// Nothing here is rolled into the plant: without signs, or at strength 0, PlantView draws exactly what it drew before.
//   attach(C):           gives a plant (PlantView.create, with a care diary) its signs → C.signs;  set(C, { cold: 0.5 }): how bad each problem is, 0..1
//   sets(C):             its own signs → { cold: [{ sign, from }] }, from: how bad it has to be;  every(C, yes): show all signs its body can have, not only its own
//   seen(C), fits(C, signs): the signs it shows now, and which problems could cause them all
//   begin, turn, leaf, onLeaf, stems, over: called by PlantView while it draws;  restless(C): true while it has to be redrawn
//   follow(C, levels, atOnce): the game's way to set the problems, from Case.trouble
//   causes(sign):        which problems can cause it, on any plant;  alone(C, { tips: 1 }): show just these signs, whatever the problems (the guide)
'use strict';
const Signs = (() => {
  const LR = LeafRender, { SS, LEVELS, RIM, hash, ink } = LR, { noise } = LeafDeco, PI = Math.PI, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const KEYS = ['dark', 'bright', 'dry', 'wet', 'cold', 'hot', 'dryair', 'damp', 'poor', 'rich'], CORNER = -3 * PI / 4, DOWN = PI / 2, UP = -PI / 2;      // CORNER: where the light comes from (top left, as in Climate), for a plant that reaches
  // ---- which problems each sign can come from: "Balancing v1", put together in the dashboard's Signs page (content/signs.json), three for each
  const FROM_WHAT = {
    droop: 'cold dry wet', edges: 'hot dry dryair', tips: 'hot damp rich', leafDark: 'hot wet damp', dull: 'dark dryair poor', bleach: 'dark bright rich', veins: 'bright wet poor', drop: 'cold dark dryair', beads: 'bright damp rich',
    stemDark: 'dark damp poor', base: 'cold wet rich', crack: 'hot bright dryair', crease: 'hot dry dryair', rot: 'bright dry rich', mould: 'dark wet damp', dieback: 'cold bright dryair', airRoots: 'dry damp poor', sap: 'cold hot rich',
    rootDark: 'cold wet poor', rootTips: 'hot dry rich', rootThin: 'cold dry poor',
    roll: '', lean: '', old: '',      // still drawn, but no problem shows them any more
  };
  // and which plants can show it. b: leafy, many (leaves enough to lose some), flesh (a body that can shrink), broad (leaves wide enough to crack), thick (a cactus, or hardly any leaves), stout (other stems with room for a patch), wood (enough to crack),
  // veiny (leaves wide enough for veins), wettable (leaves with room for drops), tipped (stems with an end that can die), stemmy (stem above the soil where roots can come out), sappy (stem enough for sap to run down)
  const ABLE = { droop: b => b.leafy, edges: b => b.broad, tips: b => b.leafy, leafDark: b => b.leafy, veins: b => b.veiny, drop: b => b.many, beads: b => b.wettable, stemDark: b => b.thick || b.stout, crack: b => b.thick || b.wood, crease: b => b.flesh, rot: b => b.thick, dieback: b => b.tipped, airRoots: b => b.stemmy, sap: b => b.sappy };
  const causes = s => KEYS.filter(k => (FROM_WHAT[s] || '').split(' ').includes(k));
  const SIGNS = ['droop', 'lean', 'roll', 'edges', 'tips', 'leafDark', 'dull', 'bleach', 'old', 'drop', 'stemDark', 'crack', 'crease', 'rot', 'base', 'mould', 'rootDark', 'rootThin', 'rootTips', 'veins', 'beads', 'dieback', 'airRoots', 'sap'], FROM = [[0], [0, 0.4], [0, 0.35, 0.65]];
  const must = (k, b) => k === 'dry' ? b.leafy ? 'droop' : b.flesh ? 'crease' : null : k === 'dark' && !b.leafy ? 'dull' : null;      // thirst answers to water within minutes, so it always shows that way; a column can hardly lean
  const c = { wet: ink('#10191c'), pale: ink('#f0ebcf'), mould: ink('#dcdcd8'), mouldMid: ink('#a5a7a3'), mouldDark: ink('#5d615f') };
  // Colours made from the plant's own: the same hue, only brighter or darker
  const hsl = v => { const R = (v & 255) / 255, G = (v >> 8 & 255) / 255, B = (v >> 16 & 255) / 255, M = Math.max(R, G, B), m = Math.min(R, G, B), d = M - m, l = (M + m) / 2; return [d ? 60 * (M === R ? ((G - B) / d + 6) % 6 : M === G ? (B - R) / d + 2 : (R - G) / d + 4) : 0, d ? d / (1 - Math.abs(2 * l - 1)) : 0, l]; };
  const color = (h, q, l) => { const a = q * Math.min(l, 1 - l), f = n => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return (255 << 24 | f(4) << 16 | f(8) << 8 | f(0)) >>> 0; };
  const bright = v => { const [h, q] = hsl(v); return color(h, Math.min(1, q * 1.2), 0.95); }, scorched = v => { const [h, q, l] = hsl(v); return color(h, Math.min(0.75, q * 1.1), Math.min(0.13, l * 0.5)); };
  const blend = (a, b, k) => (255 << 24 | Math.round(mix(a >> 16 & 255, b >> 16 & 255, k)) << 16 | Math.round(mix(a >> 8 & 255, b >> 8 & 255, k)) << 8 | Math.round(mix(a & 255, b & 255, k))) >>> 0;
  const D4 = LR.SCREENS.dither, dith = (x, y, k) => D4.t[Math.round(clamp(k) * LEVELS) * 16 + (y & 3) * 4 + (x & 3)] === 1;

  const strength = C => C.p.life ? Math.round(C.p.life.life.s * 50) / 50 : 1;
  const isDark = (S, v) => S.dark.has(v) || !S.light.has(v) && 0.3 * (v & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v >> 16 & 255) < 128;      // which of the two inks a stem's pixel has, also after something changed its colour
  // what depends on how far the plant has grown: which leaves are oldest, how tall it is, where marks sit, how far it can bend
  function replan(C, S) {
    const { p } = C, { segs } = p, young = C.t < 1, here = young ? [...C.early, ...C.list].filter(l => l.birth < C.t && !(l.gone < C.t)) : C.list, was = p.droop; S.t0 = C.t; S.fits = {}; for (const l of [...C.list, ...(young ? C.early : [])]) l.age = 0;
    const born = [...here].sort((a, b) => a.birth - b.birth || b.y - a.y); born.forEach((l, i) => { l.age = 1 - i / Math.max(1, born.length - 1); });      // age: 1 the oldest leaf
    p.droop = null; const ps = pose(p, C.t, false); p.droop = was; S.top = Math.min(GROUND - 4, ...Array.from(ps.ey).filter((_, i) => !segs[i].stub && ps.g[i] > 0), ...here.map(l => young ? LeafPlan.spot(p, ps, l)[1] - l.L * 0.4 : l.y + Math.min(0, Math.sin(l.a) * l.L))); S.anchors = anchors(C, S, ps); S.spores = spores(C, S, ps); places5(C, S, p, ps);
  }

  // what the grown plant is like. Worked out from the plant alone, never from the size of the picture
  const inSight = (marks, long) => marks.reduce((n, a) => n + long(a) / (1 + 2 * a.behind), 0);      // how much of these marks can be seen, and isn't behind leaves
  function bodyOf(C, S) {
    const p = C.base, ps = pose(p, 1, false), flesh = p.segs.some((s, i) => !s.stub && s.kind === 'fleshy' && (s.shape ? 2 * blobHalf(s, 0.5, 1, ps.w[i]) : ps.w[i]) >= 3), leafy = C.list.length >= 4 || C.list.length > 0 && !flesh, kinds = leafy ? ['fleshy'] : ['fleshy', 'woody', 'herbaceous'], real = p.segs.map((s, i) => [s, s.shape ? 2 * blobHalf(s, 0.5, 1, ps.w[i]) : ps.w[i]]).filter(([s]) => !s.stub);
    const mid = leafy && [...C.list].sort((a, b) => a.L - b.L)[C.list.length >> 1]; let broad = false; if (mid) { const map = LeafShade.bake(LeafShape.build(mid.v.g, Math.max(4, mid.L * 3), mid.i + 1), mid.a), d = edge(map); let all = 0, in2 = 0; for (let o = 0; o < d.length; o++) if (map.m[o]) { all++; if (d[o] > 2.2) in2++; } broad = in2 > all * 0.3; }
    const sure = ends(C, S, p, ps, C.list, true), air = places(C, S, p, ps, 7), run = wounds(C, S, p, ps, 9); let wide = 0; if (mid) wide = breadth(LeafShade.bake(LeafShape.build(mid.v.g, Math.max(4, mid.L * 3), mid.i + 1), mid.a)) / 3;
    return { leafy, veiny: leafy && !p.lg.flesh && !p.lg.float && wide >= 2, wettable: leafy && !p.lg.float && C.list.reduce((n, l) => n + l.L, 0) >= 24, tipped: sure.ends.length > 0, stemmy: inSight(air, a => a.len) >= 8, sappy: inSight(run, a => a.run ? a.run.length * 0.35 : a.long * clamp(16 + a.w * 1.4, 16, 34)) >= 24, broad, flesh, many: C.list.length >= 4, kinds, thick: real.some(([s]) => kinds.includes(s.kind)), stout: real.reduce((q, [s, w]) => q + (w >= 3 ? s.len * w : 0), 0) > 150, wood: real.reduce((q, [s, w]) => q + (s.kind === 'woody' && !s.shape && w >= 2.2 ? Math.floor(s.len * w / 75 + 0.5) : 0), 0) >= 3 };
  }
  // The plant's own signs. At its worst a problem never looks like more than two, itself included; something always shows above the soil. The signs that say least come first
  function choose(S) {
    const { body } = S, can = S.can = Object.fromEntries(KEYS.map(k => [k, SIGNS.filter(s => causes(s).includes(k) && (!ABLE[s] || ABLE[s](body)))])), like = q => KEYS.filter(k => q.every(s => can[k].includes(s))), own = S.sets = {};
    for (const [n, k] of KEYS.entries()) {
      const list = can[k], need = must(k, body), ways = []; for (let z = 1; z < 1 << list.length; z++) { const q = list.filter((_, i) => z >> i & 1), odds = q.length === 1 ? list.length === 1 ? 1 : list.length === 2 ? like(q).length === 1 ? 0.35 : 0.12 : 0 : q.length === 2 ? 1 : q.length === 3 ? 0.5 : 0; if (odds && (!need || q.includes(need)) && q.some(s => !s.startsWith('root')) && like(q).length <= 2) ways.push([q, odds]); }
      let r = hash(n, 81, S.seed) * ways.reduce((a, w) => a + w[1], 0), q = list; for (const [w, odds] of ways) { q = w; if ((r -= odds) < 0) break; }
      const rank = s => (s === need && k === 'dry' ? 100 : 0) + like([s]).length + 0.5 * hash(SIGNS.indexOf(s), 82, S.seed + n); own[k] = [...q].sort((a, b) => rank(b) - rank(a)).slice(0, 3).map((sign, i, all) => ({ sign, from: FROM[all.length - 1][i] }));
    }
  }
  // how strong each sign has to be, from how bad the problems are. Water lifts the leaves within minutes, but what thirst has cracked or withered (SLOW) follows S.parched, which takes days to pass
  const SLOW = ['edges', 'rot', 'airRoots', 'rootThin', 'rootTips'];
  function aim(S) {
    const G = S.goal; for (const k in G) G[k] = 0; if (S.alone) return Object.assign(G, S.alone); for (const k of KEYS) { for (const { sign, from } of S.all ? S.can[k].map(sign => ({ sign, from: 0 })) : S.sets[k]) { const on = k === 'dry' && SLOW.includes(sign) ? Math.max(S.on.dry, S.parched || 0) : S.on[k]; if (!on) continue; const v = clamp((on - from) / (1 - from)) ** (sign === 'bleach' || sign === 'rootThin' ? 0.65 : 1); if (v > G[sign]) G[sign] = v; } } return G;
  }
  const sets = C => C.signs.S.sets, seen = C => { const { S } = C.signs, G = aim(S); return SIGNS.filter(s => G[s] > 0.05); }, fits = (C, q) => { const { can } = C.signs.S; return KEYS.filter(k => q.every(s => can[k].includes(s))); }, alone = (C, q) => { C.signs.S.alone = q; PlantView.wake(C); }, every = (C, yes) => { C.signs.S.all = !!yes; PlantView.wake(C); };

  function attach(C) {
    const lg = C.p.lg.c, inks = (D, L) => ({ D, L, bright: bright(L), hot: scorched(D), mid: grey(D, L) }), zero = () => Object.fromEntries(SIGNS.map(k => [k, 0]));
    const { p } = C, S = { on: Object.fromEntries(KEYS.map(k => [k, 0])), now: zero(), goal: zero(), C, seed: h32(p.seed + ':signs') % 1e6, own: h32(p.seed + ':new signs') % 1e6, last: 0, wk: p.segs.map(s => s.wk || 1), layer: null, fits: {} }, { segs } = p, body = S.body = bodyOf(C, S); S.kinds = body.kinds; S.fleshy = body.thick; choose(S);
    [...C.list].map((l, i) => [l, l.y + 14 * (hash(i, 83, S.seed) - 0.5) - l.birth * 30]).sort((a, b) => b[1] - a[1]).forEach(([l], i, all) => { l.sheds = i < Math.max(1, Math.min(all.length - 3, all.length * 0.42)) ? i ? (i + 0.6) / Math.max(1, all.length * 0.42) : l.only ? 0.7 : 0.15 : 9; });      // which leaves fall, the low, old ones first. A plant's only leaf holds on until it is really bad
    S.inks = s => {      // a weak plant loses its colour, and its marks with it
      const dull = v => s < 1 ? Life.dull(v, s) : v, all = q => Object.fromEntries(Object.entries(q).map(([k, v]) => [k, dull(v)])); S.inkAt = s; S.leafInk = all(inks(ink(lg.dark), ink(lg.light))); S.stemInk = {}; S.dark = new Set(); S.light = new Set();
      for (const k of new Set(segs.map(s => s.kind))) { const q = C.p.look[k].c; S.stemInk[k] = all(inks(ink(q.dark), ink(q.light))); S.dark.add(S.stemInk[k].D); S.light.add(S.stemInk[k].L); } };
    S.inks(strength(C)); replan(C, S);
    S.api = { begin: () => begin(C, S), turn: l => turn(C, S, l), leaf: (l, m, map, D, L) => leaf(C, S, l, m, map, D, L), onLeaf: (px, l, m, map) => onLeaf(C, S, px, l, m, map), stems: (px, draw) => stems(C, S, px, draw), over: (px, g) => over(C, S, px, g), roots: () => roots(C, S), S }; C.signs = S.api; C.shed = g => bareAt(C, S, g); C.hang = PlantView.hangs(C); return C;
  }
  // the game: how bad each problem is for this plant (Case.trouble). at once: without moving there
  function follow(C, levels, atOnce) {
    const { S } = C.signs, k = clamp((C.p.life ? C.p.life.life.s : 1) / 0.15); let same = true; const past = ((levels && levels.parched) || 0) * k; if (S.parched !== past) { S.parched = past; same = false; } for (const q of KEYS) { const v = ((levels && levels[q]) || 0) * k, to = v < 0.03 ? 0 : v; if (S.on[q] !== to) { S.on[q] = to; same = false; } }      // a dead plant shows only that it is dead
    if (atOnce) { Object.assign(S.now, aim(S)); for (const l of C.all) l.bare = undefined; for (const l of C.list) l.shed = S.now.drop > l.sheds || !!l.shed && S.now.drop > l.sheds - 0.12; }      // leaves that fell before this moment are simply gone
    if (!same) PlantView.wake(C);
  }
  function set(C, on) { Object.assign(C.signs.S.on, on); PlantView.wake(C); }

  // ---- places on thick, fleshy stems, where marks can sit that other plants carry on their leaves; on other plants, places on any stem wide enough for a patch
  function anchors(C, S, ps) {
    const { segs } = C.p, out = [], from = GROUND - 4, wide = i => segs[i].shape ? 2 * blobHalf(segs[i], 0.5, 1, ps.w[i]) : ps.w[i], can = i => !segs[i].stub && ps.g[i] > 0 && (S.fleshy ? S.kinds.includes(segs[i].kind) : wide(i) >= 2.6); let n = 0;
    segs.forEach((s, i) => { if (!can(i)) return; const w = wide(i), many = s.len * Math.min(1, ps.g[i]) * w / 90 + hash(i, 11, S.seed); for (let q = 0; q < Math.floor(many); q++) out.push({ seg: i, v: hash(i, q * 3, S.seed), f: 1.5 * (hash(i, q * 3 + 1, S.seed) - 0.5), w, id: n++, at: hash(i, q * 3 + 2, S.seed) }); });
    if (out.length < 3) { let i = -1; segs.forEach((s, j) => { if (can(j) && (ps.ay[j] + ps.ey[j]) / 2 < from && (i < 0 || s.len * wide(j) > segs[i].len * wide(i))) i = j; }); if (i >= 0) for (let q = out.length; q < 3; q++) out.push({ seg: i, v: 0.25 + 0.25 * q, f: 0.7 * (hash(q, 12, S.seed) - 0.5), w: wide(i), id: n++, at: q * 0.25 }); }      // a small plant gets a few too
    const y = a => ps.ay[a.seg] + (ps.ey[a.seg] - ps.ay[a.seg]) * a.v, ys = out.map(y), hi = Math.min(...ys); for (const [i, a] of out.entries()) a.up = clamp((from - ys[i]) / Math.max(1, from - hi)); return out.filter((a, i) => ys[i] < from);
  }
  // where mould takes hold: the oldest leaves, and stems, the older the likelier
  function spores(C, S, ps) {
    const { segs } = C.p, all = [], many = 3 + Math.floor(hash(1, 95, S.seed) * 3), here = l => l.birth < C.t && !(l.gone < C.t), old = (S.spores || []).filter(a => a.l ? here(a.l) : ps.g[a.seg] > 0), at = a => a.l ? [a.l.x, a.l.y] : [mix(ps.ax[a.seg], ps.ex[a.seg], a.v), mix(ps.ay[a.seg], ps.ey[a.seg], a.v)];
    segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0) || (ps.ay[i] + ps.ey[i]) / 2 > GROUND - 5) return; const w = s.shape ? 2 * blobHalf(s, 0.5, 1, ps.w[i]) : ps.w[i]; for (let q = 0, n = Math.max(1, Math.round(s.len * w / 260)); q < n; q++) all.push({ seg: i, v: hash(i, q * 2 + 60, S.seed), f: 1.7 * (hash(i, q * 2 + 61, S.seed) - 0.5), w, id: all.length, rank: (0.15 + hash(i, q + 90, S.seed)) * (0.3 + s.birth * 2) / Math.sqrt(s.len * w + 1) }); });
    all.sort((a, b) => a.rank - b.rank); const stale = S.body.leafy ? C.list.filter(l => here(l) && l.sheds > 1).sort((a, b) => b.age - a.age).slice(0, Math.max(2, C.list.length * 0.3)).sort((a, b) => hash(a.i, 96, S.seed) - hash(b.i, 96, S.seed)).map(l => ({ l, seg: l.seg, w: 9, id: 500 + l.i })) : [], out = old.map(a => { const [x, y] = at(a); return { ...a, x, y }; });
    const add = (from, to) => { for (const a of from) { if (out.length >= to) break; if (old.some(b => b.id === a.id)) continue; const [x, y] = at(a); if (out.every(b => Math.hypot(b.x - x, b.y - y) > 7 + a.w * 0.7)) out.push({ ...a, x, y }); } }; add(stale, Math.ceil(many * 0.5)); add(all, many); add(stale, 2);
    if (!out.length) C.all.filter(here).slice(-3).forEach(l => out.push({ l, seg: l.seg, w: 9, id: 500 + l.i, x: l.x, y: l.y })); return out;      // no stem to see: on its leaves
  }
  const spot = (C, a) => { const [x, y] = LeafPlan.spot(C.p, C.ps, { seg: a.seg, t: a.v, f: a.f }); return [x * C.PX, y * C.PX]; };

  // ---- postures. For each one, how far every stem piece and leaf goes at full strength: worked out once, and less where the case has no room
  const inside = (x, y) => x > 2 && x < CW - 2 && y > CEIL && y < GROUND - 1;
  function bends(C, S, key) {
    const { p } = C, { segs } = p, n = segs.length, rest = pose({ ...p, segs, P: p.P, droop: null, life: null, maxW: p.maxW, wTip: p.wTip, care: null, beat: p.beat }, C.t, false), of = new Map(), nth = new Int32Array(n); segs.forEach((s, i) => { if (s.stub) return; nth[i] = of.get(s.axis) || 0; of.set(s.axis, nth[i] + 1); });
    const goal = { lean: CORNER, droop: DOWN }[key]; let best = null; if (goal === undefined) return { droop: null, ps: rest };
    for (const f of [1, 0.7, 0.45, 0.25, 0.12]) {
      const d = new Float32Array(n), abs = new Float32Array(n); segs.forEach((s, i) => {
        const pa = s.parent < 0 ? UP : abs[s.parent], a = pa + s.rel; let k = 0;
        if (!s.stub && !s.pinned && !s.anchored && !p.stilt) { const many = of.get(s.axis), u = many > 1 ? (nth[i] + 1) / many : 1, w = rest.w[i], soft = s.kind === 'woody' ? 0.5 / (1 + w * w * 0.2) : s.kind === 'fleshy' ? 1 : 1 / (1 + w * 0.06);
          if (key === 'lean') k = (s.shape ? 0.22 : ease((u - 0.25) / 0.75) * 1.7 / Math.max(1, many * 0.5)) * soft; else k = s.kind === 'herbaceous' ? ease((u - 0.3) / 0.7) * 0.9 / Math.max(1, many * 0.5) : 0; }
        d[i] = clamp(k, 0, 0.6) * f * wrap(goal - a); abs[i] = a + d[i]; });
      const was = p.droop; p.droop = d; const ps = pose(p, C.t, false); p.droop = was; let ok = true; for (let i = 0; i < n && ok; i++) if (!segs[i].stub && !inside(ps.ex[i], ps.ey[i]) && inside(rest.ex[i], rest.ey[i])) ok = false; if (ok) { best = { droop: d, ps }; break; }
    }
    return best || { droop: null, ps: rest };
  }
  function fit(C, S, key) {
    if (S.fits[key]) return S.fits[key]; const F = S.fits[key] = bends(C, S, key), { PX, W, SOIL } = C; F.leaf = new Map();
    for (const l of C.t < 1 ? [...C.early, ...C.list] : C.list) {
      const [x0, y0] = LeafPlan.spot(C.p, F.ps, l), a0 = F.ps.abs[l.seg] + l.rel, out = l.map.stalk > 2 ? l.map.stalk : 0; let turn = 0, blade = 0;
      if (key === 'lean') { const d = wrap(CORNER - a0); turn = clamp(d * 0.55, -1.35, 1.35); blade = clamp(d - turn, -1, 1); }
      else { let d = wrap(DOWN - a0); if (Math.abs(d) > 2.7) d = (l.i % 2 ? 1 : -1) * Math.abs(d); turn = d * 0.4; blade = clamp(d - turn, -1.5, 1.5); }
      const far = k => { let x = x0 * PX, y = y0 * PX, a = a0 + turn * k, q = 0; const B = l.map.reach - out; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = stalk ? out / 4 : B / 8; a += stalk ? (out ? l.mv.restS : 0) / 4 : (l.mv.restB + (out ? 0 : l.mv.restS) + blade * k) / 8; x += Math.cos(a) * d; y += Math.sin(a) * d; q = Math.max(q, y - SOIL + 3, -x, x - W, -y); } return q; };
      const base = Math.max(0, far(0)); let k = 1; while (k > 0.05 && far(k) > base + 2) k -= 0.12; k = Math.max(0, k); F.leaf.set(l, { turn: turn * k, blade: blade * k });
    }
    return F;
  }
  // Each posture moves toward its own strength. Where both pull at the same thing, light comes first, then wilting: share() is what each one gets of a stem or a leaf's turn
  const share = N => ({ lean: N.lean, droop: N.droop * (1 - N.lean) }), BENDS = ['lean', 'droop'];
  function begin(C, S) {
    const T = performance.now(), dt = clamp((T - S.last) / 1000, 0, 0.05), N = S.now, G = aim(S); S.last = T; S.moving = false; S.step = S.still ? 1 : 1 - Math.exp(-dt * 4); revive(C, S);
    if (C.t !== S.t0 && (Math.abs(C.t - S.t0) > 0.008 || C.t === 1)) replan(C, S); if (strength(C) !== S.inkAt) S.inks(strength(C));
    for (const k in N) { N[k] += (G[k] - N[k]) * (S.still ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(N[k] - G[k]) < 0.004) N[k] = G[k]; if (N[k] !== G[k]) S.moving = true; }
    const { p } = C, { segs } = p, q = S.share = share(N), F = BENDS.filter(k => q[k] > 0).map(k => [settled(S, k, fit(C, S, k).droop), q[k]]).filter(f => f[0]), was = S.bent; S.bent = F.length > 0;
    if (S.bent) { S.droop ??= new Float32Array(segs.length); S.droop.fill(0); for (const [d, k] of F) for (let i = 0; i < segs.length; i++) S.droop[i] += d[i] * k; p.droop = S.droop; } else if (was) p.droop = C.load || null;
    const thin = N.crease; if (thin || S.thin) { S.thin = thin; segs.forEach((s, i) => { if (s.kind === 'fleshy') s.wk = S.wk[i] * (1 - 0.26 * thin * (s.shape ? 1 : clamp((GROUND - C.ps.ey[i]) / 16))); }); }
    const was2 = S.was; S.was = S.bent || !!thin || N.dieback > 0; if (S.was || was2) C.ps = pose(p, C.t, true); if (N.dieback) shrivel(C, S);
  }
  // a low leaf falls once it is bad enough, and grows again in its place when that passes
  function shed(C, S, l) {
    const v = S.now.drop; if (!l.shed) { if (v <= l.sheds) return; l.shed = true; if (!S.still && C.live !== false && l.k > 0.06 && C.leaves && l.X !== undefined) C.fallen.push({ map: l.map, coat: l.coat, x: l.X, y: l.Y, a: l.A, k: l.k, dry: 1, t: 0, side: l.i % 2 ? 1 : -1, r: l.map.reach * l.k }); }
    const k = ease((l.sheds - 0.02 - v) / Math.min(0.1, l.sheds * 0.7)); if (k >= 1) l.shed = false; l.k *= k;
  }
  // a growing plant finds more or less room to bend: it moves there, it doesn't jump
  const near = (S, a, b) => { const v = a + (b - a) * S.step; if (Math.abs(v - b) < 0.004) return b; S.moving = true; return v; };
  function settled(S, key, to) { S.bows ??= {}; const a = S.bows[key]; if (!a) return to && (S.bows[key] = to.slice()); for (let i = 0; i < a.length; i++) a[i] = near(S, a[i], to ? to[i] : 0); return a; }
  const restless = C => { const S = C.signs && C.signs.S; return !!S && (S.moving); };
  function turn(C, S, l) {      // how far this leaf turns at its foot, and how far its blade bends
    if (l.sheds < 1.01) shed(C, S, l); const dying = S.now.dieback && S.lost.has(l) ? gone(S.now.dieback, S.lost.get(l)) : 0; if (dying || l.bare) { l.bare = l.bare === undefined ? dying : near(S, l.bare, dying); l.k *= 1 - l.bare; } const N = S.now, q = S.share, on = BENDS.filter(k => N[k] > 0); l.bend = 0; if (!on.length) return; const f = k => { const to = fit(C, S, k).leaf.get(l); if (!to) return to; const a = (l.fits ??= {})[k]; if (!a) return l.fits[k] = { ...to }; a.turn = near(S, a.turn, to.turn); a.blade = near(S, a.blade, to.blade); return a; };
    if (on.length === 1) { const a = f(on[0]); if (a) { l.A += a.turn * N[on[0]]; l.bend = a.blade * N[on[0]]; } return; }
    // several at once: the foot follows the light, and a wilting blade hangs down from wherever that leaves it
    let foot = 0, blade = 0; for (const k of on) { const a = f(k); if (!a) return; foot += a.turn * q[k]; if (k !== 'droop') blade += a.blade * q[k]; } if (N.droop) { let d = wrap(DOWN - l.A - foot); if (Math.abs(d) > 2.7) d = (l.i % 2 ? 1 : -1) * Math.abs(d); blade = mix(blade, clamp(d, -1.5, 1.5), N.droop); }
    const { PX, W, SOIL } = C, out = l.map.stalk > 2 ? l.map.stalk : 0, B = l.map.reach - out, z = Math.max(0.04, l.k), far = k => { let x = l.X, y = l.Y, a = l.A + foot * k, v = 0; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = (stalk ? out / 4 : B / 8) * z; a += stalk ? (out ? l.mv.restS : 0) / 4 : (l.mv.restB + (out ? 0 : l.mv.restS) + blade * k) / 8; x += Math.cos(a) * d; y += Math.sin(a) * d; v = Math.max(v, y - SOIL + 3, -x, x - W, -y); } return v; };
    const base = Math.max(0, far(0)) + 2; let k = 1; if (far(1) > base) { let lo = 0; for (let i = 0; i < 7; i++) { const m = (lo + k) / 2; if (far(m) > base) k = m; else lo = m; } k = lo; } l.A += foot * k; l.bend = blade * k;
  }

  // ---- one leaf: its posture and its two inks. m: the pose it is drawn with
  const OUT = { map: null, D: 0, L: 0 };
  const grey = (D, L) => { const v = blend(D, L, 0.62), g = Math.round(0.3 * (v & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v >> 16 & 255)); return blend(v, (255 << 24 | g << 16 | g << 8 | g) >>> 0, 0.55); };      // what is left when a pattern has faded: one dull tone between its two colours
  function leaf(C, S, l, m, map, D, L) {
    const N = S.now, b = l.bend || 0; OUT.map = map; OUT.D = D; OUT.L = L;
    if (N.edges) OUT.map = cracked(S, l, map, shot(N.edges), C.PX / 3);
    if (N.lean || N.droop || N.roll || N.edges) {
      m.blade += b;
      if (N.roll) { const g = l.v.g, one = g.str === 'single' && g.b.kind !== 'radial', q = Math.round(N.roll * (1 - 0.35 * N.edges) * 14) / 14, of = OUT.map; if (!l.roll || l.roll.q !== q || l.roll.of !== of) l.roll = { q, of, map: rolled(of, one && !g.flesh ? 'scroll' : 'book', q, l) }; OUT.map = l.roll.map; }
      l.now = { map: OUT.map === l.map ? null : OUT.map, scale: Math.max(0.04, l.k), stalk: 0, blade: b };
    }
    if (N.dull) { const { mid } = S.leafInk; OUT.D = blend(D, mid, 0.72 * N.dull); OUT.L = blend(L, mid, 0.72 * N.dull); }
    const f = faded(S, l); if (f) { OUT.D = blend(OUT.D, c.pale, 0.42 * f); OUT.L = blend(OUT.L, c.pale, 0.85 * f); }
    const w = soaked(C, S, l); if (w) { OUT.D = blend(OUT.D, c.wet, 0.7 * w); OUT.L = blend(OUT.L, c.wet, 0.38 * w); }
    if (N.veins) { const k = N.veins * part(S, l), pale = blend(L, WHITE, 0.25 * k); OUT.D = blend(OUT.D, pale, 0.62 * k); OUT.L = blend(OUT.L, pale, k); } return OUT;      // the blade pales and its pattern steps back, so dark veins show on a dark leaf too
  }
  function rolled(map, way, q, l) {      // folded like a young leaf; without the bare line the rib would leave where the map is empty past the tip
    const f = LeafGrow.fold(map, way, 1 - 0.95 * q, Math.cos(l.a) >= 0 ? -1 : 1, null); if (f === map) return map; const { m, w, h } = map; let end = 0; for (let o = 0; o < m.length; o++) if (m[o] && o % w > end) end = o % w;
    for (let j = 0; j < f.h; j++) f.m.fill(0, j * f.w + Math.min(f.w, end + 1), (j + 1) * f.w); return f;
  }
  const faded = (S, l) => S.now.old && l.age !== undefined ? ease((S.now.old * 0.8 + 0.05 - (1 - l.age)) / 0.25) * Math.min(1, S.now.old * 2.5) : 0;
  const rise = (C, S) => S.now.base * clamp((GROUND - S.top) * 0.3, 8, 30) * C.PX;      // how far up the stem has gone dark
  const soaked = (C, S, l) => S.now.base ? ease((Math.max(l.Y, l.Y + Math.sin(l.A) * l.map.reach * l.k * 0.6) - (C.SOIL - rise(C, S))) / (10 * C.PX) + 0.3) : 0;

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
  // splits running in from the edge: real gaps, widest outside, that stop short of the leaf's middle
  function cracked(S, l, map, q, Z) {
    if (l.torn && l.torn.of === map && l.torn.q === q) return l.torn.map; const { w, h } = map, d = edge(map), m = map.m.slice(), s = S.seed + l.i * 13, from = (map.back + map.stalk) * SS, rim = [], at = (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : d[(y | 0) * w + (x | 0)];
    for (let o = 0; o < m.length; o++) if (m[o] && d[o] <= 1.01 / SS && o % w > from + 3) rim.push(o); const many = clamp(Math.round(rim.length / SS / (24 * Math.max(0.6, Z))), 3, 7), cut = [];
    for (let k = 0; k < many; k++) {
      if (hash(k, 1, s) > 0.4 + 0.75 * q) continue; const o = rim[Math.floor((k + 0.2 + 0.6 * hash(k, 2, s)) / many * rim.length)]; if (o === undefined) continue; let x = o % w + 0.5, y = (o / w | 0) + 0.5, a = 0; const e = 2.5 * SS;
      const slope = () => { let X = 0, Y = 0; for (let z = 0; z < 8; z++) { const A = z * PI / 4, v = at(x + Math.cos(A) * e, y + Math.sin(A) * e); X += Math.cos(A) * v; Y += Math.sin(A) * v; } return Math.atan2(Y, X); }; a = slope();
      let deep = 0, far = 0; for (let z = 0; z < 60 * SS; z++) { const v = at(x + Math.cos(a) * z, y + Math.sin(a) * z); if (v > deep) { deep = v; far = z; } else if (v < deep - 1.5) break; } if (deep < 1.3) continue;
      const len = far * q * mix(0.62, 0.98, hash(k, 3, s)), wide = Math.max(0.7, 1.05 * Z) * SS; let bend = 0; for (let u = 0; u < len; u += 0.5) { if (Math.floor(u / (2.2 * SS)) !== Math.floor((u - 0.5) / (2.2 * SS))) bend = 1.5 * (hash(k * 20 + Math.floor(u / (2.2 * SS)), 4, s) - 0.5); x += Math.cos(a + bend) * 0.5; y += Math.sin(a + bend) * 0.5; cut.push([x, y, Math.max(0.55 * SS / 2, wide * (1 - u / len) ** 0.8)]); }
    }
    for (const [x, y, r] of cut) for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if (i >= 0 && j >= 0 && i < w && j < h && (i + 0.5 - x) ** 2 + (j + 0.5 - y) ** 2 <= r * r) m[j * w + i] = 0;
    for (const [x, y, r] of cut) for (let j = Math.floor(y - r - 3); j <= y + r + 3; j++) for (let i = Math.floor(x - r - 3); i <= x + r + 3; i++) if (i >= 0 && j >= 0 && i < w && j < h) { const o = j * w + i; if (m[o] && m[o] < RIM) m[o] += RIM; }      // so that the gaps get the leaf's dark outline
    const lips = new Uint8Array(w * h), e = Math.max(1, Z) * SS; for (const [x, y, r] of cut) for (let j = Math.floor(y - r - e); j <= y + r + e; j++) for (let i = Math.floor(x - r - e); i <= x + r + e; i++) if (i >= 0 && j >= 0 && i < w && j < h && m[j * w + i]) { const D = Math.hypot(i + 0.5 - x, j + 0.5 - y) - r, o = j * w + i; if (D <= e) lips[o] = 1 + LEVELS; }      // a dark, dry edge along every gap, as in the cracks of a cactus
    l.torn = { of: map, q, lips, map: { ...map, m, wide: null, sides: null, near: null, polar: null, rim: null } }; l.torn.lips = { ...l.torn.map, m: lips }; return l.torn.map;
  }
  function browned(S, l, map, q, rim, Z) {      // dry and dark from the tip inward; rim: along the edges too
    return mask(l, map, 'tips', q + rim * 100, out => { const { m, w, h } = map, d = edge(map), g = l.v.g, lobes = g.str !== 'single' || g.b.kind === 'radial', s = S.seed + l.i * 11, from = (map.back + map.stalk) * SS, len = Math.max(1, w - from), z = 5 * Z * SS, wide = map.H / 2;
      const tipOf = (i, j) => { const u = (i - from) / len; return lobes ? Math.max(u, Math.abs(j + 0.5 - h / 2) / (h / 2) * 0.98) : u; }, many = new Float64Array(101); let all = 0; for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) if (m[o] && i > from) { many[Math.round(clamp(tipOf(i, j)) * 100)]++; all++; } let at = 100, sum = 0; while (at > 45 && (sum += many[at]) < all * 0.25 * q) at--;
      const line = clamp(map.reach / 22, 0.6, 1.1 * Math.sqrt(Z) + 0.1); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || i < from + 1) continue; const u = (i - from) / len, n = noise(i / z + 5, j / z + 5, s), away = (at / 100 + 0.22 * (n - 0.5) * Math.min(1, q * 2) - tipOf(i, j)) * len / SS, deep = rim * Math.min(wide * 0.3, 1.1 * Z + map.reach * 0.035) * (0.1 + 1.5 * n) * (0.35 + 0.7 * u);
        if (away < 0 || rim && d[o] <= deep) out[o] = 1 + LEVELS; else if (away < line) out[o] = 1; } return out; });
  }
  function sunk(S, l, map, q, Z) {      // dark patches that start anywhere and spread; the leaf's own pattern stays, for darker inks
    return mask(l, map, 'cold', q, out => { const { m, w, h } = map, s = S.seed + l.i * 5, z = clamp(map.reach / 8, 3.5 * Z, 9 * Z) * SS, lim = mix(0.8, 0.44, q), slim = thinLeaf(map); for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || i < (map.back + map.stalk) * SS + 2) continue; const v = noise(i / z + 3, j / z + 3, s) * 0.82 + noise(i / z * 2.6 + 30, j / z * 2.6, s) * 0.18; if (v > lim) out[o] = v < lim + 0.035 || m[o] >= RIM && !slim ? 1 + LEVELS : m[o] >= RIM ? m[o] - RIM : m[o]; } return out; });
  }
  function ribs(C, l, map) {      // the leaf's own veins; a leaf without any gets plain ones
    return mask(l, map, 'poor', 1, out => {
      const { g, size, leaf } = l.map.src, own = !['none', 'midrib'].includes(g.v.lay) && g.v.style !== 'soft', geo = LeafShape.build({ ...g, v: own ? g.v : { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.flesh || g.b.out === 'needle' ? 'midrib' : 'feather', style: 'fine' } }, size, leaf); if (!geo.vd || geo.w !== map.w || geo.h !== map.h) return null;
      for (let o = 0; o < out.length; o++) if (map.m[o] && geo.id[o] && geo.vd[o] <= 0.15) out[o] = 1 + LEVELS; return out; });
  }
  function onLeaf(C, S, px, l, m, map) {
    const N = S.now, Z = C.PX / 3, K = S.leafInk, dry = (v, dark) => l.dry > 0 ? Life.dry(v, l.dry, dark) : v, put = (q, D, L, coat = 0) => { if (q) LR.drawBent(px, C.W, C.H, q, l.X, l.Y, l.A + m.turn, m, dry(D, true), dry(L, false), false, Math.max(0.04, l.k), coat); }, own = hash(l.i, 21, S.seed);
    if (l.age === undefined) return; const f = faded(S, l); if (N.veins) veins(C, S, px, l, m, map);
    if (N.leafDark) { const q = shot(clamp(N.leafDark * (0.65 + 0.5 * own))); if (q) put(sunk(S, l, map, q, Z), K.hot, blend(K.L, K.hot, 0.62), Math.max(-0.75, Math.min(0.75, l.coat + m.tint))); }
    if (N.edges && !N.roll && l.torn && l.torn.map === map) put(l.torn.lips, K.hot, K.bright);
    if (f > 0.25 && l.k > 0.5) { const { D } = K; put(ribs(C, l, map), blend(D, c.pale, 0.12), D); }
    if (N.bleach) { const high = 1 - (l.down ?? 0), q = shot(clamp(N.bleach * 1.15 - (1 - high) * 1.35 + (own - 0.5) * 0.3 + 0.1) * Math.min(1, N.bleach * 3)); if (q) put(bleached(S, l, map, q, Z), blend(K.L, K.D, 0.35), K.bright); }
    if (N.tips) { const k = 0.7 + 0.45 * own, q = shot(clamp(N.tips * k)); if (q) put(browned(S, l, map, q, 0, Z), K.hot, K.bright); }
    if (N.beads) { const q = l.held ??= {}; q.map = map; q.turn = m.turn; q.stalk = m.stalk; q.blade = m.blade; q.narrow = m.narrow; q.k = l.k; beads(C, S, px, l); }      // how the leaf is held, for its drops
  }

  // ---- marks on the stems. They are drawn on a sheet of their own first, so a mark never leaves the stem
  function stems(C, S, px, draw) {
    const N = S.now, thick = S.fleshy; if (!(N.base || N.mould || N.crack || N.stemDark || N.dieback || N.sap || N.airRoots || thick && (N.dull || N.bleach || N.old || N.crease || N.rot))) return draw(px);
    const { W, H, PX, SOIL } = C, Z = PX / 3, Q = S.layer ??= new Uint32Array(W * H), { segs } = C.p; Q.fill(0); draw(Q); if (N.dieback) dead(C, S, Q);
    if (thick && N.dull) fade(S, Q, N.dull);
    if (N.crack) segs.forEach((q, i) => { if (!q.stub && q.kind === 'woody') bark(C, S, Q, i, N.crack); });
    if (thick) {
      if (N.old) { const top = SOIL - N.old * (GROUND - S.top) * PX * 0.72; for (let y = Math.max(0, Math.floor(top - 20 * Z)); y < H; y++) for (let x = 0, o = y * W; x < W; x++, o++) if (Q[o] && dith(x, y, (y - top) / (34 * Z) + 0.5 + (noise(x / 14 / Z, 3.5, S.seed) - 0.5))) Q[o] = blend(Q[o], c.pale, isDark(S, Q[o]) ? 0.45 : 0.85); }
      if (N.crease) segs.forEach((s, i) => { if (!s.stub && s.kind === 'fleshy') folds(C, S, Q, i, N.crease); });
      if (N.crack) for (const a of S.anchors) if (a.at < 0.25 + 0.7 * N.crack && (segs[a.seg].kind !== 'woody' || a.w < 2.2)) split(C, S, Q, a, N.crack);
      if (N.bleach) { outline(S, Q); const few = S.anchors.length < 8; for (const a of S.anchors) { const k = clamp(N.bleach * 1.5 - (1 - a.up) * 1.6 - a.at * (few ? 0.3 : 0.75)); if (k > 0.02) blot(C, S, Q, a, a.w * PX * mix(0.1, few ? 0.19 : 0.25, k), 1.5); } }
    }
    if (N.stemDark) { outline(S, Q); const done = S.done ??= new Uint8Array(W * H), all = patches(C, S); done.fill(0); all.forEach((a, i) => { const k = clamp(N.stemDark * 1.6 - 0.75 * i / all.length); if (k > 0.02) patch(C, S, Q, a, Math.max(1.5, wideOf(a, k) * PX), done); }); }
    if (thick && N.rot) { outline(S, Q); const all = S.anchors.flatMap(a => [0, 1, 2].map(q => [a, a.id * 3 + q])).sort((a, b) => hash(a[1], 91, S.seed) - hash(b[1], 91, S.seed)).slice(0, 13); all.forEach(([a, n], i) => { const k = clamp((N.rot * 1.15 - i / all.length) / 0.25); if (k > 0) pit(C, S, Q, { ...a, v: clamp(a.v + (hash(n, 92, S.seed) - 0.5) * 0.7), f: 1.5 * (hash(n, 93, S.seed) - 0.5) }, PX * mix(0.7, 1.35, hash(n, 94, S.seed)) * (0.5 + 0.5 * k)); }); }
    if (N.base) { const top = SOIL - rise(C, S); for (let y = Math.max(0, Math.floor(top - 12 * Z)); y < H; y++) for (let x = 0, o = y * W; x < W; x++, o++) if (Q[o] && dith(x, y, (y - top + (noise(x / 7 / Z, 5.5, S.seed) - 0.5) * 16 * Z) / (14 * Z) + 0.35)) Q[o] = blend(Q[o], c.wet, isDark(S, Q[o]) ? 0.75 : 0.5); }
    if (N.sap) sap(C, S, Q);
    if (N.mould) { const D = S.far ??= new Float32Array(W * H); for (let o = 0; o < D.length; o++) D[o] = Q[o] ? 0 : 99; }      // where the stems are, for the mould
    for (let o = 0; o < Q.length; o++) if (Q[o]) px[o] = Q[o]; if (N.airRoots) airRoots(C, S, px);
  }
  function fade(S, Q, k) {      // both colours of a stem close in on one dull tone
    const to = new Map(); for (const q of Object.values(S.stemInk)) { const D = blend(q.D, q.mid, 0.72 * k), L = blend(q.L, q.mid, 0.72 * k); to.set(q.D, D); to.set(q.L, L); S.dark.add(D); S.light.add(L); } for (let o = 0; o < Q.length; o++) if (Q[o]) Q[o] = to.get(Q[o]) ?? Q[o];
  }
  const outline = (S, Q) => { const old = S.copy ??= new Uint8Array(Q.length); for (let o = 0; o < old.length; o++) old[o] = Q[o] ? 1 : 0; return old; };      // where the stems are, before marks
  function blot(C, S, Q, a, r, long = 1) {      // a patch with a wavering outline, lengthwise on its stem
    const [x0, y0] = spot(C, a), A = C.ps.abs[a.seg], ca = Math.cos(A), sa = Math.sin(A), R = r * long * 1.4, { W, H } = C, old = S.copy, K = S.stemInk[C.p.segs[a.seg].kind], fill = K.bright, rim = blend(K.L, K.bright, 0.5); for (let y = Math.max(0, Math.floor(y0 - R)); y <= Math.min(H - 1, y0 + R); y++) for (let x = Math.max(0, Math.floor(x0 - R)); x <= Math.min(W - 1, x0 + R); x++) { const o = y * W + x; if (!old[o] || !old[o - 2] || !old[o + 2] || !old[o - 2 * W] || !old[o + 2 * W]) continue; const u = ((x - x0) * ca + (y - y0) * sa) / long, v = -(x - x0) * sa + (y - y0) * ca, d = Math.hypot(u, v) - r * (0.55 + 0.9 * noise(u / r * 1.7 + 20, v / r * 1.7 + 20, S.seed + a.id)); if (d < -2.5) Q[o] = fill; else if (d < 2 && Q[o] !== fill) Q[o] = dith(x, y, (2 - d) / 4.5) ? fill : d < 0 ? rim : Q[o]; }
  }
  const wideOf = (a, k) => Math.min(a.w * mix(0.12, 0.34, k), mix(2, 6.5, k));
  function patches(C, S) {      // only so many that about half of the stem stays sound, even at the worst
    if (S.patched && S.patched.of === S.anchors) return S.patched.list; const { segs } = C.p, on = new Set(S.anchors.map(a => a.seg)), all = [...on].reduce((q, i) => q + segs[i].len * Math.min(1, C.ps.g[i]) * S.anchors.find(a => a.seg === i).w, 0), list = []; let sum = 0; for (const a of [...S.anchors].sort((a, b) => a.at - b.at)) { const z = 4.7 * wideOf(a, 1) ** 2; if (list.length > 1 && sum + z > all * 0.5) continue; sum += z; list.push(a); } S.patched = { of: S.anchors, list }; return list;
  }
  function patch(C, S, Q, a, r, done) {      // a dark patch with a wavering outline, in which the stem's own pattern can still be seen
    const long = 1.5, [x0, y0] = spot(C, a), A = C.ps.abs[a.seg], ca = Math.cos(A), sa = Math.sin(A), R = r * long * 1.4, { W, H } = C, old = S.copy, K = S.stemInk[C.p.segs[a.seg].kind], dim = blend(K.L, K.hot, 0.62);
    for (let y = Math.max(0, Math.floor(y0 - R)); y <= Math.min(H - 1, y0 + R); y++) for (let x = Math.max(0, Math.floor(x0 - R)); x <= Math.min(W - 1, x0 + R); x++) { const o = y * W + x; if (!old[o] || done[o]) continue; const u = ((x - x0) * ca + (y - y0) * sa) / long, v = -(x - x0) * sa + (y - y0) * ca, d = Math.hypot(u, v) - r * (0.55 + 0.9 * noise(u / r * 1.7 + 20, v / r * 1.7 + 20, S.seed + a.id)); if (d < -1.2 || d < 1.6 && dith(x, y, (1.6 - d) / 3.2)) { Q[o] = isDark(S, Q[o]) ? K.hot : dim; done[o] = 1; } }
  }
  function pit(C, S, Q, a, r) {      // rot: a small round hole with a pale ring, the same all over the plant, so it is never mistaken for a patch
    const { W, H } = C, [x0, y0] = spot(C, a), K = S.stemInk[C.p.segs[a.seg].kind], R = Math.max(1.3, r), ring = R + Math.max(1, 0.45 * C.PX); for (let y = Math.max(0, Math.floor(y0 - ring)); y <= Math.min(H - 1, y0 + ring); y++) for (let x = Math.max(0, Math.floor(x0 - ring)); x <= Math.min(W - 1, x0 + ring); x++) { const o = y * W + x, d = Math.hypot(x - x0, y - y0); if (S.copy[o] && d <= ring) Q[o] = d <= R ? K.hot : K.bright; }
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

  // ---- roots. Drawn by RootRender; here only how bad it is, and the colours of dead roots, from the roots' own
  function roots(C, S) {
    const N = S.now, q = k => Math.ceil(N[k] * 100) / 100, thin = q('rootThin'), tips = q('rootTips'), dark = q('rootDark'); if (!(thin || tips || dark)) return null; const r = C.p.roots.c;
    if (!S.rootInk) { const tone = (v, l, q) => { const [h, s] = hsl(ink(v)); return color(h, Math.min(q, s), l); }; S.rootInk = [[tone(r.light, 0.4, 0.16), tone(r.dark, 0.13, 0.2)], [tone(r.light, 0.24, 0.5), tone(r.dark, 0.09, 0.5)]]; }
    return { thin, tips, dark, young: 1 - C.t, seed: S.seed, inks: S.rootInk, key: [thin, tips, dark].join() };
  }

  // ---- what lies on top
  function over(C, S, px, g) { const N = S.now; if (g && (N.base || N.old && S.fleshy)) buried(C, S, px, g); if (N.mould) mould(C, S, px, N.mould); if (N.beads) drops(C, S, px); }
  function buried(C, S, px, g) {      // the stain and the fading go on a little below the surface
    const Z = C.PX / 3, wet = !!S.now.base, k = wet ? S.now.base : S.now.old, to = Math.min(C.H, C.SOIL + Math.round(14 * Z)); for (let y = C.SOIL - Math.round(4 * Z); y < to; y++) for (let x = 0, o = y * C.W; x < C.W; x++, o++) if (y >= g.top[x] && px[o] !== g.back[o] && dith(x + 1, y, k * (1.1 - (y - C.SOIL) / (14 * Z)))) px[o] = blend(px[o], wet ? c.wet : c.pale, y < C.SOIL ? 0 : 0.75);
  }
  // mould: a lumpy mass that grows over parts of the plant and stands out at their sides. It lies over whatever grows there
  function mould(C, S, Q, k) {
    const { W, H, PX, SOIL } = C, Z = PX / 3, size = W * H, D = S.far, M = S.mass ??= new Float32Array(size); M.fill(0);
    for (let y = 1, o = W; y < H - 1; y++) for (let x = 0; x < W; x++, o++) { const v = Math.min(D[o - 1] + 1, D[o - W] + 1, D[o - W - 1] + 1.41, D[o - W + 1] + 1.41); if (v < D[o]) D[o] = v; } for (let o = size - W - 1; o >= W; o--) { const v = Math.min(D[o + 1] + 1, D[o + W] + 1, D[o + W + 1] + 1.41, D[o + W - 1] + 1.41); if (v < D[o]) D[o] = v; }
    S.spores.forEach((a, i) => {
      const grown = clamp(k * 1.6 - i / S.spores.length * 0.6); if (grown < 0.05) return; const l = a.l; if (l && (l.k < 0.2 || l.shed)) return; const out = l ? l.map.reach * l.k * 0.45 : 0, [x0, y0] = l ? [l.X + Math.cos(l.A) * out, l.Y + Math.sin(l.A) * out] : spot(C, a), A = l ? l.A : C.ps.abs[a.seg], ca = Math.cos(A), sa = Math.sin(A), g = Math.sqrt(grown), across = g * PX * clamp(a.w * 0.3, 2.6, 5.5), along = across * mix(1, 1.6, hash(a.id, 1, S.seed)) + PX * g, thick = g * PX * clamp(0.9 + a.w * 0.04, 1, 1.5), R = Math.max(across, along) * 1.5;
      for (let y = Math.max(1, Math.floor(y0 - R)); y <= Math.min(SOIL, y0 + R); y++) for (let x = Math.max(1, Math.floor(x0 - R)); x <= Math.min(W - 2, x0 + R); x++) { const o = y * W + x, off = l ? 0 : D[o]; if (off > thick * 1.6) continue; const u = ((x - x0) * ca + (y - y0) * sa) / along, v = (-(x - x0) * sa + (y - y0) * ca) / across, n = noise(x / 6 / Z + a.id * 9, y / 6 / Z, S.seed), e = Math.min(1.25 - Math.hypot(u, v) - (1 - n) * 0.7, (thick * (0.5 + 1.1 * n) - off) / across + 0.02); if (e > M[o]) M[o] = e; }
    });
    // a thin grey bloom: dot by dot, denser toward the middle, and it takes on some of the colour below it, so the plant still shows
    for (let y = 2; y <= Math.min(H - 3, SOIL); y++) for (let x = 2, o = y * W + 2; x < W - 2; x++, o++) {
      if (!(M[o] > 0) || !dith(x, y, 0.2 + 0.62 * clamp(M[o] / 0.45) + 0.3 * (hash(x, y, S.seed) - 0.5))) continue; const up = noise((x - 2) / 5 / Z, (y - 2) / 5 / Z, S.seed + 5) - noise((x + 2) / 5 / Z, (y + 2) / 5 / Z, S.seed + 5); Q[o] = D[o] > 0 && Q[o] === 0xffffffff ? c.mouldMid : blend(Q[o], hash(x, y, S.seed + 2) < 0.06 ? c.mouldDark : up > -0.03 ? c.mould : c.mouldMid, 0.72); }
  }

  const lum = v => (0.3 * (v & 255) + 0.59 * (v >> 8 & 255) + 0.11 * (v >> 16 & 255)) / 255, WHITE = 0xffffffff, BLACK = ink('#0d0f10'), half = (s, w) => s.shape ? blobHalf(s, 0.5, 1, w) : w / 2, part = (S, l) => clamp(0.8 + 0.4 * hash(l.i, 5, S.own));
  function breadth(map) { const { m, w, h } = map; let best = 0; for (let i = 0; i < w; i += 2) { let run = 0; for (let j = 0; j < h; j++) { if (m[j * w + i]) { if (++run > best) best = run; } else run = 0; } } return best / SS; }

  // ---- dark veins (veins). The leaf's own ones; a leaf without any gets plain ones. They darken from the stalk outward and bleed a little into the blade
  function veinMap(C, l, map, q, Z) {
    const c = l.veined; if (c && c.of === map && c.q === q) return c.map; const { m, w, h } = map, kept = l.veinsAt && l.veinsAt.of === map ? l.veinsAt : l.veinsAt = { of: map, ...veinsAt(l, map, Z) }, { d, geo, big } = kept;
    const out = new Uint8Array(w * h), from = (map.back + map.stalk) * SS;
    for (let j = 0, o = 0; j < h; j++) for (let i = 0; i < w; i++, o++) { if (!m[o] || (geo ? geo.id[o] === geo.STALK : i < from)) continue; const k = ease((q * 1.5 - Math.abs(i - from) / (w - from)) / 0.5); if (k <= 0) continue; const core = (0.2 + 0.14 * big) * k, soft = 0.3 * big * k; if (d[o] <= core) out[o] = 1 + LEVELS; else if (d[o] < core + soft) out[o] = 1 + Math.round(LEVELS * 0.62 * (1 - (d[o] - core) / soft)); }
    l.veined = { of: map, q, map: { ...map, m: out, wide: null, sides: null, near: null, polar: null } }; return l.veined.map;
  }
  // how far every place on the leaf is from its nearest vein, and how wide the veins may get
  function veinsAt(l, map, Z) {
    const { m, w, h } = map, src = l.map.src, d = new Float32Array(w * h).fill(99); let geo = null;
    if (src && map === l.map) { const { g, size, leaf } = src, own = !['none', 'midrib', 'ribs', 'wander'].includes(g.v.lay); geo = LeafShape.build({ ...g, v: { ...(size < 70 ? { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.b.out === 'needle' ? 'midrib' : 'feather', n: 0, sub: false } : own ? g.v : { ...g.v, lay: g.b.kind === 'radial' ? 'fan' : g.b.out === 'needle' ? 'midrib' : 'feather', n: Math.min(g.v.n, 0.5) }), style: 'fine' } }, size, leaf); if (!geo.vd || geo.w !== w || geo.h !== h) geo = null; }
    let any = false; if (geo) for (let o = 0; o < d.length; o++) if (m[o] && geo.id[o] && geo.vd[o] <= 0.15) { d[o] = 0; any = true; } if (!any && l.v.g.str === 'single') for (let i = 0, j = h >> 1; i < w; i++) { if (m[j * w + i]) d[j * w + i] = 0; } else if (!any) for (let i = 0; i < w; i++) for (let j = 0, from = -1; j <= h; j++) { const on = j < h && m[j * w + i]; if (on && from < 0) from = j; if (!on && from >= 0) { if (j - from > 2) d[((from + j) >> 1) * w + i] = 0; from = -1; } }      // too small for veins: a line along its middle
    const A = 1 / SS, G = Math.SQRT2 / SS, at = (o, r, v) => { if (d[r] + v < d[o]) d[o] = d[r] + v; }; for (let j = 1; j < h; j++) for (let i = 1, o = j * w + 1; i < w - 1; i++, o++) { at(o, o - 1, A); at(o, o - w, A); at(o, o - w - 1, G); at(o, o - w + 1, G); } for (let j = h - 2; j >= 0; j--) for (let i = w - 2, o = j * w + i; i > 0; i--, o--) { at(o, o + 1, A); at(o, o + w, A); at(o, o + w + 1, G); at(o, o + w - 1, G); }
    const all = m.reduce((n, v) => n + (v ? 1 : 0), 0); let big = clamp(breadth(map) / 26, 0.3, 1.25) * Z; for (let t = 0; t < 5; t++) { const lim = 0.2 + 0.14 * big; let n = 0; for (let o = 0; o < d.length; o++) if (m[o] && d[o] <= lim) n++; if (n < all * 0.34) break; big *= 0.6; }      // never so wide that the leaf is mostly dark
    return { d, geo: geo && { id: geo.id, STALK: geo.STALK }, big };
  }
  function veins(C, S, px, l, m, map) {
    const k = S.now.veins * part(S, l), q = Math.ceil(k * 16) / 16; if (!q || l.k < 0.3) return; const K = S.leafInk, dry = (v, dark) => l.dry > 0 ? Life.dry(v, l.dry, dark) : v, L = blend(blend(K.L, WHITE, 0.25 * k), K.L, 1 - k); LR.drawBent(px, C.W, C.H, veinMap(C, l, map, q, C.PX / 3), l.X, l.Y, l.A + m.turn, m, dry(blend(K.D, K.hot, 0.8), true), dry(L, false), false, Math.max(0.04, l.k), 0);
  }

  // ---- drops on leaves (beads). From a place on the flat leaf to the screen, the same bend as LeafRender.drawBent
  function onScreen(map, l, m, i, j) {
    const scale = Math.max(0.04, l.k), s = map.stalk * scale, B = Math.max(1, map.reach * scale - s), lim = 0.85 / (map.H / 2 * scale), cap = x => clamp(x, -lim, lim), ks = s > 2 ? cap(m.stalk / s) : 0, kb = cap((m.blade + (s > 2 ? 0 : m.stalk)) / B), arc = (u, k) => k ? [Math.sin(k * u) / k, (1 - Math.cos(k * u)) / k] : [u, 0];
    const u = (i / SS - map.back) * scale, v = (j - map.h / 2) / SS * scale * Math.max(0.3, m.narrow ?? 1); let x = u, y = 0, a = 0; if (u > 0 && u < s) { [x, y] = arc(u, ks); a = ks * u; } else if (u >= s) { const [px, py] = arc(s, ks), [X, Y] = arc(u - s, kb), h = ks * s; x = px + X * Math.cos(h) - Y * Math.sin(h); y = py + X * Math.sin(h) + Y * Math.cos(h); a = h + kb * (u - s); }
    x -= Math.sin(a) * v; y += Math.cos(a) * v; const A = l.A + m.turn, c = Math.cos(A), q = Math.sin(A); return [l.X + x * c - y * q, l.Y + x * q + y * c];
  }
  // Most are beads lying on the leaves, a few hang from an edge. Chosen once for the whole plant, only where a leaf can be seen, and never too close: so neither many tiny leaves nor a few large ones decide how many there are
  const MANY = 70, APART = 6, HANG = 4, FAR = 24;
  function wet(C, S) {
    const { PX, W, SOIL } = C, all = [], tips = [], seen = (l, x, y) => { const q = PlantView.pick(C, x, y, 0); return !!q && q.item.l === l; }, far = (list, a, d) => list.every(b => Math.hypot(a.x - b.x, a.y - b.y) > d * PX);
    for (const l of C.all) {
      const q = l.held; if (!q || l.k < 0.5) continue; const { m: M, w, h, back, stalk } = q.map, from = (back + stalk) * SS + 2, d = edge(q.map), cell = Math.max(2, 4 * PX * SS), best = new Map(); let tip = null;
      for (let j = 1; j < h - 1; j++) for (let i = Math.ceil(from); i < w - 1; i++) { const o = j * w + i; if (!M[o]) continue; if (!tip || i > tip.i) tip = { l, i, j }; const a = Math.floor(i / cell), b = Math.floor(j / cell), key = a * 999 + b, v = Math.min(d[o], 1.3 * PX) + PX * 1.2 * hash(i, j, S.own + l.i), z = best.get(key); if (!z || v > z.v) best.set(key, { l, i, j, v, room: d[o] }); }      // somewhere in every little field of the leaf, away from its edge
      for (const z of best.values()) { [z.x, z.y] = onScreen(q.map, l, q, z.i, z.j); if (z.y < SOIL - 2 * PX) all.push({ ...z, rank: hash(l.i * 50 + z.i, z.j, S.own + 1) }); }
      if (tip) { [tip.x, tip.y] = onScreen(q.map, l, q, tip.i, tip.j); if (Math.sin(l.A + m0(q)) > -0.1 && tip.x > 3 && tip.x < W - 4 && tip.y < SOIL - 6 * PX) tips.push({ ...tip, rank: hash(l.i, 8, S.own) }); }
    }
    const order = (a, b) => a.rank - b.rank, beads = [], hung = []; for (const a of all.sort(order)) { if (beads.length >= MANY) break; if (far(beads, a, APART) && seen(a.l, a.x, a.y)) beads.push(a); } for (const a of tips.sort(order)) { if (hung.length >= HANG) break; if (far(hung, a, FAR)) hung.push(a); }
    const on = new Map(); beads.forEach((a, n) => { const o = hash(a.l.i * 7 + a.i, a.j, S.own + 4), z = { ...a, at: n / beads.length * 0.6, r: Math.min(mix(1, 2.3, o * o), Math.max(0.9, a.room / PX * 1.05)) }; if (!on.has(a.l)) on.set(a.l, []); on.get(a.l).push(z); }); return { on, hung: hung.map((a, n) => ({ ...a, at: 0.25 + n * 0.1, r: mix(0.85, 1.1, hash(n, 6, S.own)) })) };
  }
  const m0 = q => q.turn + (q.stalk || 0) + (q.blade || 0);
  const size = (S, a) => ease((S.now.beads - a.at) / 0.4);
  const big = C => Math.max(C.PX, 2.3);      // on a small picture the drops stay a little larger than true, or they would vanish
  function beads(C, S, px, l, only) {
    const list = S.wet && S.wet.on.get(l); if (!list || l.k < 0.3) return; const q = l.held, { m: M, w, h } = q.map; for (const a of list) { const g = size(S, a); if (g < 0.15 || a.i >= w || a.j >= h || !M[a.j * w + a.i]) continue; const [x, y] = onScreen(q.map, l, q, a.i, a.j); bead(C, px, x, y, Math.max(1, big(C) * a.r * mix(0.5, 1, g) * l.k), S.leafInk.D, S.leafInk.L, only); }
  }
  function drops(C, S, px) {
    if (!S.wet || Math.abs(C.t - S.wetAt) > 0.06 || C.t === 1 && S.wetAt < 1) { S.wetAt = C.t; S.wet = wet(C, S); for (const l of S.wet.on.keys()) beads(C, S, px, l, (x, y) => { const q = PlantView.pick(C, x, y, 0); return !!q && q.item.l === l; }); C.map = null; }      // in this first picture the leaves are already painted, so the beads must keep behind whatever covers them
    for (const a of S.wet.hung) { const g = size(S, a), q = a.l.held; if (g < 0.1 || a.l.k < 0.3 || !q) continue; const [x, y] = onScreen(q.map, a.l, q, a.i, a.j); drop(C, px, x, y - 0.3 * C.PX, big(C) * a.r * mix(0.5, 1, g), S.leafInk.D, S.leafInk.L); }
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

  // ---- stem tips die back (dieback): they shrivel into dry twigs and lose their leaves, flowers and fruit
  function ends(C, S, p, ps, here = leavesNow(C), sure = false) {      // the last stretch of stems that carry nothing further, about half of them
    const { segs } = p, axes = new Map(), on = i => !segs[i].stub && ps.g[i] > 0, L = i => Math.hypot(ps.ex[i] - ps.ax[i], ps.ey[i] - ps.ay[i]), blooms = new Set((p.buds || []).map(b => b.seg)), all = []; segs.forEach((s, i) => { if (on(i)) { if (!axes.has(s.axis)) axes.set(s.axis, []); axes.get(s.axis).push(i); } });
    for (const ids of axes.values()) { const last = ids[ids.length - 1]; if (segs[last].kids.some(on) || segs[last].pinned || segs[last].anchored) continue; const len = ids.reduce((n, i) => n + L(i), 0), up = GROUND - ps.ey[last]; if (sure && (len < 12 || up < 8) || len < 3 || up < 3) continue; if (segs[last].shape && ids.length < 2 && half(segs[last], ps.w[last]) > 14) continue; all.push({ ids, len, rank: hash(ids[0], 3, S.own) + (blooms.has(last) ? 0.5 : 0) + (len < 12 ? 1 : 0) }); }
    all.sort((a, b) => a.rank - b.rank); const picked = all.slice(0, Math.ceil(all.length * 0.55)), lost = new Map();
    for (const far of [26, 18, 12, 8]) {      // never so much that the plant would lose most of its leaves
      lost.clear(); picked.forEach((e, n) => { e.at = n / picked.length; e.far = Math.min(far, e.len * 0.55); e.segs = []; let to = 0; for (const i of [...e.ids].reverse()) { const l = L(i); if (to < e.far) e.segs.push({ i, to, L: l }); to += l; } for (const l of here) if (upon(segs, e, l)) lost.set(l, e.at); });
      if (lost.size <= Math.max(2, here.length * 0.4)) break; }
    return { ends: picked, lost };
  }
  const leavesNow = C => C.t < 1 ? [...C.early, ...C.list].filter(l => l.birth < C.t && !(l.gone < C.t)) : C.list;
  const upon = (segs, e, l) => { const q = e.segs.find(q => q.i === l.seg || segs[l.seg].stub && segs[l.seg].parent === q.i); return !!q && q.to + q.L * (1 - (l.seg === q.i ? l.t ?? 1 : 1)) < e.far; };      // does this leaf, or these flowers, sit on the dead stretch?
  const bareAt = (C, S, g) => { const k = S.now.dieback, e = k && g.seg >= 0 && S.ends.find(e => upon(C.p.segs, e, g)); return e ? gone(k, e.at) : 0; };
  const gone = (k, at) => ease((k - at * 0.5) / 0.4);
  const dies = (S, e) => ease((S.now.dieback - e.at * 0.5) / 0.5);
  // where the five new signs sit on the plant as it is now. A small, young plant has to do with less room
  function places5(C, S, p, ps) { const high = GROUND - S.top; Object.assign(S, ends(C, S, p, ps)); S.places = places(C, S, p, ps, Math.min(7, high * 0.2)); S.wounds = wounds(C, S, p, ps, Math.min(9, high * 0.35)); }
  // before anything else is worked out, the dead tips get their own thickness and bend back
  function revive(C, S) { const { p } = C; if (S.mine && p.droop === S.mine) p.droop = S.under; if (S.thinned) { for (const i of S.thinned) p.segs[i].wk = S.wk[i]; S.thinned = null; } }
  function shrivel(C, S) {
    const p = C.p, { segs } = p, n = segs.length; S.under = p.droop || null; const d = S.mine ??= new Float32Array(n); if (S.under && S.under !== d) d.set(S.under); else { S.under = null; d.fill(0); }
    for (const e of S.ends) { const k = dies(S, e); if (!k) continue; let before = 0; const flip = hash(e.ids[0], 9, S.own) < 0.5 ? -1 : 1; for (let z = e.segs.length - 1; z >= 0; z--) { const q = e.segs[z], s = segs[q.i], near = clamp(1 - (q.to + q.L * 0.4) / e.far), w = C.ps.w[q.i]; s.wk *= mix(1, s.shape ? 0.62 : s.kind === 'fleshy' ? 0.3 : 0.42, k * ease(near * 1.6)); if (s.shape || p.stilt) continue; const to = flip * (z & 1 ? 1 : -1) * k * mix(0.5, 1, Math.sqrt(near)) * mix(0.55, 0.95, hash(q.i, 10, S.own)) / (1 + Math.max(0, w - 3) * 0.12); d[q.i] += to - before; before = to; } }      // thin, and it turns sharply from side to side, like a dry twig
    S.thinned = S.ends.flatMap(e => e.segs.map(q => q.i)); p.droop = d; C.ps = pose(p, C.t, true);
  }
  function dead(C, S, Q) {
    const { W, H, PX, ps } = C, { segs } = C.p; for (const e of S.ends) { const k = dies(S, e); if (k) for (const q of e.segs) {
      const i = q.i, x0 = ps.ax[i] * PX, y0 = ps.ay[i] * PX, x1 = ps.ex[i] * PX, y1 = ps.ey[i] * PX, L = Math.hypot(x1 - x0, y1 - y0) || 1, c = (x1 - x0) / L, s = (y1 - y0) / L, r = (half(segs[i], ps.w[i]) + 1.2) * PX + 1;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - r)); y <= Math.min(H - 1, Math.max(y0, y1) + r); y++) for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - r)); x <= Math.min(W - 1, Math.max(x0, x1) + r); x++) {
        const o = y * W + x; if (!Q[o]) continue; const u = (x - x0) * c + (y - y0) * s, v = Math.abs(-(x - x0) * s + (y - y0) * c); if (u < -1 || u > L + r || v > r) continue; const to = q.to * PX + L - u, line = e.far * PX * k; if (!dith(x, y, (line - to) / (5 * PX / 3) + 0.5)) continue; const was = Q[o]; if (was === DRY || was === DRYL) continue; Q[o] = S.dark.has(was) || lum(was) < 0.42 ? DRY : DRYL; } } }
  }
  const DRY = Life.dry(ink('#2b2622'), 1, true), DRYL = Life.dry(ink('#cfc6b4'), 1, false);

  // how much of this place is behind leaves: marks sit where they can be seen
  const hidden = (C, x, y) => C.list.reduce((n, l) => { if (!l.front) return n; const r = l.L, mx = l.x + Math.cos(l.a) * r * 0.55, my = l.y + Math.sin(l.a) * r * 0.55; return n + (Math.hypot(x - mx, y - my) < Math.max(3, r * 0.5) ? 1 : 0); }, 0);

  // ---- roots from the stem (airRoots), in little groups, outward first and then down
  function places(C, S, p, ps, low) {      // low: how high above the soil they start
    const { segs } = p, all = []; segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0)) return; const n = Math.max(1, Math.round(s.len / 5)); for (let q = 0; q < n; q++) { const v = (q + 0.2 + 0.6 * hash(i, q, S.own)) / n, y = mix(ps.ay[i], ps.ey[i], v), up = GROUND - y; if (up < low) continue; all.push({ i, v, up, y, x: mix(ps.ax[i], ps.ex[i], v), behind: hidden(C, mix(ps.ax[i], ps.ex[i], v), y) }); const a = all[all.length - 1]; a.rank = hash(i, q + 40, S.own) + up / 70 + (s.order > 1 ? 0.4 : 0) + 0.5 * Math.min(2, a.behind); } });
    all.sort((a, b) => a.rank - b.rank); const nodes = []; for (const a of all) if (nodes.length < 7 && nodes.every(b => Math.hypot(a.x - b.x, a.y - b.y) > 7)) nodes.push(a); const out = [];
    nodes.forEach((a, n) => { const many = 2 + Math.floor(hash(n, 50, S.own) * 2.4); for (let q = 0; q < many; q++) out.push({ ...a, v: clamp(a.v + (hash(n, q + 60, S.own) - 0.5) * 3.4 / Math.max(3, segs[a.i].len)), side: q & 1 ? -1 : 1, len: mix(4.5, 10, hash(n, q + 70, S.own)), ...way(p, ps, a, q & 1 ? -1 : 1, hash(n, q + 80, S.own) - 0.5), wave: hash(n, q + 90, S.own), at: n / nodes.length * 0.5 + q * 0.06 }); }); return out;
  }
  // which way a root leaves the stem and how it bends down, worked out once at rest. Both follow the stem when it moves, so a root never flips over
  function way(p, ps, a, side, tilt) {
    const [mx, my] = LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f: 0 }), [x, y] = LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f: side * 0.8 }); let out = Math.hypot(x - mx, y - my) < 0.05 ? ps.abs[a.i] + side * PI / 2 : Math.atan2(y - my, x - mx); out += tilt * 0.9; if (Math.sin(out) < -0.5) out += wrap(DOWN - out) * 0.35; return { rel: out - ps.abs[a.i], bend: wrap(DOWN - out) * 0.72 };
  }
  function airRoots(C, S, px) {
    const { W, H, PX, ps, SOIL } = C, Z = PX / 3, r = C.p.roots && C.p.roots.c, L = r ? blend(ink(r.light), WHITE, 0.72) : ink('#ece6d6'), D = r ? blend(ink(r.dark), BLACK, 0.35) : BLACK, lay = [[], []];
    for (const a of S.places) {
      const g = ease((S.now.airRoots - a.at) / 0.4); if (g < 0.06) continue; const [x0, y0] = LeafPlan.spot(C.p, ps, { seg: a.i, t: a.v, f: a.side * 0.8 }), out = ps.abs[a.i] + a.rel;
      let x = x0 * PX, y = y0 * PX; const n = Math.ceil(a.len * g * PX / 0.6), full = a.len * PX / 0.6; for (let q = 0; q <= n; q++) { const t = q / full, h = out + a.bend * ease(t * 1.15) + Math.sin(t * 7 + a.wave * 6) * 0.28; if (y > SOIL - 2 || x < 2 || x > W - 3) break; lay[0].push([x, y, Math.max(0.55, mix(1.35, 0.6, q / Math.max(1, n)) * Z)]); x += Math.cos(h) * 0.6; y += Math.sin(h) * 0.6; }
    }
    const disc = (x, y, r, c) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r) px[Y * W + X] = c; }; for (const [x, y, r] of lay[0]) disc(x, y, r + Math.max(0.9, 0.9 * Z), D); for (const [x, y, r] of lay[0]) disc(x, y, r, L);
  }

  // ---- sap runs down from small wounds (sap)
  const THIN = 4.5;      // a stem thinner than this has no face to run down on: there the sap runs along its edge, outside
  // the way along a thin stem, downhill, on the side that hangs lower
  function run(p, ps, a) {
    const { segs } = p, at = [], s0 = segs[a.i], down = ps.ey[a.i] > ps.ay[a.i] + 0.01, low = f => LeafPlan.spot(p, ps, { seg: a.i, t: a.v, f })[1], side = Math.abs(low(1) - low(-1)) < 0.02 ? (a.f < 0 ? -1 : 1) : low(1) > low(-1) ? 1 : -1, all = 11 + 9 * a.long; let i = a.i, v = a.v, gone = 0;
    while (gone < all) { const s = segs[i], y = mix(ps.ay[i], ps.ey[i], v); if (GROUND - y < 3) break; at.push({ seg: i, v, side }); const d = 0.35 / Math.max(0.5, s.len); v += down ? d : -d; gone += 0.35; if (v >= 0 && v <= 1) continue; const next = down ? s.kids.find(c => !segs[c].stub && segs[c].axis === s0.axis) : s.parent; if (next === undefined || next < 0 || segs[next].stub || segs[next].axis !== s0.axis || ps.w[next] >= THIN * 1.5) break; i = next; v = down ? 0 : 1; } return at;
  }
  function wounds(C, S, p, ps, low) {
    const { segs } = p, all = []; segs.forEach((s, i) => { if (s.stub || !(ps.g[i] > 0)) return; const w = 2 * half(s, ps.w[i]); if (w < 0.6) return; const n = Math.max(1, Math.round(s.len * Math.max(1, w / 8) / 7)); for (let q = 0; q < n; q++) { const v = 0.1 + 0.8 * hash(i, q + 11, S.own), y = mix(ps.ay[i], ps.ey[i], v); if (GROUND - y < low) continue; all.push({ i, v, f: 1.1 * (hash(i, q + 12, S.own) - 0.5), w, x: mix(ps.ax[i], ps.ex[i], v), y, behind: hidden(C, mix(ps.ax[i], ps.ex[i], v), y), long: mix(0.6, 1, hash(i, q + 14, S.own)) }); const a = all[all.length - 1]; a.rank = 0.6 * hash(i, q + 13, S.own) - Math.min(w, 8) / 6 + 0.45 * Math.min(2, a.behind) - Math.min(40, GROUND - y) / 90; } });
    all.sort((a, b) => a.rank - b.rank); const out = []; for (const a of all) if (out.length < 4 && out.every(b => Math.abs(a.y - b.y) > 30 || Math.abs(a.x + a.f * a.w * 0.46 - b.x - b.f * b.w * 0.46) > 5)) out.push({ ...a, n: out.length, run: a.w < THIN ? run(p, ps, a) : null }); return out;
  }
  // it follows the stem as water would: straight down, sliding along the lower side where the stem leans, and hangs where the stem ends
  function sap(C, S, Q) {
    const { W, H, PX, SOIL } = C, Z = PX / 3, mask = S.within ??= new Uint8Array(W * H), on = (x, y) => { x = Math.round(x); y = Math.round(y); return x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x]; }; for (let o = 0; o < mask.length; o++) mask[o] = Q[o] ? 1 : 0;
    const dots = [], lip = []; for (const a of S.wounds) { const g = ease((S.now.sap - a.n * 0.09) / 0.55); if (g < 0.05) continue; if (a.run) { edgeRun(C, S, a, g, lip); continue; } const [sx, sy] = LeafPlan.spot(C.p, C.ps, { seg: a.i, t: a.v, f: a.f }), thick = Z * clamp(1.15 + a.w * 0.07, 1.2, 2.1), many = Math.round(g * a.long * PX * clamp(16 + a.w * 1.4, 16, 34)); let x = sx * PX, y = sy * PX, hang = 0, path = [[x, y]]; dots.push([x, y, thick * 1.5]);
      for (let q = 0; q < many && y < SOIL - 3; q++) { y += 1; if (!on(x, y)) { let to = 0; for (let z = 1; z <= 3 * Z + 1 && !to; z++) to = on(x - z, y) ? -z : on(x + z, y) ? z : 0; if (to) x += Math.sign(to) * Math.min(1, Math.abs(to)); else if (++hang > 3.5 * Z) break; } else x += Math.cos(q / (9 * Z) + a.n * 2) * 0.12; path.push([x, y]); }
      const end = path.length - 1; path.forEach(([x, y], q) => { const left = (end - q) / Z; dots.push([x, y, thick * (mix(1, 0.62, q / path.length) + 0.95 * clamp(1 - left / 4.5) ** 0.7), q > end * 0.15 && left > 7 && Math.sin(q / (3.2 * Z) + a.n) > -0.3, q === end]); }); }
    const disc = (x, y, r, f) => { for (let Y = Math.max(0, Math.floor(y - r)); Y <= Math.min(H - 1, y + r + 1); Y++) for (let X = Math.max(0, Math.floor(x - r)); X <= Math.min(W - 1, x + r + 1); X++) if ((X - x) ** 2 + (Y - y) ** 2 <= r * r) f(Y * W + X); }, put = (x, y, r, c) => disc(x, y, r, o => { Q[o] = c; }), glint = blend(BLACK, WHITE, 0.6), ring = Math.max(0.9, 0.8 * Z), soft = blend(Object.values(S.stemInk)[0].L, Object.values(S.stemInk)[0].D, 0.25);
    for (const [x, y, r] of dots) disc(x, y, r + ring, o => { if (mask[o] === 1) { mask[o] = 2; if (lum(Q[o]) < 0.5) Q[o] = blend(Q[o], soft, 0.6); } });      // on a dark stem the sap needs a quiet lighter edge; on a light one nothing
    for (const [x, y, r] of [...dots, ...lip]) put(x, y, r, BLACK); for (const [x, y, r, shine, last] of [...dots, ...lip]) if (last) put(x - r * 0.3, y - r * 0.3, Math.max(0.7, r * 0.34), WHITE); else if (shine) put(x - r * 0.35, y, Math.max(0.5, 0.35 * Z), glint);      // a glint, because it is wet
  }
  function edgeRun(C, S, a, g, out) {
    const { PX } = C, Z = PX / 3, end = Math.floor((a.run.length - 1) * g), thick = Z * 1.5; let last = null; for (let q = 0; q <= end; q++) { const b = a.run[q], [x, y] = LeafPlan.spot(C.p, C.ps, { seg: b.seg, t: b.v, f: b.side }), [mx, my] = LeafPlan.spot(C.p, C.ps, { seg: b.seg, t: b.v, f: 0 }), L = Math.hypot(x - mx, y - my) || 1, t = q / Math.max(1, end), r = thick * mix(1, 0.7, t) * (1 + 0.3 * Math.sin(q * 0.62 + a.n * 2)), to = [x * PX + (x - mx) / L * r * 0.75, y * PX + (y - my) / L * r * 0.75]; if (!q) out.push([to[0], to[1], thick * 1.45]); if (last) { const n = Math.ceil(Math.hypot(to[0] - last[0], to[1] - last[1])); for (let z = 1; z <= n; z++) out.push([mix(last[0], to[0], z / n), mix(last[1], to[1], z / n), r, q < end - 4 && Math.sin(q * 0.62 + a.n * 2) > 0.5]); } last = to; if (q === Math.floor(a.run.length * 0.45) && end > q + 6) { const n = Math.ceil(4 * Z * g); for (let z = 1; z <= n; z++) out.push([to[0], to[1] + z, thick * mix(0.6, 1.1, z / n), false, z === n]); } }      // a second drop on the way
    if (last) { const n = Math.ceil(2.6 * Z * g); for (let z = 1; z <= n; z++) out.push([last[0], last[1] + z, thick * mix(0.8, 1.6, z / n), false, z === n]); }      // and hangs as a drop at its end
  }

  return { KEYS, SIGNS, attach, set, follow, restless, sets, seen, fits, every, causes, alone };
})();
if (typeof module !== 'undefined') module.exports = Signs;
