// Fruit renderer: flat fruits seen from the side, drawn like the leaves, stems and flowers (hard pixels, a dither fixed to the screen).
//   bake(): builds a small height map of the fruit (how far each pixel stands out toward us), with its skin texture as real bumps and grooves, and lights it
//   draw(): dithers that light into two colours (main + shade) or three (shade + main + light)
// A texture is never painted on: it only shows because the light catches it, so it follows the fruit's roundness and roughens its outline.
'use strict';
const FruitRender = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), { hash, ink } = LR;
  const PI = Math.PI, GOLD = 2.399963, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, fr = x => x - Math.floor(x), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], INSIDE = 5;
  function noise(x, y, s) { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); return mix(mix(hash(i, j, s), hash(i + 1, j, s), f), mix(hash(i, j + 1, s), hash(i + 1, j + 1, s), f), g); }

  // ---- bodies: half-width along the fruit, from the stalk (0) to the far end (1), widest = 1
  // drop: t^p (1-t)^q. p, q = 0.5 is an ellipse; a bigger number makes that end slimmer (1: a point)
  const PROFILE = {
    drop: b => { const m = b.p / (b.p + b.q), top = Math.pow(m, b.p) * Math.pow(1 - m, b.q); return t => Math.pow(t, b.p) * Math.pow(1 - t, b.q) / top; },
    long: b => t => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(2 * t - 1), b.n)), 1 / b.n) * mix(b.thin, 1, Math.pow(t, 0.8)),
    gourd: b => { const e = (t, m, r) => Math.sqrt(Math.max(0, 1 - ((t - m) / r) ** 2)); return t => { const a = e(t, b.at / 2, b.at / 2) * b.top, c = e(t, (1 + b.at * 0.8) / 2, (1 - b.at * 0.8) / 2), k = 0.12; return Math.max(a, c, a > 0 && c >= 0 && t < b.at + 0.12 && t > b.at * 0.5 ? b.waist * b.top : 0) + (a && c ? k * a * c : 0); }; },
    beads: b => t => { const u = t * b.k, i = Math.min(b.k - 1, Math.floor(u)), e = Math.abs((u - i) * 2 - 1); return Math.max(Math.pow(1 - e * e, b.lens || 0.5) * mix(1, b.taper, t) * (1 - 0.24 * hash(i, 71, b.own || 0)), t > 0.5 / b.k && t < 1 - 0.5 / b.k ? b.pinch : 0); },
    pod: b => t => Math.pow(clamp(Math.min(t * 7, (1 - t) * 5)), 0.6) * (0.82 + 0.18 * Math.cos((t * b.k - 0.5) * 2 * PI)),
    horn: b => t => Math.pow(clamp(t * 9), 0.5) * Math.pow(1 - t, b.q),
    head: b => t => mix(b.foot, 1, Math.pow(t, b.p)) * Math.pow(clamp((1 - t) * 9), 0.5),
  };
  const bendLine = (x, y, a0, L, turn, n = 26, grow = 1) => { const p = [[x, y]]; for (let k = 1; k <= n; k++) { const a = a0 + turn * Math.pow((k - 0.5) / n, grow); x += Math.cos(a) * L / n; y += Math.sin(a) * L / n; p.push([x, y]); } return p; };

  // ---- skins: [name, distance between marks (share of the size), how even the marks sit, fn → height in pixels].
  // q: { a, b: distance to the nearest and second nearest mark, m: that mark, p: the distance between marks in pixels, s, v: along and around, phi, hw }
  const SKINS = {
    smooth: ['Smooth'], pores: ['Pores', 0.17, 0.6, q => -0.3 * q.p * Math.max(0, 1 - (q.a / (0.3 * q.p)) ** 2)],
    bumps: ['Bumps', 0.34, 0.9, q => { const r = q.p * (0.24 + 0.24 * q.m.z1); return q.a < r ? 0.75 * r * Math.sqrt(1 - (q.a / r) ** 2) : 0; }],
    cobble: ['Cobbled', 0.33, 0.5, q => 0.5 * q.p * (1 - Math.min(1, (q.a / (0.72 * q.p)) ** 2))],
    scales: ['Scales', 0.38, 0.12, q => 0.34 * q.p * clamp((q.s - q.m.s) / q.p + 0.6) * (0.6 + 0.4 * (1 - Math.min(1, q.a / q.p)))],
    net: ['Netted', 0.36, 1, q => 0.17 * q.p * Math.sqrt(1 - clamp((q.b - q.a) / Math.max(2.4, 0.22 * q.p)))],
    cracks: ['Cracked', 0.46, 1.2, q => -Math.min(2.2, 0.16 * q.p) * (1 - clamp((q.b - q.a) / Math.max(1.8, 0.14 * q.p)))],
    maze: ['Maze', 0.3, 0, (q, k) => 0.26 * q.p * smooth(0.3, 0.62, LR.grownAt('maze', (q.s + 900) * 10 / q.p, (q.v + 900) * 10 / q.p))],
    ribs: ['Ribs', 0, 0, (q, k) => k.depth * 0.16 * q.hw * (Math.pow(Math.abs(Math.cos((q.phi + k.turn + 0.12 * (noise(q.s / q.R * 1.4, 3, k.seed) - 0.5)) * k.n / 2)), 0.55) - 1)],
    ridges: ['Ridges', 0, 0, (q, k) => k.depth * 0.42 * q.hw * (Math.abs(fr((q.phi + k.turn) * k.few / (2 * PI)) * 2 - 1) - 0.75)],
    rings: ['Rings', 0.3, 0, (q, k) => 0.24 * q.p * Math.pow(Math.abs(Math.sin(PI * (q.s / q.p + 0.5 * noise(q.phi * 1.3 + 5, q.s / q.R, k.seed)))), 0.6)],
    wrinkles: ['Wrinkled', 0, 0, (q, k) => 0.3 * k.depth * q.hw * (Math.abs(2 * noise(q.phi * 2.6 + 20, q.s / q.R * 0.9, k.seed) - 1) + 0.5 * Math.abs(2 * noise(q.phi * 5 + 50, q.s / q.R * 1.7, k.seed + 1) - 1) - 0.5)],
    // grown out of the skin
    thorns: ['Thorns', 0.42, 0.4], horns: ['Soft horns', 0.72, 0.6], hairs: ['Hairs', 0.3, 0.8], fuzz: ['Fuzzy', 0.1, 1],
  };
  const SPIKY = { thorns: { len: 0.3, w: 0.15, curl: 0 }, horns: { len: 0.46, w: 0.15, curl: 0.5 }, hairs: { len: 0.55, w: 0.035, curl: 1.3 } };
  const SHADES = { side: 'Lit from the side', round: 'Dark all around', shiny: 'Shiny', matte: 'Matte', dusk: 'Darker toward the end' };

  // The fruit's own version of a design: every fruit on a plant is a bit off. own: any whole number, the same number always gives the same fruit.
  function vary(f, own) {
    const j = k => hash(own, k, f.seed + 77) * 2 - 1, v = f.vary, b = { ...f.body }, few = n => Math.max(1, Math.round(n + j(11) * n * 0.16 * v));
    b.L *= 1 + 0.13 * v * j(1); b.W *= 1 + 0.09 * v * j(2); b.bend += 0.32 * v * j(3); b.lop += 0.11 * v * j(4); b.p && (b.p *= 1 + 0.12 * v * j(5)); b.q && (b.q *= 1 + 0.12 * v * j(6)); b.dent *= 1 + 0.4 * j(7);
    if (b.k) b.k = few(b.k); b.own = f.seed + own * 7; if (b.turn) b.turn *= 1 + 0.1 * v * j(8); if (b.at) b.at *= 1 + 0.12 * v * j(9);
    return { ...f, own, body: b, n: f.n ? Math.max(2, few(f.n)) : 0, tilt: 0.16 * v * j(10), fat: 1 + 0.1 * v * j(12) };
  }

  // f: a fruit from FruitGen. R: the fruit's size in pixels (a round fruit's radius). o: { own, angle: which way it hangs (down by default), grow: 0..1 }
  function bake(f0, R0, o = {}) {
    const grow = o.grow ?? 1, f = vary(f0, o.own ?? 0), R = Math.max(2, R0 * mix(0.3, 1, grow)), A = o.angle ?? f.rest, b = f.body, seed = f.seed + f.own * 131, tiny = R < 7, prims = [];
    const J = (k, i = 0) => hash(i + 1, k, seed), stalkL = f.stalk.len * R, sw = Math.max(0.9, f.stalk.w * R);
    const strip = (pts, W, more = {}) => { const p = { kind: 'strip', pts, W, role: 0, flat: 1, z: null, ...more }; prims.push(p); return p; };
    const ball = (x, y, z, r, more = {}) => { const p = { kind: 'ball', x, y, z, r, role: 0, ...more }; prims.push(p); return p; };
    // the stalk: from where it grows (the origin) to the fruit, softly bent
    const st = bendLine(0, 0, A, stalkL, f.stalk.turn * (1 + 0.5 * (J(20) - 0.5)), 10), [x0, y0] = st[10], a0 = A + f.tilt, ca = Math.cos(a0), sa = Math.sin(a0), at = (u, v) => [x0 + u * ca - v * sa, y0 + u * sa + v * ca];
    const L = b.L * R * f.fat, W = b.W * R * f.fat, prof = (PROFILE[b.shape] || PROFILE.drop)(b), sink = -(b.dent || 0) * R * 0.55;
    const wob = (t, sd) => 1 + sd * b.lop * Math.sin(PI * t) + (noise(t * 2.6 + 3, sd * 4 + 9, seed) - 0.5) * 0.16 * f.vary;
    const bodyW = (t, sd) => W * prof(clamp(t, 0.0001, 0.9999)) * wob(t, sd), first = at(sink, 0), textured = { skin: tiny && f.skin !== 'ribs' && f.skin !== 'ridges' && !SPIKY[f.skin] ? 'smooth' : f.skin };
    const line = (turn, grow2) => bendLine(first[0], first[1], a0 - turn / 2 * (grow2 ? 0 : 1), L, turn, Math.abs(turn) > 2.7 ? 70 : Math.abs(turn) > 0.8 ? 20 : 9, grow2 || 1);
    let main = null; const K = f.form;

    if (K === 'cluster') {      // a berry made of many little ones, each its own ball, on a hidden core
      main = strip(line(b.bend), (t, s) => bodyW(t, s) * 0.8, { core: true }); const g = geometry(main), r = Math.max(1.7, f.bit * R);
      for (const m of sites(g, r * 1.55, 0.35, seed)) { const k = 0.8 + 0.42 * m.z1; ball(m.x, m.y, m.z, r * k, { hue: m.z2 }); }
    } else if (K === 'lumpy') {      // a few swellings grown into one
      const n = f.n; for (let i = 0; i < n; i++) { const a = i / n * 2 * PI + J(30) * 6, q = n < 3 ? 0.55 : 0.5, r = W * (0.62 + 0.26 * J(31, i)); const [x, y] = at(L * 0.5 + (n < 3 ? (J(32, i) - 0.5) * 0.3 : Math.sin(a) * q) * W, (n < 3 ? (i ? 1 : -1) * 0.5 : Math.cos(a) * q) * W); ball(x, y, 0, r, { melt: 1 }); }
      const [x, y] = at(L * 0.42, 0); ball(x, y, 0, W * 0.72, { melt: 1 });
    } else if (K === 'hand') {      // fingers growing out of a small palm
      const n = f.n, F = (sd, i) => { const u = n > 1 ? i / (n - 1) - 0.5 : 0, a = a0 + u * f.spread + (J(33, i) - 0.5) * 0.3, len = L * (0.62 + 0.5 * J(34, i)) * (1 - 0.35 * Math.abs(u)), [x, y] = at(W * 0.45, -u * W * 0.9 * -1); strip(bendLine(x, y, a, len, -u * f.curl + (J(35, i) - 0.5) * 0.9, 20), t => W * 0.34 * (1 - 0.35 * t) * Math.pow(clamp((1 - t) * 8), 0.5) * (0.8 + 0.4 * J(36, i)), { ...textured, melt: 1, z: () => (i % 2) * W * 0.25 }); };
      for (let i = 0; i < n; i++) F(0, i); const [x, y] = at(W * 0.42, 0); ball(x, y, 0, W * 0.6, { melt: 1 });
    } else if (K === 'winged') {      // a seed with thin papery wings
      const n = f.n, [x, y] = at(W * 0.35, 0); for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0, sg = Math.sign(u) || 1; strip(bendLine(x, y, a0 - u * f.spread, L * (1 - 0.25 * J(37, i)), sg * f.curl, 22), (t, sd) => W * 0.46 * Math.pow(Math.sin(PI * Math.pow(clamp(t, 0.001, 0.999), 1.5)), 0.7) * (1 + 0.25 * sd * sg) + W * 0.08 * (1 - t), { wing: true, flat: 0.18, z: () => -W * 0.4 - Math.abs(u) * 2 }); }
      ball(x, y, W * 0.2, W * 0.36);
    } else if (K === 'ring') {      // a closed loop hanging from its stalk
      const r = W * 0.72, pts = []; for (let k = 0; k <= 44; k++) { const a = PI + k / 44 * 2 * PI, e = 1 + 0.1 * f.vary * Math.sin(a * 2 + J(38) * 6); pts.push(at(r * b.L / 2 * (1 + 0.1 * f.vary * Math.sin(J(38) * 6)) + W * f.bit * 0.3 + Math.cos(a) * r * b.L / 2 * e, Math.sin(a) * r * e)); }
      main = strip(pts, t => W * f.bit * (0.72 + 0.28 * Math.cos((t - 0.5) * 2 * PI) + 0.12 * (noise(t * 6, 2, seed) - 0.5)), { ...textured, loop: true });
    } else if (K === 'cage') {      // a ribbed skeleton around one loose berry
      const n = f.n, g = line(b.bend), ax = u => { const k = clamp(u) * (g.length - 1), i = Math.min(g.length - 2, Math.floor(k)); return [mix(g[i][0], g[i + 1][0], k - i), mix(g[i][1], g[i + 1][1], k - i)]; };
      const [bx, by] = ax(0.55); ball(bx, by, 0, W * f.bit, { inner: true });
      for (let i = 0; i < n; i++) { const ph = (i + 0.5) / n * 2 * PI + J(39) * 1.2 + (J(40, i) - 0.5) * 0.25, zz = []; const pts = []; for (let k = 0; k <= 26; k++) { const t = k / 26, w = W * prof(clamp(t, 0.0001, 0.9999)), [x, y] = ax(t); pts.push([x - sa * w * Math.sin(ph), y + ca * w * Math.sin(ph)]); zz.push(w * Math.cos(ph)); } strip(pts, t => Math.max(0.75, W * 0.075 * (1.5 - Math.sin(PI * t))), { z: t => zz[Math.min(26, Math.round(t * 26))], melt: 1, back: Math.cos(ph) < -0.1 }); }
    } else {
      const coil = K === 'coil'; main = strip(coil ? line(b.turn, f.tight) : line(b.bend), coil ? t => W * 0.42 * prof(t) * (1 + 0.2 * (noise(t * 8, 1, seed) - 0.5)) : bodyW, { ...textured, flat: b.flat || 1, dent: b.dent || 0, open: f.open, seeds: K === 'pod' ? b.k : 0, cap: f.cap === 'cup' ? f.capAt : 0 });
      if (K === 'head') {      // a flat top full of seeds, turned a little toward us
        const [x, y] = at(L * 0.9, 0), r = W * 0.98; prims.push({ kind: 'plate', x, y, a: a0, r, e: 0.36, z: W * 1.2, role: 0 }); const n = tiny ? 3 : f.n; for (let i = 0; i < n; i++) { const q = Math.sqrt((i + 0.5) / n) * 0.8, a = i * GOLD + J(41), [px, py] = at(L * 0.9 + Math.sin(a) * q * r * 0.36, Math.cos(a) * q * r); ball(px, py, W * 1.3, Math.max(1, r * 0.62 / Math.sqrt(n)), { pit: 1 }); }
      }
    }
    // spikes grow from the skin, straight out: the ones at the edge stick out sideways, the ones in front point at us
    const sp = SPIKY[f.skin]; if (sp && main && !main.core) { const g = geometry(main); for (const m of sites(g, Math.max(f.skin === 'hairs' ? 3 : 4.5, SKINS[f.skin][1] * f.fine * R), SKINS[f.skin][2], seed)) {
      if (m.z < -0.25 * m.hw || (main.cap && m.t < main.cap + 0.06) || m.t < 0.05) continue; const len = sp.len * f.long * R * (0.7 + 0.6 * m.z1), ang = Math.atan2(m.ny, m.nx), out = Math.hypot(m.nx, m.ny), w = Math.max(0.55, sp.w * R * (sp.w > 0.1 ? 0.8 + 0.4 * m.z2 : 1)), l2 = len * out + 0.4;
      strip(bendLine(m.x - Math.cos(ang) * w * 0.6, m.y - Math.sin(ang) * w * 0.6, ang, l2 + w * 0.6, sp.curl * (m.z2 - 0.5) * 2, 6), t => Math.max(0.5, w * Math.pow(1 - t, f.skin === 'horns' ? 0.6 : 0.9)), { z: t => m.z + (m.nz * len) * t - w * 0.5, spike: true, thin: w < 0.8 }); } }
    // the far end: a little crown, a tuft or a dry thread
    if (main && f.end !== 'none' && !tiny) { const g = geometry(main), [ex, ey] = main.pts[main.pts.length - 1], a = g.endA; const n = f.end === 'thread' ? 1 : f.endN; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0, back = W * (f.end === 'thread' ? 0.1 : 0.12), tuft = f.end === 'tuft'; strip(bendLine(ex - Math.cos(a) * back - Math.sin(a) * u * W * 0.4, ey - Math.sin(a) * back + Math.cos(a) * u * W * 0.4, a + u * (tuft ? 1.7 : 0.9), W * (tuft ? 0.95 : f.end === 'thread' ? 0.5 : 0.42) * (0.8 + 0.4 * J(42, i)), (tuft ? u * 1.4 : 0) + (J(43, i) - 0.5) * 0.5, 10), t => f.end === 'thread' ? 0.7 : W * (tuft ? 0.11 : 0.12) * Math.pow(1 - t, 0.7) + 0.4, { role: tuft ? 3 : 0, flat: 0.6, z: () => (tuft ? 0.5 - Math.abs(u) : 0.1) * W, thin: f.end === 'thread' }); } }
    // the stalk's end: sepals lying on the shoulders
    const top = main && main.core ? W * 1.5 : W * 1.3; if (f.cap === 'star') { const n = f.capN; for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) - 0.5 : 0, sg = Math.sign(u) || 1, [x, y] = at((b.dent || 0) * R * 0.25, 0); strip(bendLine(x, y, a0 - u * 2.7 + (J(44, i) - 0.5) * 0.4, W * f.capL * (0.75 + 0.5 * J(45, i)) * (0.65 + 0.7 * Math.abs(u)), sg * f.capCurl, 12), t => Math.max(0.6, W * f.capW * Math.pow(Math.sin(PI * (0.18 + 0.82 * t)), 0.9)), { role: 3, flat: 0.5, z: () => top - Math.abs(u) * W * 0.1 }); } }
    if (stalkL > 0.5) strip([...st, at((b.dent || 0) * R * 0.3 + (K === 'lumpy' ? 0.35 * W : 0.5), 0)], t => sw * (0.85 + 0.6 * smooth(0.4, 1, t) + 0.2 * (1 - smooth(0, 0.5, t))), { role: 3, z: () => top + 1 });
    return finish(prims, f, R, seed, a0, tiny, [x0, y0, Math.max(L, R)]);
  }

  // what a strip needs to place things on it: its length, its width at every point, the surface measured along the skin
  function geometry(p) {
    if (p.g) return p.g; const { pts } = p, m = pts.length - 1, cum = [0]; for (let k = 0; k < m; k++) cum.push(cum[k] + Math.hypot(pts[k + 1][0] - pts[k][0], pts[k + 1][1] - pts[k][1]));
    const tot = cum[m] || 1, N = 60, wd = [], s = [0], area = [0]; let mw = 0; for (let k = 0; k <= N; k++) { const t = k / N, l = p.W(t, 1), r = p.W(t, -1); wd.push((l + r) / 2); mw = Math.max(mw, l, r); if (k) { const ds = Math.hypot(tot / N, wd[k] - wd[k - 1]); s.push(s[k - 1] + ds); area.push(area[k - 1] + ds * (wd[k] + wd[k - 1]) / 2 * 2 * PI); } }
    const point = t => { const d = t * tot; let k = 0; while (k < m - 1 && cum[k + 1] < d) k++; const u = (d - cum[k]) / (cum[k + 1] - cum[k] || 1), dx = pts[k + 1][0] - pts[k][0], dy = pts[k + 1][1] - pts[k][1], l = Math.hypot(dx, dy) || 1; return [pts[k][0] + dx * u, pts[k][1] + dy * u, dx / l, dy / l]; }, look = (T, t) => { const k = clamp(t) * N, i = Math.min(N - 1, Math.floor(k)); return mix(T[i], T[i + 1], k - i); }, z = pts[m], y = pts[m - 1];
    return (p.g = { p, cum, tot, mw, N, wd, s, area, point, sAt: t => look(s, t), endA: Math.atan2(z[1] - y[1], z[0] - y[0]) });
  }
  // marks spread over the skin in the spiral plants use (each one a golden angle further round), then shaken a little. d: distance between marks in pixels
  function sites(g, d, jit, seed) {
    const all = g.area[g.N], n = Math.min(900, Math.max(3, Math.round(all / (d * d * 0.87)))), out = []; let k = 0;
    for (let i = 0; i < n; i++) {
      const z1 = hash(i, 51, seed), z2 = hash(i, 52, seed), want = (i + 0.5 + (hash(i, 53, seed) - 0.5) * jit * 1.5) / n * all; while (k < g.N - 1 && g.area[k + 1] < want) k++; while (k > 0 && g.area[k] > want) k--;
      const t = clamp((k + (want - g.area[k]) / (g.area[k + 1] - g.area[k] || 1)) / g.N), [x, y, dx, dy] = g.point(t), hw = (g.p.W(t, 1) + g.p.W(t, -1)) / 2, phi = i * GOLD + seed % 7 + (hash(i, 54, seed) - 0.5) * jit * d / Math.max(d, hw), sn = Math.sin(phi), cs = Math.cos(phi) * g.p.flat;
      const e = 0.02, sl = clamp((g.p.W(Math.min(1, t + e), 1) - g.p.W(Math.max(0, t - e), 1)) / (2 * e * g.tot), -3, 3), q = Math.hypot(1, sl);      // the skin leans back where the fruit gets wider
      out.push({ x: x - dy * hw * sn, y: y + dx * hw * sn, z: hw * cs + (g.p.z ? g.p.z(t) : 0), t, s: g.sAt(t), hw, z1, z2, nx: (-dy * sn - dx * sl) / q, ny: (dx * sn - dy * sl) / q, nz: cs / q });
    }
    return out;
  }

  function finish(prims, f, R, seed, axis, tiny, span) {      // span: where the fruit starts, and its length
    let reach = 2; for (const p of prims) { if (p.kind === 'strip') { const g = geometry(p); for (const [x, y] of p.pts) reach = Math.max(reach, Math.hypot(x, y) + g.mw * 1.25); } else reach = Math.max(reach, Math.hypot(p.x, p.y) + p.r); }
    const S = Math.ceil(reach) + 4, w = 2 * S + 1, n = w * w, Z = new Float32Array(n).fill(-1e9), id = new Int16Array(n), set = new Uint8Array(n), T = new Float32Array(n), hue = new Float32Array(n), group = new Int16Array(n), rel = new Float32Array(n), seedsIn = [];
    prims.forEach((p, k) => { const gid = p.melt ? 1000 : k + 1; if (p.kind === 'strip') paintStrip(p, k + 1, gid); else paintBall(p, k + 1, gid); });
    for (const p of seedsIn) paintBall({ ...p, only: true }, 900, 2000 + p.n);
    function put(o, z, i, g, role, t, h, r, melt) {
      if (Z[o] > -1e8 && melt && group[o] === g) { const k = R * 0.22, a = Z[o], e = clamp(0.5 + 0.5 * (z - a) / k); Z[o] = mix(a, z, e) + k * e * (1 - e); if (z > a) { T[o] = t; rel[o] = r; id[o] = i; } return; }      // parts of one body flow into each other
      if (z <= Z[o]) return; Z[o] = z; id[o] = i; group[o] = g; set[o] = role; T[o] = t; hue[o] = h; rel[o] = r;
    }
    function paintBall(p, i, g) {
      const pl = p.kind === 'plate', r = p.r, ca = Math.cos(p.a || 0), sa = Math.sin(p.a || 0), x0 = Math.max(0, Math.floor(p.x - r + S)), x1 = Math.min(w - 1, Math.ceil(p.x + r + S)), y0 = Math.max(0, Math.floor(p.y - r + S)), y1 = Math.min(w - 1, Math.ceil(p.y + r + S));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const dx = x - S - p.x, dy = y - S - p.y, o = y * w + x; let e, z; if (pl) { const u = (dx * ca + dy * sa) / p.e, v = -dx * sa + dy * ca; e = (u * u + v * v) / r / r; z = p.z - 0.25 * (u * p.e); } else { e = (dx * dx + dy * dy) / r / r; z = p.z + r * Math.sqrt(Math.max(0, 1 - e)); }
        if (e > 1) continue; if (p.only) { if (set[o] !== INSIDE) continue; Z[o] = z; id[o] = i; group[o] = g; set[o] = 1; T[o] = 0.5; rel[o] = 0; continue; } put(o, z, i, g, 0, clamp(((x - S - span[0]) * Math.cos(axis) + (y - S - span[1]) * Math.sin(axis)) / span[2]), p.hue || 0, 0, p.melt);
      }
    }
    function paintStrip(p, i, g) {
      const G = geometry(p), { pts } = p, m = pts.length - 1, sk = !p.wing && SKINS[p.skin] && SKINS[p.skin][3] ? SKINS[p.skin] : null, dd = sk ? Math.max(4.6, sk[1] * f.fine * R) : 0, useSites = sk && sk[2] > 0, fn = sk && (!dd || !useSites || dd < G.mw * 1.6) ? sk[3] : null, own = { seed, depth: f.depth, n: f.ribs, few: f.few, turn: f.turn + f.own * 1.7 };
      const marks = fn && useSites ? sites(G, dd, sk[2], seed) : null, q = { p: dd || 1, R, a: 9, b: 9, m: null }, cellW = dd * 1.35, grid = new Map(); if (marks) for (const k of marks) { if (k.z < -dd) continue; const a = Math.floor(k.x / cellW) + ',' + Math.floor(k.y / cellW); if (!grid.has(a)) grid.set(a, []); grid.get(a).push(k); }
      const near = (x, y, z) => { q.a = q.b = 1e9; q.m = marks[0]; const I = Math.floor(x / cellW), J = Math.floor(y / cellW); for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { const l = grid.get((I + a) + ',' + (J + c)); if (l) for (const k of l) { const D = Math.hypot(k.x - x, k.y - y, k.z - z); if (D < q.a) { q.b = q.a; q.a = D; q.m = k; } else if (D < q.b) q.b = D; } } if (q.b > 1e8) q.b = q.a + dd; if (q.a > 1e8) q.a = dd; };
      const out = fn && ['bumps', 'cobble', 'scales', 'rings', 'ridges', 'net'].includes(p.skin) ? dd * 0.42 || 0 : 0;      // these stick out of the outline
      const op = p.open, phi0 = op ? op.side : 0, wins = op && op.kind === 'windows' ? sites(G, Math.max(5, op.gap * R), 0.3, seed + 5).filter(k => k.z > 0.15 * k.hw && k.t > 0.12 && k.t < 0.92) : null;
      if (op && !tiny) { if (op.kind === 'seam') { const k = op.n; for (let c = 0; c < k; c++) { const t = mix(op.t0 + 0.07, op.t1 - 0.07, k > 1 ? c / (k - 1) : 0.5), [x, y, dx, dy] = G.point(t), hw = p.W(t, 1), ph = phi0 + (hash(c, 61, seed) - 0.5) * 0.25; seedsIn.push({ n: c, x: x - dy * hw * Math.sin(ph), y: y + dx * hw * Math.sin(ph), z: hw * 0.5, r: Math.max(1.3, Math.min(G.tot * (op.t1 - op.t0) / k * 0.56, hw * 0.42) * (0.85 + 0.3 * hash(c, 62, seed))) }); } }
        else if (op.kind === 'husk') sites(G, Math.max(4, R * 0.42), 0.3, seed + 9).forEach((k, c) => { if (k.t > op.t0 && k.z > 0) seedsIn.push({ n: c, x: k.x, y: k.y, z: k.z * 0.8, r: Math.max(1.5, R * 0.17) }); });
        else wins.forEach((k, c) => seedsIn.push({ n: c, x: k.x, y: k.y, z: k.z * 0.6, r: Math.max(1.2, op.r * R * 0.62) })); }
      const mw = G.mw + out + 1; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of pts) { x0 = Math.min(x0, x - mw); x1 = Math.max(x1, x + mw); y0 = Math.min(y0, y - mw); y1 = Math.max(y1, y + mw); }
      x0 = Math.max(-S, Math.floor(x0)); y0 = Math.max(-S, Math.floor(y0)); x1 = Math.min(S, Math.ceil(x1)); y1 = Math.min(S, Math.ceil(y1));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        let best = 1e9, t = 0, side = 0, bx = 0, by = 0, hw = 0, lead = 1e9;
        for (let k = 0; k < m; k++) { const ax = pts[k][0], ay = pts[k][1], dx = pts[k + 1][0] - ax, dy = pts[k + 1][1] - ay, l2 = dx * dx + dy * dy || 1e-9, u = clamp(((x - ax) * dx + (y - ay) * dy) / l2), ex = x - ax - dx * u, ey = y - ay - dy * u, d2 = ex * ex + ey * ey; if (d2 < best) { best = d2; t = Math.min(1, (G.cum[k] + u * Math.sqrt(l2)) / G.tot); side = ex * -dy + ey * dx < 0 ? -1 : 1; bx = ax + dx * u; by = ay + dy * u; } }
        const dist = Math.sqrt(best); hw = Math.max(p.W(t, side), 0.02); if (p.spike || p.thin) hw = Math.max(hw, 0.55); if (dist > hw + out) continue;
        if (p.dent) { const v = dist / (0.85 * G.mw); if (v < 1 && t * G.tot < p.dent * R * 0.5 * (1 - v * v) ** 2) continue; }
        const over = dist > hw, c = over ? side : side * dist / hw, phi = Math.asin(clamp(c, -1, 1)), sz = over ? 0 : (hw + Math.max(p.W(t, -side), 0.02)) / 2 * Math.sqrt(Math.max(0, 1 - c * c)) * p.flat; let z = sz + (p.z ? p.z(t) : 0), role = p.role, r = 0;
        if (p.seeds) z += 0.42 * hw * Math.exp(-Math.pow((fr(t * p.seeds) - 0.5) * 2.6, 2) - c * c * 2.2);      // seeds showing through a pod
        if (p.wing) z += 0.9 * Math.sin(c * 11 + t * 3) * Math.min(1, hw / 5);
        const capped = p.cap && t < p.cap * (1 + 0.1 * Math.sin(phi * 5 + seed)); if (capped) role = 3;
        if (fn || capped) {
          const k = over ? hw / dist : 1; q.s = G.sAt(t); q.phi = phi; q.hw = hw; q.v = phi * hw; q.t = t;
          if (marks) near(bx + (x - bx) * k, by + (y - by) * k, sz);
          if (capped) r = 0.05 * R + 0.05 * R * (Math.abs(Math.sin(q.s / R * 11)) + Math.abs(Math.sin(phi * 6 + Math.floor(q.s / R * 11 / PI) * PI / 2))); else if (fn) r = fn(q, own);
          if (over && dist - hw > r) continue; z += over ? Math.sqrt(Math.max(0, r * r - (dist - hw) ** 2)) * 0.5 : r * (p.dent && t < 0.1 ? t * 10 : 1);
        }
        if (p.dent) z -= p.dent * hw * 0.8 * Math.exp(-Math.pow(t * G.tot / (0.35 * R), 2)) * (1 - c * c);
        if (op && !over && !capped) {      // where it has opened: a hollow, and a lip around it
          let e = -1; if (op.kind === 'seam') { const T2 = (t - op.t0) / (op.t1 - op.t0); if (T2 > 0 && T2 < 1) e = op.wide * Math.pow(Math.sin(PI * T2), 0.75) * (0.88 + 0.24 * noise(t * 9, 4, seed)) - Math.abs(phi - phi0); }
          else if (op.kind === 'husk') e = (t - op.t0 - op.teeth * Math.abs(fr(phi / PI * op.k + 0.25 + f.own * 0.3) * 2 - 1)) * 2; else for (const k of wins) e = Math.max(e, (op.r * R * (0.85 + 0.3 * k.z1) - Math.hypot(k.x - x, k.y - y, (k.z - sz) * 0.6)) / hw);
          if (e > 0) { z = sz * 0.45 - 2; role = INSIDE; } else if (e > -0.16) z += 0.09 * R * (1 + e / 0.16);
        }
        put((y + S) * w + x + S, z, i, g, role, p.loop ? 1 - Math.abs(2 * t - 1) : t, 0, r, p.melt);
      }
    }

    // ---- light, from the top left. Neighbour pixels on another part don't count, so every part is lit as its own round shape.
    const lum = new Uint8Array(n), tw = new Uint8Array(n), edge = new Uint8Array(n), form = f.shade, ca = Math.cos(axis), sa = Math.sin(axis);
    let i0 = w, i1 = 0, j0 = w, j1 = 0;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      const o = y * w + x; if (!id[o]) continue; if (x < i0) i0 = x; if (x > i1) i1 = x; if (y < j0) j0 = y; if (y > j1) j1 = y; const z = Z[o], same = q => id[q] && group[q] === group[o] && (set[q] === INSIDE) === (set[o] === INSIDE), l = same(o - 1), r = same(o + 1), u = same(o - w), d = same(o + w);
      const gx = l && r ? (Z[o + 1] - Z[o - 1]) / 2 : r ? Z[o + 1] - z : l ? z - Z[o - 1] : 0, gy = u && d ? (Z[o + w] - Z[o - w]) / 2 : d ? Z[o + w] - z : u ? z - Z[o - w] : 0, nn = 1 / Math.sqrt(gx * gx + gy * gy + 1), lit = (gx * 0.48 + gy * 0.66 + 0.58) * nn;
      const hollow = l && r && u && d ? (Z[o - 1] + Z[o + 1] + Z[o - w] + Z[o + w]) / 4 - z : 0;      // grooves and gaps collect shadow
      let q = form === 'round' ? 0.12 + 0.95 * Math.pow(nn, 0.7) * (0.8 + 0.2 * lit) : form === 'matte' ? 0.42 + 0.48 * lit : 0.28 + 0.76 * lit; if (form === 'dusk') q *= 1.12 - 0.5 * T[o]; if (form === 'shiny') q = q * 0.94 + (lit > 0.965 ? 0.4 : 0);
      if (hollow > 0.12) q -= Math.min(0.75, (hollow - 0.12) * (tiny ? 0.5 : 1.5)); if (prims[id[o] - 1] && prims[id[o] - 1].back) q *= 0.45; if (prims[id[o] - 1] && prims[id[o] - 1].wing) q = q * 0.7 + 0.25;
      if (set[o] === INSIDE) q = 0.02;
      // the thin edge: around the whole fruit, and on the part that lies behind where two parts meet
      let line = false; for (const s of [-1, 1, -w, w]) { const k = o + s; if (!id[k]) line = true; else if (group[k] !== group[o] && Z[k] > z + 0.35 && set[o] !== INSIDE) line = true; } if (prims[id[o] - 1] && prims[id[o] - 1].thin) line = true;
      if (f.skin === 'fuzz' && !line && set[o] === 0 && hash(x - S, y - S, seed) < 0.1) q -= 0.35;
      edge[o] = line ? 1 : 0; lum[o] = Math.round(clamp(q) * 255);
      // the special test with a second hue: where it goes
      const b = f.blush, k = b.kind === 'end' ? smooth(b.at - 0.25, b.at + 0.25, T[o]) : b.kind === 'top' ? 1 - smooth(b.at - 0.25, b.at + 0.25, T[o]) : b.kind === 'sun' ? smooth(0.35, 0.95, 0.5 + 0.5 * (gx * 0.7 + gy * 0.5) * nn) : b.kind === 'relief' ? (prims[id[o] - 1] && prims[id[o] - 1].spike ? 1 : smooth(0, 0.06 * R, rel[o])) : hue[o] < 0.35 ? 1 : 0; tw[o] = set[o] === 1 ? 16 : set[o] === 0 ? Math.round(clamp(k) * 16) : 0;
    }
    if (f.skin === 'fuzz' && !tiny) { const add = []; for (let y = 2; y < w - 2; y++) for (let x = 2; x < w - 2; x++) { const o = y * w + x; if (id[o]) continue; for (const s of [-1, 1, -w, w]) if (id[o + s] && set[o + s] === 0 && hash(x - S, y - S, seed + 1) < 0.42) { add.push(o); break; } } for (const o of add) { id[o] = 1; edge[o] = 1; } }
    return { w, h: w, ox: S, oy: S, id, lum, tw, set, edge, R, cx: (i0 + i1) / 2 - S, cy: (j0 + j1) / 2 - S, bw: i1 - i0 + 1, bh: j1 - j0 + 1 };
  }

  // I: { main, dark, light (only in the three-colour version), main2, dark2, light2 (only in the test with two hues), green: [dark, light] } as numbers from ink()
  // turn: swung this far (radians) from how it was prepared, around where its stalk grows. Its light turns with it, as on the leaves; the dots stay on the screen's grid and the thin edge is found anew.
  // scale: below 1 a fruit that still grows: the same fruit, smaller, so nothing on it jumps about. Its stalk and spikes never get thinner than about a pixel.
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  function draw(px, W, H, v, x0, y0, I, turn = 0, scale = 1) {
    const X = Math.round(x0), Y = Math.round(y0), three = I.light !== undefined, w = v.w;
    const dot = (x, y, o, line) => {
      const b = (BAYER[(y & 3) * 4 + (x & 3)] + 0.5) / 16, q = v.lum[o] / 255;
      if (v.set[o] === 3) { px[y * W + x] = I.green[line || (0.78 - q) * 1.5 > b ? 0 : 1]; return; }
      const two = I.main2 !== undefined && v.tw[o] > BAYER[(x + 1 & 3) * 4 + (y + 2 & 3)] + 0.5, dark = line || (three ? (0.56 - q) * 2 : (0.84 - q) * 1.35) > b, light = three && !dark && (q - 0.74) * 3.2 > b;
      px[y * W + x] = dark ? (two ? I.dark2 : I.dark) : light ? (two ? I.light2 : I.light) : two ? I.main2 : I.main;
    };
    if (scale >= 1 && Math.abs(turn) * Math.max(v.bw, v.bh) < 0.4) { for (let j = Math.max(0, v.oy - Y); j < v.h && j + Y - v.oy < H; j++) for (let i = Math.max(0, v.ox - X); i < w && i + X - v.ox < W; i++) { const o = j * w + i; if (v.id[o]) dot(i + X - v.ox, j + Y - v.oy, o, v.edge[o]); } return; }
    // edges between two parts, kept apart from the outline
    if (!v.inner) { v.inner = new Uint8Array(v.id.length); for (let o = w; o < v.id.length - w; o++) if (v.edge[o] && v.id[o - 1] && v.id[o + 1] && v.id[o - w] && v.id[o + w]) v.inner[o] = 1; }
    const c = Math.cos(turn) / scale, s = Math.sin(turn) / scale, from = (x, y) => { const i = Math.round(x * c + y * s) + v.ox, j = Math.round(y * c - x * s) + v.oy; return i < 0 || j < 0 || i >= w || j >= v.h || !v.id[j * w + i] ? -1 : j * w + i; };
    const z = scale * scale, cx = (v.cx * c - v.cy * s) * z, cy = (v.cx * s + v.cy * c) * z, hw = (v.bw * Math.abs(c) + v.bh * Math.abs(s)) * z / 2 + 1, hh = (v.bw * Math.abs(s) + v.bh * Math.abs(c)) * z / 2 + 1;
    const gap = scale < 1 ? 0.6 * Math.sqrt(1 - scale) : 0, tries = Math.ceil(gap / scale), keep = (scale - 0.4) / 0.4;
    const thin = (x, y) => { for (let i = 1; i <= tries; i++) { const g = gap * i / tries; for (const [a, b] of SIDES) { const o = from(x + a * g, y + b * g); if (o >= 0 && from(x + a * (g + 1), y + b * (g + 1)) < 0) return o; } } return -1; };
    for (let y = Math.max(-Y, Math.floor(cy - hh)); y <= cy + hh && y + Y < H; y++) for (let x = Math.max(-X, Math.floor(cx - hw)); x <= cx + hw && x + X < W; x++) { const o = from(x, y); if (o < 0) { if (gap) { const q = thin(x, y); if (q >= 0) dot(x + X, y + Y, q, true); } continue; } dot(x + X, y + Y, o, v.inner[o] && (scale >= 1 || (BAYER[(y + Y & 3) * 4 + (x + X & 3)] + 0.5) / 16 < keep) || from(x - 1, y) < 0 || from(x + 1, y) < 0 || from(x, y - 1) < 0 || from(x, y + 1) < 0); }
  }
  return { SKINS: Object.fromEntries(Object.entries(SKINS).map(([k, x]) => [k, x[0]])), SHADES, bake, draw, ink };
})();
if (typeof module !== 'undefined') module.exports = FruitRender;
