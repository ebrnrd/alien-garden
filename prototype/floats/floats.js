// Floats: see-through bladders filled with gas, which pull the plant upward. A DRAFT for the user to judge on this page; the real generator doesn't know about it.
//   KINDS: where they sit;  SHAPES, SKINS: what they look like, one of each per plant
//   plan(p, kind): the leaves the plant keeps (LeafPlan's plan; without any if floats take their place)
//   put(C, kind): gives a finished picture (PlantView.create, after FlowerPlan.attach) its floats. They grow, pull, are drawn and move with it from then on
//   sample(canvas, shape, skin): one float by itself
// The colours are those of the stem, two as everywhere, in 1 px dots.
// Pull: the opposite of fruit. The same balance (FruitMove.bend) with a weight below zero: thin branches rise, thick ones hardly give.
// A float swells from a bud once its piece of stem is there, and its pull comes with it. A push makes it sway and it comes back upright. At rest nothing moves.
'use strict';
const Floats = (() => {
  const PI = Math.PI, UP0 = -PI / 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); }, toward = (a, b, k) => a + wrap(b - a) * k;
  const KINDS = { tips: 'At the tips', along: 'Along the stems', threads: 'On threads', instead: 'Instead of leaves' }, PULL = 3.6;

  // ---- the shapes, all smooth and round. at(u, v): 0 in the middle, 1 on the edge, more outside. u: along it from its foot, v: across, both in radii. long: its length
  const oval = u => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)), body = (long, half, curve = 0) => ({ long, at: (u, v) => { const t = u / long; if (t <= 0 || t >= 1) return 9; const h = half(t), q = Math.abs(v - curve * Math.sin(PI * t)) / Math.max(1e-3, h), m = Math.abs(2 * t - 1) ** (long > 2.8 ? 3 : 1.5); return q > 1 ? 1 + q : Math.sqrt(q * q + m * m * (1 - q * q)); } });
  const balls = (long, list) => ({ long, at: (u, v) => { let f = 0; for (const [x, y, r] of list) f += (r * r / Math.max(1e-4, (u - x) ** 2 + (v - y) ** 2)) ** 2; return f < 1 ? 9 : Math.pow(f, -0.25); } });      // several that melt into each other
  const SHAPES = {
    round: body(2, oval), egg: body(2.4, u => oval(Math.pow(u, 0.8)) * 0.98), pear: body(2.7, u => oval(u) * mix(0.4, 1.12, ease(u * 1.25))), long: body(3.6, u => Math.pow(Math.max(0, 1 - Math.abs(2 * u - 1) ** 2.8), 0.5) * 0.8),
    flat: body(1.35, u => oval(u) * 1.3), cap: balls(2, [[1.25, -0.55, 0.62], [1.32, 0, 0.62], [1.25, 0.55, 0.62], [0.32, 0, 0.34]]), gourd: body(3.2, u => oval(u) * mix(0.62, 1.05, ease((u - 0.38) * 3)) * (1 - 0.22 * Math.exp(-(((u - 0.42) / 0.1) ** 2)))), beads: balls(3.7, [[0.62, 0, 0.6], [1.8, 0, 0.6], [2.95, 0, 0.6]]),
    bean: balls(3, [[0.6, -0.2, 0.55], [1.5, 0.28, 0.6], [2.4, -0.2, 0.55]]), drop: body(2.9, u => oval(u) * mix(1.12, 0.5, ease(u * 1.1))), twin: balls(2.1, [[1.15, -0.62, 0.72], [1.15, 0.62, 0.72], [0.35, 0, 0.36]]), trio: balls(2.7, [[1, -0.66, 0.64], [1, 0.66, 0.64], [1.85, 0, 0.7], [0.3, 0, 0.32]]),
  };
  const SKINS = ['plain', 'ribs', 'rings', 'specks'];

  // ---- drawing one: foot at (x, y), pointing along a, in canvas pixels
  function bladder(px, W, H, look, x, y, a, r, D, L, Z) {
    if (r < 0.8) return; const { SCREENS, LEVELS } = LeafRender, { n, t } = SCREENS.dither, { at, long } = look.shape, flip = look.flip || 1, c = Math.cos(a), s = Math.sin(a), reach = Math.max(long, 1.7) * r + 2, rim = Math.max(1.1, 0.42 * Z), light = -3 * PI / 4, big = r > 3.2 * Z, tone = (v, X, Y) => t[Math.round(clamp(v) * LEVELS) * n * n + (Y % n) * n + X % n];
    const q = (dx, dy) => at((dx * c + dy * s) / r, (-dx * s + dy * c) / r * flip);
    for (let Y = Math.max(0, Math.floor(y - reach)); Y <= Math.min(H - 1, y + reach); Y++) for (let X = Math.max(0, Math.floor(x - reach)); X <= Math.min(W - 1, x + reach); X++) {
      const dx = X - x, dy = Y - y, k = q(dx, dy); if (k > 1) continue; const o = Y * W + X;
      if (q(dx + rim, dy) > 1 || q(dx - rim, dy) > 1 || q(dx, dy + rim) > 1 || q(dx, dy - rim) > 1) { px[o] = D; continue; }
      const u = (dx * c + dy * s) / r, v = (-dx * s + dy * c) / r * flip, facing = Math.cos(Math.atan2(dy - s * long * r / 2, dx - c * long * r / 2) - light);
      // what isn't drawn shows what is behind, but only faintly, or a float would get lost among the leaves
      if (big && k > 0.55 && k < 0.74 && facing > 0.8) { px[o] = L; continue; }
      const mark = !big ? 0 : look.skin === 'ribs' ? Math.abs(Math.sin(v / Math.max(0.25, Math.sin(PI * clamp(u / long, 0.06, 0.94))) * look.many)) < 0.26 : look.skin === 'rings' ? Math.abs(Math.sin((u + 0.22 * v * v) * look.many * 0.9)) < 0.3 : look.skin === 'specks' ? LeafDeco.noise(u * 4.2 + 9, v * 4.2 + 9, look.seed) > 0.62 : 0;
      if (tone((mark ? 0.62 : 0) + (k - 0.62) * 1.15 - facing * 0.12, X, Y)) px[o] = D; else if (tone((px[o] === 0xffffffff ? 0.12 : 0.66) + 0.6 * k * k, X, Y)) px[o] = L;
    }
  }
  function curve(px, W, H, P, D, w) { const [a, b, c, d] = P, n = Math.ceil((Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]) + Math.hypot(d[0] - c[0], d[1] - c[1])) * 1.5) + 1, e = Math.max(0, Math.round(w) - 1); for (let i = 0; i <= n; i++) { const t = i / n, s = 1 - t, f = j => s * s * s * a[j] + 3 * s * s * t * b[j] + 3 * s * t * t * c[j] + t * t * t * d[j], X = Math.round(f(0)), Y = Math.round(f(1)); for (let j = 0; j <= e; j++) for (let k = 0; k <= e; k++) if (X + j >= 0 && X + j < W && Y + k >= 0 && Y + k < H) px[(Y + k) * W + X + j] = D; } }

  // ---- where one is, in plant pixels, for the plant as it stands in ps. k: how far it has grown
  // from: where it starts, out: the way it leaves the stem, foot: where the bladder begins, a: the way that points
  function where(p, ps, f, k = 1) {
    const i = f.seg; let x = mix(ps.ax[i], ps.ex[i], f.u), y = mix(ps.ay[i], ps.ey[i], f.u); if (f.l) [x, y] = LeafPlan.spot(p, ps, f.l); const out = ps.abs[i] + f.side, th = f.th || 0;
    if (f.kind === 'threads') { const T = f.thread * k, a = UP0 + f.turn + th, X = x + (Math.cos(out) * 0.42 + Math.cos(a) * 0.72) * T, Y = y + (Math.sin(out) * 0.42 + Math.sin(a) * 0.72) * T, e = UP0 + f.turn * 0.4 + th * 0.6; return { x, y, out, X, Y, a: e, P: [[x, y], [x + Math.cos(out) * T * 0.4, y + Math.sin(out) * T * 0.4], [X - Math.cos(e) * T * 0.4, Y - Math.sin(e) * T * 0.4], [X, Y]] }; }      // it leaves the stem at an angle and turns up on its way
    const a = toward(out, UP0, f.rise) + f.turn + th, T = f.thread; return { x, y, out, X: x + Math.cos(a) * T, Y: y + Math.sin(a) * T, a };
  }
  const middle = (w, r, shape) => [w.X + Math.cos(w.a) * shape.long * r / 2, w.Y + Math.sin(w.a) * shape.long * r / 2], half = (f, shape) => f.r * Math.max(shape.long / 2, 1.05);

  // ---- which floats a plant has
  function choose(p, kind) {
    const R = LeafShape.keyed(p.numb + 97), own = LeafShape.keyed(h32(p.seed + ':floats') % 1e6), was = p.droop; p.droop = null; const ps = pose(p, 1, false); p.droop = was; const { segs } = p, wall = Walls.of(p), names = Object.keys(SHAPES), shape = SHAPES[names[Math.floor(R('shape') * names.length * 0.9999)]], big = mix(0.75, 1.3, R('big')), out = [];
    const look = { shape, name: names.find(n => SHAPES[n] === shape), skin: SKINS[Math.floor(R('skin') * 3.9999)], many: mix(2.2, 5, R('many')), seed: 1 + Math.floor(R('seed') * 90) }, high = clamp((GROUND - Math.min(...segs.map((s, i) => s.stub ? GROUND : ps.ey[i]))) / 90, 0.35, 1.1), slim = Math.sqrt(2.4 / Math.max(1.6, shape.long)), taken = new Set(p.fplan && !p.fplan.none ? p.fplan.groups.map(g => g.seg) : []);
    const fits = (f, near) => { const h = half(f, shape), [x, y] = middle(where(p, ps, f), f.r, shape); return x > wall + h + 1 && x < CW - wall - h - 1 && y > h + 1 && y < GROUND - h - 1 && !out.some(o => { const [X, Y] = middle(where(p, ps, o), o.r, shape); return Math.hypot(x - X, y - Y) < (h + half(o, shape)) * near; }); };
    const add = (i, more, r, near) => { for (const k of [1, 0.8, 0.62]) for (const d of [0, 0.35, -0.35, 0.8, -0.8]) { const f = { seg: i, u: 1, side: 0, thread: 0, rise: 0.6, kind, birth: Math.min(0.84, segs[i].birth + segs[i].dur * 0.75), dur: 0.15, th: 0, om: 0, ...more, r: r * k * slim }; f.turn = (more.turn || 0) + d; if (fits(f, near)) { f.i = out.length; f.front = kind === 'threads' || own('front' + f.i) < 0.75; f.flip = own('flip' + f.i) < 0.5 ? 1 : -1; out.push(f); return true; } } return false; };
    const last = new Map(); segs.forEach((s, i) => { if (!s.stub && ps.ey[i] < GROUND - 4) last.set(s.axis, i); }); const outer = i => Math.hypot(ps.ex[i] - p.cx, (GROUND - ps.ey[i]) * 0.8) + 12 * own('t' + i), ends = [...last.values()].filter(i => !segs[i].kids.some(c => !segs[c].stub)).sort((a, b) => outer(b) - outer(a)), wide = i => segs[i].shape ? blobHalf(segs[i], 0.5, 1, ps.w[i]) : ps.w[i] / 2;
    if (kind === 'tips') {
      const most = Math.round(mix(4, 14, R('count'))); for (const i of ends) { if (out.length >= most) break; if (!taken.has(i)) add(i, { thread: 0.5, rise: mix(0.35, 0.75, R('rise')) }, clamp((3.6 + 2.4 * high) * big * mix(0.75, 1.15, own('r' + i)) + ps.w[i] * 0.2, 2.6, 9), 0.95); }
    } else if (kind === 'along') {
      const step = mix(8, 18, R('step')) * mix(0.8, 1.2, high), both = R('both') < 0.6, stalk = mix(0.8, 4, R('stalk')), run = new Map(); segs.forEach((s, i) => { if (s.stub || ps.ey[i] > GROUND - 7) return; const n = (run.get(s.axis) ?? step * own('o' + s.axis)) + s.len; if (n < step || out.length >= 34) return void run.set(s.axis, n); run.set(s.axis, n - step);
        const up = Math.cos(ps.abs[i]) > 0 ? -1 : 1, side = both ? (out.length % 2 ? 1 : -1) : up; add(i, { u: 0.5, side: side * 1.15, thread: wide(i) + stalk, rise: 0.4, birth: Math.min(0.84, s.birth + s.dur) }, clamp(3 * big * mix(0.8, 1.25, own('r' + i)) * mix(0.8, 1.1, high), 1.9, 5), 0.95); });
    } else if (kind === 'threads') {
      const n = 1 + Math.floor(Math.pow(own('n'), 1.3) * 5.4), r0 = mix(6.5, 12, own('size')) * mix(0.75, 1, high) * (n > 3 ? 0.8 : 1), at = i => segs.filter((s, j) => s.axis === segs[i].axis && !s.stub && ps.ey[j] < GROUND - 8).map(s => s.id);
      for (const far of [26, 13, 0]) for (const e of ends) { if (out.length >= n) break; const line = at(e), i = own('mid' + e) < 0.35 && line.length > 3 ? line[Math.floor(line.length * 0.6)] : e; if (ps.ey[i] > GROUND - 10 || out.some(o => o.seg === i || Math.abs(ps.ex[o.seg] - ps.ex[i]) < far)) continue;
        const side = i === e ? 0.35 * (own('s' + i) - 0.5) : (Math.cos(ps.abs[i]) > 0 ? -1 : 1) * 0.9; for (const k of [1, 0.65, 0.4]) if (add(i, { side, thread: mix(16, 36, own('len' + i)) * k, turn: 0.24 * (own('l' + i) - 0.5) }, r0 * mix(0.7, 1, own('r' + i)) * mix(0.75, 1, k), 1)) break; }
    } else {
      const all = p.plan.leaves, every = Math.max(1, all.length / 44); for (let j = 0; j < all.length; j += every) { const l = all[Math.floor(j)]; if (GROUND - l.y < 1.5) continue; const L = clamp(l.L, 6, 40); add(l.seg, { l, side: l.rel, thread: L * mix(0.1, 0.35, R('stalk')), rise: mix(0.15, 0.5, R('rise')), birth: Math.min(0.84, l.birth + l.dur * 0.3) }, clamp((1.4 + L * 0.13) * big, 2, 8), 0.8); }
    }
    return { kind, look, list: out };
  }

  // ---- how they pull. Per float the bend it gives each piece of stem, when it is grown; less where something would leave the case
  function pull(p, F, leaves, PX) {
    const { list, look: { shape } } = F, was = p.droop, n = p.segs.length; p.droop = null; const rest = pose(p, 1, false); if (!list.length) { p.droop = was; return; }
    const loads = list.map(f => { const w = where(p, rest, f), [x, y] = middle(w, f.r, shape), h = half(f, shape); return { seg: f.seg, x: f.kind === 'threads' ? w.x : x, y: f.kind === 'threads' ? w.y : y, W: -PULL * Math.pow(f.r / slimOf(shape) / 6, 2.5), down: 0, half: f.kind === 'threads' ? 0 : h }; });
    const shares = FruitMove.bend(p, loads, leaves, PX), wall = Walls.of(p), s = list.map(() => 1), top0 = rest.ey, sum = () => { const D = new Float32Array(n); shares.forEach((way, j) => { for (const [i, a] of way) D[i] += a * s[j]; }); return D; };
    for (let z = 0; z < 14; z++) {
      p.droop = sum(); const ps = pose(p, 1, false), bad = new Set(), hit = i => { const up = new Set(); for (; i >= 0; i = p.segs[i].parent) up.add(i); shares.forEach((way, j) => { if (s[j] > 0 && way.some(([k]) => up.has(k))) bad.add(j); }); }, at = list.map(f => middle(where(p, ps, f), f.r, shape));
      p.segs.forEach((g, i) => { if (!g.stub && ps.ey[i] < 2 && ps.ey[i] < top0[i] - 0.3) hit(i); });
      list.forEach((f, j) => { const [x, y] = at[j], h = half(f, shape); if (x < wall + h || x > CW - wall - h || y < h || y > GROUND - h) hit(f.seg); for (let k = 0; k < j; k++) if (Math.hypot(x - at[k][0], y - at[k][1]) < (h + half(list[k], shape)) * 0.6) { hit(f.seg); hit(list[k].seg); } });
      if (!bad.size) break; for (const j of bad) s[j] = z > 11 ? 0 : s[j] * 0.75;
    }
    p.droop = was; F.shares = shares.map((way, j) => way.map(([i, a]) => [i, a * s[j]]));
  }
  const slimOf = shape => Math.sqrt(2.4 / Math.max(1.6, shape.long));

  const grown = (C, f) => C.ps.g[f.seg] > 0 ? ease((C.t - f.birth) / f.dur) : 0;
  function draw(C, px, W, H, front) {
    const F = C.floats, { p, PX } = C, life = p.life ? p.life.life.s : 1, ink = c => p.life ? Life.dull(LeafRender.ink(c), life) : LeafRender.ink(c);
    for (const f of F.list) { if (f.front !== front) continue; const k = grown(C, f); if (k <= 0.03) continue; const w = where(p, C.ps, f, k), c = p.look[p.segs[f.seg].kind].c, D = ink(c.dark), z = q => [q[0] * PX, q[1] * PX];
      if (w.P) curve(px, W, H, w.P.map(z), D, PX * 0.4); else if (f.thread > 0.4) curve(px, W, H, [[w.x, w.y], [w.x, w.y], [w.X, w.Y], [w.X + Math.cos(w.a) * f.r * k * 0.12, w.Y + Math.sin(w.a) * f.r * k * 0.12]].map(z), D, PX * 0.7);
      F.look.flip = f.flip; bladder(px, W, H, F.look, w.X * PX, w.Y * PX, w.a, f.r * k * PX, D, ink(c.light), PX); }
  }
  // ---- they sway like corks held under water: pushed aside, or left behind when their stem moves, they swing back
  const arm = (f, shape) => f.thread + f.r * shape.long / 2;
  function touch(C, x, y, vx, vy, dt) {
    const { shape } = C.floats.look; for (const f of C.floats.list) { const k = grown(C, f); if (k < 0.3) continue; const w = where(C.p, C.ps, f, k), [X, Y] = middle(w, f.r * k, shape); if (Math.hypot(x / C.PX - X, y / C.PX - Y) > half(f, shape) * k + 1.7) continue; f.om += clamp((-vx * Math.sin(w.a) + vy * Math.cos(w.a)) / C.PX / arm(f, shape) * 1.6, -16, 16) * Math.min(1, dt * 14); }
  }
  function step(C, dt) {
    const { shape } = C.floats.look; let busy = false; for (const f of C.floats.list) { const w = where(C.p, C.ps, f), free = f.kind === 'threads', len = arm(f, shape); if (f.x0 != null) f.om += clamp(((w.x - f.x0) * Math.sin(w.a) - (w.y - f.y0) * Math.cos(w.a)) / len * (free ? 6 : 3), -4, 4); f.x0 = w.x; f.y0 = w.y; if (!f.th && !f.om) continue;
      f.om += -(free ? 1300 / (len + 12) : 140) * f.th * dt; f.om *= Math.exp(-(free ? 2.4 : 4.5) * dt); f.th = clamp(f.th + f.om * dt, -0.9, 0.9); if (Math.abs(f.th) < 0.003 && Math.abs(f.om) < 0.03) f.th = f.om = 0; else busy = true; }
    return busy;
  }
  function put(C, kind) {
    if (!(kind in KINDS)) return C; const p = C.p, F = C.floats = choose(C.base, kind); pull(p, F, C.list, C.PX);
    const bloom = C.bloom, brush = C.onBrush, on = C.onStep, weigh = C.weigh; let fruit = null, key = null;
    C.weigh = () => { const more = weigh ? weigh() : false; if (more) fruit = C.load; if (!more && key === C.t) return false; key = C.t; const D = fruit ? Float32Array.from(fruit) : new Float32Array(p.segs.length); (F.shares || []).forEach((way, j) => { const f = F.list[j], k = ease((C.t - f.birth) / f.dur) ** 2; if (k) for (const [i, a] of way) D[i] += a * k; }); p.droop = C.load = D; return true; };
    C.weigh(); C.ps = pose(p, C.t, false);
    C.bloom = (px, W, H, c, layer, ids) => { if (!ids) draw(C, px, W, H, layer === 'front'); if (bloom) bloom(px, W, H, c, layer, ids); };
    C.onBrush = (x, y, vx, vy, dt) => { if (brush) brush(x, y, vx, vy, dt); touch(C, x, y, vx, vy, dt); }; C.onStep = (dt, a, b) => { const q = on ? on(dt, a, b) : false; return step(C, dt) || q; }; return C;
  }
  const plan = (p, kind) => kind === 'instead' ? { ...p.plan, leaves: [] } : p.plan;
  function sample(canvas, name, skin, dark = '#1d5a4c', light = '#8fdccb') { const W = canvas.width, H = canvas.height, x = canvas.getContext('2d'), im = x.createImageData(W, H), px = new Uint32Array(im.data.buffer).fill(0xffffffff), shape = SHAPES[name], r = Math.min(H * 0.86 / shape.long, W * 0.3); bladder(px, W, H, { shape, skin, many: 3.4, seed: 7 }, W / 2, H / 2 + shape.long * r / 2, UP0, r, LeafRender.ink(dark), LeafRender.ink(light), 3); x.putImageData(im, 0, 0); }
  return { KINDS, SHAPES, SKINS, choose, plan, put, sample };
})();
