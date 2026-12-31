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
    const sp = special(p); let left = 1; for (const k of ['breathing', 'buttress']) if (sp[k]) { left -= sp[k]; } for (const k in w) w[k] *= left; for (const k of ['breathing', 'buttress']) if (sp[k]) w[k] = sp[k];
    const names = Object.keys(w), q = PlantGen.tasted('roots', names, Object.values(w)); return Object.fromEntries(names.map((k, i) => [k, q[i]]));
  }
  // special roots: rare, and each belongs to a place
  function special(p) {
    const g = p.gen, { water, hum, niche } = g.habitat, out = {}, trunk = ['tree', 'palm-like'].includes(g.sub) && p.P.kind === 'woody';
    if (!['geophyte', 'climber'].includes(g.type) && g.sub !== 'stilt' && !g.cross) out.breathing = Math.min(0.4, ({ waterlogged: 0.2, moist: 0.02 }[water] || 0.004) * (niche === 'wetland' ? 1.6 : 1));
    if (trunk && p.trunks === 1) out.buttress = Math.min(0.4, 0.05 * ({ humid: 2, saturated: 2.8, 'dry air': 0.3 }[hum] || 1) * (niche === 'understory' ? 1.8 : 1) * (['arid', 'dry'].includes(water) ? 0.4 : 1));
    if (['tree', 'shrub', 'arch', 'palm-like', 'twiner', 'tendril', 'scrambler', 'root climber', 'trailing', 'net', 'ladder', 'candelabra'].includes(g.sub)) out.hanging = Math.min(0.5, (g.type === 'climber' ? 0.09 : 0.05) * ({ humid: 2, saturated: 3, 'dry air': 0.1 }[hum] || 0.8) * (niche === 'perched' ? 2 : 1) * (g.sub === 'root climber' ? 1.8 : 1)), out.hanging = PlantGen.chance('hanging', out.hanging, { yes: 1 });
    return out;
  }

  // ---------------------------------------------------------------- where stems and roots meet
  // Stems are cut off at the ground line. Where they don't stand right on their roots, the roots start a little deeper and a neck joins each stem to them:
  // stems side by side bend in and meet, and a thin stem widens smoothly into roots that are thicker than itself.
  // how wide a body really is where the soil cuts it: half of it
  const footOf = (s, W) => { const t = clamp((s.by - GROUND + 0.6) / s.len, 0, 1); return Math.max(0.8, (blobHalf(s, t, 1, W) + blobHalf(s, t, -1, W)) / 2); };
  function tie(p, ps, sys, feet, x, stem, loose, time, wait) {
    if (!feet.length) return; const G = GROUND, F = CH, tops = sys.axes.filter(A => !A.on && (!A.parent || sys.by.get(A.parent).role === 'crown') && Math.abs(A.pts[0].x - x) < stem + 5), half = s => s.shape ? footOf(s, ps.w[s.id]) : ps.w[s.id] / 2 * (1 + (p.look[s.kind].flare || 0));
    let wide = stem, over = 0; for (const A of tops) { const o = A.pts[0]; if (!A.parent && A.role !== 'tuber' && A.role !== 'rhizome') wide = Math.max(wide, o.r); if (A.r > stem * 0.7 && !A.swell) over = Math.max(over, A.r + 1.5 - (o.y - G)); }
    const off = Math.max(...feet.map(s => Math.abs(ps.ax[s.id] - x)));
    const drop = clamp(Math.max(loose ? 1.5 + off * 0.6 : 0, (wide - stem) * 1.2, over, feet.length === 1 ? (half(feet[0]) - wide) * 0.6 : 0), 0, 9); if (drop < 1 && !loose) return;
    const low = y => y + drop * (y >= G ? 1 - clamp((y - G) / (F - G)) : Math.max(0, 1 - (G - y) / 12)); for (const A of sys.axes) { for (const q of A.pts) q.y = low(q.y); A.from += drop; if (A.start >= G - 2) A.start = low(A.start); } for (const b of sys.balls) b.y = low(b.y);
    for (const A of tops) if (!A.parent) A.fuse = 1;
    let id = Math.max(...sys.axes.map(A => A.id)); const necks = [], one = feet.length === 1, y0 = G + drop + (one ? 0.6 : 1.5);
    for (const s of feet) {      // on: it goes on a bit inside the stem, so its slanted end never shows
      const w1 = half(s), r0 = one ? wide : Math.min(wide, w1 * 1.05), h = !s.shape && Math.sin(ps.abs[s.id]) < -0.5 ? ps.abs[s.id] : -Math.PI / 2, on = w1 * 0.5, X = ps.ax[s.id] + Math.cos(h) * on, Y = G - 0.5 + Math.sin(h) * on, x0 = x + clamp(X - x, -1, 1) * Math.max(0, wide - r0) * 0.6, reach = Math.hypot(X - x0, y0 - Y) * 0.55, cx = X - Math.cos(h) * reach, cy = Math.min(y0, Y - Math.sin(h) * reach), P = [], n = 40;
      for (let i = 0; i <= n; i++) { const t = i / n, v = 1 - t; P.push([v * v * x0 + 2 * v * t * cx + t * t * X, v * v * y0 + 2 * v * t * cy + t * t * Y]); }
      const at = [0]; for (let i = 1; i <= n; i++) at.push(at[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = at[n], m = Math.max(3, Math.round(len / 0.8)), pts = [];
      for (let i = 0, j = 0; i <= m; i++) { const u = len * i / m; while (j < n - 1 && at[j + 1] < u) j++; const v = clamp((u - at[j]) / Math.max(1e-6, at[j + 1] - at[j])), [ax, ay] = P[j], [bx, by] = P[j + 1]; pts.push({ x: mix(ax, bx, v), y: mix(ay, by, v), a: Math.atan2(bx - ax, by - ay), u, r: mix(r0, w1, Math.pow(i / m, one ? 0.6 : 1)) }); }
      const birth = wait ? wait(s) : s === feet[0] || time.first[s.id] < 0.12 ? 0 : time.first[s.id] - 0.09;
      necks.push({ id: ++id, from: 0, parent: 0, order: 0, pts, len, r: Math.max(r0, w1), birth, dur: 0.07, layer: 0.5, role: 'neck', tip: 'blunt', real: true, seg: s.id, w1: ps.w[s.id], sky: false, organ: false, start: G - 0.5 });
    }
    for (const A of necks) sys.by.set(A.id, A); sys.axes.unshift(...necks);
  }

  // ---------------------------------------------------------------- the roots' clock
  // How the plant above the soil grows: when each piece starts and is full-grown, when a stem reaches each place where it roots (land), and how much of it all is there at each hundredth of the plant's growth
  function pace(p) {
    const n = 80, first = new Float32Array(p.segs.length).fill(1), done = new Float32Array(p.segs.length).fill(1), sum = [], land = p.rootsAt.map(() => null);
    for (let k = 0; k <= n; k++) { const t = k / n, ps = pose(p, t, false); let a = 0; p.segs.forEach((s, i) => { const g = ps.g[i]; if (g > 0) { if (first[i] === 1) first[i] = t; if (done[i] === 1 && g > 0.98) done[i] = t; a += s.len * Math.min(1, g); p.rootsAt.forEach((r, j) => { if (land[j] === null && ps.ey[i] > GROUND - 5 && Math.abs(ps.ex[i] - r.x) < 5) land[j] = t; }); } }); sum.push(a); }
    const all = sum[n] || 1; return { first, done, land, up: t => { const k = clamp(t) * n, i = Math.min(n - 1, Math.floor(k)); return mix(sum[i], sum[i + 1], k - i) / all; } };
  }
  // Roots go ahead and the plant above follows, in a few pushes with a rest between them. At every moment of growth: what time it is for the roots
  const AHEAD = 0.12, PUSHES = 4;
  function clockOf(sys, time) {
    const n = 100, whole = sys.axes.reduce((a, A) => a + (A.real ? 0 : A.len), 0), had = [0], out = new Float32Array(n + 1), main = sys.axes.filter(A => !A.real); if (!main.length) return out.map((_, i) => i / n);
    for (let k = 1; k <= n; k++) { let a = 0.25 * k / n * whole; for (const A of main) a += A.len * (1 - Math.pow(1 - clamp((k / n - A.birth) / A.dur), 1.6)); had.push(a); }
    const all = had[n]; let j = 0, last = 0; for (let k = 1; k <= n; k++) {
      const t = k / n, want = Math.max(last, clamp(mix(t, time.up(t + AHEAD), 0.55) + 0.028 * Math.sin(2 * Math.PI * PUSHES * t) * Math.min(1, t * 6))) * all; last = want / all;
      while (j < n - 1 && had[j + 1] < want) j++; out[k] = Math.max(out[k - 1], Math.min(k === n ? 1 : 0.999, (j + clamp((want - had[j]) / Math.max(1e-6, had[j + 1] - had[j]))) / n));
    }
    out[n] = 1; return out;
  }

  // ---------------------------------------------------------------- choosing
  // what kind of roots a plant gets, before they grow. p.trunks: how many stems rise from the soil
  function choose(p, R, rules, fixed = {}) {
    const g = p.gen, own = ['stilt', 'lantern'].includes(g.sub) ? g.sub : '', w = odds(p), form = own || fixed.form || pick(w, R('form')), group = form in RG.LAYOUTS ? 'soil' : form in RG.ORGANS ? 'organ' : 'air';
    return { own, w, form, spec: RG.roll(R, { group, layout: form, relief: fixed.relief, marks: fixed.marks, trim: fixed.trim, bias: { relief: times(rules, 'relief', RG.ONES.relief), trim: times(rules, 'trim', RG.ONES.trim) } }) };
  }
  // the same for measuring many plants quickly (the dashboard)
  function glance(p) { p.trunks = p.segs.filter(s => s.parent < 0 && s.by > GROUND - 2 && !s.stub).length; return { ...choose(p, LeafShape.keyed(h32(p.gen.P.gseed + ':root') % 1e6), rulesOf(p.gen)), hanging: special(p).hanging ?? null }; }
  // fixed: { form, relief, marks, trim, hanging: 'yes' | 'none' } chosen by hand
  function roll(p, fixed = {}) {
    const g = p.gen, R = LeafShape.keyed(h32(g.P.gseed + ':root') % 1e6), ps = pose(p, 1, false), { segs } = p, rules = rulesOf(g), seed = h32(p.seed + ':roots') % 1e6;
    // the stems that rise from the soil: how wide they are together
    const all = segs.filter(s => s.parent < 0 && s.by > GROUND - 2 && !s.stub), first = p.rootsAt[0].x, main = [...all].sort((a, b) => Math.abs(ps.ax[a.id] - first) - Math.abs(ps.ax[b.id] - first))[0] || segs[0], feet = all.filter(s => Math.abs(ps.ax[s.id] - ps.ax[main.id]) < 14), apart = all.filter(s => !feet.includes(s)); let x0 = 1e9, x1 = -1e9, w0 = 0; p.trunks = all.length;
    for (const s of feet) { const hw = s.shape ? Math.min(ps.w[s.id] * 0.3, footOf(s, ps.w[s.id])) : ps.w[s.id] / 2; x0 = Math.min(x0, ps.ax[s.id] - hw); x1 = Math.max(x1, ps.ax[s.id] + hw); w0 = Math.max(w0, hw); }
    const x = feet.length ? (x0 + x1) / 2 : p.cx, wide = feet.map(s => s.shape ? Math.min(ps.w[s.id] * 0.3, footOf(s, ps.w[s.id])) : ps.w[s.id] / 2), loose = feet.length > 1 && 2 * wide.reduce((a, b) => a + b, 0) < 0.85 * (x1 - x0);
    // stems with room between them don't stand on one wide root: they meet below, in a crown about as thick as all of them together
    const stem = clamp(loose ? Math.max(w0, Math.min((x1 - x0) / 2, 1.15 * Math.hypot(...wide))) : Math.min((x1 - x0) / 2, w0 * 2.2), 1, 11), time = pace(p);
    // the crown: roots mirror its size, its spread and how much it branches
    let top = GROUND, lo = x, hi = x; for (const s of segs) if (ps.g[s.id] > 0) { top = Math.min(top, ps.ey[s.id]); lo = Math.min(lo, ps.ex[s.id]); hi = Math.max(hi, ps.ex[s.id]); } for (const l of p.leaves) { lo = Math.min(lo, ps.ex[l.seg] - l.len * 0.6); hi = Math.max(hi, ps.ex[l.seg] + l.len * 0.6); }
    const spread = clamp((hi - lo) / BW), tall = clamp((GROUND - top) / 120), size = clamp(0.5 + 0.45 * Math.max(tall, spread * 0.9) + 0.25 * tall, 0.5, 1.05), busy = clamp(Math.log2(1 + p.stems) / 6);
    const { own, w, form, spec } = choose(p, R, rules, fixed), sum = k => rules.reduce((q, r) => q + (r[k] || 0), 0);
    spec.seed = seed; const v = k => R('g' + k);
    spec.depth = mix(0.32, 1, push(v('dp'), sum('deep'))) * size; spec.width = mix(0.3, 1, push(v('wd'), sum('wide') + (spread - 0.4) * 1.6)) * mix(size, 1, 0.3); spec.dense = push(v('dn'), sum('dense') + (busy - 0.5) * 1.4) ** 1.35; spec.thick = push(v('th'), sum('thick') + (p.P.stout === 'stout' ? 0.5 : p.P.stout === 'slender' ? -0.5 : 0) + (g.cross === 'storage trunk' ? 1 : 0));
    if (sum('kinks') && v('ki') < sum('kinks')) spec.kinks = Math.max(spec.kinks, 0.6 + 0.4 * v('ki2'));
    const walls = x => { const o = Math.min(x, WALL) + Math.max(0, x - (CW - WALL)); return { left: o, right: o + BW }; }, env = { x, ground: GROUND, floor: CH, ...walls(x), stem }, parts = [], add = (sys, t0, t1 = 1) => { for (const A of sys.axes) { A.birth = t0 + A.birth * (t1 - t0); A.dur *= t1 - t0; } for (const b of sys.balls) b.birth = t0 + b.birth * (t1 - t0); if (t0 || own || form === 'buttress') for (const A of sys.axes) A.real = true; parts.push(sys); return sys; };
    const small = (i, x, t0, k = 0.45, r = 1.2) => add(RG.grow({ ...spec, group: 'soil', layout: i % 3 ? 'heart' : 'fibrous', seed: seed + 1000 * (i + 1), depth: spec.depth * k, width: spec.width * k, dense: spec.dense * 0.5, thick: spec.thick * 0.4 }, { ...env, ...walls(x), x, stem: r }), t0);
    p.fins = null; let kind = main.kind;
    if (form === 'stilt' && p.stilt) {      // out of the lower trunk, one after another; a thin first stem stands in the middle
      const st = p.stilt, trunk = segs.filter(s => s.axis === segs[st.trunk].axis && !s.stub), at = y => { for (const s of trunk) if (y <= ps.ay[s.id] && y >= ps.ey[s.id]) return mix(ps.ax[s.id], ps.ex[s.id], (ps.ay[s.id] - y) / Math.max(0.01, ps.ay[s.id] - ps.ey[s.id])); return st.x; };
      spec.width = clamp(st.spread); add(RG.grow(spec, { ...env, trunk: { low: st.y + 1.5, top: st.y - Math.min(16, (GROUND - st.y) * 0.55, trunk.length ? st.y - ps.ey[trunk[trunk.length - 1].id] : 0) * 0.8, at, n: st.n, w: ps.w[st.trunk] / 2 } }), time.first[st.trunk] + 0.03); small(0, st.x, 0, 0.4, 1);
    } else if (form === 'lantern' && p.pod != null) {
      const s = segs[p.pod], a = ps.abs[s.id], L = s.len, W = ps.w[s.id], pod = Array.from({ length: 41 }, (_, i) => { const t = 1 - i / 40, b = blobBend(s, t, L); return { x: ps.ax[s.id] + Math.cos(a) * L * t - Math.sin(a) * b, y: ps.ay[s.id] + Math.sin(a) * L * t + Math.cos(a) * b, r: (blobHalf(s, t, 1, W) + blobHalf(s, t, -1, W)) / 2 }; });
      kind = s.kind; spec.width = clamp(0.35 + 0.65 * spec.width); add(RG.grow(spec, { ...env, pod, n: p.genes.hangingRoots }), mix(time.first[s.id], time.done[s.id], 0.8)); small(0, x, 0, 0.4, stem);
    } else {
      if (form === 'buttress') { const run = segs.filter(s => s.axis === main.axis && !s.stub), end = run[run.length - 1]; env.finMax = clamp((GROUND - ps.ey[end.id]) * 0.5, 10, 60); env.at = y => { for (const s of run) if (y <= ps.ay[s.id] && y >= ps.ey[s.id]) return mix(ps.ax[s.id], ps.ex[s.id], (ps.ay[s.id] - y) / Math.max(0.01, ps.ay[s.id] - ps.ey[s.id])) - x; return 0; }; }
      const sys = add(RG.grow(spec, env), 0, form === 'buttress' ? 0.97 : 1); if (form !== 'buttress') tie(p, ps, sys, feet, x, stem, loose, time); if (form === 'buttress') p.fins = { axis: main.axis, list: sys.hub.fins, x, w: stem, at: env.at };
    }
    // a stem that rises where another one touched down has no roots before that one lands
    const wait = s => { const f = time.first[s.id], j = p.rootsAt.findIndex((r, i) => i && r.at != null && Math.abs(r.x - ps.ax[s.id]) < 5); return Math.max(0.001, j < 0 ? f - 0.1 : Math.min(f, Math.max(f - 0.1, time.done[p.rootsAt[j].at]))); };
    const more = [], near = []; for (const s of own ? [] : apart) { const X = ps.ax[s.id], r = ps.w[s.id] / 2, birth = wait(s), o = near.find(o => Math.abs(o.x - X) < 9); if (o) { o.feet.push(s); o.birth = Math.min(o.birth, birth); o.r = Math.hypot(o.r, r); } else near.push({ x: X, birth, r, feet: [s] }); }
    for (const o of near) if (o.feet.length > 1) o.x = (Math.min(...o.feet.map(s => ps.ax[s.id])) + Math.max(...o.feet.map(s => ps.ax[s.id]))) / 2; more.push(...near);
    for (const o of [...p.rootsAt.slice(1).map((r, j) => ({ ...r, birth: Math.min(0.9, time.land[j + 1] ?? r.birth), r: 1.2 }))]) if (Math.abs(o.x - x) > stem + 4 && more.every(q => Math.abs(q.x - o.x) > 7)) more.push(o);
    if (form !== 'stilt' && form !== 'lantern') more.forEach((o, i) => { const r = clamp(o.r, 1, 5), sys = small(i + 1, o.x, Math.max(0.001, o.birth), 0.45 + 0.03 * Math.min(6, o.r), r); if (o.feet) tie(p, ps, sys, o.feet, o.x, r, o.feet.length > 1, time, wait); });      // wherever else it touches down

    // hanging roots let down from high stems
    let hang = null; const hp = special(p).hanging || 0; if (fixed.hanging === 'yes' || fixed.hanging !== 'none' && R('hang') < hp) {
      const can = segs.filter(s => !s.stub && !s.shape && ps.ey[s.id] < GROUND - 26 && ps.w[s.id] > 0.9 && (g.type === 'climber' || Math.abs(Math.cos(ps.abs[s.id])) > 0.3)).sort((a, b) => R('ho' + a.id) - R('ho' + b.id)), n = 3 + Math.round(R('hn') * 7), hosts = [];
      for (const s of can) if (hosts.length < n && hosts.every(o => Math.abs(ps.ex[o.id] - ps.ex[s.id]) > 4.5)) hosts.push(s);
      if (hosts.length) { const sys = RG.grow({ ...spec, group: 'air', layout: 'hanging', seed: seed + 77, thick: spec.thick * 0.6 }, { ...env, from: hosts.map(s => ({ x: ps.ex[s.id], y: ps.ey[s.id], r: ps.w[s.id] / 2 })) }); for (const A of sys.axes) { let T = A; while (T.parent) T = sys.by.get(T.parent); const h = hosts[T.host]; A.top = T; const t0 = Math.min(0.92, time.done[h.id] + 0.01); A.birth = t0 + A.birth * (1 - t0); A.dur *= 1 - t0; if (A === T) { A.seg = h.id; A.rest0 = [A.pts[0].x, A.pts[0].y]; const f = A.pts.find(q => q.y > GROUND); A.land = f ? f.u : 0; } } for (const b of sys.balls) { const A = sys.by.get(b.axis); b.birth = A.birth + A.dur; } hang = { sys, kind: segs[hosts[0].id].kind, n: hosts.length }; }
    }
    const c = RG.colors(LeafShape.keyed(p.numb + 31), p.look[kind].c), sys = RG.join(parts); return { clock: clockOf(sys, time), spec, form, sys, hang, c, kind, odds: w, hp };
  }

  // ---------------------------------------------------------------- drawing on a plant's canvas
  const inks = (p, kind) => ({ c: p.look[kind].c, ground: p.look[kind].ground });
  const Life01 = x => x <= 0 ? 0 : Life.ease(x);
  function paint(px, C) {
    const { p, W, H, PX, t } = C, r = p.roots, m = C.rootMem || (C.rootMem = {});
    const s = p.life ? p.life.life.s : 1, old = Life01((0.25 - s) / 0.25), tint = s < 1 ? c => { const dark = (c & 255) + (c >> 8 & 255) + (c >> 16 & 255) < lum; return Life.dry(Life.dull(c, s), old, dark); } : null, sum = c => (c & 255) + (c >> 8 & 255) + (c >> 16 & 255), lum = s < 1 ? (sum(LeafRender.ink(r.c.light)) + sum(LeafRender.ink(r.c.dark))) / 2 : 0;      // the roots dry last
    const K = p.care && Care.sync(p.care) ? p.care : null, v = K ? K.v : 0; if (K && K.rootV !== v) { K.clock = r.clock; K.rootV = v; delete K.tabs.rootroot; }
    const ail = C.signs ? C.signs.roots() : null, a = ail ? ail.key : '';      // trouble in the soil, on pages that ask for it
    if (m.t !== t || m.r !== r || m.v !== v || (m.a || '') !== a) { for (const A of r.sys.axes) if (A.seg != null && A.role === 'neck') A.now = C.ps.w[A.seg] / A.w1; const k = t * 100, i = Math.min(99, Math.floor(k)); m.layer = RootRender.bake(W, H, r.sys, r.c, inks(p, r.kind), t, PX, t >= 1 ? 1 : mix(r.clock[i], r.clock[i + 1], k - i), K, ail); m.a = a; m.v = v; m.t = t; m.r = r; } RootRender.put(px, m.layer, tint);
    if (!r.hang) return; const S = swing(C), { sys } = r.hang, moved = new Map();
    if (K) for (const A of sys.axes) A.off = !(C.ps.g[A.top.seg] > 0); else for (const A of sys.axes) A.off = false;      // the stem it hangs from never grew
    for (const A of sys.axes) {      // where each root is now: it follows the stem it hangs from, and swings if its end is free
      const T = A.top, i = T.seg, dx = C.ps.ex[i] - T.rest0[0], dy = C.ps.ey[i] - T.rest0[1], th = S.get(T.id).th;
      const at = u => { if (T.land) { const k = clamp(1 - u / T.land); return [dx * k, dy * k]; } const q = T.pts[Math.min(T.pts.length - 1, Math.round(u / 0.8))]; return [dx + th * q.u * 0.5 * (0.4 + 0.6 * q.u / T.len), dy - Math.abs(th) * th * th * q.u * 0.08]; };
      const base = A === T ? null : at(A.from); moved.set(A, A.pts.map(q => { const [a, b] = base || at(q.u); return { ...q, x: q.x + a, y: q.y + b }; }));
    }
    const still = { ...sys, axes: sys.axes.map(A => Object.assign(Object.create(A), { pts: moved.get(A) })), balls: sys.balls.map(b => { const A = sys.by.get(b.axis), j = Math.min(A.pts.length - 1, Math.round(b.u / 0.8)), n = moved.get(A)[j], o = A.pts[j]; return { ...b, x: b.x + n.x - o.x, y: b.y + n.y - o.y }; }) };
    RootRender.put(px, RootRender.bake(W, H, still, r.c, inks(p, r.hang.kind), t, PX, t, K), tint);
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
  return { TYPE, RULES, odds, special, roll, glance, paint, touch, step, describe, likely };
})();
if (typeof module !== 'undefined') module.exports = RootPlan;
