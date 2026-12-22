// Plant view: a whole plant in the new look, drawn on a canvas, growing, and touchable. The pages share it.
//   make:   skeleton + leaf + stem look, from what the generator rolled (PlantGen.generate)
//   create: everything one canvas needs: leaves prepared at their own size, its own copy of the swing
//   paint:  draws it at its moment of growth (C.t); feel / unfeel: lets the cursor brush it, or not; wake: redraws it on the next frame
//   pick:   which leaf or flower is seen at a place on the canvas
// Roots (RootPlan) and soil (Ground) are used if the page loads them.
// At rest nothing is worked out or redrawn. Classic script; needs all the leaf and stem files.
'use strict';
const PlantView = (() => {
  const LR = LeafRender, LS = LeafShape, LP = LeafPlan, SR = StemRender, WHITE = 0xffffffff, BLACK = 0xff000000, RED = 0xff2e3be2, POSE = {}, smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const clampTo = (x, m) => Math.max(-m, Math.min(m, x));

  // opts: { follow: what the leaf's shape follows ('all', 'plant' or ''), numb: the number the look comes from, like: a plant whose leaf and colours it shares, flesh: true/false fixes the leaf's thickness }
  function make(gen, seed, opts = {}) {
    const like = opts.like, numb = opts.numb ?? (like ? like.numb : h32(seed + ':look') % 1e6), lg = like && opts.flesh === undefined ? like.lg : LeafLean.roll(gen, numb, opts.follow ?? 'all', opts.flesh);
    if (!like && gen.odds && gen.odds.lflesh) { const q = LeafLean.of(gen).p; gen.odds = { ...gen.odds, lflesh: [['flat', 'fleshy'], [1 - q, q]] }; }
    gen.P.lflesh = lg.flesh ? 'fleshy' : 'flat';      // the plant's own data says what is drawn
    const p = build(gen.P, seed); p.gen = gen; p.numb = numb; p.lg = lg; p.look = SR.roll(LS.keyed(numb + 7), gen.P.kind, lg.c, lg.s.ground); if (typeof RootPlan !== 'undefined') p.roots = RootPlan.roll(p, opts.roots); return p;
  }

  const images = new Map(), image = (w, h) => { const k = w + 'x' + h; if (!images.has(k)) { const im = new ImageData(w, h); images.set(k, { im, px: new Uint32Array(im.data.buffer) }); } return images.get(k); };
  // q: the leaf plan (LeafPlan.plan). opts: { px: screen pixels in a plant pixel, rows: height in plant pixels, t: growth 0..1 }
  function create(canvas, p, q, opts = {}) {
    const own = Object.create(p), zero = n => new Float32Array(n), PX = opts.px || 3; own.state = { th: zero(p.segs.length), om: zero(p.segs.length), lth: zero(p.leaves.length), lom: zero(p.leaves.length), prevAbs: null }; own.leafPos = null; own.stemMem = null;
    const W = canvas.width = Math.round(CW * PX), H = canvas.height = Math.round((opts.rows || 160) * PX), C = { canvas, p: own, PX, W, H, SOIL: Math.round(GROUND * PX), t: opts.t ?? 1, leaves: true, nodes: false, loose: 1, x: canvas.getContext('2d') };
    const made = new Map(), list = [...q.leaves].sort((a, b) => a.front - b.front).map(l => ({ ...l }));      // leaves almost alike share one map
    for (const l of list) {
      const n = Math.max(4, Math.exp(Math.round(Math.log(l.L * PX) * 16) / 16)), d = Math.round(l.a / 0.6), few = list.length < 40, k = few ? l.i : [n | 0, d, Math.round(l.p * 5), l.i % 4].join(), size = few ? l.L * PX : n;
      if (!made.has(k)) made.set(k, LeafShade.bake(LS.build(l.v.g, size, l.i + 1), l.a)); l.map = made.get(k); l.mv = LeafMove.make(l.v.g, l.map, l.a, size); settle(C, l);
    }
    const coats = LR.coats(list.map(l => ({ x: (l.x + Math.cos(l.a) * l.L / 2) * PX, y: (l.y + Math.sin(l.a) * l.L / 2) * PX, L: l.L * PX, back: !l.front, fleshy: p.lg.flesh, tone: l.map.tone })), 0.6, 7);
    list.forEach((l, i) => { l.tone = l.v.tone * (p.lg.flesh ? 0.3 : 0.7); l.coat = clampTo(coats[i] * (p.lg.w.tone ? 0.7 : 1) + l.tone, 0.65); });      // tone: the leaf's own part of its coat; the rest only keeps it apart from its neighbours
    C.list = list; C.ps = pose(own, C.t, false); return C;
  }
  // a leaf hangs by its own weight, but not into the soil or through the walls of the case
  function settle(C, l) {
    const { PX, W, SOIL } = C, m = l.mv, S = l.map.stalk, B = l.map.reach - S, wide = l.map.H * 0.25;
    const out = k => {      // how far it reaches out below, left and right when it hangs k of the way
      let x = l.x * PX, y = l.y * PX, a = l.a; const o = [y - SOIL, -x, x - W]; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = stalk ? S / 4 : B / 8; a += (stalk ? (S > 2 ? m.restS : 0) / 4 : (m.restB + (S > 2 ? 0 : m.restS)) / 8) * k; x += Math.cos(a) * d; y += Math.sin(a) * d; const h = stalk ? 0 : Math.abs(Math.cos(a)) * wide, v = stalk ? 0 : Math.abs(Math.sin(a)) * wide; o[0] = Math.max(o[0], y + h - SOIL); o[1] = Math.max(o[1], v - x); o[2] = Math.max(o[2], x + v - W); } return o; };
    const base = out(0); let k = 1; while (k > 0.05 && out(k).some((q, i) => q > Math.max(0, base[i]) + 1)) k -= 0.1; if (k < 0.05) k = 0; m.restB *= k; m.restS *= k;
  }

  // where the stem holds the leaf now, and how far it has grown
  function place(C, l) { const [x, y] = LP.spot(C.p, C.ps, l); l.X = x * C.PX; l.Y = y * C.PX; l.A = C.ps.abs[l.seg] + l.rel; l.k = C.ps.g[l.seg] > 0 ? smooth((C.t - l.birth) / l.dur) : 0; }
  function paint(C) { const { im, px } = image(C.W, C.H); compose(C, px); C.x.putImageData(im, 0, 0); C.map = null; }
  // the soil under this plant, worked out once per canvas
  function soil(C) {
    if (typeof Ground === 'undefined') return null; const { p } = C, key = C.dim ?? Ground.dim; if (C.ground && C.groundKey === key && C.groundOf === p.roots) return C.ground;
    C.groundKey = key; C.groundOf = p.roots; return C.ground = Ground.make(C.W, C.H, C.PX, { ground: GROUND, surface: Ground.shape(p), dim: key });
  }
  // ids: a list to fill instead of drawing in colours: every leaf and flower is drawn in its own number (its place in the list, from 1)
  function compose(C, px, ids) {
    if (C.weigh && C.weigh()) C.ps = pose(C.p, C.t, true);      // a page with fruit: the stems bend as it grows
    const { p, list, ps, PX, W, H, SOIL, t } = C, D = LR.ink(p.lg.c.dark), L = LR.ink(p.lg.c.light), Z = PX / 3; px.fill(WHITE); const g = soil(C); if (g) Ground.lay(px, g); else px.fill(BLACK, SOIL * W);
    const disc = (x, y, r, c) => { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r && i >= 0 && j >= 0 && i < W && j < H) px[j * W + i] = c; };
    const line = (x0, y0, x1, y1, r, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) disc(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, r, c); };
    if (!p.roots) { const first = (smooth(t / 0.12) * 14 + smooth((t - 0.1) / 0.8) * 19) * Z;      // placeholder roots
    (p.rootsAt.length ? p.rootsAt : [{ x: p.cx, birth: 0 }]).forEach((r, i) => { const k = i ? smooth((t - r.birth) / 0.12) * 18 * Z : first; if (k > 0.5) for (const a of i ? [-0.5, 0.05, 0.55] : [0.03]) line(r.x * PX, SOIL + 2, r.x * PX + Math.sin(a) * k, SOIL + Math.cos(a) * k, i ? 0.8 : 1.3, WHITE); }); }
    const leaves = front => { if (C.leaves) for (const l of list) if (l.front === front) { place(C, l); if (l.k <= 0) continue; const m = LeafMove.pose(l.mv, POSE), id = ids && ids.push({ kind: 'leaf', l, c: p.lg.c }); LR.drawBent(px, W, H, l.map, l.X, l.Y, l.A + m.turn, m, id || D, id || L, true, Math.max(0.1, l.k), clampTo(l.coat + m.tint, 0.75)); } };
    // a page that draws real flowers gets two layers: 'back' over the stems but under the front leaves, 'front' over everything
    leaves(false); if (g) Ground.mark(px, g); SR.draw(px, W, H, p, ps, p.look, t, PX, SOIL); if (p.roots) RootPlan.paint(px, C); if (g) Ground.cover(px, g); if (C.bloom) C.bloom(px, W, H, C, 'back', ids); leaves(true);
    if (C.bloom) C.bloom(px, W, H, C, 'front', ids);
    else for (const b of p.buds) { const k = smooth((t - b.birth) / 0.05) * Z; if (k <= 0 || b.grey) continue; const X = ps.ex[b.seg] * PX, Y = ps.ey[b.seg] * PX; disc(X, Y, 6.5 * k, LR.ink(p.look[p.P.kind].c.dark)); disc(X, Y, 5.3 * k, WHITE); }      // placeholder flowers
    if (C.nodes) for (let i = 0; i < p.segs.length; i++) if (ps.g[i] > 0 && !p.segs[i].stub) disc(ps.ex[i] * PX, ps.ey[i] * PX, 1.6, RED);
  }
  // The leaf or flower seen at (x, y), in canvas pixels, or the nearest one within r: { id, item } or null. It goes through the real drawing, so what covers
  // what is always right. C.map is kept until the next paint. Real colours are opaque, so they are never below 2^24, and a number always is.
  function pick(C, x, y, r = 4) {
    if (!C.map) { const px = new Uint32Array(C.W * C.H), ids = []; compose(C, px, ids); C.map = { px, ids }; }
    const { px, ids } = C.map; let best = r * r + 1, id = 0; x = Math.floor(x); y = Math.floor(y);
    for (let j = Math.max(0, y - r); j <= Math.min(C.H - 1, y + r); j++) for (let i = Math.max(0, x - r); i <= Math.min(C.W - 1, x + r); i++) { const v = px[j * C.W + i], d = (i - x) ** 2 + (j - y) ** 2; if (v && v < 0x1000000 && d < best) { best = d; id = v; } }
    return id ? { id, item: ids[id - 1] } : null;
  }

  // ---- touch: only plants that move are worked out and redrawn
  const awake = new Set(), brush = { C: null, path: [] }, api = { ms: 0, onframe: null }; let last = 0;
  function feel(C) {
    const { canvas, W, H } = C, at = e => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    canvas.onpointermove = e => { const q = at(e); if (brush.C !== C) { brush.C = C; brush.path = [q]; } else brush.path.push(q); awake.add(C); };
    canvas.onpointerleave = () => { if (brush.C === C) { brush.C = null; brush.path = []; } };
  }
  function unfeel(C) { C.canvas.onpointermove = C.canvas.onpointerleave = null; if (brush.C === C) { brush.C = null; brush.path = []; } }
  const wake = C => { awake.add(C); };
  function moveOn(C, dt) {
    const { p, list, PX } = C, path = brush.C === C ? brush.path : [], from = path[0], to = path[path.length - 1]; let busy = false; p.loose = C.loose;
    if (path.length > 1) {      // leaves feel the whole way the cursor went, in short steps
      const vx = (to[0] - from[0]) / dt, vy = (to[1] - from[1]) / dt; let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      const all = Math.max(1, Math.min(24, Math.ceil(len / 9))); if (C.leaves) for (const l of list) place(C, l);
      // a page that draws real flowers can feel the brush too: C.onBrush(x, y, vx, vy, dt), in the same short steps
      if (C.leaves || C.onBrush || p.roots) for (let i = 1; i < path.length; i++) { const [x0, y0] = path[i - 1], [x1, y1] = path[i], n = Math.max(1, Math.round(all * Math.hypot(x1 - x0, y1 - y0) / Math.max(1, len))); for (let z = 1; z <= n; z++) { const x = x0 + (x1 - x0) * z / n, y = y0 + (y1 - y0) * z / n; if (C.leaves) for (const l of list) if (l.k > 0.4) LeafMove.touch(l.mv, l.X, l.Y, l.A, x, y, vx, vy, dt / all); if (C.onBrush) C.onBrush(x, y, vx, vy, dt / all); if (p.roots) RootPlan.touch(C, x, y, vx, dt / all); } }
      mouse.over = true; mouse.x = to[0] / PX; mouse.y = to[1] / PX; mouse.vx = (to[0] - from[0]) / PX; mouse.vy = (to[1] - from[1]) / PX; brush.path = [to]; busy = true;
    }
    const old = C.ps.abs; if (step(p, C.ps, C.t, dt * 60)) busy = true; mouse.over = false; mouse.vx = mouse.vy = 0; if (C.weigh) C.weigh(); C.ps = pose(p, C.t, true);
    for (const l of list) { LeafMove.drag(l.mv, C.ps.abs[l.seg] - old[l.seg]); if (LeafMove.step(l.mv, dt)) busy = true; }
    if (C.onStep && C.onStep(dt, old, C.ps)) busy = true;      // the page's flowers: lag behind their stems, settle; true while any still moves
    if (p.roots && RootPlan.step(C, dt)) busy = true;
    paint(C); return busy;
  }
  function frame(T) {
    requestAnimationFrame(frame); const dt = Math.min(0.033, Math.max(0.004, (T - last) / 1000)); last = T; if (api.onframe) api.onframe(dt); if (!awake.size) return; const t0 = performance.now();
    for (const C of [...awake]) if (!C.canvas.isConnected || !moveOn(C, dt)) awake.delete(C);
    api.ms = api.ms * 0.9 + (performance.now() - t0) * 0.1;
  }
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(frame);
  return Object.assign(api, { make, create, paint, pick, feel, unfeel, wake, moveOn, brush, awake });
})();
