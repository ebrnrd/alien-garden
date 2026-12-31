// Care: how a plant was looked after, and what that leaves behind.
// Genes decide what a plant wants to be, care decides how much of it comes true. A plant's care is a diary: one value per slider for every moment
// of its growth, from -1 (far too little) over 0 (just right) to 1 (far too much). That is how far off the slider was; how much it hurts
// depends on how picky the plant is (its tolerance, from PlantGen). Each piece keeps the marks of the days when it grew:
// old marks stay, new growth recovers. Nothing is rolled again, and with perfect care nothing here is used at all.
//   make():                 a diary with perfect care;  set(d, key, x, t, whole): a slider moved at moment t;  at(d, key, t): what it was
//   harm(key, x, tol):      how much a plant with that tolerance suffers from x, -1 .. 1
//   bind(p, plan, base, d, tol): the diary's marks on one drawn plant → p.care (PlantView.create)
//   mean / gain / when:     how the pieces ask what care did to them (stem-engine, plant-view, flower-plan, root-plan)
'use strict';
const Care = (() => {
  const N = 200, M = 400, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const KEYS = { light: ['Light', 'too dark', 'too bright'], water: ['Water', 'too dry', 'too wet'], temp: ['Temperature', 'too cold', 'too hot'], hum: ['Humidity', 'too dry', 'too damp'], soil: ['Soil', 'too poor', 'too rich'] };
  const make = () => ({ v: 1, ...Object.fromEntries(Object.keys(KEYS).map(k => [k, new Float32Array(N + 1)])) });
  function set(d, key, x, t, whole = false) { const from = whole ? 0 : clamp(Math.floor(t * N) + (t > 0 ? 1 : 0), 0, N); d[key].fill(x, from); d.v++; }
  const at = (d, key, t) => d[key][clamp(Math.floor(t * N) + (t > 0 ? 1 : 0), 0, N)], perfect = d => Object.keys(KEYS).every(k => d[k].every(x => x === 0));

  // The end of a slider is REACH bands away from what the plant wants (a band: 5 °C, 25 % light or humidity, twice the water).
  // Up to T bands the marks stay faint, past it they get strong twice as fast or more, and at 2 T it can't get worse (the fit curve of docs/cultivation.md).
  const REACH = 2.4, T = { narrow: 0.6, medium: 1.2, wide: 2 }, AT_T = 2 / 7;
  function harm(key, x, tol) { if (key === 'soil') return x; const d = Math.abs(x) * REACH / T[tol || 'medium'], h = d <= 1 ? AT_T * d : 1 - (1 - AT_T) * Math.max(0, 2 - d); return x < 0 ? -h : h; }
  const edge = tol => T[tol || 'medium'] / REACH;      // where on the slider its tolerance ends
  const amount = { temp: b => Math.round(b * 5) + ' °C', light: b => Math.round(b * 25) + ' %', hum: b => Math.round(b * 25) + ' %', water: b => (2 ** b).toFixed(1) + '×', soil: b => b > 1.3 ? 'far' : '' };
  const words = (key, x) => Math.abs(x) < 0.02 ? 'just right' : `${amount[key](Math.abs(x) * REACH)} ${KEYS[key][x < 0 ? 1 : 2]}`.trim();

  // What each slider does. L-, L+: too little, too much light, 0..1; W water, T temperature, H humidity, S soil
  const EFFECTS = {
    len: e => (1 + 0.8 * e.l) * (1 - 0.4 * e.L) * (1 - 0.4 * e.w) * (1 + 0.15 * e.W) * (1 - 0.45 * e.t) * (1 + 0.25 * e.T) * (1 - 0.15 * e.h) * (1 - 0.25 * e.s) * (1 + 0.1 * e.S),
    wide: e => Math.max(0.4, (1 - 0.5 * e.l) * (1 - 0.3 * e.w) * (1 - 0.15 * e.W) * (1 - 0.2 * e.t) * (1 - 0.3 * e.T) * (1 - 0.3 * e.s)),
    flesh: e => Math.max(0.35, (1 - 0.4 * e.l) * (1 - 0.55 * e.w) * (1 + 0.08 * e.W) * (1 - 0.25 * e.t) * (1 - 0.15 * e.T) * (1 - 0.25 * e.s)),      // fleshy stems live on their water
    leaf: e => Math.max(0.3, (1 - 0.3 * e.l) * (1 - 0.4 * e.L) * (1 - 0.5 * e.w) * (1 - 0.4 * e.t) * (1 - 0.25 * e.T) * (1 - 0.2 * e.h) * (1 - 0.35 * e.s) * (1 + 0.12 * e.S)),
    vigor: e => clamp(1 - 0.75 * e.l - 0.25 * e.L - 0.65 * e.w - 0.5 * e.W - 0.55 * e.t - 0.5 * e.T - 0.3 * e.h - 0.2 * e.H - 0.45 * e.s - 0.05 * e.S),
    // a struggling plant gives up its fruit first, then flowers, then new branches; old leaves last
    fruit: (e, v) => clamp((v - 0.4) / 0.5) * (1 - 0.6 * e.S), flower: (e, v) => clamp((v - 0.2) / 0.6) * (1 - 0.7 * e.S), branch: (e, v) => 0.3 + 0.7 * clamp((v - 0.1) / 0.55), hunger: (e, v) => clamp((0.45 - v) / 0.45) + 0.8 * e.w * e.w,
    drop: e => clamp(0.8 * e.T + 0.6 * e.h),      // buds that dry up before they open
    pale: e => clamp(-0.5 * e.l - 0.2 * e.s - 0.15 * e.W + 0.25 * e.L + 0.15 * e.t, -0.5, 0.3), limp: e => clamp(0.7 * e.W + 0.5 * e.H), narrow: e => clamp(1 - 0.45 * e.h - 0.15 * e.w, 0.5, 1),
    root: e => (1 - 0.6 * e.W) * (1 - 0.3 * e.t) * (1 - 0.35 * e.l) * (1 - 0.15 * e.S), side: e => clamp(1 - 0.6 * e.W - 0.45 * e.l - 0.5 * e.w - 0.2 * e.t), store: e => (1 - 0.45 * e.l) * (1 - 0.35 * e.w) * (1 - 0.3 * e.t) * (1 - 0.3 * e.s), hang: e => 1 - 0.65 * e.h,
    now: e => clamp(0.95 * e.w + 0.4 * e.W + 0.35 * e.T),      // how much its leaves hang at this moment; it passes when care gets better
  };

  function bind(p, plan, base, d, tol = {}) {
    const K = { d, tol, on: false, v: 0, room: 1, leafRoom: 1 }, ps = pose(base, 1, false), { segs } = base, n = segs.length, foot = new Int32Array(n), hash = k => (h32(p.seed + ':care:' + k) % 100000) / 100000;
    // How far the whole plant could stretch before it met a wall of the case. Only so much can weak light draw it out.
    let room = 1.8, big = true; const tries = (i, dx, dy) => { const f = segs[foot[i]], x = ps.ex[i] - f.bx, y = f.by - ps.ey[i], one = (stem, leaf, free) => { if (stem > 4) room = Math.min(room, (free - Math.max(0, leaf)) / stem); if (stem + leaf * 1.12 > free) big = false; }; one(y, dy, f.by - 3); one(x, dx, CW - Walls.of(base) - 2 - f.bx); one(-x, -dx, f.bx - Walls.of(base) - 2); };
    for (let i = 0; i < n; i++) { foot[i] = segs[i].parent < 0 ? i : foot[segs[i].parent]; tries(i, 0, 0); } for (const l of plan.leaves) tries(l.seg, Math.cos(l.a) * l.L * 1.1, -Math.sin(l.a) * l.L * 1.1);
    K.room = Math.max(1, room); K.leafRoom = big ? 1.12 : 1;
    // Pieces that others stand on, or that come down to root at a fixed place, keep their length and always grow
    const keep = K.keep = new Uint8Array(n), hold = i => { while (i >= 0 && keep[i] !== 1) { keep[i] = 1; i = segs[i].parent; } }; segs.forEach((s, i) => { if (s.anchored || s.noLoad) hold(i); }); for (const r of base.rootsAt) if (r.at != null) hold(r.at); if (base.pod != null) hold(base.pod);
    if (base.stilt || base.fins) { const ax = base.stilt ? segs[base.stilt.trunk].axis : base.fins.axis; segs.forEach((s, i) => { if (s.axis === ax) hold(i); }); }
    // where stems lie on the soil they stay on it, whatever their length
    K.floor = new Float32Array(n).fill(1e9); segs.forEach((s, i) => { const y = s.parent < 0 ? s.by : ps.ey[s.parent]; if (y <= GROUND + 0.5 && ps.ey[i] <= GROUND + 0.5) K.floor[i] = Math.max(GROUND - 1, ps.ey[i]); });
    K.len0 = Float64Array.from(segs, s => s.len); K.dead = new Uint8Array(n); K.off = new Float32Array(n); K.hash = hash; K.p = p; K.base = base; K.first = segs.map((s, i) => !s.stub && !s.goesOn && !keep[i] && s.order > 0 && (s.parent < 0 || segs[s.parent].axis !== s.axis) ? hash('branch' + s.axis) : 0);
    for (const l of plan.leaves) if (l.only) for (let i = l.seg; i >= 0; i = segs[i].parent) K.first[i] = 0;      // the branch with the plant's only leaf always grows
    return K;
  }

  // Works everything out again, only when a slider has moved
  function sync(K) {
    const { d } = K; if (K.v === d.v) return K.on; K.v = d.v; K.on = !perfect(d); K.tabs = {}; const { p } = K; if (!K.on) { p.segs.forEach((s, i) => { s.len = K.len0[i]; }); return false; }
    const F = K.F = Object.fromEntries(Object.keys(EFFECTS).map(k => [k, new Float64Array(N + 1)])), e = {}, two = (x, a, b) => { e[a] = clamp(-x); e[b] = clamp(x); };
    for (let i = 0; i <= N; i++) { const of = k => harm(k, d[k][i], K.tol[k]); two(of('light'), 'l', 'L'); two(of('water'), 'w', 'W'); two(of('temp'), 't', 'T'); two(of('hum'), 'h', 'H'); two(of('soil'), 's', 'S'); const v = EFFECTS.vigor(e); for (const k in EFFECTS) F[k][i] = EFFECTS[k](e, v); F.len[i] = clamp(F.len[i], 0.35, K.room); F.leaf[i] = Math.min(F.leaf[i], K.leafRoom); }
    K.sum = new Float64Array(N + 2); for (let i = 0; i <= N; i++) K.sum[i + 1] = K.sum[i] + F.hunger[i] / N;
    p.segs.forEach((s, i) => { K.dead[i] = s.parent >= 0 && K.dead[s.parent] || K.first[i] && K.first[i] > look(K, 'branch', when(K, 'stem', s.birth)) ? 1 : 0; });
    let a = 0, c = 0; for (let i = Math.round(N * 0.6); i < N; i++) { a += F.fruit[i]; c++; } K.fruit = a / c; return true;
  }
  const look = (K, name, t) => K.F[name][clamp(Math.round(t * N), 0, N)];
  // the plant's moment when a part's own clock (Rhythm; for roots: K.clock) shows x
  function when(K, part, x) {
    if (part === 'real') return x; const f = part === 'root' ? t => { const c = K.clock, k = t * 100, i = Math.min(99, Math.floor(k)); return mix(c[i], c[i + 1], k - i); } : t => K.p.beat ? Rhythm.at(K.p, part, t) : t;
    let a = 0, b = 1; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; if (f(m) < x) a = m; else b = m; } return (a + b) / 2;
  }
  // running sums of an effect along a part's clock, so that a piece can add up its own days
  // (not the diary's last entry: that is the care a grown plant gets today, and today no longer shapes it)
  function table(K, name, part) {
    const id = name + part; if (K.tabs[id]) return K.tabs[id]; const f = new Float64Array(M), a = new Float64Array(M + 1), b = new Float64Array(M + 1), c = new Float64Array(M + 1);
    for (let i = 0; i < M; i++) { const x = i / M, y = (i + 1) / M; f[i] = K.F[name][Math.min(N - 1, Math.round(when(K, part, x + 0.5 / M) * N))]; a[i + 1] = a[i] + f[i] * (y - x); b[i + 1] = b[i] + f[i] * (y * y - x * x) / 2; c[i + 1] = c[i] + f[i] * (y * y * y - x * x * x) / 3; } return K.tabs[id] = { f, a, b, c };
  }
  // What a piece gained by moment x, if it grows from `birth` for `dur` (slow, fast, slow): with perfect care 0 .. 1. Every day counts with the care of that day, so it never shrinks or jumps.
  function gain(K, name, part, birth, dur, x) {
    const X = Math.min(1, birth + dur, x); if (X <= birth) return 0; const T = table(K, name, part), sum = z => { const k = clamp(z, 0, 1) * M, i = Math.min(M - 1, Math.floor(k)), o = i / M, f = T.f[i]; return [T.a[i] + f * (z - o), T.b[i] + f * (z * z - o * o) / 2, T.c[i] + f * (z * z * z - o * o * o) / 3]; };
    const p = sum(X), q = sum(Math.max(0, birth)), A = p[0] - q[0], B = p[1] - q[1], C = p[2] - q[2]; return 6 / dur / dur * (B - birth * A) - 6 / dur / dur / dur * (C - 2 * birth * B + birth * birth * A);
  }
  // the same as an average: what care did to the part that has grown so far
  function mean(K, name, part, birth, dur, x) { const u = ease((Math.min(1, x) - birth) / dur); return u < 1e-3 ? table(K, name, part).f[clamp(Math.floor(birth * M), 0, M - 1)] : gain(K, name, part, birth, dur, x) / u; }
  // when a leaf that was full-grown at moment t falls, because the plant went hungry or thirsty for too long after that. Old leaves go first; some hold on to the end.
  function falls(K, t, own) { if (own > 0.8) return 9; const i0 = clamp(Math.ceil(t * N), 0, N), lim = 0.07 + 0.4 * own; for (let i = i0; i <= N; i++) if (K.sum[i + 1] - K.sum[i0] > lim) return i / N; return 9; }

  function describe(d, t) { const out = []; for (const [k, [name]] of Object.entries(KEYS)) { const x = at(d, k, t); if (x) out.push(`${name.toLowerCase()} ${words(k, x)}`); } return out.length ? out.join(', ') : 'just right'; }
  return { N, KEYS, REACH, harm, edge, words, make, set, at, perfect, bind, sync, look, when, gain, mean, falls, describe };
})();
if (typeof module !== 'undefined') module.exports = Care;
