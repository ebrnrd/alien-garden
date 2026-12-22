// Root plan: which roots a plant gets, where they start, and how they join the plant.
//   roll(p, fixed):   chooses the roots from the plant's type, body, crown and habitat, and grows them → p.roots
//   paint(px, C):     draws them on a plant's canvas (PlantView). What stands still is worked out once and kept; only hanging roots move
//   step, touch:      the swing of hanging roots
// The habitat and the type nudge, they never decide: every form stays possible everywhere. Needs the stem engine, plant-gen, root-gen and root-render.
'use strict';
const RootPlan = (() => {
  const RG = RootGen, PI = Math.PI, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, STRENGTH = 0.8;
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // ---------------------------------------------------------------- the type: how likely each form is
  const TYPE = {
    woody: { tap: 3, spread: 2.6, heart: 2.2, tiers: 1.1, fork: 0.8, winding: 0.6, fibrous: 0.5, curtain: 0.5, fingers: 0.1 },
    herb: { fibrous: 4, tap: 1.6, heart: 0.8, fork: 0.7, curtain: 0.6, winding: 0.5, spread: 0.5, tiers: 0.4, fingers: 0.3 },
    climber: { fibrous: 3.2, winding: 1, tap: 1, spread: 0.8, fork: 0.8, curtain: 0.7, heart: 0.7, fingers: 0.4, tiers: 0.3 },
    succulent: { spread: 4, tap: 1.2, fibrous: 1, curtain: 0.9, fork: 0.7, fingers: 0.7, heart: 0.5, winding: 0.4, tiers: 0.3 },
  };
  // The habitat. form, relief, trim: multipliers. The rest pushes a gesture up (above 0) or down: deep, wide, dense, thick, kinks
  const RULES = {
    temp: { frigid: { deep: -0.7, dense: 0.3 }, cold: { deep: -0.3 } },      // the ground is frozen further down
    season: { none: { form: { fingers: 0.5 } }, 'dry rest': { form: { fingers: 3 }, relief: { wrinkled: 1.6, spindle: 1.5 }, thick: 0.5 }, 'cold rest': { form: { fingers: 1.8 }, deep: 0.3, thick: 0.2 } },
    water: {
      arid: { form: { spread: 2.2, fibrous: 0.5 }, wide: 0.8, thick: 0.4, dense: -0.5, trim: { hairs: 0.6 } }, dry: { form: { spread: 1.5, fibrous: 0.8 }, wide: 0.4, dense: -0.2 },
      moist: { form: { fibrous: 1.4, heart: 1.2 }, dense: 0.4, wide: -0.2 }, waterlogged: { form: { curtain: 1.8, fibrous: 1.4, spread: 1.3, tap: 0.3 }, relief: { smooth: 1.4, jointed: 1.4 }, trim: { hairs: 0.3, nodules: 0.5 }, deep: -1.2, thick: 0.5 },
    },
    niche: {
      open: { form: { tap: 1.4 }, deep: 0.5 }, understory: { form: { spread: 1.3, heart: 1.2 }, deep: -0.2 }, rocky: { form: { winding: 2, fork: 1.6, tap: 0.7 }, relief: { lumpy: 1.5 }, deep: -0.4, kinks: 0.6 },
      wetland: { form: { curtain: 1.6, tap: 0.5 }, deep: -0.6 }, perched: { form: { fork: 1.6, fibrous: 1.3, tap: 0.4 }, trim: { coral: 1.6 }, deep: -0.8, wide: -0.4 },
    },
    soil: {
      gritty: { form: { spread: 1.3, tap: 1.3 }, wide: 0.6, thick: -0.4, dense: -0.4 }, lean: { trim: { brush: 2.6, nodules: 1.9 }, wide: 0.4, thick: -0.3, dense: -0.2 },      // poor soil: roots reach far, or get help
      rich: { form: { fibrous: 1.4, heart: 1.2 }, wide: -0.5, dense: 0.6 }, peat: { form: { fibrous: 1.5, tap: 0.6 }, trim: { coral: 2 }, deep: -0.8, thick: -0.6 },
    },
  };
  const rulesOf = g => { const out = Object.keys(RULES).map(v => RULES[v][g.habitat[v]]).filter(Boolean); if (g.type === 'woody' && ['arid', 'dry'].includes(g.habitat.water)) out.push({ form: { tap: 2.2 }, deep: g.habitat.water === 'arid' ? 1.2 : 0.6 }); else if (g.habitat.water === 'arid') out.push({ deep: -0.8 }); return out; };      // only woody plants dive for deep water; small ones stay near the surface and catch the rain
  const times = (rules, part, base) => Object.fromEntries(Object.entries(base).map(([k, b]) => [k, b * Math.pow(rules.reduce((q, r) => q * ((r[part] || {})[k] ?? 1), 1), STRENGTH)]));
  const push = (v, s) => Math.pow(clamp(v, 0.001, 1), Math.pow(2, -s));

  // the forms this plant can have, with their odds (they add up to 1)
  function odds(p) {
    const g = p.gen, h = g.habitat; let w;
    if (g.sub === 'stilt') w = { stilt: 1 }; else if (g.sub === 'lantern') w = { lantern: 1 };
    else if (['bulb', 'corm', 'tuber', 'rhizome'].includes(g.sub)) w = { [g.sub]: 1 };
    else if (g.type === 'geophyte') w = { bulb: h.season === 'cold rest' ? 2.5 : 1, corm: h.season === 'dry rest' ? 2 : 0.8, tuber: 1.4, rhizome: ['moist', 'waterlogged'].includes(h.water) ? 2 : 0.7 };
    else if (g.cross === 'storage roots') w = { fingers: 1 }; else if (g.cross === 'tuberous root') w = { tuber: 3, fingers: 1 };
    else { w = times(rulesOf(g), 'form', TYPE[g.type]); let s = 0; for (const k in w) s += w[k]; for (const k in w) w[k] = Math.max(w[k] / s, 0.01); }
    let s = 0; for (const k in w) s += w[k]; for (const k in w) w[k] /= s;
    const sp = special(p); let left = 1; for (const k of ['breathing', 'buttress']) if (sp[k]) { left -= sp[k]; } for (const k in w) w[k] *= left; for (const k of ['breathing', 'buttress']) if (sp[k]) w[k] = sp[k]; return w;
  }
  // special roots: rare, and each belongs to a place
  function special(p) {
    const g = p.gen, { water, hum, niche } = g.habitat, out = {}, trunk = ['tree', 'palm-like'].includes(g.sub) && p.P.kind === 'woody';
    if (!['geophyte', 'climber'].includes(g.type) && g.sub !== 'stilt' && !g.cross) out.breathing = Math.min(0.4, ({ waterlogged: 0.2, moist: 0.02 }[water] || 0.004) * (niche === 'wetland' ? 1.6 : 1));
    if (trunk && p.trunks === 1) out.buttress = Math.min(0.4, 0.05 * ({ humid: 2, saturated: 2.8, 'dry air': 0.3 }[hum] || 1) * (niche === 'understory' ? 1.8 : 1) * (['arid', 'dry'].includes(water) ? 0.4 : 1));
    if (['tree', 'shrub', 'arch', 'palm-like', 'twiner', 'tendril', 'scrambler', 'root climber', 'trailing', 'net', 'ladder', 'candelabra'].includes(g.sub)) out.hanging = Math.min(0.5, (g.type === 'climber' ? 0.09 : 0.05) * ({ humid: 2, saturated: 3, 'dry air': 0.1 }[hum] || 0.8) * (niche === 'perched' ? 2 : 1) * (g.sub === 'root climber' ? 1.8 : 1));
    return out;
  }

  // ---------------------------------------------------------------- choosing
  // fixed: { form, relief, marks, trim, hanging: 'yes' | 'none' } chosen by hand
  function roll(p, fixed = {}) {
    const g = p.gen, R = LeafShape.keyed(h32(g.P.gseed + ':root') % 1e6), ps = pose(p, 1, false), { segs } = p, rules = rulesOf(g), seed = h32(p.seed + ':roots') % 1e6;
    // the stems that rise from the soil: how wide they are together
    const all = segs.filter(s => s.parent < 0 && s.by > GROUND - 2 && !s.stub), first = p.rootsAt[0].x, main = [...all].sort((a, b) => Math.abs(ps.ax[a.id] - first) - Math.abs(ps.ax[b.id] - first))[0] || segs[0], feet = all.filter(s => Math.abs(ps.ax[s.id] - ps.ax[main.id]) < 14), apart = all.filter(s => !feet.includes(s)); let x0 = 1e9, x1 = -1e9, w0 = 0; p.trunks = all.length;
    for (const s of feet) { const hw = ps.w[s.id] / 2 * (s.shape === 'caudex' ? 0.6 : s.shape ? 0.4 : 1); x0 = Math.min(x0, ps.ax[s.id] - hw); x1 = Math.max(x1, ps.ax[s.id] + hw); w0 = Math.max(w0, hw); }
    const x = feet.length ? (x0 + x1) / 2 : p.cx, stem = clamp(Math.min((x1 - x0) / 2, w0 * 2.2), 1, 11);
    // the crown: roots mirror its size, its spread and how much it branches
    let top = GROUND, lo = x, hi = x; for (const s of segs) if (ps.g[s.id] > 0) { top = Math.min(top, ps.ey[s.id]); lo = Math.min(lo, ps.ex[s.id]); hi = Math.max(hi, ps.ex[s.id]); } for (const l of p.leaves) { lo = Math.min(lo, ps.ex[l.seg] - l.len * 0.6); hi = Math.max(hi, ps.ex[l.seg] + l.len * 0.6); }
    const spread = clamp((hi - lo) / CW), tall = clamp((GROUND - top) / 120), size = clamp(0.5 + 0.45 * Math.max(tall, spread * 0.9) + 0.25 * tall, 0.5, 1.05), busy = clamp(Math.log2(1 + p.stems) / 6);
    const own = ['stilt', 'lantern'].includes(g.sub) ? g.sub : '', w = odds(p), form = own || fixed.form || pick(w, R('form')), group = form in RG.LAYOUTS ? 'soil' : form in RG.ORGANS ? 'organ' : 'air', sum = k => rules.reduce((q, r) => q + (r[k] || 0), 0);
    const spec = RG.roll(R, { group, layout: form, relief: fixed.relief, marks: fixed.marks, trim: fixed.trim, bias: { relief: times(rules, 'relief', RG.ONES.relief), trim: times(rules, 'trim', RG.ONES.trim) } });
    spec.seed = seed; const v = k => R('g' + k);
    spec.depth = mix(0.32, 1, push(v('dp'), sum('deep'))) * size; spec.width = mix(0.3, 1, push(v('wd'), sum('wide') + (spread - 0.4) * 1.6)) * mix(size, 1, 0.3); spec.dense = push(v('dn'), sum('dense') + (busy - 0.5) * 1.4) ** 1.35; spec.thick = push(v('th'), sum('thick') + (p.P.stout === 'stout' ? 0.5 : p.P.stout === 'slender' ? -0.5 : 0) + (g.cross === 'storage trunk' ? 1 : 0));
    if (sum('kinks') && v('ki') < sum('kinks')) spec.kinks = Math.max(spec.kinks, 0.6 + 0.4 * v('ki2'));
    const env = { x, ground: GROUND, floor: CH, left: 0, right: CW, stem }, parts = [], add = (sys, t0, t1 = 1) => { for (const A of sys.axes) { A.birth = t0 + A.birth * (t1 - t0); A.dur *= t1 - t0; } for (const b of sys.balls) b.birth = t0 + b.birth * (t1 - t0); parts.push(sys); return sys; };
    const small = (i, x, t0, k = 0.45, r = 1.2) => add(RG.grow({ ...spec, group: 'soil', layout: i % 3 ? 'heart' : 'fibrous', seed: seed + 1000 * (i + 1), depth: spec.depth * k, width: spec.width * k, dense: spec.dense * 0.5, thick: spec.thick * 0.4 }, { ...env, x, stem: r }), t0);
    p.fins = null; let kind = main.kind;
    if (form === 'stilt' && p.stilt) {      // out of the lower trunk, one after another; a thin first stem stands in the middle
      const st = p.stilt, trunk = segs.filter(s => s.axis === segs[st.trunk].axis && !s.stub), at = y => { for (const s of trunk) if (y <= ps.ay[s.id] && y >= ps.ey[s.id]) return mix(ps.ax[s.id], ps.ex[s.id], (ps.ay[s.id] - y) / Math.max(0.01, ps.ay[s.id] - ps.ey[s.id])); return st.x; };
      spec.width = clamp(st.spread); add(RG.grow(spec, { ...env, trunk: { low: st.y + 1.5, top: st.y - Math.min(16, (GROUND - st.y) * 0.55, trunk.length ? st.y - ps.ey[trunk[trunk.length - 1].id] : 0) * 0.8, at, n: st.n, w: ps.w[st.trunk] / 2 } }), segs[st.trunk].birth + 0.03); small(0, st.x, 0, 0.4, 1);
    } else if (form === 'lantern' && p.pod != null) {
      const s = segs[p.pod], a = ps.abs[s.id], L = s.len, W = ps.w[s.id], pod = Array.from({ length: 41 }, (_, i) => { const t = 1 - i / 40, b = blobBend(s, t, L); return { x: ps.ax[s.id] + Math.cos(a) * L * t - Math.sin(a) * b, y: ps.ay[s.id] + Math.sin(a) * L * t + Math.cos(a) * b, r: (blobHalf(s, t, 1, W) + blobHalf(s, t, -1, W)) / 2 }; });
      kind = s.kind; spec.width = clamp(0.35 + 0.65 * spec.width); add(RG.grow(spec, { ...env, pod, n: p.genes.hangingRoots }), s.birth + s.dur * 0.8); small(0, x, 0, 0.4, stem);
    } else {
      if (form === 'buttress') { const run = segs.filter(s => s.axis === main.axis && !s.stub), end = run[run.length - 1]; env.finMax = clamp((GROUND - ps.ey[end.id]) * 0.5, 10, 60); env.at = y => { for (const s of run) if (y <= ps.ay[s.id] && y >= ps.ey[s.id]) return mix(ps.ax[s.id], ps.ex[s.id], (ps.ay[s.id] - y) / Math.max(0.01, ps.ay[s.id] - ps.ey[s.id])) - x; return 0; }; }
      const sys = add(RG.grow(spec, env), 0, 0.97); if (form === 'buttress') p.fins = { axis: main.axis, list: sys.hub.fins, x, w: stem, at: env.at };
    }
    const more = []; for (const o of [...apart.map(s => ({ x: ps.ax[s.id], birth: s.birth, r: ps.w[s.id] / 2 })), ...p.rootsAt.slice(1).map(r => ({ ...r, r: 1.2 }))]) if (Math.abs(o.x - x) > stem + 4 && more.every(q => Math.abs(q.x - o.x) > 7)) more.push(o);
    if (form !== 'stilt' && form !== 'lantern') more.forEach((o, i) => small(i + 1, o.x, o.birth, 0.45 + 0.03 * Math.min(6, o.r), clamp(o.r, 1, 5)));      // wherever else it touches down

    // hanging roots let down from high stems
    let hang = null; const hp = special(p).hanging || 0; if (fixed.hanging === 'yes' || fixed.hanging !== 'none' && R('hang') < hp) {
      const can = segs.filter(s => !s.stub && !s.shape && ps.ey[s.id] < GROUND - 26 && ps.w[s.id] > 0.9 && (g.type === 'climber' || Math.abs(Math.cos(ps.abs[s.id])) > 0.3)).sort((a, b) => R('ho' + a.id) - R('ho' + b.id)), n = 3 + Math.round(R('hn') * 7), hosts = [];
      for (const s of can) if (hosts.length < n && hosts.every(o => Math.abs(ps.ex[o.id] - ps.ex[s.id]) > 4.5)) hosts.push(s);
      if (hosts.length) { const sys = RG.grow({ ...spec, group: 'air', layout: 'hanging', seed: seed + 77, thick: spec.thick * 0.6 }, { ...env, from: hosts.map(s => ({ x: ps.ex[s.id], y: ps.ey[s.id], r: ps.w[s.id] / 2 })) }); for (const A of sys.axes) { let T = A; while (T.parent) T = sys.by.get(T.parent); const h = hosts[T.host]; A.top = T; const t0 = Math.min(0.85, h.birth + h.dur + 0.02); A.birth = t0 + A.birth * (1 - t0); A.dur *= 1 - t0; if (A === T) { A.seg = h.id; A.rest0 = [A.pts[0].x, A.pts[0].y]; const f = A.pts.find(q => q.y > GROUND); A.land = f ? f.u : 0; } } for (const b of sys.balls) { const A = sys.by.get(b.axis); b.birth = A.birth + A.dur; } hang = { sys, kind: segs[hosts[0].id].kind, n: hosts.length }; }
    }
    const c = RG.colors(LeafShape.keyed(p.numb + 31), p.look[kind].c), sys = RG.join(parts); return { spec, form, sys, hang, c, kind, odds: w, hp };
  }

  // ---------------------------------------------------------------- drawing on a plant's canvas
  const inks = (p, kind) => ({ c: p.look[kind].c, ground: p.look[kind].ground });
  function paint(px, C) {
    const { p, W, H, PX, t } = C, r = p.roots, m = C.rootMem || (C.rootMem = {});
    if (m.t !== t || m.r !== r) { m.layer = RootRender.bake(W, H, r.sys, r.c, inks(p, r.kind), t, PX); m.t = t; m.r = r; } RootRender.put(px, m.layer);
    if (!r.hang) return; const S = swing(C), { sys } = r.hang, moved = new Map();
    for (const A of sys.axes) {      // where each root is now: it follows the stem it hangs from, and swings if its end is free
      const T = A.top, i = T.seg, dx = C.ps.ex[i] - T.rest0[0], dy = C.ps.ey[i] - T.rest0[1], th = S.get(T.id).th;
      const at = u => { if (T.land) { const k = clamp(1 - u / T.land); return [dx * k, dy * k]; } const q = T.pts[Math.min(T.pts.length - 1, Math.round(u / 0.8))]; return [dx + th * q.u * 0.5 * (0.4 + 0.6 * q.u / T.len), dy - Math.abs(th) * th * th * q.u * 0.08]; };
      const base = A === T ? null : at(A.from); moved.set(A, A.pts.map(q => { const [a, b] = base || at(q.u); return { ...q, x: q.x + a, y: q.y + b }; }));
    }
    const still = { ...sys, axes: sys.axes.map(A => Object.assign(Object.create(A), { pts: moved.get(A) })), balls: sys.balls.map(b => { const A = sys.by.get(b.axis), j = Math.min(A.pts.length - 1, Math.round(b.u / 0.8)), n = moved.get(A)[j], o = A.pts[j]; return { ...b, x: b.x + n.x - o.x, y: b.y + n.y - o.y }; }) };
    RootRender.put(px, RootRender.bake(W, H, still, r.c, inks(p, r.hang.kind), t, PX));
  }
  // ---- hanging roots are little pendulums
  function swing(C) { if (!C.swing || C.swingOf !== C.p.roots) { C.swing = new Map(C.p.roots.hang.sys.axes.filter(A => A.top === A).map(A => [A.id, { A, th: 0, om: 0, x: null }])); C.swingOf = C.p.roots; } return C.swing; }
  function touch(C, x, y, vx, dt) {      // in canvas pixels
    if (!C.p.roots || !C.p.roots.hang) return; const X = x / C.PX, Y = y / C.PX;
    for (const s of swing(C).values()) { const { A } = s, len = A.len; if (A.land || C.t < A.birth + A.dur * 0.5) continue; const ax = C.ps.ex[A.seg], ay = C.ps.ey[A.seg], u = Y - ay; if (u < 0 || u > len) continue; const q = A.pts[Math.min(A.pts.length - 1, Math.round(u / 0.8))], at = q.x + ax - A.rest0[0] + s.th * u * 0.5 * (0.4 + 0.6 * u / len); if (Math.abs(at - X) < q.r + 2.5) s.om += clamp(vx / C.PX / len * 2.2 * (0.3 + 0.7 * u / len), -14, 14) * Math.min(1, dt * 14); }
  }
  function step(C, dt) {
    if (!C.p.roots || !C.p.roots.hang) return false; let busy = false;
    for (const s of swing(C).values()) { const { A } = s, x = C.ps.ex[A.seg]; if (A.land) continue; if (s.x !== null) s.om -= (x - s.x) / A.len * 9; s.x = x; if (!s.th && !s.om) continue; const k = 1500 / (A.len + 12); s.om += -k * s.th * dt; s.om *= Math.exp(-2.6 * dt); s.th = clamp(s.th + s.om * dt, -0.7, 0.7); if (Math.abs(s.th) < 0.002 && Math.abs(s.om) < 0.02) s.th = s.om = 0; else busy = true; }
    return busy;
  }
  const describe = p => RG.describe(p.roots.spec) + (p.roots.hang ? `, and ${p.roots.hang.n} hanging` : '');
  const likely = (p, n = 5) => Object.entries(p.roots.odds).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, x]) => `${RG.NAMES[k].toLowerCase()} ${Math.round(x * 100)}%`).join(' · ');
  return { TYPE, RULES, odds, special, roll, paint, touch, step, describe, likely };
})();
if (typeof module !== 'undefined') module.exports = RootPlan;
