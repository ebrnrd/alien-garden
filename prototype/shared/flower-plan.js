// Flower plan: whether a plant flowers, where its flowers sit, how they are grouped and how many there are.
//   roll(plant, opts):  the plan, from the plant's type, body and habitat (biases, never rules)
//   attach(C, plant, f): draws the plan on a PlantView canvas, with touch physics (FlowerMove)
// Three choices, in order:
//   spot:   where on the plant (stem tips, leaf armpits, flower stalks, the old wood, odd spots at the soil)
//   group:  how flowers bunch at a spot (alone, spike, umbrella, spray; the hanging chain is set aside for now, see SET_ASIDE)
//   budget: few and big, middle, or many and tiny: big flowers come in few, small ones in many
// Some plants never flower: they spread by spores, cones or buds that drop off (shown in words only for now).
// Lengths are in plant pixels. Classic script; needs stem-engine, leaf-plan, flower-gen, flower-habitat, flower-render, flower-move.
'use strict';
const FlowerPlan = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x), PI = Math.PI, DOWN = PI / 2;
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; if (!s) return null; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[e.length - 1][0]; };
  const SPOTS = { tip: 'stem tips', armpit: 'leaf armpits', stalk: 'flower stalks', wood: 'the old wood', soil: 'the soil' };
  // the hanging chain is switched off (2026-12-22: it has problems to solve later); its code stays, nothing rolls it
  const SET_ASIDE = new Set(['chain']);
  const GROUPS = { alone: 'alone', spike: 'spike', umbrella: 'umbrella', spray: 'spray' };
  const BUDGETS = { few: 'few and big', middle: 'middle', many: 'many and tiny' };
  const NONE = { spores: 'spores under the leaves', cones: 'small cones', buds: 'buds that drop off and root' };

  // spot weights by type
  const SPOT_W = { woody: { tip: 1.2, armpit: 1.4, stalk: 0.3, wood: 0.18, soil: 0.04 }, herb: { tip: 2, armpit: 1, stalk: 1, wood: 0, soil: 0.05 }, climber: { tip: 0.8, armpit: 2.2, stalk: 0.3, wood: 0.05, soil: 0.04 },
    succulent: { tip: 1.6, armpit: 0.5, stalk: 1.5, wood: 0.25, soil: 0.06 }, geophyte: { tip: 0.5, armpit: 0.2, stalk: 4, wood: 0, soil: 0.12 } };
  const BUDGET_W = { woody: { few: 0.4, middle: 1.2, many: 2 }, herb: { few: 0.8, middle: 2, many: 1 }, climber: { few: 0.6, middle: 2, many: 1 }, succulent: { few: 2, middle: 1.2, many: 0.4 }, geophyte: { few: 2.2, middle: 1.2, many: 0.4 } };
  const GROUP_W = { tip: { alone: 1.5, spike: 1, umbrella: 1, spray: 1.2, chain: 0.3 }, armpit: { alone: 2, spike: 0.4, umbrella: 0.6, spray: 0.3, chain: 1 }, stalk: { alone: 1, spike: 1.6, umbrella: 1.4, spray: 0.8, chain: 0.5 },
    wood: { alone: 1.5, spike: 0, umbrella: 1, spray: 0, chain: 0.6 }, soil: { alone: 1, spike: 0.3, umbrella: 1, spray: 0, chain: 0 } };
  const COUNT = { few: [1, 3], middle: [4, 12], many: [12, 40] }, SIZE = { few: [4.8, 7.8], middle: [3.1, 4.5], many: [2, 2.9] }, PER = { few: [1, 3], middle: [3, 6], many: [4, 10] };
  // the fewest flowers that make a group read as one: below it, the flowers stand alone instead
  const LEAST = { alone: 1, spike: 5, umbrella: 3, spray: 3, chain: 3 };

  // The chance of no flowers at all: ferns of the shade and the wet, conifers of the cold.
  function noneOdds(gen) {
    const h = gen.habitat, t = gen.type; let p = 0.1;
    p *= { 'deep shade': 2, partial: 1.2, bright: 0.9, blazing: 0.6 }[h.light] || 1;
    p *= { understory: 1.6, wetland: 1.4, perched: 1.3, open: 0.7, rocky: 0.9 }[h.niche] || 1;
    if (t === 'woody' && (h.temp === 'cold' || h.temp === 'frigid')) p *= 1.8;
    if (t === 'geophyte') p *= 0.3;      // a bulb's whole point is its flower
    return PlantGen.chance('flowers', clamp(p, 0.02, 0.4), { none: 1 }, 'yes');
  }

  // the very end of a stem, where it is drawn: a pad or globe can have a notched or hooked tip
  const end = (p, ps, i) => p.segs[i].shape ? blobSpot(p.segs[i], ps, i, 1) : [ps.ex[i], ps.ey[i]];

  // every place a flower could sit, by kind. A place: { seg, x, y (at rest), a: the way it points, birth, w: how much it wants a flower }
  function places(plant) {
    const { segs, buds, P } = plant, ps = pose(plant, 1, false), kids = new Set(segs.map(s => s.parent)), out = { tip: [], armpit: [], stalk: [], wood: [], soil: [] };
    const up = y => clamp((GROUND - y) / 90, 0.1, 1), free = s => !s.runner && !s.anchored && !s.stub, loose = s => s.pinned ? 0.3 : 1;      // a climber's pinned main stem can flower, but its loose branches more likely
    let top = GROUND; segs.forEach((s, i) => { top = Math.min(top, ps.ey[i]); });
    const high = y => 0.25 + 0.75 * clamp((GROUND - y) / Math.max(10, GROUND - top));      // nearer the top of the plant is more likely
    for (const b of buds) { const [x, y] = end(plant, ps, b.seg), p = { seg: b.seg, x, y, a: ps.abs[b.seg], birth: b.birth }; (b.grey ? out.tip : out.stalk).push({ ...p, w: b.grey ? 1 : 3 }); }
    segs.forEach((s, i) => { if (!kids.has(i) && free(s) && ps.ey[i] < GROUND - 4 && !buds.some(b => b.seg === i)) { const [x, y] = end(plant, ps, i); out.tip.push({ seg: i, x, y, a: ps.abs[i], birth: s.birth + (s.dur || 0.1), w: high(y) * loose(s) }); } });
    // armpits: a node with a drawn leaf; the flower leans between the stem and the leaf
    const seen = new Set();
    for (const l of (plant.plan && plant.plan.leaves) || []) {
      const s = segs[l.seg]; if (!free(s) || l.t !== undefined && s.shape) continue; const key = l.seg + ':' + Math.sign(l.rel); if (seen.has(key)) continue; seen.add(key);
      const [x, y] = LeafPlan.spot(plant, ps, l); if (y > GROUND - 4) continue;
      out.armpit.push({ seg: l.seg, t: l.t, f: l.f, x, y, a: ps.abs[l.seg] + (l.a - ps.abs[l.seg]) * 0.45, birth: l.birth, w: high(y) * loose(s) });
    }
    // the old wood: the trunk and thick stems, flowers straight from the bark
    segs.forEach((s, i) => { if (s.order === 0 && (s.kind === 'woody' || s.kind === 'fleshy') && s.u > 0.1 && s.u < 0.85 && !s.stub && ps.ey[i] < GROUND - 6) for (const sd of [-1, 1]) out.wood.push({ seg: i, t: 0.5, side: sd, x: ps.ex[i], y: ps.ey[i], a: ps.abs[i] + sd * 1.25, birth: s.birth + 0.2, w: 1 }); });
    // odd spots: at the foot of the plant on the soil, and where a stem touches the soil
    const feet = plant.rootsAt.length ? plant.rootsAt : [{ x: plant.cx, birth: 0 }];
    feet.forEach((r, i) => { for (const sd of [-1, 1]) out.soil.push({ seg: -1, x: r.x + sd * (3 + 2 * i % 3), y: GROUND - 0.5, a: -PI / 2 + sd * 0.35, birth: r.birth + 0.3, w: 1 }); });
    return out;
  }

  // budget: few and big / middle / many and tiny. How likely each is
  function budgets({ type, habitat: h }) {
    const bw = { ...BUDGET_W[type] };
    if (h.niche === 'open' || h.light === 'bright' || h.light === 'blazing') { bw.many *= 1.4; bw.few *= 0.8; }
    if (h.niche === 'understory' || h.light === 'deep shade') { bw.few *= 1.5; bw.many *= 0.6; }
    if (h.niche === 'rocky' || h.water === 'dry' || h.water === 'arid') { bw.few *= 1.5; }
    return PlantGen.say('budget', bw);
  }
  // opts: { flowers: 'none' | 'yes', spot, group, budget, size: [from, to], count: [from, to] }: fixed by hand; otherwise rolled
  function roll(plant, opts = {}) {
    const gen = plant.gen, R = rndOf(plant.seed + ':flowerplan'), h = gen.habitat, type = gen.type;
    const pNone = noneOdds(gen), none = opts.flowers === 'none' || (opts.flowers !== 'yes' && R('none') < pNone);
    const plan = { pNone, none, instead: none ? pick({ spores: type === 'woody' ? 0.5 : 2, cones: type === 'woody' ? 2 : 0.3, buds: 0.6 }, R('instead')) : null, groups: [], count: 0 };
    if (none) return plan;
    const all = places(plant);

    // spot: by type, then what the body offers. A body that grew flower stalks means them for flowers.
    const sw = { ...SPOT_W[type] }; if (all.stalk.length) sw.stalk = (sw.stalk + 0.5) * 3;
    if (h.niche === 'understory' || h.light === 'deep shade') sw.wood *= 2;      // flowers on the trunk, below the leaves, where things that carry pollen walk
    for (const k in sw) if (!all[k].length) sw[k] = 0;
    const spot = opts.spot && all[opts.spot].length ? opts.spot : pick(PlantGen.say('fspot', sw), R('spot')) || 'soil';
    delete sw[spot]; const spot2 = !opts.spot && R('two') < 0.15 ? pick(PlantGen.told('fspot') ? Object.fromEntries(Object.entries(sw).map(([k, x]) => [k, x * PlantGen.liked('fspot', k)])) : sw, R('spot2')) : null;

    const budget = opts.budget || pick(budgets(gen), R('budget'));

    // the flower itself: one design for the whole plant
    const hold = opts.hold;
    const size = mix(...(opts.size || SIZE[budget]), R('size')), tall = clamp((GROUND - Math.min(...all.tip.concat(all.stalk, all.armpit).map(p => p.y), GROUND - 40)) / 90, 0.4, 1.4);
    const target = Math.round(mix(...(opts.count || COUNT[budget]), Math.pow(R('count'), 1.3)) * (budget === 'few' ? 1 : Math.sqrt(tall)));
    // bigger leaves, bigger flowers (gently), so a flower never looks lost among huge leaves
    const leafLen = (plant.plan && plant.plan.len) || 12, R0 = Math.max(2.1, size * Math.pow(tall, 0.35) * clamp(Math.pow(leafLen / 14, 0.5), 0.8, 1.7));      // never below 2.1: smaller flowers stop reading as flowers
    const low = h.temp === 'cold' || h.temp === 'frigid' ? 0.6 : h.niche === 'rocky' || h.water === 'arid' ? 1.3 : 1;      // cold: flowers kept close; dry and rocky: held well clear

    // groups at the chosen spots, the likeliest places first
    const used = [spot, spot2].filter(Boolean);
    let left = target, gi = 0;
    for (const sp of used) {
      const list = all[sp].map((p, i) => ({ ...p, sp, score: p.w * (0.35 + R('p' + sp + i)) })).sort((a, b) => b.score - a.score), share = sp === spot2 ? 0.3 : 1;
      const gw = { ...GROUP_W[sp] }; if (hold === 'down') { gw.chain *= 3; gw.spike *= 0.3; } if (hold === 'up') gw.chain *= 0.2; if (h.niche === 'perched') gw.chain *= 2;
      for (const k of SET_ASIDE) gw[k] = 0;
      if (sp === 'tip' && list.length > 6) gw.alone *= 0.7;
      if (budget === 'few') { gw.alone *= 5; gw.umbrella *= 0.3; gw.spray = 0; }      // a few big flowers mostly stand alone
      // few places for many flowers: they bunch up instead (a plant with one stem tip and tiny flowers carries a cluster there)
      const need = Math.max(1, left * share), fixed = opts.group && sp === spot;
      for (const k in gw) if (LEAST[k] > Math.round(need)) gw[k] = 0;      // too few flowers left for this group
      const perOf = k => k === 'alone' ? 1 : Math.max(LEAST[k], Math.round(mix(...PER[budget], R('per' + sp))));
      let group = fixed ? opts.group : pick(PlantGen.say('fgroup', gw), R('group' + sp)) || 'alone', per = perOf(group);
      if (group === 'alone' && list.length < need * 0.6 && !fixed) { delete gw.alone; group = pick(PlantGen.say('fgroup', gw), R('group2' + sp)) || 'alone'; per = perOf(group); }
      let want = Math.min(list.length, Math.max(1, Math.round(need / per))); if (budget === 'few') want = Math.min(want, 3);
      if (group !== 'alone') per = clamp(Math.round(need / want), LEAST[group], budget === 'many' ? 14 : 7);
      for (const p of list.slice(0, want)) {
        const m = group === 'alone' ? 1 : Math.max(LEAST[group], Math.round(per * (0.75 + 0.5 * R('m' + gi))));
        plan.groups.push(layout(p, group, m, R0, R, gi++, low)); plan.count += m; left -= m;
      }
      if (left <= 0) break;
    }
    // inner flowers are sometimes behind the front leaves; any held above the leaves never
    const ys = plant.leaves.length ? Math.min(...((plant.plan && plant.plan.leaves) || []).map(l => l.y), GROUND) : GROUND, xs = plan.groups.map(g => g.x), lo = Math.min(...xs), hi = Math.max(...xs), mid = (lo + hi) / 2, half = Math.max(8, (hi - lo) / 2);
    for (const g of plan.groups) { const inner = 1 - Math.min(1, Math.abs(g.x - mid) / half); g.back = plan.groups.length > 2 && g.sp !== 'soil' && g.y > ys - 3 && R('back' + g.i) < 0.1 + 0.45 * inner; }
    Object.assign(plan, { spot, spot2, budget, R: R0, target });
    return plan;
  }

  // How the flowers of one group sit, in the group's own frame: a stalk (rachis) from the spot, flowers on short stalks off it.
  //   rl: rachis length. members: { s: how far along the rachis, off: the pedicel's turn from the rachis, pl: pedicel length, k: size, d: delay in opening }
  function layout(p, group, m, R, rnd, i, low) {
    const r = k => rnd('g' + i + k), side = p.sp === 'armpit' || p.sp === 'wood', mem = [];
    let rl = 0, hang = group === 'chain';
    if (group === 'alone') mem.push({ s: 0, off: 0, pl: (p.sp === 'tip' ? 0 : p.sp === 'stalk' ? 0 : R * mix(0.8, 1.6, r('pl'))) * low, k: 1, d: 0 });
    if (group === 'spike' || group === 'chain') {
      // flowers sit left and right in turn, so the next one can start before the last one ends; below them a short bare stalk
      const gap = R * mix(1.05, 1.35, r('gap')), bare = R * mix(1, 2, r('bare')) * low; rl = bare + gap * (m - 1);
      for (let j = 0; j < m; j++) { const u = (j + 1) / m, top = j === m - 1; mem.push({ s: bare + gap * j, off: top && !hang ? 0 : (j % 2 ? 1 : -1) * mix(0.7, 1.1, r('o' + j)), pl: R * (top && !hang ? 0.2 : mix(0.4, 0.8, r('l' + j))), k: mix(1, 0.7, u * (hang ? 0.4 : 1)), d: j }); }
    }
    if (group === 'umbrella') {
      rl = R * mix(0.6, 1.6, r('rl')) * low; const spread = mix(1.4, 2.6, r('sp')) * Math.min(1.3, Math.sqrt(m / 4)), pl = R * mix(1.8, 2.8, r('pl')) * Math.max(1, Math.sqrt(m / 4)) * low;      // more flowers: longer rays, so they don't pile up
      for (let j = 0; j < m; j++) { const u = m > 1 ? j / (m - 1) - 0.5 : 0; mem.push({ s: rl, off: u * spread, pl: pl * (1 - 0.25 * Math.abs(u)), k: 1, d: Math.round((0.5 - Math.abs(u)) * m) }); }
    }
    if (group === 'spray') {
      rl = R * mix(2.4, 3.6, r('rl')) * Math.sqrt(m / 4) * low;
      for (let j = 0; j < m; j++) { const u = (j + 0.5) / m, top = j === m - 1; mem.push({ s: rl * mix(0.3, 1, u), off: top ? 0 : (j % 2 ? 1 : -1) * mix(0.6, 1.1, r('o' + j)), pl: top ? R * 0.3 : R * mix(2.6, 1.2, u) * mix(0.8, 1.2, r('l' + j)), k: 1, d: m - 1 - j }); }
    }
    // a group on a stem tip or stalk needs a short stalk of its own before it branches, so the first flower doesn't sit on the stem
    return { i, sp: p.sp, group, seg: p.seg, t: p.t, f: p.f, side: p.side, x: p.x, y: p.y, a0: p.a, birth: p.birth, rl, hang, lean: side ? 0.4 : 0, mem,
      curve: (r('cv') < 0.5 ? -1 : 1) * mix(0.25, 0.8, r('cv2')), wave: (r('wv') - 0.5) * 0.5 };      // the stalk's own bend, picked once: how far it turns along its length, and a slight S
  }

  const describe = q => q.none ? `none: it spreads by ${NONE[q.instead]} (${Math.round(q.pNone * 100)}% chance for this plant)` :
    `${q.count} at ${SPOTS[q.spot]}${q.spot2 ? ' and ' + SPOTS[q.spot2] : ''}, ${[...new Set(q.groups.map(g => GROUPS[g.group]))].join(' and ')}, ${BUDGETS[q.budget]} (size ${q.R.toFixed(1)})`;

  // ---- drawing on a PlantView canvas ----------------------------------------------------------------
  // the hue of the stem most of the plant is made of (by length)
  const stemHue = p => { const by = {}; for (const g of p.segs) by[g.kind] = (by[g.kind] || 0) + (g.len || 1); const k = Object.keys(by).sort((a, b) => by[b] - by[a])[0]; return (p.look[k] || p.look[p.look.main]).c.L[2]; };
  const inks = (FR, c) => ({ dark: FR.ink(c.dark), dark2: FR.ink(c.dark2), darkHeart: FR.ink(c.darkHeart), main: FR.ink(c.main), second: FR.ink(c.second), heart: FR.ink(c.heart), line: FR.ink(c.line), green: c.green.map(FR.ink) });
  const wrap = d => d - 2 * PI * Math.floor((d + PI) / (2 * PI));

  // the rachis as a few points: straight, or for a chain starting along the stem and bending down into a hang
  // Nothing ever snaps over to its mirror image: a turn that was worked out once keeps going the same way round. near(prev, x): x, moved by whole turns to sit next to prev.
  const near = (prev, x) => prev === undefined ? x : x + 2 * PI * Math.round((prev - x) / (2 * PI));
  // The chain picks its side once (the way it first bends down) and then only follows from where it was, so it never flips over when its stem swings past straight up.
  // sag (0..1): how far fruit weighs the stalk down by its end
  const path = (x, y, a, L, g, sag = 0, n = 8) => { const pts = [[x, y, a]]; let D = 0, F = 0; if (sag > 0 && !g.hang) { let d = wrap(DOWN - a); if (g.fall === undefined && Math.abs(d) > 2.2 && Math.sign(d) !== Math.sign(g.curve)) d += 2 * PI * Math.sign(g.curve); F = g.fall = near(g.fall, d); } if (g.hang) { D = g.bend = near(g.bend, wrap(DOWN - a)); } let h = a, left = 1;
    for (let k = 1; k <= n; k++) { if (g.hang) { const c = k < 3 ? 0.35 : 0.5; h += D * left * c; left *= 1 - c; } else { const u = (k - 0.5) / n; h = a + g.curve * u + g.wave * Math.sin(2 * PI * u) + F * sag * u; } x += Math.cos(h) * L / n; y += Math.sin(h) * L / n; pts.push([x, y, h]); } return pts; };
  const at = (pts, s, L) => { if (L <= 0) return pts[0]; const k = clamp(s / L) * (pts.length - 1), i = Math.min(pts.length - 2, Math.floor(k)), u = k - i, a = pts[i], b = pts[i + 1]; return [mix(a[0], b[0], u), mix(a[1], b[1], u), b[2]]; };
  // every flower of a plan at rest: { g: its group, j: its place in the group, x, y: where it sits, a: the way its stalk points }
  const members = (q, sag) => q.groups.flatMap(g0 => { const g = { ...g0 }, pts = g.rl > 0 ? path(g.x, g.y, g.a0, g.rl, g, sag) : [[g.x, g.y, g.a0]]; return g.mem.map((m, j) => { const [x, y, h] = at(pts, m.s, g.rl), a = h + m.off; return { g: g.i, j, x: x + Math.cos(a) * m.pl, y: y + Math.sin(a) * m.pl, a }; }); });

  // C: from PlantView.create. q: the plan. f: the flower (FlowerGen.roll). opts.edge: as FlowerRender.bake; opts.fruit: from FruitPlan.roll.
  // C.fruit, 0..1: how far fruiting has come once the plant is grown (0: in flower, 1: ripe)
  function attach(C, q, f, opts) { flowersOn(C, q, f, opts); if (C.p.glow && q && !q.none && f && typeof Glow !== 'undefined') Glow.attach(C, f); if (C.p.lg.float) Floats.attach(C); }      // floats pull at the stems together with the fruit, so they come after it
  function flowersOn(C, q, f, opts = {}) {
    const p = C.p, FR = FlowerRender, FM = FlowerMove;
    if (!q || q.none || !f) { C.bloom = () => {}; C.onBrush = C.onStep = null; return; }
    const PX = C.PX, base = inks(FR, f.c), rest = pose(p, 1, false), made = new Map(), FP = {}, hsh = k => (h32(p.seed + ':fl:' + k) % 100000) / 100000;
    // green parts take the colours of the stem the flower grows from; flower stalks are soft, so herbaceous colours where the plant has them
    const soft = p.look.herbaceous || p.look[p.P.kind], stalkInk = [FR.ink(soft.c.dark), FR.ink(soft.c.light)], I = { ...base, green: stalkInk };
    // when a group starts, how long one flower takes to open and the wait between them: squeezed on late stems, so every flower is fully open when the plant is grown
    const timing = g => { const start = Math.min(0.94, Math.max(g.birth, 0.6 + 0.2 * hsh(g.i + 'b'))), dur = Math.min(0.1, (1 - start) / 2), last = Math.max(1, ...g.mem.map(m => m.d)); return { start, dur, step: Math.min(0.025, (1 - start - dur) / last) }; };
    // buds come long before the flowers: as soon as there is a stem to sit on, at most BUD of the plant's growth before the flower is open
    const BUD = 0.3, soon = g => g.seg >= 0 ? p.segs[g.seg].birth + p.segs[g.seg].dur * 0.3 : 0.3;
    const fq = opts.fruit && !opts.fruit.none ? opts.fruit : null, ff = fq && fq.f, short = ff && { ...ff, stalk: { ...ff.stalk, len: ff.stalk.len * 0.45 } };      // a fruit on a flower's stalk needs less of its own
    let stale = false, spent = 0, seen = -1, weighed = -1, barren = false;      // barren: care left it no fruit at all. Then it stays in flower, so a grown plant never ends up bare
    // Care decides which buds come, which dry up before they open, how big the flowers get and which of them set fruit. Each is decided at its own moment, so nothing vanishes later.
    const marks = () => {
      const K = p.care, on = K && Care.sync(K), v = on ? K.v : 0; if (v === seen) return; seen = v; weighed = -1;
      for (const g of groups) {
        g.none = false; g.dry = 9; let last = 0, left = 0; const W = x => Care.when(K, 'flower', x), of = (name, x) => Care.look(K, name, W(x)); if (on) g.none = K.hash('fg' + g.i) > Math.sqrt(of('flower', g.from));
        g.mem.forEach((m, j) => { m.none = m.fell = m.cut = false; m.lost = 9; m.fac = 1; m.bears = !!m.fr; if (m.fr) m.fr.at = null; m.at = null; if (!on) return; const k = g.i + ':' + j; m.none = g.none || K.hash('f' + k) > Math.sqrt(of('flower', m.from)); m.fac = 0.65 + 0.35 * clamp(of('vigor', m.from) / 0.8);
          const mid = mix(m.from, m.full, 0.5); if (K.hash('d' + k) < of('drop', mid)) m.lost = mid; if (m.none) last = Math.max(last, m.from); else if (m.lost < 9) last = Math.max(last, m.lost + 0.06); else left++; if (m.none || m.lost < 9 || K.hash('u' + k) > K.fruit) m.bears = false; });
        if (on && !left) g.dry = last;
      }
      barren = !groups.some(g => g.mem.some(m => m.bears));
    };
    C.barren = () => { marks(); return barren; };
    // A weak plant drops its flowers and its fruit. The flowers come back with its strength, the fruit doesn't
    const weak = (C2, ps) => {
      const L = p.life; if (!L) return; const { life } = L, F = C2.t >= 1 && fq ? C2.fruit ?? 0 : 0;
      for (const g of groups) { const off = g.seg >= 0 ? 1 - Life.dryAt(p, g.seg) : 1; g.vf = off * ease((life.s - 0.52) / 0.1);
        g.mem.forEach((m, j) => { const k = g.i + ':' + j, at = 0.65 + 0.33 * L.hash('fl' + k), low = 0.6 + 0.34 * L.hash('fr' + k); m.vf = off * ease((life.s - at + 0.06) / 0.06);
          if (!m.fr) return; if (!life.fallen.has(k) && F > m.fr.t0 && (life.s < low || off < 0.5 || F < m.fr.t0 + 0.12 * m.fr.dur && m.vf < 0.5)) { life.fallen.add(k); if (m.bears) letGo(m); }
          if (life.fallen.has(k) ? m.bears : m.fell) { m.fell = m.bears; m.bears = !m.bears; weighed = -1; } }); }      // back on again only when a replay goes back in time
    };
    const letGo = m => { const o = m.drop; if (!o || !C.live) return; const v = o.v, h = Math.max(1, (v.bh * o.scale) / 2 + v.cy * o.scale); C.fallen.push({ x: o.x, y: o.y, a: o.turn, t: 0, low: h, fruit: (px, W, H, x, y, a, z) => FruitRender.draw(px, W, H, v, x, y + h * (1 - z), o.I, a, o.scale * z) }); };      // a fruit falls to the soil
    // C.shed(g): how far the stem under these flowers has died, 0 to 1, where a sign says so. They shrink away with it and their fruit falls. The flowers come back when the stem recovers, the fruit doesn't
    const shed = () => {
      if (!C.shed) return; const F = C.t >= 1 && fq ? C.fruit ?? 0 : 0; for (const g of groups) { const off = 1 - C.shed(g); g.vf = p.life ? Math.min(g.vf, off) : off; g.mem.forEach((m, j) => {
        const cut = off < 0.5, k = g.i + ':' + j, fell = p.life && p.life.life.fallen; if (cut && (m.bears || m.cut)) { const grew = F > m.fr.t0; if (grew && fell) fell.add(k); if (!m.bears) return; if (grew) letGo(m); m.bears = false; m.cut = true; weighed = -1; }
        else if (!cut && m.cut) { m.cut = false; if (fell && fell.has(k)) m.fell = true; else { m.bears = true; weighed = -1; } } }); }
    };
    const groups = q.groups.map(g => ({ g, T: timing(g) })).map(({ g, T }) => ({ ...g, ...T, mv: FM.make({ view: 'side', hold: g.hang ? 'down' : 'up', look: '' }, Math.max(4, (g.rl + g.mem[0].pl + q.R) * PX)),
      mem: g.mem.map((m, j) => { const own = hsh(g.i + ':' + j), R = Math.max(2, Math.round(q.R * m.k * PX * (0.9 + 0.2 * hsh(g.i + 'k' + j)))); const fr = fq && fq.set.get(g.i + ':' + j); return { ...m, own, own2: hsh(g.i + 'v' + j), R, mv: FM.make(f, R, own), full: T.start + m.d * T.step + T.dur, fr: fr && { ...fr, r: Math.max(3, Math.round(fr.R * PX)), mv: FruitMove.make(ff.hold, fr.R * PX, own) }, stays: fq && hsh(g.i + 'q' + j) < fq.stays }; }) }));
    for (const g of groups) { g.from = Math.max(soon(g), g.start - 0.2); g.rise = Math.min(0.18, (1 - g.from) * 0.8); for (const m of g.mem) m.from = Math.min(m.full - 0.05, Math.max(g.from + 0.02, m.full - BUD)); }
    if (fq) for (const g of groups) if (g.mem.some(m => m.fr)) g.mv.c = [0.3, 0.3];      // a stalk with fruit on it calms down as fast as the fruit
    const anchor = (g, ps) => {      // where the group's stalk starts now, and the way its stem points
      if (g.seg < 0) return [g.x, g.y, 0];
      const i = g.seg, d = ps.abs[i] - rest.abs[i];
      if (g.sp === 'armpit') { const [x, y] = LeafPlan.spot(p, ps, { seg: i, t: g.t, f: g.f }); return [x, y, d]; }
      if (g.sp === 'wood') { const a = ps.abs[i], w = ps.w[i] * 0.5, x = ps.ax[i] + (ps.ex[i] - ps.ax[i]) * g.t - Math.sin(a) * w * g.side, y = ps.ay[i] + (ps.ey[i] - ps.ay[i]) * g.t + Math.cos(a) * w * g.side; return [x, y, d]; }
      return [...end(p, ps, i), d];
    };
    const disc = (px, W, H, x, y, r, c) => { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r && i >= 0 && j >= 0 && i < W && j < H) px[j * W + i] = c; };
    const line = (px, W, H, x0, y0, x1, y1, r, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) disc(px, W, H, x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, r, c); };
    const lw = Math.max(0.5, 0.42 * PX);
    // a flower's own short stalk: bowed a little to one side, never ruler-straight
    const bowed = (px, W, H, x0, y0, x1, y1, bow, r, c) => { const mx = (x0 + x1) / 2 - (y1 - y0) * bow, my = (y0 + y1) / 2 + (x1 - x0) * bow; let x = x0, y = y0; for (let k = 1; k <= 6; k++) { const u = k / 6, v = 1 - u, X = v * v * x0 + 2 * u * v * mx + u * u * x1, Y = v * v * y0 + 2 * u * v * my + u * u * y1; line(px, W, H, x, y, X, Y, r, c); x = X; y = Y; } };
    // The stems bend under the fruit, more and more as it swells. Worked out once; each fruit then adds its own share as it grows.
    const got = fq ? groups.flatMap(g => g.seg < 0 ? [] : g.mem.map((m, j) => ({ g, m, j })).filter(o => o.m.fr)) : [], places = new Map(got.length ? members(q, fq.sag).map(m => [m.g + ':' + m.j, m]) : []);
    let shares = null;
    C.weigh = got.length ? () => {
      marks(); weak(C); shed(); const F = C.t >= 1 ? C.fruit ?? 0 : 0; if (F === weighed) return false; weighed = F; if (F <= 0) { const had = p.droop; p.droop = C.load = null; return !!had; }
      shares ??= FruitMove.bend(p, got.map(({ g, m, j }) => { const at = places.get(g.i + ':' + j), up = ff.hold === 'up'; return { seg: g.seg, x: at.x, y: at.y, W: FruitMove.weight(ff, m.fr.R), down: m.fr.R * (up ? 1 : fq.down), half: m.fr.R * fq.half }; }), C.list, PX);
      const D = new Float32Array(p.segs.length); got.forEach(({ m }, i) => { if (!m.bears) return; const k = ease(((F - m.fr.t0) / m.fr.dur - 0.12) / 0.75); if (k > 0) for (const [s, a] of shares[i]) D[s] += a * k * m.fac * m.fac; }); p.droop = C.load = D; return true;      // load: kept for Signs, whose postures take its place for a while
    } : null;
    // A fruit hangs by its weight, or stands up along its stalk (pa). It is prepared once for each size, the way it hangs at rest, and turned when it swings.
    // Few are prepared in one frame: when time runs out a fruit keeps its last picture, and the plant stays awake until all are right.
    const drawFruit = (px, W, H, m, fr, x, y, pa, life, ids) => {
      const up = ff.hold === 'up', o = m.fout ??= Math.cos(pa) > 0.02 ? 1 : Math.cos(pa) < -0.02 ? -1 : m.own2 < 0.5 ? -1 : 1, to = up ? -DOWN : DOWN;
      m.fturn = near(m.fturn, up ? wrap(to - pa) : wrap(to - pa - o * PI / 2) + o * PI / 2); const angle = pa + m.fturn * (up ? 0.5 : 0.92) + (m.own - 0.5) * 0.25;
      const grow = ease((life - 0.12) / 0.6), ripe = Math.round(ease((life - 0.5) / 0.45) * 24) / 24, scale = (grow >= 1 ? 1 : mix(Math.min(1, Math.max(0.12, 1.5 / fr.r)), 1, grow)) * m.fac;      // prepared once, full size, and drawn smaller while it swells
      if (!fr.last || (!fr.mv.awake && Math.abs(angle - fr.base) > 0.15)) { if (fr.last && spent > 5) stale = true; else { const T0 = performance.now(); fr.last = FruitRender.bake(m.pl * PX > 3 ? short : ff, fr.r, { own: fr.own, angle }); fr.base = angle; spent += performance.now() - T0; } }
      const v = fr.last, turn = angle + fr.mv.x - fr.base, c = Math.cos(turn) * scale, s = Math.sin(turn) * scale; if (fr.ripe !== ripe) { fr.ripe = ripe; fr.I = FruitGen.inks(ff.c, 'mix', [soft.c.dark, soft.c.light], ripe); }
      const id = ids && ids.push({ kind: 'fruit', f: ff, own: fr.own, grow, inks: fr.I });
      FruitRender.draw(px, W, H, v, x, y, id ? { main: id, dark: id, light: id, green: [id, id] } : fr.I, turn, scale); m.drop = { v, x, y, turn, scale, I: fr.I }; fr.at = [m.root[0], m.root[1], x + v.cx * c - v.cy * s, y + v.cx * s + v.cy * c, (v.bw * Math.abs(c) + v.bh * Math.abs(s)) / 2, (v.bw * Math.abs(s) + v.bh * Math.abs(c)) / 2]; m.at = null;
    };
    // ids: as in PlantView's compose: each flower is drawn in its own number instead of its colours
    C.bloom = (px, W, H, C2, layer, ids) => {
      if (layer === 'back') { stale = false; spent = 0; marks(); weak(C2); shed(); } const { ps } = C2, F = C2.t >= 1 && fq && !barren ? C2.fruit ?? 0 : 0, t = p.beat ? Rhythm.at(p, 'flower', C2.t) : C2.t;
      for (const g of groups) {
        if (g.back !== (layer === 'back')) continue;
        if (g.seg >= 0 && !(ps.g[g.seg] > 0)) continue;
        if (g.none) continue; const k0 = ease((t - g.from) / g.rise + 1e-6) * (g.dry < 9 ? 1 - ease((t - g.dry) / 0.06) : 1) * (g.vf ?? 1); if (k0 <= 0) continue;
        const [ax, ay, d] = anchor(g, ps), gm = FM.pose(g.mv, FP), a = g.a0 + (g.hang ? 0.35 : 1) * d + gm.swing, X0 = ax * PX, Y0 = ay * PX;
        let heavy = 0, alive = F <= 0 || !fq; for (const m of g.mem) { if (m.none || m.lost < 9) continue; if (m.bears) { heavy = Math.max(heavy, ease((F - m.fr.t0) / m.fr.dur)); alive = true; } else if (m.stays) alive = true; }
          const gone = alive ? 1 : 1 - ease((F - 0.3) / 0.3); if (gone <= 0) { g.at = null; for (const m of g.mem) m.at = null; continue; }      // a stalk whose flowers all fell dries up
          const RL = g.rl * PX * k0 * gone, pts = g.rl > 0 ? path(X0, Y0, a, RL, g, fq ? fq.sag * heavy : 0) : [[X0, Y0, a]];
        if (g.rl > 0) for (let k = 1; k < pts.length; k++) line(px, W, H, pts[k - 1][0], pts[k - 1][1], pts[k][0], pts[k][1], lw, stalkInk[0]);
        g.at = [X0, Y0, a, (X0 + pts[pts.length - 1][0]) / 2, (Y0 + pts[pts.length - 1][1]) / 2, Math.max(4, g.rl * PX / 2)];
        for (const m of g.mem) {
          if (m.none) continue; const x = clamp((t - m.from) / (m.full - m.from) + 1e-6), vf = m.bears && F > m.fr.t0 ? 1 : m.vf ?? 1, k = ease(x / 0.8) * (m.lost < 9 ? 1 - ease((t - m.lost) / 0.06) : 1) * vf; if (k <= 0) { m.at = null; continue; }      // x: its life, from bud to open flower
          // from flower to fruit: the petals close and shrink away, then the fruit swells. A flower that set no fruit falls, stalk and all, unless the plant blooms on.
            const fr = m.bears ? m.fr : null, life = fr ? clamp((F - fr.t0) / fr.dur) : 0, wilt = F <= 0 ? 0 : fr ? ease(life / 0.22) : m.stays ? 0 : ease((F - 0.1 - 0.25 * m.own2) / 0.2); if (!fr && wilt >= 1) { m.at = null; continue; }
            const [rx, ry, rh] = at(pts, m.s * PX * k0 * gone, RL), mm = FM.pose(m.mv, FP), pa0 = rh + m.off, pa = pa0 + (fr && life > 0.12 ? fr.mv.x * 0.6 : 0), pl = m.pl * PX * k * (fr ? 1 : 1 - wilt); m.root = [rx, ry]; if (fr) fr.at = null;      // a swinging fruit takes its stalk along
          const fx = rx + Math.cos(pa) * pl, fy = ry + Math.sin(pa) * pl; if (pl > 1) bowed(px, W, H, rx, ry, fx, fy, (m.off ? -Math.sign(m.off) : m.own < 0.5 ? -1 : 1) * (0.12 + 0.18 * m.own2), lw * (0.8 + (fr ? 0.05 * fr.R * life : 0)), stalkInk[0]);
            if (wilt < 1) {
          const steps = clamp(m.R, 8, 24), step = q => Math.round(q * steps) / steps, bud = x < 1 ? step(clamp((x - 0.22) / 0.36)) : undefined, open = step(ease((x - 0.42) / 0.58) * (1 - 0.8 * wilt)), R = Math.max(2, Math.round(m.R * m.fac * mix(0.2, 1, ease(x / 0.8)) * (m.lost < 9 || vf < 1 ? k / ease(x / 0.8) : 1) * (1 - 0.8 * wilt)));
          // a side flower starts from its stalk's direction: up follows it, side leans part way to level, hanging droops (as in the flower study)
          let angle = 0, flip = 1; if (f.view === 'side') { const s = pa, j = (m.own - 0.5) * 0.4;
            m.out ??= Math.cos(s) > 0.02 ? 1 : Math.cos(s) < -0.02 ? -1 : m.own2 < 0.5 ? -1 : 1; const o = m.out, turn = (to, kk) => { m.turn = near(m.turn, wrap(to - s - o * PI / 2) + o * PI / 2); return s + m.turn * kk; };      // its turn only follows from where it was: no snapping to the mirror side
            angle = mm.swing + mm.wobble + (f.hold === 'up' ? s : f.hold === 'side' ? turn(o > 0 ? -0.15 : PI + 0.15, 0.6) : turn(PI / 2, 0.75)) + j * o; flip = m.flip ??= f.hold === 'up' ? (Math.cos(angle) < 0 ? -1 : 1) : o; }
          let ox = 0, oy = 0; if (f.view !== 'side') { const nk = R * 0.8; ox = (Math.cos(pa + mm.swing) - Math.cos(pa)) * nk; oy = (Math.sin(pa + mm.swing) - Math.sin(pa)) * nk; }
          const qq = Math.min(0.1, Math.max(0.02, 0.7 / R)), spin = f.view === 'side' ? 0 : Math.round((m.own * 6.283 + mm.wobble) / qq), key = [open, bud, spin, R, m.R, Math.round(angle / qq), flip].join(); if (made.size > 3000) made.clear();
          // while many flowers open at once some keep their last picture for a frame or two; open ones are always right
          if (!made.has(key)) { if (m.v && open < 1 && spent > 5) stale = true; else { const T0 = performance.now(); made.set(key, FR.bake(f, R, { open, bud, full: m.R, spin: f.spin + spin * qq, angle: Math.round(angle / qq) * qq, flip, edge: opts.edge || 'full' })); spent += performance.now() - T0; } }
          const v = m.v = made.get(key) || m.v, id = ids && ids.push({ kind: 'flower', f, open, bud, spin: f.spin + (f.view === 'side' ? 0 : m.own * 6.283), inks: I });
          (C.shine && !id ? C.shine : FR.draw)(px, W, H, v, fx + ox, fy + oy, id ? { dark: id, dark2: id, darkHeart: id, main: id, second: id, heart: id, line: id, green: [id, id] } : I);
          m.at = [fx, fy, pa, fx + ox + v.cx, fy + oy + v.cy, Math.max(v.bw, v.bh) / 2];
            }
            if (fr && life > 0.12) drawFruit(px, W, H, m, fr, fx, fy, pa0, life, ids);
        }
      }
    };
    C.onBrush = (x, y, vx, vy, dt) => { for (const g of groups) { if (g.at && g.rl > 0) FM.touch(g.mv, ...g.at, x, y, vx, vy, dt); for (const m of g.mem) { if (m.fr && m.fr.at) FruitMove.touch(m.fr.mv, ...m.fr.at, x, y, vx, vy, dt); else if (m.at) FM.touch(m.mv, ...m.at, x, y, vx, vy, dt); } } };
    C.onStep = (dt, old, ps) => {
      let busy = false;
      for (const g of groups) {
        const da = g.seg >= 0 && ps.g[g.seg] > 0 ? ps.abs[g.seg] - old[g.seg] : 0; FM.drag(g.mv, da * (g.hang ? 0.6 : 0.3)); if (FM.step(g.mv, dt)) busy = true;
        for (const m of g.mem) {      // a fruit or a flower; not the ones that fell
          if (m.fr && m.fr.at) { const A = m.fr.at, mv = m.fr.mv; FruitMove.tug(mv, A[0], A[1], Math.atan2(A[3] - A[1], A[2] - A[0]), Math.hypot(A[2] - A[0], A[3] - A[1]), dt); if (FruitMove.step(mv, dt)) busy = true; }
          else if (m.at) { FM.drag(m.mv, da); if (FM.step(m.mv, dt)) busy = true; }
        }
      }
      return busy || stale;
    };
    marks(); if (p.care) C.ps = pose(p, C.t, false);
  }

  // the plant's flower: one design for the whole plant, its hue from the stem, its shape nudged by the habitat
  // fixed: choices made by hand, as in FlowerGen.roll
  const flower = (plant, n = 0, fixed = {}) => FlowerGen.roll(h32(plant.seed + ':flower:' + n) % 1e6, { stemHue: stemHue(plant), bias: FlowerHabitat.bias(plant.gen.habitat), ...fixed });
  return { budgets, SPOTS, GROUPS, BUDGETS, NONE, roll, attach, members, flower, describe, noneOdds, stemHue };
})();
if (typeof module !== 'undefined') module.exports = FlowerPlan;
