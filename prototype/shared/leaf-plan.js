// Leaf plan: how big a plant's leaves are, how many it gets and which of the stem's places they take.
// The skeleton (stem-engine.js) offers one place at every node, often hundreds. This module picks:
//   size:      the generator's leaf size, on the leaf sheet's scale (tiny 5 .. giant 100 plant pixels)
//   allowance: a total leaf area = the room around the stems × how full the plant is. Big leaves spend it fast.
//   habit:     which places keep their leaf (shoot ends, crown, clumps…)
// The skeleton is never changed. Classic script; needs stem-engine.js, leaf-shape.js and leaf-vary.js.
'use strict';
const LeafPlan = (() => {
  const LS = typeof LeafShape !== 'undefined' ? LeafShape : require('./leaf-shape.js'), LV = typeof LeafVary !== 'undefined' ? LeafVary : require('./leaf-vary.js');
  const OLD = { none: 7, tiny: 4, small: 7, medium: 11, large: 17, huge: 26 };      // the skeleton's own leaf sizes, only used to read how one leaf compares with the plant's usual one
  const MAX = 90, MAX_TINY = 240, CELL = 4;
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const pickOf = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[e.length - 1][0]; };

  // ---------------------------------------------------------------- the few fixed rules, applied before the skeleton is built
  const LEAF_BODIED = ['rosette', 'tuft', 'leaf rosette', 'bulb', 'corm', 'tuber', 'rhizome', 'periscope', 'lantern', 'palm-like'];      // little is left of these without leaves
  const FLESHY = ['leaf rosette', 'strings'];
  function prepare(gen) {
    const { P, sub, odds } = gen;
    if (P.leaf === 'none' && LEAF_BODIED.includes(sub)) { const [lv, p] = odds.leaf; P.leaf = pickOf(Object.fromEntries(lv.map((l, i) => [l, l === 'none' ? 0 : p[i]])), rndOf(gen.seed)('leafed')); }
    if (FLESHY.includes(sub)) P.lflesh = 'fleshy';
    return gen;
  }

  // The skeleton's sizes were chosen for plain placeholder leaves. These show more, so many plants go one size up.
  const UP_ONE = { tiny: ['small', 0.45], small: ['medium', 0.45], medium: ['large', 0.35], large: ['huge', 0.2] };

  // ---------------------------------------------------------------- how full: 1 = the leaves' area equals the room around the stems
  const NUDGE = {
    water: { arid: 0.55, dry: 0.75, moist: 1.2, waterlogged: 1 }, soil: { gritty: 0.85, lean: 0.75, rich: 1.35, peat: 0.9 },
    temp: { frigid: 0.75, cold: 0.9, scorching: 0.8 }, light: { 'deep shade': 0.85, blazing: 0.85 }, hum: { 'dry air': 0.85, humid: 1.1, saturated: 1.15 },
    niche: { open: 0.9, understory: 1.1, rocky: 0.85 },
  };
  const NUDGE_STRENGTH = 0.8;
  const LEAST = { rosette: 5, 'leaf rosette': 5, tuft: 4 };      // with fewer they don't read as what they are
  const BODY = { rosette: 2.4, tuft: 1.9, 'leaf rosette': 2.6, bulb: 1.6, 'palm-like': 1.9 };      // leaves fanning out of one point overlap by nature
  function fullness(gen, R) {
    const a = R('full'), b = R('full2'); let f = Math.exp(mix(-0.45, 0.45, (a + b) / 2)) * 0.42;      // airy: the stems stay in view
    const s = R('fullwild'); if (s < 0.1) f *= mix(1.8, 3, R('fw')); else if (s > 0.92) f *= mix(0.25, 0.5, R('fw'));      // now and then lush, now and then nearly bare, wherever it lives
    let n = 1; for (const [k, t] of Object.entries(NUDGE)) n *= t[gen.habitat[k]] ?? 1; return f * Math.pow(n, NUDGE_STRENGTH) * (BODY[gen.P.form] || 1);
  }

  // ---------------------------------------------------------------- which places keep their leaf
  const HABITS = { ends: ['At the shoot ends', 4], even: ['Spread evenly', 3], crown: ['Mostly at the top', 1.4], clumps: ['In clumps', 1.6], low: ['Mostly low', 0.6], side: ['Mostly on one side', 0.7] };

  // where a place is on the drawn stem
  function spot(p, ps, l) {
    const i = l.seg, s = p.segs[i], a = ps.abs[i]; if (l.t === undefined) return [ps.ex[i], ps.ey[i]]; const ca = Math.cos(a), sa = Math.sin(a), sd = l.f >= 0 ? 1 : -1;
    if (s.shape) { const L = s.len * ps.g[i], w = s.shape === 'caudex' ? ps.w[i] * ps.g[i] : ps.w[i], off = blobBend(s, l.t, L) + sd * blobHalf(s, l.t, sd, w) * Math.abs(l.f), al = blobAlong(s, l.t, L); return [ps.ax[i] + ca * al - sa * off, ps.ay[i] + sa * al + ca * off]; }
    const off = l.f * ps.w[i] * 0.46; return [ps.ax[i] + (ps.ex[i] - ps.ax[i]) * l.t - sa * off, ps.ay[i] + (ps.ey[i] - ps.ay[i]) * l.t + ca * off];
  }
  // share of L × L a leaf really covers: a needle covers little, so the plant can carry more of them
  // and edge: points around its real outline (it may curve or hang), as shares of L
  function measure(g) {
    const { id, w, h, back } = LS.build(g, 60, 1), K = 9, lo = new Array(K).fill(1e9), hi = new Array(K).fill(-1e9); let n = 0, far = 0;
    for (let j = 0, i = 0; j < h; j++) for (let k = 0; k < w; k++, i++) if (id[i]) { n++; const q = Math.min(K - 1, k / w * K | 0); if (j < lo[q]) lo[q] = j; if (j > hi[q]) hi[q] = j; if (k > far) far = k; }
    const edge = []; for (let q = 0; q < K; q++) if (hi[q] >= 0) for (const j of [lo[q], hi[q]]) edge.push([(Math.min((q + 0.5) / K * w, far) / 2 - back) / 60, (j - h / 2) / 120]); return { share: clamp(n / 4 / 3600, 0.02, 1.2), edge };
  }
  // the most leaves a plant can have: small ones crowd less, so there can be more of them
  const most = L => Math.round(clamp(MAX * Math.pow(9 / L, 1.4), MAX, MAX_TINY));
  // (its foot may dip a little into the soil it grows from)
  // turns a leaf as little as possible until it stays inside the case and above the soil, else shortens it. 0: no room at all
  const BOX = [[0.5, 0.2], [0.5, -0.2], [1, 0.1], [1, -0.1]];      // the outline of a plain leaf, for a leaf that isn't measured
  function fitIn(x, y, a, L, edge = BOX) {
    if (y > GROUND + 2) return [0, 0]; const soil = GROUND + 1, foot = Math.max(soil, y + 1 + Math.min(3, L * 0.13)), ok = (A, r) => { const c = Math.cos(A) * L * r, s = Math.sin(A) * L * r; for (const [u, v] of edge) { const X = x + u * c - v * s, Y = y + u * s + v * c; if (X < Walls.left() + 1 || X > Walls.right() - 1 || Y < 1 || Y > (u < 0.35 ? foot : soil)) return false; } return true; };
    for (const r of [1, 0.8, 0.62, 0.45]) for (let d = 0; d <= 1.6; d += 0.12) for (const s of [1, -1]) if (ok(a + d * s, r)) return [d * s, r];
    return [0, 0];
  }

  // g: the plant's leaf (LeafShape.roll). opts: { size: level, scale: multiplies the length, full: multiplies the fullness, habit, one: a single leaf }
  // Gives { leaves: [{ seg, t, f, x, y, a, rel, L (blade length), v (its own traits), front, birth, dur }], size, len, full, habit, places, limit }
  function plan(plant, gen, g, opts = {}) {
    const R = rndOf(gen.seed + ':leafplan'), P = gen.P, { segs } = plant, ps = pose(plant, 1, false), out = { places: plant.leaves.length, leaves: [], full: fullness(gen, R) * (opts.full ?? 1), habit: opts.habit || pickOf(Object.fromEntries(Object.entries(HABITS).map(([k, x]) => [k, x[1]])), R('habit')) };
    let level = opts.size || (P.leaf === 'none' ? 'small' : P.leaf); if (!opts.size && UP_ONE[level] && PlantGen.liked('leaf', UP_ONE[level][0]) > 0 && R('upone') < UP_ONE[level][1]) level = UP_ONE[level][0]; if (!opts.size && (level === 'huge' && R('giant') < 0.28 || level === 'large' && R('giant') < 0.03)) level = 'giant';
    const [lo, hi] = LS.SIZES[level], one = !!BODY[P.form]; let len = mix(lo, hi, R('len')) * (opts.scale ?? 1); out.size = level; if (one || P.form === 'periscope') out.habit = null;      // all from one point
    if (!plant.leaves.length) return out;

    // the leaf has to suit the plant: beyond the plant's own size it grows only slowly. One plant in eight doesn't care.
    let x0 = 1e9, x1 = -1e9, y0 = 1e9; segs.forEach((s, i) => { x0 = Math.min(x0, ps.ex[i], ps.ax[i]); x1 = Math.max(x1, ps.ex[i], ps.ax[i]); y0 = Math.min(y0, ps.ey[i]); });
    const tall = GROUND - y0, body = Math.max(tall, x1 - x0), reach = 1 + g.stalk, bold = R('bold') < 0.125, room = one ? 74 : bold ? 95 : Math.max(12, body * 0.9);
    if (len * reach > room) len = room * Math.pow(len * reach / room, 0.3) / reach; out.len = len; out.asked = level; out.size = Object.keys(LS.SIZES).find(k => len < LS.SIZES[k][1]) || 'giant';
    const { share, edge } = measure(g), big = R('two') < 0.08 ? mix(0.05, 0.16, R('two2')) : 0, bigger = mix(1.7, 2.5, R('two3'));      // a few plants carry some far bigger leaves among the others
    out.twoSizes = !!big;

    // every place, with the leaf it would get
    const ls = plant.leaves, b0 = Math.min(...ls.map(l => l.rank)), b1 = Math.max(...ls.map(l => l.rank)), axisEnd = new Map(), axisLen = new Map(), along = new Float32Array(segs.length);
    segs.forEach((s, i) => { if (s.stub) return; const p = s.parent; along[i] = (p >= 0 && segs[p].axis === s.axis ? along[p] : 0) + s.len; axisEnd.set(s.axis, along[i]); axisLen.set(s.axis, along[i]); });
    const sideOf = R('side') < 0.5 ? -1 : 1, groups = new Map(), old = OLD[P.leaf] || 7;
    ls.forEach((l, i) => {
      const [x, y] = spot(plant, ps, l), q = l.wid / old, p = b1 > b0 ? (l.rank - b0) / (b1 - b0) : 1, v = LV.at(g, p, i + 1);
      let L = len * (q > 1 ? Math.pow(q, 0.55) : q) * Math.max(0.78, l.len / l.wid) * Math.pow(v.size, 0.8) * 1.2;      // 1.2: so the usual leaf has the plant's leaf size, not only the biggest ones
      if (big && R('two:' + i) < big) L *= bigger;
      L = Math.min(L, 100 / reach); const a0 = ps.abs[l.seg] + l.rel * v.open, [turn, short] = fitIn(x, y, a0, L, edge); if (!short) return; L *= short; const a = a0 + turn;
      const key = l.t === undefined && !one ? 'n' + l.seg : 'l' + i; if (!groups.has(key)) groups.set(key, { list: [], area: 0, x: 0, y: 0, r: 0, seg: l.seg, key });
      const G = groups.get(key), m = L * reach / 2; G.list.push({ i, seg: l.seg, t: l.t, f: l.f, x, y, a, rel: a - ps.abs[l.seg], L, v, p, front: l.front, birth: l.birth, dur: l.dur }); G.area += L * L * share; G.x += x + Math.cos(a) * m; G.y += y + Math.sin(a) * m; G.r = Math.max(G.r, m);
    });
    const all = [...groups.values()]; for (const G of all) { G.x /= G.list.length; G.y /= G.list.length; }

    // how much each place wants its leaf, by the plant's habit
    const top = Math.min(...all.map(G => G.y)), low = Math.max(...all.map(G => G.y)), h = out.habit;
    for (const G of all) {
      const s = segs[G.seg], left = (axisEnd.get(s.axis) - along[G.seg]) / Math.max(1, axisLen.get(s.axis)), up = low > top ? (low - G.y) / (low - top) : 1, leaf = G.list[0]; let w = 0.5;
      if (h === 'ends') w = Math.exp(-left * 3); else if (h === 'crown') w = up * up; else if (h === 'low') w = 1 - up; else if (h === 'side') w = Math.cos(leaf.a) * sideOf > -0.1 ? 0.9 : -0.6;
      else if (h === 'clumps') w = segs.some(z => z.order > 0) ? (R('clump' + s.axis) < 0.4 ? 1 : -0.3) : 0.5 + 0.5 * Math.sin(along[G.seg] / Math.max(12, len) * 2 + R('clump') * 6.28);
      if (s.kind === 'woody' && !one) w *= 1 / (1 + Math.max(0, ps.w[G.seg] - 2) * 0.35);      // old thick wood is bare
      G.want = w; G.w = w + R('w' + G.key) * 0.3; G.crowd = 0;
    }

    // the room around the places that want a leaf, counted in small squares
    const gw = Math.ceil(CW / CELL), gh = Math.ceil(GROUND / CELL), mark = new Uint8Array(gw * gh); let cells = 0;
    for (const G of all) { if (G.want < 0.3) continue; const r = G.r + 2, r2 = r * r; for (let j = Math.max(0, (G.y - r) / CELL | 0); j < Math.min(gh, (G.y + r) / CELL + 1); j++) for (let i = Math.max(Walls.left() / CELL, (G.x - r) / CELL | 0); i < Math.min(Math.ceil(Walls.right() / CELL), (G.x + r) / CELL + 1); i++) { const o = j * gw + i; if (!mark[o] && ((i + 0.5) * CELL - G.x) ** 2 + ((j + 0.5) * CELL - G.y) ** 2 < r2) { mark[o] = 1; cells++; } } }
    const target = opts.one ? 0 : Math.max(cells, 1) * CELL * CELL * out.full;

    // one leaf after the other, keeping away from those already there
    const press = one ? 0.5 : h === 'clumps' ? 0.35 : 0.8; const cap = most(len); let area = 0, n = 0; const rest = new Set(all);
    while (rest.size) {
      let best = null, score = -1e9; for (const G of rest) { const q = G.w - G.crowd * press; if (q > score) { score = q; best = G; } }
      if (n >= (LEAST[P.form] || 1) && area + best.area * 0.5 > target) break; if (n && n + best.list.length > cap) { out.limit = true; break; }
      rest.delete(best); out.leaves.push(...best.list); n += best.list.length; area += best.area;
      for (const G of rest) { const d = Math.hypot(G.x - best.x, G.y - best.y) / ((G.r + best.r) * 0.9); if (d < 1) G.crowd += 1 - d; }
    }
    if (opts.one && out.leaves.length) { only(plant, out, g, edge, R); area = out.leaves[0].L ** 2 * share; }
    out.leaves.sort((a, b) => a.i - b.i); out.area = area; out.room = cells * CELL * CELL; return out;
  }
  // A single leaf (approved by the user 2026-12-31): the biggest of the place that wants its leaf most. It isn't shrunk to suit a small body: it gets the size that was asked for, as far as the case has room.
  // Its place on the stem is often born late, so it opens early and the growing tip carries it up: a piece of stem that isn't there yet ends where the stem ends now (pose). It gets its size on the way (PlantView).
  // only: for whoever takes leaves away (Care, Signs). foot: the piece its stem starts with. grows: it opens before its place is there. Plants that grow bare on purpose stay bare
  const EARLY = 0.16;
  function only(plant, out, g, edge, R) {
    const { segs } = plant, [lo, hi] = LS.SIZES[out.asked], want = Math.min(mix(lo, hi, R('onelen')), 100 / (1 + g.stalk)); let l = { ...out.leaves.reduce((a, b) => b.L > a.L ? b : a), only: true };
    if (want > l.L) { const [turn, short] = fitIn(l.x, l.y, l.a, want, edge); if (want * short > l.L) Object.assign(l, { a: l.a + turn, rel: l.rel + turn, L: want * short }); }
    l.foot = l.seg; while (segs[l.foot].parent >= 0) l.foot = segs[l.foot].parent;
    if (!(plant.beat && plant.beat.bare)) for (let t = EARLY; t < 1; t += 0.02) {
      const birth = plant.beat ? Rhythm.at(plant, 'leaf', t) : t; if (birth >= l.birth) break;
      const ps = pose(plant, t, false); if (ps.g[l.foot] > 0 && spot(plant, ps, l)[1] < GROUND + 1) { l.birth = birth; l.grows = true; break; }
    }
    out.one = true; out.leaves = [l]; out.size = Object.keys(LS.SIZES).find(k => l.L < LS.SIZES[k][1]) || 'giant'; out.limit = false;
  }
  const describe = q => q.leaves.length ? `${q.leaves.length} ${q.size} ${q.leaves.length === 1 ? 'leaf' : 'leaves'}` : 'no leaves';
  return { UP_ONE, HABITS: Object.fromEntries(Object.entries(HABITS).map(([k, x]) => [k, x[0]])), most, prepare, plan, spot, fitIn, describe };
})();
if (typeof module !== 'undefined') module.exports = LeafPlan;
