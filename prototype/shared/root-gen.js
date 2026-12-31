// Roots: what a root system is, and how it grows. Drawing is in root-render.js.
// Every root is grown, never bent into place: it starts somewhere with a direction and moves on step by step. At each step it turns a little toward the
// direction it wants, wanders, and gives way to walls. Roots above the soil follow the same rule and simply go on into the ground.
// Lengths are in plant pixels, directions in radians from straight down (positive: right). The seed decides everything.
//   roll(R, opts): the look and the layout of one plant's roots → spec
//   grow(spec, env): the root system itself → { axes, balls, hub }.  env: { x, ground, floor, left, right, stem: half the width of the stem at the soil }
'use strict';
const RootGen = (() => {
  const PI = Math.PI, STEP = 0.8, mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, { hash } = LeafRender, { noise } = LeafDeco;
  const pick = (w, r) => { const e = Object.entries(w).filter(x => x[1] > 0); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  // ---------------------------------------------------------------- choices: [name, base weight]
  const LAYOUTS = {
    tap: ['Taproot', 2.2], fibrous: ['Fibrous mop', 2], spread: ['Spreading', 1.8], heart: ['Heart: a few strong roots', 1.4],
    fork: ['Forking', 1.1], tiers: ['Tiers', 0.8], winding: ['Winding', 0.8], curtain: ['Curtain', 0.8], fingers: ['Swollen fingers', 0.9],
  };
  const ORGANS = { bulb: ['Bulb', 1.2], corm: ['Stacked corms', 1], tuber: ['Tubers', 1.2], rhizome: ['Rhizome', 1.2] };
  const AIR = { stilt: ['Stilt roots', 1], lantern: ['Lantern', 1], hanging: ['Hanging roots', 1], breathing: ['Breathing roots', 1], buttress: ['Buttress roots', 1] };
  const RELIEFS = { smooth: ['Smooth', 1.8], ringed: ['Ringed', 1.5], wrinkled: ['Wrinkled', 1.5], beaded: ['Beaded', 1.2], lumpy: ['Lumpy', 1.7], jointed: ['Jointed', 1.2], spindle: ['Swelling and thinning', 1.1], ridged: ['Ridged lengthwise', 1.1], twisted: ['Twisted like rope', 1.1] };
  const MARKS = { none: ['Plain', 0], bands: ['Bands', 3], spiral: ['Spiral stripes', 2], lines: ['Long stripes', 2], dashes: ['Dashes', 1.6], spots: ['Spots', 0.5], scales: ['Scales', 0.5], maze: ['Maze', 0.3] };
  const TRIMS = { none: ['None', 7], hairs: ['Root hairs', 1.3], nodules: ['Nodules', 1.2], brush: ['Brush clusters', 1.1], coral: ['Coral tips', 1.1] };
  const TIPS = { thin: ['Thin tips', 5], blunt: ['Blunt tips', 1.6], club: ['Club tips', 1.4] };
  const names = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[0]])), wts = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[1]]));

  // what the user made likelier or rarer (PlantGen.tune); pages without the plant generator have none
  const say = (what, w) => typeof PlantGen === 'undefined' ? w : PlantGen.say(what, w), chance = (what, p, w, none) => typeof PlantGen === 'undefined' ? p : PlantGen.chance(what, p, w, none);
  // group: 'soil' | 'organ' | 'air'
  function roll(R, opts = {}) {
    const group = opts.group || 'soil', set = { soil: LAYOUTS, organ: ORGANS, air: AIR }[group], v = (k, a, b) => a + (b - a) * R('r' + k);
    const s = { group, seed: Math.floor(R('rseed') * 1e6), layout: opts.layout || pick(wts(set), R('rlay')) };
    const by = (o, m) => { const w = wts(o); for (const k in m || {}) w[k] *= m[k]; return w; }, bias = opts.bias || {}; s.relief = opts.relief || pick(say('rrelief', by(RELIEFS, bias.relief)), R('rrel')); const strong = s.relief !== 'smooth';
    s.marks = opts.marks || (R('rmk') < chance('rmarks', strong ? 0.25 : 0.6, wts(MARKS)) ? pick(say('rmarks', wts(MARKS)), R('rmk2')) : 'none');      // the shape comes first: a strong shape seldom carries marks too
    s.trim = opts.trim || pick(say('rtrim', by(TRIMS, bias.trim)), R('rtr')); s.tip = pick(say('rtip', wts(TIPS)), R('rtip'));
    s.amp = v('amp', 0.6, 1); s.period = v('per', 0, 1); s.k = v('k', 0, 1); s.n = v('n', 0, 1); s.hand = R('rh') < 0.5 ? -1 : 1; s.shade = v('sh', 0.42, 0.78);
    // gestures: how far down, how wide, how many, how thick, how much they wander
    s.depth = v('dp', 0.35, 1); s.width = v('wd', 0.35, 1); s.dense = v('dn', 0, 1) ** 1.35; s.coat = v('co', 0.56, 0.78); s.fade = v('fa', 16, 34); s.thick = v('th', 0, 1); s.wander = v('wa', 0, 1) ** 1.5; s.kinks = R('rki') < 0.25 ? v('ki2', 0.4, 1) : 0; s.lop = v('lo', -1, 1) * 0.5; s.env = pick({ cone: 3, even: 1.5, belly: 1.2, skirt: 1 }, R('ren'));
    return s;
  }

  // The colours: one hue, taken from the stem, in a pale and a darker shade. stem: a colour pair { D: [L, C, h], L: [L, C, h] }
  function colors(R, stem) {
    const s = stem.D[1] >= stem.L[1] ? stem.D : stem.L, v = (k, a, b) => a + (b - a) * R('rc' + k), pale = R('rcp') < 0.88, h = s[2], L = pale ? v('l', 0.87, 0.945) : v('l', 0.79, 0.87);
    const C = Math.min(pale ? v('c', 0.022, 0.06) : v('c', 0.05, 0.09), Math.max(0.018, s[1] * 1.3), LeafColor.most(L, h) * 0.95), Ld = L - v('g', 0.27, 0.36), Cd = Math.min(C * 1.35 + 0.012, LeafColor.most(Ld, h) * 0.95);
    return { light: LeafColor.hex(L, C, h), dark: LeafColor.hex(Ld, Cd, h), L: [L, C, h], D: [Ld, Cd, h] };
  }

  // ---------------------------------------------------------------- growing
  function grow(spec, env) {
    const axes = [], balls = [], S = spec.seed, { ground: G, floor: F, left: X0, right: X1 } = env, cx = env.x, deep = F - G, half = (X1 - X0) / 2; let id = 0, hub = null;
    const rnd = (a, b = 0) => hash(a, b, S), rr = (a, b, lo, hi) => lo + (hi - lo) * rnd(a, b), MAX = 420;

    // One root. o: x, y, a (first direction), L, r (half-width at its start), end (share of r left at the tip), pow (how the width falls), want: u 0..1 → the direction it seeks,
    // pull: how fast it turns there, wob, wl: how far and in what lengths it wanders, bumps: [[place 0..1, half length, height]] swellings, up: may leave the soil
    function root(o) {
      if (axes.length >= MAX || o.L < 1.5) return null;
      if (!o.up && o.y > G - 2) {      // a root heading for a side wall ends before it; with very little room it goes down instead
        const e = Math.sin(o.want ? o.want(0.6) : 0), room = (e > 0 ? X1 - o.x : o.x - X0) - o.r - 3 - rnd(id + 1, 5) * 9, q = Math.max(0.05, room / Math.max(1, o.L * Math.abs(e)));
        if (q < 1) { const turn = Math.min(1, q / 0.5), want = o.want; o = { ...o, L: o.L * Math.max(q, 0.5), a: o.a * mix(0.3, 1, turn), want: want && (t => want(t) * turn) }; if (o.L < 1.5) return null; }
      }
      const k = ++id, n = Math.max(3, Math.round(o.L / STEP)), pts = [], pull = o.pull ?? 0.09, wob = (o.wob ?? 0.5) * (0.35 + 1.3 * spec.wander), wl = o.wl ?? 13, rest = 1.5 + rnd(k, 1) * 5; let { x, y, a } = o, shove = 0;
      for (let i = 0; i <= n; i++) {
        const t = i / n; let r = o.r * mix(1, o.end ?? 0.3, Math.pow(t, o.pow ?? 0.8)), b = r; for (const [at, len, h] of o.bumps || []) { const z = Math.abs((t - at) * o.L / len); if (z < 1) r = Math.max(r, r + h * Math.pow(1 - z * z, 0.8)); }
        const shape = r => { if (o.collar > o.r) r += (o.collar - o.r) * Math.exp(-i * STEP / (o.collar * 0.7)); return o.neck ? Math.min(r, o.neck + i * STEP * 1.1) : r; }; r = shape(r); pts.push({ x, y, a, u: i * STEP, r, b: shape(b) }); if (i === n) break;      // neck: how wide it may be where it meets the stem; b: the width without its swellings, which fill up late
        const inSoil = y > G, goal = o.want ? o.want(t) : 0, w = (noise(i * STEP / wl + 30, k * 3.7 + 9, S) - 0.5) * 2 * wob + (noise(i * STEP / wl * 2.7 + 70, k * 5.1, S) - 0.5) * wob * 0.8;
        if (spec.kinks && inSoil && !o.fine && hash(i, k, S + 5) < 0.035 * spec.kinks) shove = (hash(i, k, S + 6) < 0.5 ? -1 : 1) * mix(0.5, 1.1, hash(i, k, S + 7));      // it meets a stone and goes round it
        a += Math.sin(goal + w + shove - a) * pull * STEP * (1 + Math.abs(shove) * 2); shove *= 0.86;
        // walls: the closer, the harder it turns along them. A little room is kept, different for each root, so they don't all share the last line
        if (inSoil) {
          const db = F - rest - r - y, side = x < (X0 + X1) / 2 ? 1 : -1, near = Math.min(x - X0, X1 - x) - r - rest * 0.6, s = near < 9 && Math.cos(a) > 0.2 ? side : Math.sin(a) >= 0 ? 1 : -1;
          if (db < 9 && Math.cos(a) > 0) { const e = clamp(1 - db / 9); a += (s * (PI / 2 + 0.05) - a) * e * e * 0.6; }
          if (near < 9 && Math.sin(a) * side < 0) { const e = clamp(1 - near / 9), to = db < 12 ? side * PI / 2 : 0; a += (to - a) * e * e * 0.6; }
          if (!o.up && y < G + r + 1.5 && Math.cos(a) < 0.05) a += ((Math.sin(a) >= 0 ? 1 : -1) * 1.45 - a) * 0.4;
        }
        x += Math.sin(a) * STEP; y += Math.cos(a) * STEP; x = clamp(x, X0 + 1, X1 - 1); if (inSoil) y = Math.min(y, F - 1 - r * 0.5);
        if (o.stop && o.stop(x, y, a)) { pts.push({ x, y, a, u: (i + 1) * STEP, r, b: r }); break; }
      }
      const P = o.parent, len = pts[pts.length - 1].u, birth = P ? P.birth + P.dur * (1 - Math.pow(1 - clamp((o.at || 0) / P.len), 1 / 1.6)) + (o.wait ?? 0.03) : o.birth || 0;
      const A = { id: k, from: P ? P.from + (o.at || 0) : Math.max(0, o.y - G), parent: P ? P.id : 0, order: o.order ?? (P ? P.order + 1 : 0), pts, len, r: o.r, birth, dur: o.dur ?? 0.3 + 0.5 * clamp(len / 70), layer: o.layer ?? (P ? P.layer + (rnd(k, 3) - 0.5) * 0.2 : rnd(k, 4)), role: o.role || 'root', swell: !!o.swell, bumps: o.bumps, fine: !!o.fine, tip: o.tip };
      axes.push(A); return A;
    }
    const at = (A, u) => A.pts[Math.min(A.pts.length - 1, Math.round(u / STEP))];
    const envelope = t => spec.env === 'cone' ? 1 - 0.75 * t : spec.env === 'even' ? 0.8 : spec.env === 'belly' ? 0.35 + 0.75 * Math.sin(PI * clamp(t * 1.1)) : 0.35 + 0.65 * t;
    // side roots: they leave at an angle, hold it for a while, then sink. o: gap, from, to, len, ang: [first, last], r: share of the parent's width
    function sides(A, o) {
      if (!A) return []; const out = []; let u = A.len * (o.from ?? 0.08) + rnd(A.id, 11) * o.gap, sd = rnd(A.id, 12) < 0.5 ? -1 : 1, q = 0;
      while (u < A.len * (o.to ?? 0.94)) {
        const p = at(A, u), t = u / A.len, z = ++q * 7 + A.id * 131, L = o.len * envelope(t) * rr(z, 1, 0.45, 1.25) * (o.lop ? 1 + spec.lop * sd : 1), ang = mix(o.ang[0], o.ang[1], rnd(z, 2)), late = mix(ang, 0.25, rr(z, 3, 0.3, 1));
        const s = sd, base = o.rel ? p.a : 0, B = root({ x: p.x, y: p.y, a: base + s * ang, L, r: Math.max(0.36, Math.min(p.r * 0.75, p.r * o.r * rr(z, 4, 0.7, 1.3))), end: o.end ?? 0.3, want: v => o.down ? 0 : base * (1 - v) + s * mix(ang, late, v), pull: o.pull ?? 0.1, wob: o.wob ?? 0.5, wl: o.wl ?? 11, parent: A, at: u, fine: o.fine });
        if (B) out.push(B); if (rnd(z, 5) < 0.75) sd = -sd; u += o.gap * rr(z, 6, 0.5, 1.6);
      }
      return out;
    }
    const twigs = (list, k = 1) => { for (const A of list) if (A && A.len > 9) sides(A, { gap: mix(17, 8, spec.dense) / k, from: 0.25, len: Math.min(15, A.len * 0.38), ang: [0.6, 1.15], r: 0.5, rel: true, fine: true, pull: 0.12, wl: 7 }); };
    // coral tips: short, thick, splitting in two again and again
    function coral(A) { const p = A.pts[A.pts.length - 1], go = (P, a, L, r, n, u) => { const q = at(P, u), B = root({ x: q.x, y: q.y, a, L, r, end: 0.95, want: () => a, wob: 0.15, parent: P, at: u, wait: 0.01, tip: 'blunt', dur: 0.12 }); if (B && n) for (const s of [-1, 1]) go(B, a + s * rr(B.id, 21 + s, 0.4, 0.75), L * 0.8, r * 0.88, n - 1, B.len); }; const r = Math.max(0.65, p.r * 1.15); for (const s of [-1, 0, 1]) go(A, p.a + s * 0.75, rr(A.id, 23 + s, 2.4, 3.6), r, 2, A.len); }

    const thick = spec.thick, dense = spec.dense, D = deep * spec.depth, Wd = half * spec.width, stem = Math.max(1, env.stem);
    // the crown: the short body all roots leave from when there is no main root
    // under a wide stem it is a shallow bowl, so it doesn't stick out below the roots
    const crown = (r = stem, L = 3.5) => root({ x: cx, y: G - 0.5, a: 0, L: (L + Math.min(r * 0.6, 1.5 + r * 0.17)) * mix(1, 0.55, clamp((r - 4) / 5)), r, end: mix(0.75, 0.3, clamp((r - 3.5) / 5)), pow: 1.6, wob: 0, role: 'crown', tip: 'blunt', layer: 0.5, dur: 0.12 });
    const fan = (n, reach, i) => (n < 2 ? 0 : i / (n - 1) * 2 - 1) * reach + (rnd(i, 31) - 0.5) * reach * 1.1 / n + spec.lop * 0.3;
    // n roots leaving a body at (x, y), wide half its width, spread like a fan
    function mop(P, x, y, wide, n, reach, L, r, o = {}) {
      const out = []; for (let i = 0; i < n; i++) { const f = fan(n, reach, i), k = Math.abs(f) / 1.6; out.push(root({ x: x + clamp(f / Math.max(0.6, reach), -1, 1) * wide * 0.85, y: y - k * k * (o.lift ?? 1.5), a: f, L: L * rr(i, 32, 0.5, 1.1) * (1 + (o.side ?? 0) * k), r: r * rr(i, 33, 0.75, 1.3), end: o.end ?? 0.4, want: t => f * mix(0.95, o.sink ?? 0.35, t), pull: 0.07, wob: o.wob ?? 0.5, wl: rr(i, 34, 9, 20), parent: P, at: P ? P.len * 0.8 : 0, wait: 0.02 + rnd(i, 35) * 0.2, order: 0, layer: rnd(i, 36), bumps: o.bumps ? o.bumps(i) : undefined, fine: o.fine })); } return out.filter(Boolean);
    }

    let lead = [];      // the roots that carry the coral tips and the like
    // roots that pour out from under an organ held above the soil. pod: its middle line from top to bottom
    function drops(pod, count, host) {
        const n = count || 4 + Math.round(dense * 7); for (let i = 0; i < n; i++) {
          const f = fan(n, 1, i), k = clamp(Math.abs(f)), s = f < 0 ? -1 : 1, t = mix(0.93, 0.68, k), p = pod[Math.round((pod.length - 1) * t)], a0 = f * mix(0.5, 1.35, spec.width), up = G - p.y, A = root({ x: p.x + s * k * p.r * 0.75, y: p.y, a: a0, L: up * 1.35 + 30, r: mix(0.8, 1.9, spec.n) * rr(i, 164, 0.7, 1.25), end: 0.4, want: () => s * 0.05, pull: 2.2 / up, wob: 0.3, wl: 20, birth: 0.1 + rnd(i, 165) * 0.25, dur: 0.55, layer: k > 0.5 ? 0.9 : rnd(i, 166), order: 0 }); if (!A) continue; A.fuse = env.pod ? 0 : 3; if (host) A.on = host.id;
          lead.push(A); const so = A.pts.findIndex(p => p.y > G + 2); if (so > 0) sides(A, { gap: 9, from: so / A.pts.length, len: 15, ang: [0.5, 1.2], r: 0.5, fine: true });
        }
    }
    const B = {
      tap() {
        const fat = thick > 0.55, r = fat ? Math.max(mix(4, 11, (thick - 0.55) / 0.45), stem * 0.9) : clamp(stem * 0.9, 1.5 + thick * 3, 4.5), round = fat && rnd(1, 41) < 0.4, L = Math.max(24, D * (fat ? 0.95 : 1.15));
        const M = root({ x: cx, y: G - 0.5, a: spec.lop * 0.3, L, r: round ? Math.min(stem, r * 0.5) : fat ? Math.max(stem, r * 0.8) : r, end: 0.12, pow: fat && !round ? rr(1, 42, 0.8, 1.5) : 0.7, wob: fat ? 0.25 : 0.6, wl: 20, pull: 0.07, dur: 0.75, layer: 0.6, neck: stem, collar: fat ? 0 : stem, bumps: round ? [[r * 1.05 / L, r * rr(1, 43, 1, 1.5), r]] : fat ? [[0.14, L * 0.25, r * 0.25]] : [] });
        lead = sides(M, { gap: mix(11, 5, dense), from: round ? 0.25 : fat ? 0.12 : 0.05, len: Wd * 0.75, ang: [0.75, 1.45], r: fat ? 0.2 : 0.5, lop: true }); twigs(lead); if (M) lead.push(M);
      },
      fibrous() { const c = crown(), n = Math.round(mix(7, 20, dense)); lead = mop(c, cx, G + 2.5, stem, n, mix(0.45, 1.45, spec.width), D * 1.05, 0.5 + thick * 0.7, { wob: 0.6 }); twigs(lead, 0.7); },
      spread() {
        const c = crown(Math.max(stem, 2)), n = 2 + Math.round(dense * 5); lead = [];
        for (let i = 0; i < n; i++) {
          const s = i % 2 ? -1 : 1, ang = rr(i, 51, 1.15, 1.55) - Math.floor(i / 2) * 0.22, A = root({ x: cx + s * Math.min(stem * 0.6, 1.5 + stem * 0.2), y: G + 2 + i * 0.7, a: s * ang * 0.8, L: half * mix(0.7, 1.35, spec.width) * rr(i, 52, 0.6, 1.1), r: mix(1.1, 3.2, thick) * rr(i, 53, 0.8, 1.2), end: 0.25, want: t => s * mix(ang, ang * 0.85, t), wob: 0.45, wl: 17, parent: c, at: 2, order: 0, layer: rnd(i, 54), dur: 0.7 });
          lead.push(A); if (A) twigs(sides(A, { gap: rr(i, 55, 9, 22), from: 0.18, len: D * 0.75, ang: [0.1, 0.7], down: true, r: 0.55, pull: 0.12 }));
        }
        twigs(lead, 0.6);
      },
      heart() { const c = crown(Math.max(stem, 2.5), 4), n = 3 + Math.round(dense * 5); lead = mop(c, cx, G + 3, stem * 0.8, n, mix(0.6, 1.35, spec.width), D * 1.15, mix(1.2, 3, thick), { end: 0.15, wob: 0.55 }); const more = lead.flatMap(A => sides(A, { gap: 13, from: 0.15, len: 24, ang: [0.5, 1.1], r: 0.5, rel: true })); twigs(more, 0.8); lead.push(...more); },
      fork() {
        const n = 1 + Math.round(dense * 3), c = n > 1 ? crown() : null, gen = 3 + Math.round(rnd(1, 61) * 2) + (n < 3 ? 1 : 0), sp = rr(1, 62, 0.32, 0.72), shr = rr(1, 63, 0.7, 0.88); let sum = 0; for (let i = 0; i <= gen; i++) sum += shr ** i;
        const go = (P, x, y, a, L, r, g, u) => { const z = id * 3 + 7, A = root({ x, y, a, L: L * rr(z, 64, 0.7, 1.25), r, collar: P ? 0 : stem, end: 0.8, want: () => a * 0.93, pull: 0.12, wob: 0.35, wl: 9, parent: P, at: u, wait: P && P.role !== 'crown' ? 0 : 0.02, order: gen - g, dur: 0.75 / (gen + 1), tip: g ? 'blunt' : undefined, layer: P ? undefined : 0.5 }); if (!A) return; if (!g) return void lead.push(A); const p = A.pts[A.pts.length - 1], b = rr(z, 65, -0.15, 0.15); for (const s of [-1, 1]) go(A, p.x, p.y, a * 0.85 + s * sp + b, L * shr, Math.max(0.4, r * 0.74), g - 1, A.len); };
        const r = Math.max(Math.min(4.5, stem * 0.6), mix(1.8, 4.2, thick)) / Math.sqrt(n); for (let i = 0; i < n; i++) go(c, cx + (n < 2 ? 0 : fan(n, 1, i) * stem * 0.5), c ? G + 2 : G - 0.5, fan(n, 0.9, i), D * 1.15 / sum, r, gen, c ? 2 : 0);
      },
      tiers() {
        const M = root({ x: cx, y: G - 0.5, a: 0, L: D, r: clamp(stem * 0.8, 1.6 + thick * 2.5, 4.5), collar: stem, end: 0.3, wob: 0.25, pull: 0.1, dur: 0.75, layer: 0.6 }), n = 3 + Math.round(dense * 3); if (!M) return;
        for (let i = 0; i < n; i++) { const u = M.len * (0.08 + 0.86 * i / (n - 1 || 1)), p = at(M, u), m = 1 + Math.round(rnd(i, 71) * 1.4 + 0.3); for (const s of [-1, 1]) for (let j = 0; j < m; j++) { const a = s * (rr(i, 72, 1.2, 1.5) - j * 0.3), drop = rr(i, 73, 0.1, 0.9); lead.push(root({ x: p.x, y: p.y, a, L: Wd * envelope(i / n) * rr(i * 9 + j, 74 + s, 0.8, 1.1), r: p.r * 0.5, end: 0.4, want: t => a * (t < 0.6 ? 1 : drop), pull: 0.13, wob: 0.22, parent: M, at: u })); } }
        lead = lead.filter(Boolean); twigs(lead, 0.8);
      },
      winding() {
        const n = 1 + Math.round(dense * dense * 3), c = n > 1 ? crown() : null; for (let i = 0; i < n; i++) {
          const A0 = rr(i, 81, 0.9, 1.9), wl = rr(i, 82, 13, 26), s = i % 2 ? -1 : 1, lean = fan(n, 0.7, i) * (n > 1 ? 1 : 0.3), L = D * mix(1.3, 2, A0 / 1.9), M = root({ x: cx + lean * stem * 0.6, y: c ? G + 2 : G - 0.5, a: 0, L, r: Math.max(n > 1 ? 1 : Math.min(4.5, stem * 0.8), mix(1.5, 4.5, thick) / Math.sqrt(n)), collar: n > 1 ? 0 : stem, end: 0.2, want: t => lean + s * A0 * Math.min(1, t * 5) * Math.sin(2 * PI * t * L / wl * (1 + t * 0.6)), pull: 0.45, wob: 0.25, dur: 0.8, parent: c, at: 2, order: 0, layer: 0.5 + i * 0.1 });
          if (M) { lead.push(M); sides(M, { gap: mix(9, 4, dense), from: 0.1, len: 13, ang: [0.8, 1.5], r: 0.35, rel: true, fine: true }); }
        }
      },
      curtain() {
        const c = crown(), n = rnd(1, 91) < 0.25 ? 1 : 2, gap = mix(11, 5, dense); for (let i = 0; i < n; i++) { const s = (i ? -1 : 1) * spec.hand, A = root({ x: cx, y: G + 2.5, a: s * 1.3, L: half * mix(0.5, 1, spec.width), r: mix(1.2, 3, thick), end: 0.5, want: () => s * 1.53, wob: 0.18, wl: 24, parent: c, at: 2, order: 0, layer: 0.7, dur: 0.6 }); if (!A) continue;
          let q = 0; for (let u = 3; u < A.len; u += gap * rr(q, 92, 0.75, 1.25)) { const p = at(A, u), T = root({ x: p.x, y: p.y, a: s * 0.35, L: D * envelope(u / A.len) * rr(q++ + i * 50, 93, 0.75, 1.1), r: Math.max(0.45, p.r * 0.45), end: 0.6, wob: 0.22, wl: 16, pull: 0.2, parent: A, at: u }); if (T) lead.push(T); } }
        if (rnd(2, 91) < 0.5) twigs(lead, 0.5);
      },
      fingers() { const c = crown(stem, 3), n = 3 + Math.round(dense * 5), h = mix(2.2, 5.5, thick), L = clamp(D * 0.95, 20, 50); lead = mop(c, cx, G + 2.5, stem * 0.7, n, mix(0.5, 1.25, spec.width), L, 0.9, { end: 0.35, wob: 0.35, sink: 0.45, bumps: i => [[rr(i, 95, 0.36, 0.5), L * rr(i, 96, 0.22, 0.32), h * rr(i, 97, 0.6, 1.15)]] }); twigs(lead, 0.35); },

      // ------------------------------------------------------------ storage organs
      bulb() {
        const one = (x, y, H, w, a, P, z) => { const nk = rr(z, 101, 0.12, 0.3), pk = rr(z, 102, 0.42, 0.68); return body(x, y, a, H, t => w * (t < pk ? Math.max(nk * (1 - t * 0.5), Math.pow(Math.sin(PI / 2 * clamp(t / pk)), rr(z, 103, 1.3, 2.4))) : Math.sqrt(Math.max(0.03, 1 - ((t - pk) / (1 - pk) * 0.97) ** 2))), P, 'bulb', z, P ? 0 : stem); };
        const H = mix(17, 34, thick), w = H * rr(1, 104, 0.27, 0.55), M = one(cx, G - 1, H, w, spec.lop * 0.25, null, 1), e = M.pts[M.pts.length - 1];
        const kids = Math.floor(rnd(1, 105) * 3.4); for (let i = 0; i < kids; i++) { const s = i % 2 ? -1 : 1, k = rr(i, 106, 0.35, 0.55), y = G + H * rr(i, 107, 0.42, 0.6), T = one(cx + s * w * rr(i, 108, 0.75, 1), y, H * k, w * k, s * -0.25, M, 9 + i); T.birth = 0.45 + i * 0.12; T.layer = M.layer - 0.2 + (i > 1 ? 0.4 : 0); }
        lead = mop(M, e.x, e.y - 1.5, w * 0.38, Math.round(mix(6, 15, dense)), mix(0.6, 1.25, spec.width), Math.max(16, (F - e.y) * 1.1), 0.55 + spec.n * 0.35, { lift: 1 }); if (spec.k > 0.5) twigs(lead, 0.5);
      },
      corm() {
        const n = 1 + Math.round(mix(0.6, 5, spec.k)), w0 = mix(6, 13, thick), sh = rr(1, 111, 0.72, 0.95), flat = rr(1, 112, 0.75, 1.15); let y = G + 1, x = cx, P = null, a = spec.lop * 0.4;
        root({ x: cx, y: G - 1, a: 0, L: 4, r: stem, end: 1, wob: 0, role: 'crown', tip: 'blunt', dur: 0.1, layer: 0.4 });
        for (let i = 0; i < n; i++) { const w = w0 * sh ** i * rr(i, 113, 0.88, 1.1), H = w * flat; if (y + H > F - 6) break; const M = body(x, y, a, H, t => w * Math.pow(Math.max(0.02, Math.sin(PI * (0.04 + 0.92 * Math.pow(t, 0.9)))), 0.55), P, 'corm', 20 + i, P ? 0 : stem); M.birth = i * 0.09; M.layer = 0.8 - i * 0.02; const e = M.pts[M.pts.length - 1];
          lead.push(...mop(M, (x + e.x) / 2, (y + e.y) / 2 + H * 0.3, w * 0.75, Math.round(mix(4, 9, dense) * (i === n - 1 ? 1.4 : 0.7)), i === n - 1 ? 1.1 : 1.5, mix(14, 32, spec.width), 0.6, { sink: i === n - 1 ? 0.3 : 0.6 })); x = e.x; y = e.y - H * 0.12; a += (rnd(i, 114) - 0.5) * 0.5; P = M; }
      },
      tuber() {
        const n = 1 + Math.floor(rnd(1, 121) * 5.2), c = crown(stem, 5); lead = mop(c, cx, G + 4, stem, Math.round(mix(5, 13, dense)), 1.25, 24, 0.5);
        for (let i = 0; i < n; i++) {      // a thin runner that ends in a swelling
          const f = n < 2 ? spec.lop * 0.5 : fan(n, 1.3, i), len = n < 2 ? mix(17, 32, thick) : mix(9, 21, thick) * rr(i, 122, 0.65, 1.2), w = len * rr(i, 123, 0.27, 0.45), run = n < 2 ? 2 : rr(i, 124, 7, 9 + Wd * 0.45), L = run + len + 1;
          const A = root({ x: cx + f * stem * 0.4, y: G + 3, a: f, L, r: n < 2 ? stem * 0.7 : 0.75, end: n < 2 ? 0.2 : 0.7, want: t => f * mix(1, 0.7, t), wob: 0.3, wl: 18, pull: 0.09, parent: c, at: 3, order: 0, role: 'tuber', layer: rnd(i, 125) * 0.6 + 0.4, bumps: [[(run + len / 2) / L, len / 2, w]], dur: 0.7, tip: 'thin' });
          if (A && rnd(i, 126) < 0.6) { const p = A.pts[A.pts.length - 1]; if (p.y < F - 5) root({ x: p.x, y: p.y, a: p.a, L: rr(i, 127, 6, 16), r: 0.5, parent: A, at: A.len, wob: 0.6 }); }
        }
      },
      rhizome() {
        const s0 = spec.hand, r = mix(2.6, 6, thick), two = rnd(1, 131) < 0.6, L = half * mix(0.45, 0.85, spec.width), seg = r * rr(1, 132, 1.7, 3), low = r + 4 + rnd(1, 133) * 7, neck = root({ x: cx, y: G - 1, a: 0, L: low, r: stem, end: 1, wob: 0, role: 'crown', tip: 'blunt', dur: 0.04, layer: 0.9 });
        const rootsOf = A => { for (let u = seg * 0.5; u < A.len; u += seg) { const p = at(A, u), m = 1 + Math.round(dense * 2); for (let j = 0; j < m; j++) { const z = A.id * 40 + u * 3 + j, T = root({ x: p.x + (rnd(z, 134) - 0.5) * seg * 0.6, y: p.y + p.r * 0.4, a: (rnd(z, 135) - 0.5) * 1.2, L: D * rr(z, 136, 0.3, 0.75), r: 0.6, end: 0.5, wob: 0.5, parent: A, at: u, layer: A.layer - 0.3 }); if (T) lead.push(T); } } };
        const go = (P, x, y, a, L, r, s, g) => {      // thick joints lying in the soil; short knobs branch off, the end turns up toward the light
          const A = root({ x, y, a, L, r, end: 0.8, pow: 2, want: t => s * (t > 0.82 ? 2.3 : 1.57), wob: 0.4, wl: 22, pull: 0.14, parent: P, at: P ? Math.min(P.len, seg) : 0, order: g, role: 'rhizome', tip: 'bud', layer: 0.7 + g * 0.05, dur: 0.75 }); if (!A) return; A.seg = seg; rootsOf(A);
          if (g < 2) for (let u = seg, q = 0; u < A.len * 0.85; u += seg, q++) if (rnd(A.id * 9 + q, 137) < 0.5) { const p = at(A, u), up = rnd(A.id * 9 + q, 138) < 0.55 && p.y - G > r * 2, b = s * (up ? 2.35 : 0.8), K = root({ x: p.x, y: p.y, a: b, L: r * rr(q, 139, 1.6, 3.6), r: r * 0.72, end: 0.8, pow: 2, want: () => b, wob: 0.2, parent: A, at: u, role: 'rhizome', tip: 'bud', dur: 0.3 }); if (K) K.seg = seg; }
        };
        go(null, cx - s0 * r * 0.5, G + low, s0 * 1.5, L, r, s0, 0); if (two) go(null, cx + s0 * r * 0.5, G + low, -s0 * 1.5, L * rr(1, 140, 0.4, 1), r * 0.92, -s0, 0);
      },

      // ------------------------------------------------------------ above the soil
      stilt() {      // roots leave the trunk one after another, higher and higher, push out, and sink under their own weight; where they land they branch
        const tr = env.trunk, n = tr ? tr.n : 4 + Math.round(dense * 5), top = tr ? tr.top : G - mix(20, 58, spec.depth), tw = Math.max(2.4, stem), r = mix(1, 2.3, thick), out = mix(0.75, 1.5, spec.width); hub = { x: cx, y: top, y1: tr ? tr.low : G - (G - top) * rr(1, 151, 0.35, 0.7), w: tw };
        for (let i = 0; i < n; i++) {
          const s = (i % 2 ? -1 : 1) * spec.hand, h = mix(hub.y1 - (tr ? 0 : 3), top + (tr ? 0 : 3), clamp((i + rnd(i, 152) * 0.8) / n)), up = G - h, a0 = clamp(out * mix(0.12, 1.3, ((i >> 1) * 0.618 + rnd(1, 153) + (i % 2) * 0.3) % 1), 0.1, 1.8), turn = rr(i, 154, 1.2, 3) / up, A = root({ x: tr ? tr.at(h) : cx, y: h, a: s * a0, L: up * 1.9 + 26, r: r * rr(i, 155, 0.75, 1.2), end: 0.45, want: () => s * 0.06, pull: turn, wob: 0.22, wl: 24, birth: 0.12 + 0.45 * i / n, dur: 0.45, layer: 0.2 + 0.6 * rnd(i, 156), order: 0 }); if (!A) continue;
          lead.push(A); const soil = A.pts.findIndex(p => p.y > G + 2); if (soil < 0) continue; const from = soil / A.pts.length; twigs(sides(A, { gap: 9, from, to: 0.98, len: 17, ang: [0.5, 1.2], r: 0.5 }), 0.8);
          if (rnd(i, 157) < 0.4) { const j = Math.round(soil * rr(i, 158, 0.4, 0.65)), p = A.pts[j], b = p.a + (rnd(i, 159) < 0.6 ? s : -s) * 0.65, K = root({ x: p.x, y: p.y, a: b, L: (G - p.y) * 1.35 + 20, r: p.r * 0.75, end: 0.5, want: () => s * 0.05, pull: 2 / Math.max(8, G - p.y), wob: 0.2, parent: A, at: p.u }); if (K) { const f = K.pts.findIndex(p => p.y > G + 2); if (f > 0) sides(K, { gap: 9, from: f / K.pts.length, len: 12, ang: [0.5, 1.2], r: 0.5, fine: true }); } }
        }
      },
      lantern() { if (env.pod) return drops(env.pod, env.n);      // the organ rides on its own roots: they pour out from under it, bow out and reach the soil
        const H = mix(20, 36, thick), w = H * rr(1, 161, 0.34, 0.6), lift = mix(12, 40, spec.depth), y = G - lift - H, pk = rr(1, 162, 0.45, 0.65), M = body(cx, y, 0, H, t => w * Math.pow(Math.max(0.02, Math.sin(PI * Math.pow(0.05 + 0.9 * t, Math.log(0.5) / Math.log(pk)))), rr(1, 163, 0.5, 0.9)), null, 'pod', 1); M.birth = 0.05; M.layer = 0.75; hub = { x: cx, y, top: true };
        drops(M.pts, 0, M);
      },
      hanging() {      // thin roots let down from a branch: straight down, a little sway, some reach the soil and take hold
        const src = env.from, y = G - 88, L = half * mix(0.7, 1.1, spec.width), n = src ? src.length : Math.round(mix(5, 17, dense)); hub = { x: cx, y, branch: L, trunk: true };
        for (let i = 0; i < n; i++) { const x = cx + ((i + 0.5 + (rnd(i, 171) - 0.5) * 0.9) / n * 2 - 1) * L * 0.94, s = rnd(i, 172) < 0.5 ? -1 : 1, d = rnd(i, 173), up = src ? G - src[i].y : 88, A = root({ x: src ? src[i].x : x, y: src ? src[i].y : y + 1 + 5 * ((x - cx) / L) ** 2, a: s * rr(i, 174, 0.3, 0.9), L: d < 0.35 ? up + D * 0.8 : up * mix(0.2, 0.92, d), r: Math.min(src ? Math.max(0.6, src[i].r * 0.8) : 9, mix(0.7, 1.7, thick) * rr(i, 175, 0.7, 1.2)), end: 0.6, want: () => 0, pull: 0.14, wob: 0.26, wl: 24, birth: 0.05 + rnd(i, 176) * 0.4, dur: 0.6, order: 0, layer: rnd(i, 177), tip: d < 0.35 ? undefined : spec.tip === 'thin' ? 'blunt' : 'club' }); if (!A) continue; A.host = i;
          lead.push(A); const so = A.pts.findIndex(p => p.y > G + 2); if (so > 0) twigs(sides(A, { gap: 4, from: so / A.pts.length, len: 20, ang: [0.6, 1.3], r: 0.6 }), 0.6); else if (rnd(i, 178) < 0.4) sides(A, { gap: 9, from: 0.45, len: 9, ang: [0.4, 0.8], r: 0.6, down: true, fine: true }); }
      },
      breathing() {      // spreading roots just under the soil that send spikes, or knees, up into the air
        const c = crown(Math.max(stem, 2)), knees = rnd(1, 181) < 0.35, kr = mix(1.2, 2.6, spec.n), tall = mix(9, 30, spec.k); for (let i = 0; i < 4; i++) {
          const s = i % 2 ? -1 : 1, low = i > 1, A = root({ x: cx + s * stem * 0.5, y: G + 2 + i, a: s * 1.1, L: half * (low ? 0.6 : 0.95) * mix(0.75, 1, spec.width), r: mix(1.4, 2.8, thick), end: 0.45, want: t => s * (low ? 1.2 : 1.5), wob: 0.25, wl: 20, parent: c, at: 2, order: 0, layer: 0.6 - i * 0.05, dur: 0.6 }); if (!A) continue; lead.push(A);
          twigs(sides(A, { gap: 8, from: 0.15, len: D * 0.6, ang: [0.1, 0.6], down: true, r: 0.5 }), 0.7);
          if (!low) { let q = 0; for (let u = 9 + stem; u < A.len; u += mix(19, 7, dense) * rr(q, 182 + i, 0.5, 1.7)) { const p = at(A, u), z = q++ + i * 60, h = (p.y - G) + tall * rr(z, 183, 0.25, 1.2) * (1 - 0.35 * u / A.len), ln = (rnd(z, 184) - 0.5) * 0.3, K = root({ x: p.x, y: p.y, a: PI * s * 0.8, L: h, r: knees ? kr * 1.8 : kr, end: knees ? 0.75 : 0.35, pow: 1.4, want: () => PI * s + ln, pull: 0.5, wob: 0.18, wl: 9, parent: A, at: u, up: true, wait: 0.12, role: 'spike', tip: knees ? 'club' : 'blunt', dur: 0.35 }); if (K) K.air = true; } }
        }
      },
      buttress() {      // fins: walls that leave the trunk high up and run out over the soil, thinner and lower, then go on as roots
        const top = G - 92, tw = Math.max(5, stem), n = 3 + Math.round(dense * 3); hub = { x: cx, y: top, w: tw, trunk: true, fins: [] };
        for (let i = 0; i < n; i++) { const f = fan(n, 1, i), s = f < 0 ? -1 : 1, k = clamp(Math.abs(f), 0.05, 1), h = Math.min(env.finMax || 99, mix(24, 66, spec.depth)) * rr(i, 191, 0.75, 1.15) * mix(0.7, 1, k), reach = tw + mix(9, 46, spec.width) * k * rr(i, 192, 0.75, 1.2), curl = rr(i, 193, 1.6, 3); hub.fins.push({ s, h, reach, k, curl, wave: (rnd(i, 194) - 0.5) * 3, id: 900 + i, back: k < 0.3 ? 0.4 : k });
          const x = cx + s * (reach - 1.5), A = root({ x, y: G - 1, a: s * mix(0.5, 1.35, k), L: D * 0.55 + 22, r: mix(1.4, 2.6, thick), end: 0.2, want: t => s * mix(1.3 * k, 0.6, t), wob: 0.5, birth: 0.3, dur: 0.5, order: 0, layer: k }); if (A) { lead.push(A); twigs(sides(A, { gap: 7, len: 20, ang: [0.5, 1.1], r: 0.5 }), 0.7); } }
        lead.push(...mop(null, cx, G + 1, tw * 0.6, 4, 0.7, D * 0.8, 1.1)); hub.fins.sort((a, b) => a.back - b.back);
      },
    };
    // a storage body: a straight strip with its own outline, w(t): half-width from top to bottom. It swells instead of growing at the tip
    // top: half the width of the stem on it, which it must not stick out from. P: the body it hangs from
    function body(x, y, a, H, w, P, role, z, top) { const n = Math.max(6, Math.round(H / STEP)), pts = [], b = (rnd(z, 201) - 0.5) * 0.25, k = ++id; for (let i = 0; i <= n; i++) { const t = i / n, A = a + b * (t - 0.5); pts.push({ x, y, a: A, u: i * H / n, r: top ? Math.min(w(t), top * 1.1 + i * H / n * 1.1) : w(t) }); x += Math.sin(A) * H / n; y += Math.cos(A) * H / n; } const M = { id: k, from: Math.max(0, pts[0].y - G), parent: 0, order: 0, pts, len: H, r: Math.max(...pts.map(p => p.r)), birth: 0, dur: 0.7, layer: 0.8, role, swell: true, tip: 'blunt', on: P ? P.id : 0 }; axes.push(M); return M; }

    B[spec.layout]();
    lead = lead.filter(Boolean);
    if (spec.trim === 'coral') { const ends = axes.filter(A => A.role === 'root' && !A.tip && A.order >= 1 && A.len > 6 || lead.includes(A) && A.role === 'root' && !A.tip), n = Math.min(ends.length, 4 + Math.round(spec.n * 5)); ends.sort((a, b) => rnd(a.id, 211) - rnd(b.id, 211)); for (const A of ends.slice(0, n)) if (A.pts[A.pts.length - 1].y > G + 4) coral(A); }
    if (spec.trim === 'nodules') for (const A of axes) if (A.role === 'root' && A.len > 7) { for (let u = 3 + rnd(A.id, 221) * 6; u < A.len - 2; u += 14 + rnd(A.id * 31 + (u | 0), 222) * 30) { const z = A.id * 77 + (u | 0), p = at(A, u), s = rnd(z, 223) < 0.5 ? -1 : 1, r = mix(0.6, 1.35, rnd(z, 224) ** 2) * (1 + spec.n * 0.5); if (p.y > G + 3) for (let j = 0, m = rnd(z, 225) < 0.3 ? 3 : 1; j < m; j++) balls.push({ x: p.x + Math.cos(p.a) * s * (p.r + r * 0.6) + (j ? (rnd(z, 226 + j) - 0.5) * r * 2.6 : 0), y: p.y - Math.sin(p.a) * s * (p.r + r * 0.6) + (j ? (rnd(z, 229 + j) - 0.5) * r * 2.6 : 0), r: j ? r * 0.8 : r, birth: 0, axis: A.id, u }); } }
    // everything is grown when the clock reaches 1. Side roots were placed on their parent's own clock, so the whole system is stretched together
    const end = Math.max(...axes.map(A => A.birth + A.dur)); for (const A of axes) { A.birth /= end; A.dur /= end; }
    const by = new Map(axes.map(A => [A.id, A])); if (spec.group !== 'air' || spec.layout === 'breathing') order();
    // One root goes down first, the others follow one after another. A root takes everything that grows on it along, so its side roots still leave from it as its tip passes
    function order() {
      const lead = A => { let T = A; while (T.parent && !(by.get(T.parent).swell || by.get(T.parent).role === 'crown')) T = by.get(T.parent); return T; }, kids = new Map(); for (const A of axes) { if (A.role === 'crown' || A.swell) continue; const T = lead(A); if (!kids.has(T)) kids.set(T, []); kids.get(T).push(A); }
      const later = (list, to, len) => { let a = 1e9, z = 0; for (const A of list) { a = Math.min(a, A.birth); z = Math.max(z, A.birth + A.dur); } const k = Math.min(1 - to, Math.max(len, z - a)) / Math.max(0.01, z - a); for (const A of list) { A.birth = to + (A.birth - a) * k; A.dur *= k; } };
      const down = A => { const p = A.pts[A.pts.length - 1], o = A.pts[0]; return p.y - o.y - Math.abs(p.x - o.x) * 0.6; }, tops = [...kids.keys()].sort((a, b) => down(b) - down(a)), first = tops.shift(), rest = tops.sort((a, b) => rnd(a.id, 241) - rnd(b.id, 241)); if (!first) return;
      later(kids.get(first), 0, 0.7); rest.forEach((T, i) => later(kids.get(T), 0.1 + 0.42 * i / rest.length, 0.45));
      if (!rest.length) for (const A of kids.get(first)) if (A !== first) { A.birth = 0.1 + 0.9 * A.birth; A.dur *= 0.9; }
    } for (const b of balls) { const A = by.get(b.axis); b.birth = A.birth + A.dur * clamp(b.u / A.len) * 0.9 + 0.03; }
    // drawn from the back to the front, a parent always before what grows from it
    const key = new Map(); for (const A of axes) key.set(A.id, A.parent && key.has(A.parent) ? key.get(A.parent) + 0.001 + 0.05 * rnd(A.id, 231) : A.role === 'crown' ? -1 : A.layer); axes.sort((a, b) => key.get(a.id) - key.get(b.id));
    for (const A of axes) { let T = A; while (T.parent) T = by.get(T.parent); A.sky = spec.group === 'air'; A.organ = spec.group === 'organ'; A.start = T.pts[0].y; }      // sky: may be seen above the soil; start: the height its first root left from
    return { axes, balls, hub, ground: G, floor: F, spec, by };
  }
  // several systems of one plant, drawn as one
  function join(list) { const axes = [], balls = [], by = new Map(); let n = 0; for (const s of list) { let top = 0; for (const A of s.axes) { top = Math.max(top, A.id); A.id += n; if (A.parent) A.parent += n; axes.push(A); by.set(A.id, A); } for (const b of s.balls) { b.axis += n; balls.push(b); } n += top; } return { ...list[0], axes, balls, by }; }
  const describe = s => [{ ...names(LAYOUTS), ...names(ORGANS), ...names(AIR) }[s.layout], RELIEFS[s.relief][0], s.marks === 'none' ? '' : MARKS[s.marks][0], s.trim === 'none' ? '' : TRIMS[s.trim][0], s.kinks ? 'kinked' : ''].filter(Boolean).join(', ').toLowerCase();
  return { LAYOUTS: names(LAYOUTS), ORGANS: names(ORGANS), AIR: names(AIR), RELIEFS: names(RELIEFS), MARKS: names(MARKS), TRIMS: names(TRIMS), TIPS: names(TIPS), roll, colors, grow, join, describe, NAMES: { ...names(LAYOUTS), ...names(ORGANS), ...names(AIR) }, ONES: Object.fromEntries([['relief', RELIEFS], ['trim', TRIMS]].map(([k, o]) => [k, Object.fromEntries(Object.keys(o).map(x => [x, 1]))])) };
})();
if (typeof module !== 'undefined') module.exports = RootGen;
