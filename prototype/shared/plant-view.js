// Plant view: a whole plant in the new look, drawn on a canvas, growing, and touchable. The pages share it.
//   make:   skeleton + leaf + stem look, from what the generator rolled (PlantGen.generate)
//   create: everything one canvas needs: leaves prepared at their own size, its own copy of the swing
//   paint:  draws it at its moment of growth (C.t); feel / unfeel: lets the cursor brush it, or not; wake: redraws it on the next frame
//   pick:   which leaf or flower is seen at a place on the canvas
// Roots (RootPlan), soil (Ground) and coats (Coat, for a plant with p.coat) are used if the page loads them.
// At rest nothing is worked out or redrawn, and stems that stand still are not drawn again while the rest moves. Classic script; needs all the leaf and stem files.
'use strict';
const PlantView = (() => {
  const LR = LeafRender, LS = LeafShape, LP = LeafPlan, SR = StemRender, LG = typeof LeafGrow !== 'undefined' ? LeafGrow : null, WHITE = 0xffffffff, BLACK = 0xff000000, RED = 0xff2e3be2, POSE = {}, smooth = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const clampTo = (x, m) => Math.max(-m, Math.min(m, x));

  // opts: { follow: what the leaf's shape follows ('all', 'plant' or ''), numb: the number the look comes from, like: a plant whose leaf and colours it shares, flesh: true/false fixes the leaf's thickness }
  function make(gen, seed, opts = {}) {
    const like = opts.like, numb = opts.numb ?? (like ? like.numb : h32(seed + ':look') % 1e6), lg = like && opts.flesh === undefined ? like.lg : LeafLean.roll(gen, numb, opts.follow ?? 'all', opts.flesh);
    if (!like && gen.odds && gen.odds.lflesh) { const q = LeafLean.of(gen).p; gen.odds = { ...gen.odds, lflesh: [['flat', 'fleshy'], [1 - q, q]] }; }
    gen.P.lflesh = lg.flesh ? 'fleshy' : 'flat';      // the plant's own data says what is drawn
    const p = build(gen.P, seed); p.gen = gen; p.numb = numb; p.lg = lg; p.look = SR.roll(LS.keyed(numb + 7), gen.P.kind, lg.c, lg.s.ground); if (typeof Rhythm !== 'undefined') p.beat = Rhythm.roll(p, opts.rhythm); if (typeof RootPlan !== 'undefined') p.roots = RootPlan.roll(p, opts.roots); return p;
  }

  // The colours a plant is drawn with. The leaves and each kind of stem are softened apart: they can share a pair and use it the other way round.
  // Only here, for drawing: rules about colours, and the flowers and roots that follow them, count from the pair as it was rolled. Fleshy leaves are mostly light on both grounds.
  function soften(p) {
    const { lg, look } = p; if (lg && (lg.s.ground === 'light' || lg.flesh)) p.lg = { ...lg, c: LeafColor.soften(lg.c) }; if (!look) return;
    p.look = { ...look }; for (const k of ['woody', 'herbaceous', 'fleshy']) if (look[k] && look[k].ground === 'light') p.look[k] = { ...look[k], c: LeafColor.soften(look[k].c) };
  }

  const images = new Map(), image = (w, h) => { const k = w + 'x' + h; if (!images.has(k)) { const im = new ImageData(w, h); images.set(k, { im, px: new Uint32Array(im.data.buffer) }); } return images.get(k); };
  // q: the leaf plan (LeafPlan.plan). opts: { px: screen pixels in a plant pixel, rows: height in plant pixels, t: growth 0..1, care: a diary (Care), life: its strength (Life), tol: other tolerances than its own, far: (i, early) => is this leaf out of sight? Then it is only prepared roughly, for a picture of one place on a large plant }
  function create(canvas, p, q, opts = {}) {
    const own = Object.create(p), zero = n => new Float32Array(n), PX = opts.px || 3; soften(own); own.state = { th: zero(p.segs.length), om: zero(p.segs.length), lth: zero(p.leaves.length), lom: zero(p.leaves.length), prevAbs: null }; own.leafPos = null; own.stemMem = null; if (opts.care) { own.segs0 = p.segs; own.segs = p.segs.map(s => ({ ...s })); own.care = Care.bind(own, q, p, opts.care, opts.tol || p.gen?.tol); if (opts.life) Life.bind(own, q, opts.life); }
    const W = canvas.width = Math.round(CW * PX), H = canvas.height = Math.round((opts.rows || 160) * PX), C = { canvas, p: own, PX, W, H, SOIL: Math.round(GROUND * PX), base: p, t: opts.t ?? 1, leaves: true, nodes: false, loose: 1, x: canvas.getContext('2d') };
    const made = new Map(), list = [...q.leaves].sort((a, b) => a.front - b.front).map(l => ({ ...l }));      // leaves almost alike share one map
    for (const l of list) {
      const n = Math.max(4, Math.exp(Math.round(Math.log(l.L * PX) * 16) / 16)), d = Math.round(l.a / 0.6), few = list.length < 40, k = few ? l.i : [n | 0, d, Math.round(l.p * 5), l.i % 4].join(), off = !!opts.far && opts.far(list.indexOf(l), false), size = off ? l.L * 3 : few ? l.L * PX : n, k2 = off ? k + ' far' : k;
      if (!made.has(k2)) made.set(k2, bake(l, size)); l.map = made.get(k2); l.mv = LeafMove.make(l.v.g, l.map, l.a, size); settle(C, l);
    }
    const coats = LR.coats(list.map(l => ({ x: (l.x + Math.cos(l.a) * l.L / 2) * PX, y: (l.y + Math.sin(l.a) * l.L / 2) * PX, L: l.L * PX, back: !l.front, fleshy: p.lg.flesh, tone: l.map.tone })), 0.6, 7);
    list.forEach((l, i) => { l.tone = l.v.tone * (p.lg.flesh ? 0.3 : 0.7); l.coat = clampTo(coats[i] * (p.lg.w.tone ? 0.7 : 1) + l.tone, 0.65); });      // tone: the leaf's own part of its coat; the rest only keeps it apart from its neighbours
    // how its leaves unfold, and the first small leaves it loses again
    C.way = LG ? p.unfold || LG.roll(LS.keyed(p.numb + 13), p.lg, ['rosette', 'tuft', 'bulb', 'leaf rosette'].includes(p.P.form), opts.unfold) : null; C.early = LG && !(p.beat && p.beat.bare) ? [...LG.early(p, q, rndOf(p.seed + ':early')), ...LG.seedLeaves(p, q, C.way, rndOf(p.seed + ':seedleaf'))] : [];
    for (const [i, l] of C.early.entries()) { const size = l.L * (opts.far && opts.far(i, true) ? 3 : PX); l.map = bake(l, size); l.mv = LeafMove.make(l.v.g, l.map, l.a, size); settle(C, l); l.tone = 0; l.coat = l.front ? -0.15 : 0.15; }
    C.all = C.early.length ? [...C.early, ...list] : list; for (const l of C.all) { l.lean = Math.atan2(Math.sin(l.rel), Math.cos(l.rel)); l.lift = lift(C, l); if (LG) l.way = LG.fit(C.way, l.v.g); l.low = Math.max(C.SOIL + PX, l.y * PX + Math.sin(l.a) * l.map.reach); }      // lean: the short way round; low: how deep its tip may hang
    const ys = list.map(l => l.y), top = Math.min(...ys), foot = Math.max(...ys); for (const l of list) l.down = foot > top ? (l.y - top) / (foot - top) : 0;
    C.fallen = []; if (own.life) ages(C); if (own.coat && typeof Coat !== 'undefined') Coat.put(C);
    C.list = list; C.ps = pose(own, C.t, false); C.hang = hangs(C); return C;
  }
  // how much its leaves hang right now, from the care it gets at this moment. With signs, hanging only means thirst or weakness, and Signs does the thirst
  const hangs = C => { const now = !C.signs && C.p.care && Care.sync(C.p.care) ? Care.look(C.p.care, 'now', C.t) : 0, L = C.p.life; return L ? 1 - (1 - now) * (1 - 0.9 * smooth((1 - L.life.s) / 0.6)) : now; };
  // How weak the plant is when each leaf goes: the oldest first. A few never fall and stay on the dead plant, more where the leaves are all there is.
  function ages(C) { const L = C.p.life, all = [...C.all].sort((a, b) => a.birth - b.birth); all.forEach((l, i) => { const k = l.gone ? 0 : i / Math.max(1, all.length - 1); l.stays = !l.gone && L.hash('stay' + l.i) < (L.basal ? 0.55 : 0.12); l.goes = clampTo(0.58 - 0.42 * k + 0.12 * (L.hash('leaf' + l.i) - 0.5), 0.6); l.lost = !l.stays && L.life.s < l.goes; }); }
  // what weakness does to a leaf: it dries, then falls; when the plant recovers it grows again
  function wither(C, l) {
    const L = C.p.life, s = L.life.s, stem = Life.dryAt(C.p, l.seg, l.t ?? 0.5); l.dry = l.stays ? Math.max(stem, smooth((0.34 - s) / 0.3)) : Math.max(stem, smooth((l.goes + 0.14 - s) / 0.14)); if (l.stays) return;
    if (!l.lost && (s < l.goes || stem > 0.9)) { l.lost = true; if (C.live && l.k > 0.06 && C.leaves) C.fallen.push({ map: l.map, coat: l.coat, x: l.X, y: l.Y, a: l.A, k: l.k, dry: 1, t: 0, side: l.i % 2 ? 1 : -1, r: l.map.reach * l.k }); }
    if (l.lost) { const k = stem > 0.1 ? 0 : smooth((s - l.goes - 0.05) / 0.12); l.k *= k; l.dry = 0; if (k >= 1) l.lost = false; }
  }
  const wilt = C => { if (C.p.life) for (const l of C.all) wither(C, l); };      // which leaves it has lost by now, without drawing it (Replay)
  // Fallen leaves and fruit: they sail down, lie on the soil for a while and crumble away
  const LIE = 6, CRUMBLE = 2;
  function falling(C, dt) {
    for (const f of C.fallen) { f.t += dt; if (f.down === undefined) { const g = f.fruit ? 900 : 260, top = f.fruit ? 600 : 75; f.v = Math.min(top, (f.v || 0) + g * dt * C.PX / 3); f.y += f.v * dt; if (!f.fruit) { f.x += Math.cos(f.t * 5 + f.side) * 26 * dt * f.side; f.a += Math.sin(f.t * 4) * 1.6 * dt; } if (f.y >= C.SOIL - (f.low || 1)) { f.y = C.SOIL - (f.low || 1); f.down = f.t; f.to = f.fruit ? f.a : Math.cos(f.a) >= 0 ? 0 : Math.PI; } } else f.a += Math.atan2(Math.sin(f.to - f.a), Math.cos(f.to - f.a)) * Math.min(1, dt * 7); }
    C.fallen = C.fallen.filter(f => f.down === undefined || f.t - f.down < LIE + CRUMBLE); return C.fallen.length > 0;
  }
  const FLAT = { turn: 0, stalk: 0, blade: 0, narrow: 1, tint: 0 };
  function litter(C, px, W, H, D, L) { for (const f of C.fallen) { const k = f.down === undefined ? 1 : 1 - smooth((f.t - f.down - LIE) / CRUMBLE); if (k <= 0.03) continue; if (f.fruit) f.fruit(px, W, H, f.x, f.y, f.a, k); else { FLAT.narrow = 0.6; LR.drawBent(px, W, H, f.map, Math.max(2, Math.min(W - 2, f.x)), f.y, f.a, FLAT, Life.dry(D, 1, true), Life.dry(L, 1, false), true, Math.max(0.04, f.k * k), clampTo(f.coat, 0.75)); } } }
  const bake = (l, size) => { const geo = LS.build(l.v.g, size, l.i + 1), m = LeafShade.bake(geo, l.a); if (geo.g.str === 'single' && geo.g.b.kind === 'radial' && geo.blades.length) m.pivot = geo.blades[0].x; m.src = { g: l.v.g, size, leaf: l.i + 1 }; return m; };
  // A young leaf stands along its stem and leans out as it grows. How far it may lean in: less on a fat body, not at all where that would put it into the soil or a wall.
  function lift(C, l) {
    if (l.f !== undefined) return 0.25; const r = l.map.reach / C.PX, low = GROUND - 3, wall = Walls.of(C.p); let k = 0; if (l.y + Math.sin(l.a) * r > low) return 0;      // it lies on the soil anyway
    for (; k < 0.75; k += 0.05) { const a = l.a - l.lean * (k + 0.05), x = l.x + Math.cos(a) * r, y = l.y + Math.sin(a) * r, more = l.y + Math.sin(a - Math.sign(l.lean) * 0.5) * r; if (Math.max(y, more) > low || x < wall + 1 || x > CW - wall - 1 || y < 1) break; } return k;      // the whole way it swings has to be free, and a bit more: its stem may still be moving
  }
  // a leaf hangs by its own weight, but not into the soil or through the walls of the case
  function settle(C, l) {
    const { PX, W, SOIL } = C, m = l.mv, S = l.map.stalk, B = l.map.reach - S, wide = l.map.H * 0.25, wall = Walls.of(C.p) * PX;
    const out = k => {      // how far it reaches out below, left and right when it hangs k of the way
      let x = l.x * PX, y = l.y * PX, a = l.a; const o = [y - SOIL, wall - x, x - W + wall]; for (let i = 0; i < 12; i++) { const stalk = i < 4, d = stalk ? S / 4 : B / 8; a += (stalk ? (S > 2 ? m.restS : 0) / 4 : (m.restB + (S > 2 ? 0 : m.restS)) / 8) * k; x += Math.cos(a) * d; y += Math.sin(a) * d; const h = stalk ? 0 : Math.abs(Math.cos(a)) * wide, v = stalk ? 0 : Math.abs(Math.sin(a)) * wide; o[0] = Math.max(o[0], y + h - SOIL); o[1] = Math.max(o[1], wall + v - x); o[2] = Math.max(o[2], x + v - W + wall); } return o; };
    const base = out(0); let k = 1; while (k > 0.05 && out(k).some((q, i) => q > Math.max(0, base[i]) + 1)) k -= 0.1; if (k < 0.05) k = 0; m.restB *= k; m.restS *= k;
    if (C.p.care) { const b = m.restB; for (const q of [1, 0.7, 0.4, 0]) { l.slack = q; m.restB = b + q * 1.1 * Math.cos(l.a); if (!out(1).some((z, i) => z > Math.max(0, base[i]) + 1)) break; } m.restB = b; }      // slack: how much further it could hang when it is limp
  }

  // where the stem holds the leaf now, and how far it has grown
  // what care did to this leaf; the first small leaves keep the stem's time
  function marks(C, l, K, T) {
    const M = l.care && l.care.v === K.v ? l.care : (l.care = { v: K.v, falls: l.gone || l.only ? 9 : Care.falls(K, Care.when(K, 'leaf', Math.min(1, l.birth + l.dur)), K.hash('leaf' + l.i)), t: -1 }); if (M.t === T) return M; M.t = T;
    const D = l.dur * 0.8, clock = l.gone ? 'stem' : 'leaf', of = name => Care.mean(K, name, clock, l.birth, D, T); M.size = l.way === 'slide' ? Care.look(K, 'leaf', Care.when(K, clock, l.birth)) : of('leaf'); M.pale = of('pale') * 0.75; M.limp = of('limp'); M.narrow = of('narrow'); return M;
  }
  function place(C, l) { const [x, y] = LP.spot(C.p, C.ps, l); l.X = x * C.PX; l.Y = y * C.PX; l.A = C.ps.abs[l.seg] + l.rel;
    const B = C.p.beat, T = !B ? C.t : Rhythm.at(C.p, l.gone ? 'stem' : 'leaf', C.t); let x0 = C.ps.g[l.grows ? l.foot : l.seg] > 0 ? (T - l.birth) / l.dur : 0; if (B && B.opens && !l.gone) x0 = Rhythm.open(C.p, l.down, x0, C.t); if (!LG) { l.k = smooth(x0); if (C.p.life) wither(C, l); return; } if (x0 <= 0) { l.k = 0; return; }
    const S = LG.stage(x0, l.way), out = l.gone ? smooth((T - l.gone) / l.end) : 0; l.st = S; const K = C.p.care && C.p.care.on ? C.p.care : null, M = K ? marks(C, l, K, T) : null, dry = M ? Math.max(out, smooth((C.t - M.falls) / 0.1)) : out; l.out = dry; l.k = dry >= 1 ? 0 : S.size * (1 - 0.75 * dry * dry) * (M ? M.size : 1) * (l.grows ? 0.3 + 0.7 * smooth((T - l.birth) / Math.max(0.15, 0.85 - l.birth)) : 1); l.A -= l.lean * l.lift * (1 - S.settle); if (B && B.breath) l.A -= l.lean * Math.min(0.12, l.lift * 0.3) * Rhythm.breath(C.p, C.t); if (C.p.life) wither(C, l);
    // while the stem under it still moves, its tip stays above the soil
    const r = l.map.reach * l.k; if ((C.t < 1 || K) && l.Y < l.low && l.Y + Math.sin(l.A) * r > l.low) { const a = Math.asin((l.low - l.Y) / r), to = Math.cos(l.A) >= 0 ? a : Math.PI - a; l.A += Math.atan2(Math.sin(to - l.A), Math.cos(to - l.A)); }
    if (C.signs) C.signs.turn(l);
  }
  // A leaf that is still opening, or already withering: its own map, folded as far as it is now. Kept until it opens a step further.
  const SHOW = {};
  function youngLeaf(C, l, m) {
    const S = l.st, way = l.way, steps = clampTo(Math.round(l.map.reach * 0.7), 60) + 8, wilt = l.out > 0, k = wilt ? 1 - Math.round(l.out * 0.8 * steps) / steps : Math.round(S.open * steps) / steps; if (k >= 1) { l.fold = null; l.map.polar = l.map.near = null; }
    else if (!l.fold || l.fold.k !== k || l.fold.wilt !== wilt) l.fold = { k, wilt, map: LG.fold(l.map, wilt ? (l.v.g.flesh ? 'swell' : 'book') : way, k, Math.cos(l.a) >= 0 ? -1 : 1, l.fold && l.fold.map.m) };
    // in the bud it is stiff and straight; just open it is limp and hangs more than it will; then it firms up
    const f = S.firm, limp = f * (1 + 0.7 * (1 - f) * (l.lift > 0.5 ? 1 : 0)) + l.out * 0.8, mv = l.mv, ds = mv.restS * (limp - 1), db = mv.restB * (limp - 1) + l.out * 0.9 * Math.cos(l.a); l.now = { map: l.fold && l.fold.map, scale: Math.max(0.04, l.k), stalk: ds, blade: db }; SHOW.turn = m.turn; SHOW.stalk = m.stalk + ds; SHOW.blade = m.blade + db; SHOW.narrow = m.narrow; SHOW.tint = m.tint - 0.38 * S.young + 0.3 * l.out; return SHOW;
  }
  const FINE = { limp: 0, pale: 0, narrow: 1 };
  // the marks of care on a leaf: paler or darker, limp, curled in at its edges
  function cared(C, l, m) {
    const K = C.p.care; const M = K && K.on && l.care || FINE; if (M === FINE && !C.hang && !l.dry) return m; const dry = l.dry || 0, more = ((C.signs ? 0 : 0.5 * M.limp) + 0.75 * Math.max(C.hang, dry * 0.9)) * Math.min(1, l.st ? l.st.open : 1) * (l.slack ?? 0) * Math.cos(l.a); m.blade += more; m.tint += M.pale; m.narrow *= M.narrow * (1 - 0.35 * dry); l.now ??= { map: null, scale: Math.max(0.04, l.k), stalk: 0, blade: 0 }; l.now.blade += more; return m;
  }
  function paint(C) { const { im, px } = image(C.W, C.H); compose(C, px); if (C.clear && C.ground) Ground.open(px, C.ground); C.x.putImageData(im, 0, 0); C.map = null; }      // clear: the air is see-through, for a page with something behind the plant
  // The stems, drawn into px. While the plant moves but its stems don't (only leaves, flowers, fruit or wool), the last picture of the stems is used again: on a wide body they take nearly all the time.
  // Everything a stem's look depends on is in its pose, except what now() lists. Not a picture that moves: the dots of the dither stay fixed to the screen, as everywhere
  const POSE_OF = ['ax', 'ay', 'ex', 'ey', 'abs', 'w', 'g'];
  // C.quick, for a large plant that has to follow the hand at once: the last picture is kept, and only the patches where a stem has moved by about a dot are drawn again.
  // old.ps: the pose that is in the picture. A stem that moved by less keeps its place there, so the patches fit in without a seam
  const ENDS = ['ax', 'ay', 'ex', 'ey'], ALMOST = 0.7, MANY = 0.6;      // MANY: patches as large as this part of the canvas aren't worth it
  function quickStems(C, px, draw, now, old) {
    const { p, ps, PX, W, H, SOIL, t } = C, all = () => { const q = old && old.px || new Uint32Array(W * H); q.fill(0); C.stemPicture = { now, ps, px: q }; draw(q); }, patches = old && old.px && old.now.every((x, i) => x === now[i]) ? patchesOf(C, old) : null;
    if (!patches) all(); else if (patches.length) { for (const b of patches) { for (let y = b.y0; y <= b.y1; y++) old.px.fill(0, y * W + b.x0, y * W + b.x1 + 1); SR.draw(old.px, W, H, p, old.ps, p.look, t, PX, SOIL, b); } }
    const q = C.stemPicture.px; for (let o = 0; o < q.length; o++) if (q[o]) px[o] = q[o];
  }
  // where stems have moved: boxes that don't touch each other. null: all of it has to be drawn. Puts the new places into old.ps
  function patchesOf(C, old) {
    const { p, ps, PX, W, H } = C, mem = p.stemMem, was = old.ps, far = i => ENDS.some(k => Math.abs(was[k][i] - ps[k][i]) * PX > ALMOST) || was.g[i] !== ps.g[i]; if (!mem) return null;
    const moved = new Set(), sets = []; for (const a of mem.order) { const ids = mem.groups.get(a); if (!ids.some(far)) continue; if (p.segs[ids[0]].parent < 0 && p.fins) return null; sets.push(ids); ids.forEach(i => moved.add(i)); }
    for (const i of mem.stubs) if (far(i) || moved.has(p.segs[i].parent)) { sets.push([i]); moved.add(i); } for (const k of p.links || []) if (moved.has(k.a) || moved.has(k.b)) sets.push([k.a, k.b]); if (!sets.length) return [];
    const next = {}; for (const k in was) { const a = was[k], b = ps[k]; next[k] = a && a.length === p.segs.length ? a.slice() : b; if (next[k] !== b) for (const i of moved) next[k][i] = b[i]; } old.ps = next;
    let boxes = []; for (const ids of sets) { const b = SR.boxOf(p, next, ids, PX, SR.boxOf(p, was, ids, PX)); let n = { x0: Math.max(0, Math.floor(b.x0)), y0: Math.max(0, Math.floor(b.y0)), x1: Math.min(W - 1, Math.ceil(b.x1)), y1: Math.min(H - 1, Math.ceil(b.y1)) }; if (n.x0 > n.x1 || n.y0 > n.y1) continue;
      for (let i = 0; i < boxes.length; i++) { const o = boxes[i]; if (o.x1 < n.x0 || o.x0 > n.x1 || o.y1 < n.y0 || o.y0 > n.y1) continue; n = { x0: Math.min(o.x0, n.x0), y0: Math.min(o.y0, n.y0), x1: Math.max(o.x1, n.x1), y1: Math.max(o.y1, n.y1) }; boxes.splice(i, 1); i = -1; } boxes.push(n); }
    return boxes.reduce((sum, b) => sum + (b.x1 - b.x0) * (b.y1 - b.y0), 0) > MANY * W * H ? null : boxes;
  }
  function bareStems(C, px) {
    const { p, ps, PX, W, H, SOIL, t } = C, to = q => SR.draw(q, W, H, p, ps, p.look, t, PX, SOIL); if (!C.moving) return to(px);
    const now = [t, p.look, p.life ? p.life.life.s : 1, p.care ? p.care.d.v : 0], old = C.stemPicture; if (C.quick) return quickStems(C, px, to, now, old); const same = old && old.now.every((x, i) => x === now[i]) && POSE_OF.every(k => { const a = old.ps[k], b = ps[k]; if (a !== b) for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false; return true; });
    if (!same) { C.stemPicture = { now, ps, px: null }; return to(px); }      // they moved: only worth keeping once they stand still for two frames
    if (!old.px) to(old.px = new Uint32Array(W * H)); const q = old.px; for (let o = 0; o < q.length; o++) if (q[o]) px[o] = q[o];
  }
  // the soil under this plant, worked out once per canvas
  function soil(C) {
    if (typeof Ground === 'undefined') return null; const { p } = C, dim = C.dim ?? Ground.dim, wet = C.wet == null ? null : Math.round(C.wet * 40) / 40, key = dim + ':' + wet; if (C.ground && C.groundKey === key && C.groundOf === p.roots) return C.ground;
    if (C.groundOf !== p.roots) C.surface = null; C.groundKey = key; C.groundOf = p.roots; return C.ground = Ground.make(C.W, C.H, C.PX, { ground: GROUND, surface: C.surface ??= Ground.shape(C.base), dim, wet });
  }
  // ids: a list to fill instead of drawing in colours: every leaf and flower is drawn in its own number (its place in the list, from 1)
  function compose(C, px, ids) {
    if (C.weigh && C.weigh()) C.ps = pose(C.p, C.t, true);      // a page with fruit: the stems bend as it grows
    const sg = C.signs; if (sg) sg.begin();      // what is wrong with it right now (Signs), only on pages that ask for it
    const { p, ps, PX, W, H, SOIL, t } = C, s = p.life ? p.life.life.s : 1, D = p.life ? Life.dull(LR.ink(p.lg.c.dark), s) : LR.ink(p.lg.c.dark), L = p.life ? Life.dull(LR.ink(p.lg.c.light), s) : LR.ink(p.lg.c.light), Z = PX / 3; px.fill(WHITE); const g = soil(C); if (g) Ground.lay(px, g); else px.fill(BLACK, SOIL * W);
    const disc = (x, y, r, c) => { for (let j = Math.floor(y - r); j <= y + r; j++) for (let i = Math.floor(x - r); i <= x + r; i++) if ((i - x) ** 2 + (j - y) ** 2 <= r * r && i >= 0 && j >= 0 && i < W && j < H) px[j * W + i] = c; };
    const line = (x0, y0, x1, y1, r, c) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k++) disc(x0 + (x1 - x0) * k / n, y0 + (y1 - y0) * k / n, r, c); };
    if (!p.roots) { const first = (smooth(t / 0.12) * 14 + smooth((t - 0.1) / 0.8) * 19) * Z;      // placeholder roots
    (p.rootsAt.length ? p.rootsAt : [{ x: p.cx, birth: 0 }]).forEach((r, i) => { const k = i ? smooth((t - r.birth) / 0.12) * 18 * Z : first; if (k > 0.5) for (const a of i ? [-0.5, 0.05, 0.55] : [0.03]) line(r.x * PX, SOIL + 2, r.x * PX + Math.sin(a) * k, SOIL + Math.cos(a) * k, i ? 0.8 : 1.3, WHITE); }); }
    const leaves = front => { if (C.leaves) for (const l of C.all) if (l.front === front) { place(C, l); if (l.k <= 0) continue; const m0 = LeafMove.pose(l.mv, POSE), young = LG && (l.st.young > 0 || l.st.open < 1 || l.out > 0), m = cared(C, l, young ? youngLeaf(C, l, m0) : (l.now = undefined, m0)), map0 = young && l.fold ? l.fold.map : l.map, own = sg ? sg.leaf(l, m, map0, D, L) : null, map = own ? own.map : map0, Dk = own ? own.D : D, Lt = own ? own.L : L, id = ids && ids.push({ kind: 'leaf', l, c: p.lg.c }); LR.drawBent(px, W, H, map, l.X, l.Y, l.A + m.turn, m, id || (l.dry > 0 ? Life.dry(Dk, l.dry, true) : Dk), id || (l.dry > 0 ? Life.dry(Lt, l.dry, false) : Lt), true, Math.max(LG ? 0.04 : 0.1, l.k), clampTo(l.coat + m.tint, 0.75)); if (sg && !id) sg.onLeaf(px, l, m, map); } };
    // a page that draws real flowers gets two layers: 'back' over the stems but under the front leaves, 'front' over everything
    leaves(false); if (g) Ground.mark(px, g); const bare = to => bareStems(C, to), trunk = C.coat ? to => { bare(to); Coat.draw(to, C, bare); } : bare; if (sg) sg.stems(px, trunk); else trunk(px); if (p.roots) RootPlan.paint(px, C); if (g) Ground.cover(px, g); if (C.bloom) C.bloom(px, W, H, C, 'back', ids); leaves(true);
    if (C.bloom) C.bloom(px, W, H, C, 'front', ids);
    else for (const b of p.buds) { const k = smooth((t - b.birth) / 0.05) * Z; if (k <= 0 || b.grey) continue; const X = ps.ex[b.seg] * PX, Y = ps.ey[b.seg] * PX; disc(X, Y, 6.5 * k, LR.ink(p.look[p.P.kind].c.dark)); disc(X, Y, 5.3 * k, WHITE); }      // placeholder flowers
    if (sg && !ids) sg.over(px, g);
    if (C.fallen.length && !ids) litter(C, px, W, H, D, L);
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
    const { p, PX } = C, path = brush.C === C ? brush.path : [], from = path[0], to = path[path.length - 1]; let busy = false; p.loose = C.loose * (C.coat ? C.coat.loose : 1);
    if (path.length > 1) {      // leaves feel the whole way the cursor went, in short steps
      const vx = (to[0] - from[0]) / dt, vy = (to[1] - from[1]) / dt; let len = 0; for (let i = 1; i < path.length; i++) len += Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
      const all = Math.max(1, Math.min(24, Math.ceil(len / 9))); if (C.leaves) for (const l of C.all) place(C, l);
      // a page that draws real flowers can feel the brush too: C.onBrush(x, y, vx, vy, dt), in the same short steps      // a young leaf feels it where it is drawn
      if (C.leaves || C.onBrush || C.coat || p.roots) for (let i = 1; i < path.length; i++) { const [x0, y0] = path[i - 1], [x1, y1] = path[i], n = Math.max(1, Math.round(all * Math.hypot(x1 - x0, y1 - y0) / Math.max(1, len))); for (let z = 1; z <= n; z++) { const x = x0 + (x1 - x0) * z / n, y = y0 + (y1 - y0) * z / n; if (C.leaves) for (const l of C.all) if (l.k > (LG ? 0 : 0.4)) LeafMove.touch(l.mv, l.X, l.Y, l.A, x, y, vx, vy, dt / all, 7, l.now); if (C.onBrush) C.onBrush(x, y, vx, vy, dt / all); if (C.coat) Coat.brush(C, x, y, vx, vy, dt / all); if (p.roots) RootPlan.touch(C, x, y, vx, dt / all); } }
      mouse.over = true; mouse.x = to[0] / PX; mouse.y = to[1] / PX; mouse.vx = (to[0] - from[0]) / PX; mouse.vy = (to[1] - from[1]) / PX; brush.path = [to]; busy = true;
    }
    const old = C.ps.abs; if (step(p, C.ps, C.t, dt * 60)) busy = true; mouse.over = false; mouse.vx = mouse.vy = 0; if (C.weigh) C.weigh(); C.ps = pose(p, C.t, true);
    for (const l of C.all) { LeafMove.drag(l.mv, C.ps.abs[l.seg] - old[l.seg]); if (LeafMove.step(l.mv, dt)) busy = true; }
    if (C.onStep && C.onStep(dt, old, C.ps)) busy = true;      // the page's flowers: lag behind their stems, settle; true while any still moves
    if (C.coat && Coat.step(C, dt)) busy = true;
    if (p.roots && RootPlan.step(C, dt)) busy = true;
    if (C.fallen.length && falling(C, dt)) busy = true;
    const goal = hangs(C), gap = goal - C.hang; if (Math.abs(gap) > 0.004) { C.hang += gap * (1 - Math.exp(-dt * 2.5)); busy = true; } else C.hang = goal;      // it wilts and recovers within a second or two
    C.moving = true; paint(C); C.moving = false; return busy;
  }
  function frame(T) {
    requestAnimationFrame(frame); const dt = Math.min(0.033, Math.max(0.004, (T - last) / 1000)); last = T; if (api.onframe) api.onframe(dt); if (!awake.size) return; const t0 = performance.now();
    for (const C of [...awake]) if (!C.canvas.isConnected || !moveOn(C, dt)) awake.delete(C);
    api.ms = api.ms * 0.9 + (performance.now() - t0) * 0.1;
  }
  if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(frame);
  return Object.assign(api, { make, create, paint, pick, feel, unfeel, wake, moveOn, brush, awake, hangs, wilt });
})();
