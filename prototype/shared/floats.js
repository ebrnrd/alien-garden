// Floats: leaves that are see-through bladders filled with gas. Only plants whose recipe asks for them: p.floats = { shape, skin }.
// Approved by the user on 2026-12-30, on the page ../floats. A plant has either leaves or floats.
//   SHAPES, SKINS: what they look like, one of each per plant
//   plant(p, shape, skin): the same plant with floats for leaves (a copy). They sit where its leaves sat, in the leaves' two colours and sizes
//   put(p, { shape, skin }): gives them to a finished plant for good (after Shut and Turned);  before(p): the plant as it was, for growing its siblings
//   attach(C): their physics in a picture. FlowerPlan.attach calls it last
//   sample(canvas, shape, skin): one float by itself
// LeafShape, LeafShade, LeafGrow, LeafMove and LeafRender hand a leaf over to this file when it is a float (g.float, map.float).
// A float is a leaf in every way: build and bake make the same kind of map as LeafShape and LeafShade, so growing, touch, wilting, falling and signs of trouble work as on any leaf.
// What is its own: what isn't drawn shows what is behind it (draw); it stands upright wherever its leaf pointed, on a stalk that curves up (frame);
// it pulls thin branches up, by the balance that bends stems under fruit (FruitMove.bend) with a weight below zero; and floats of one layer, in front of the stems
// or behind them, make room for each other (apart) and bump when they are touched (bump).
'use strict';
const Floats = (() => {
  const PI = Math.PI, UP0 = -PI / 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const PULL = 3, WHITE = 0xffffffff, { SS, LEVELS, RIM, SCREENS } = LeafRender;

  // ---- the shapes, all smooth and round. at(u, v): 0 in the middle, 1 on the edge, more outside. u: along it from its foot, v: across, both in radii. long: its length
  const oval = u => Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)), body = (long, half, curve = 0) => ({ long, at: (u, v) => { const t = u / long; if (t <= 0 || t >= 1) return 9; const h = half(t), q = Math.abs(v - curve * Math.sin(PI * t)) / Math.max(1e-3, h), m = Math.abs(2 * t - 1) ** (long > 2.8 ? 3 : 1.5); return q > 1 ? 1 + q : Math.sqrt(q * q + m * m * (1 - q * q)); } });
  const balls = (long, list) => ({ long, at: (u, v) => { let f = 0; for (const [x, y, r] of list) f += (r * r / Math.max(1e-4, (u - x) ** 2 + (v - y) ** 2)) ** 2; return f < 1 ? 9 : Math.pow(f, -0.25); } });      // several that melt into each other
  const SHAPES = {
    round: body(2, oval), egg: body(2.4, u => oval(Math.pow(u, 0.8)) * 0.98), pear: body(2.7, u => oval(u) * mix(0.4, 1.12, ease(u * 1.25))), long: body(3.6, u => Math.pow(Math.max(0, 1 - Math.abs(2 * u - 1) ** 2.8), 0.5) * 0.8),
    flat: body(1.35, u => oval(u) * 1.3), cap: balls(2, [[1.25, -0.55, 0.62], [1.32, 0, 0.62], [1.25, 0.55, 0.62], [0.32, 0, 0.34]]), gourd: body(3.2, u => oval(u) * mix(0.62, 1.05, ease((u - 0.38) * 3)) * (1 - 0.22 * Math.exp(-(((u - 0.42) / 0.1) ** 2)))), beads: balls(3.7, [[0.62, 0, 0.6], [1.8, 0, 0.6], [2.95, 0, 0.6]]),
    bean: balls(3, [[0.6, -0.2, 0.55], [1.5, 0.28, 0.6], [2.4, -0.2, 0.55]]), drop: body(2.9, u => oval(u) * mix(1.12, 0.5, ease(u * 1.1))), twin: balls(2.1, [[1.15, -0.62, 0.72], [1.15, 0.62, 0.72], [0.35, 0, 0.36]]), trio: balls(2.7, [[1, -0.66, 0.64], [1, 0.66, 0.64], [1.85, 0, 0.7], [0.3, 0, 0.32]]),
  };
  // the circles that stand for each shape in a collision: [along, across, radius]
  const ROUND = { round: [[1, 0, 1]], egg: [[1.15, 0, 1]], pear: [[1.75, 0, 0.95], [0.8, 0, 0.6]], long: [[0.8, 0, 0.7], [1.8, 0, 0.8], [2.8, 0, 0.7]], flat: [[0.67, -0.62, 0.66], [0.67, 0.62, 0.66]], cap: [[1.25, -0.55, 0.7], [1.25, 0.55, 0.7], [0.4, 0, 0.4]], gourd: [[2.25, 0, 0.92], [0.85, 0, 0.6]],
    beads: [[0.62, 0, 0.62], [1.8, 0, 0.62], [2.95, 0, 0.62]], bean: [[0.6, -0.2, 0.6], [1.5, 0.28, 0.62], [2.4, -0.2, 0.6]], drop: [[1.05, 0, 0.95], [2.1, 0, 0.6]], twin: [[1.15, -0.62, 0.76], [1.15, 0.62, 0.76]], trio: [[1, -0.66, 0.68], [1, 0.66, 0.68], [1.85, 0, 0.74]] };
  for (const [k, S] of Object.entries(SHAPES)) { S.half = 0; S.round = ROUND[k]; for (let u = 0; u < S.long; u += 0.05) for (let v = 0; v < 2.5; v += 0.05) if (S.at(u, v) <= 1 || S.at(u, -v) <= 1) S.half = Math.max(S.half, v + 0.05); }      // half: how far it really reaches to a side
  const SKINS = ['plain', 'ribs', 'rings', 'specks'];

  // ---- which floats a plant has
  function roll(p, name, skin) {
    const R = LeafShape.keyed(p.numb + 97), names = Object.keys(SHAPES); name ??= names[Math.floor(R('shape') * names.length * 0.9999)];
    return { name, skin: skin ?? SKINS[Math.floor(R('skin') * 3.9999)], many: mix(2.2, 5, R('many')), seed: 1 + Math.floor(R('seed') * 90), size: mix(0.15, 0.23, R('size')), stalk: mix(0.22, 0.6, R('stalk') ** 1.3), out: mix(0.05, 0.3, R('out')) };
  }
  function plant(p, name, skin) {
    const float = roll(p, name, skin), of = g => ({ ...g, str: 'single', b: { ...g.b, kind: 'long', cut: 0, holes: 'none' }, float }), q = Object.create(p); q.lg = of(p.lg); q.plan = { ...p.plan, leaves: thin(p.plan.leaves.map(l => ({ ...l, v: { ...l.v, g: of(l.v.g) } }))) }; return q;
  }
  function put(p, { shape, skin }) { const { lg, plan } = plant(p, shape, skin); p.floats = { shape, skin, lg: p.lg }; p.lg = lg; p.plan = plan; return p; }
  const before = p => p.floats ? Object.create(p, { lg: { value: p.floats.lg } }) : p;
  // Where floats crowd, a few are left out: the ones most covered by others of their layer, until each has enough of itself free. Big floats stay big; small ones hardly count
  const FULL = 1.15, SHRINK = 0.93, LEAST = 0.68;      // how much of a float may be covered (several neighbours add up); how much a crowded one shrinks; the smallest share that stays
  function thin(leaves) {
    const at = leaves.map(l => { const g = build(l.v.g, l.L * 3, l.i + 1), k = 1 / 3, a = l.a, f = frame(g.stalk * k, l.x, l.y, a, rise(g.float, a)), h = g.S.long * g.r * k / 2; return { l, x: f.x + Math.cos(f.a) * h, y: f.y + Math.sin(f.a) * h, r: Math.sqrt(h * g.S.half * g.r * k) }; });
    const cover = (a, b) => { const d = Math.hypot(a.x - b.x, a.y - b.y), both = a.r + b.r; return a === b || a.l.front !== b.l.front || d >= both ? 0 : Math.min(1, (both - d) / (2 * Math.min(a.r, b.r))) * Math.min(1, (b.r / a.r) ** 2); };
    const left = new Set(at), sum = new Map(at.map(a => [a, at.reduce((q, b) => q + cover(a, b), 0)])), big = a => clamp((a.r - 2.5) / 4), least = Math.max(3, Math.ceil(at.length * LEAST)), tight = new Set();
    while (left.size > least) { let worst = null, most = FULL; for (const a of left) { const z = sum.get(a) * big(a); if (z > most) { most = z; worst = a; } } if (!worst) break; left.delete(worst); for (const b of left) { const c = cover(b, worst); if (c) { sum.set(b, sum.get(b) - c); tight.add(b); } } }
    return at.filter(a => left.has(a)).map(a => tight.has(a) ? { ...a.l, L: a.l.L * SHRINK } : a.l);
  }

  // ---- the leaf's map. L: how long the leaf is, on screen. Its stalk, then the bladder
  function build(g, L, i = 0) {
    const F = g.float, S = SHAPES[F.name], own = LeafRender.hash(i, 5, F.seed), r = Math.max(2.2, L * F.size * Math.sqrt(2.4 / Math.max(1.6, S.long)) * mix(0.9, 1.1, own)), stalk = Math.max(3, L * F.stalk);
    return { g, float: F, S, r, stalk, L, back: 1, H: 2 * Math.ceil(S.half * r + 2), w: Math.ceil((stalk + S.long * r + 3) * SS), flip: own < 0.5 ? 1 : -1 };
  }
  // m: where it is dark; film: where its thin skin shows in the light colour. The rest is air
  function bake(geo) {
    const { float: F, S, r, stalk, back, H, w, flip } = geo, h = H * SS, m = new Uint8Array(w * h), film = new Uint8Array(w * h), light = -3 * PI / 4 - UP0, big = r > 9;
    const at = (u, v) => S.at((u - stalk) / r, v / r * flip); let sum = 0, all = 0;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const u = (i + 0.5) / SS - back, v = (j + 0.5) / SS - H / 2, o = j * w + i, k = at(u, v); if (k > 1) continue;
      const near = at(u + 1.3, v) > 1 || at(u - 1.3, v) > 1 || at(u, v + 1.3) > 1 || at(u, v - 1.3) > 1, a = (u - stalk) / r, b = v / r * flip, facing = Math.cos(Math.atan2(b * flip, a - S.long / 2) - light);
      const mark = !big ? 0 : F.skin === 'ribs' ? Math.abs(Math.sin(b / Math.max(0.25, Math.sin(PI * clamp(a / S.long, 0.06, 0.94))) * F.many)) < 0.26 : F.skin === 'rings' ? Math.abs(Math.sin((a + 0.22 * b * b) * F.many * 0.9)) < 0.3 : F.skin === 'specks' ? LeafDeco.noise(a * 4.2 + 9, b * 4.2 + 9, F.seed) > 0.62 : 0;
      const d = clamp((mark ? 0.62 : 0) + (k - 0.62) * 1.15 - facing * 0.12); m[o] = 1 + Math.round(d * LEVELS) + (near ? RIM : 0); film[o] = 1 + Math.round(clamp(0.12 + 0.6 * k * k) * LEVELS); sum += d; all++;
    }
    const map = { m, w, h, back, H, screen: SCREENS.dither, L: geo.L, stalk, reach: w / SS - back - 1, tone: all ? sum / all : 0, float: F, shape: S, flip, r, thick: clamp(r * 0.09, 0.8, 1.6), soil: 1e6 }; map.film = { ...map, m: film }; return map;
  }
  // how far its stalk bends at rest, from the leaf's angle a until the float stands upright, or nearly: it opens a little to its own side
  // near: the bend it had at rest. It always curves up on that side, also when a push turns its foot past straight down; the short way round would flip it over
  const rise = (F, a, near = 0) => clamp(near + wrap(UP0 + F.out * Math.cos(a) - a - near), -2.9, 2.9);
  // Its springs: a stiff ball on a soft stalk. It bobs slowly and always comes back up
  function springs(s, map, A, L) {
    const l = Math.max(3, L / 3), hz = clamp(1.9 / Math.pow(l / 16, 0.4), 0.9, 3); return Object.assign(s, { float: map.float, keep: 1, aside: 0, near: rise(map.float, A), stiff: 0.8, restB: 0, restS: rise(map.float, A), give: clamp(0.8 / Math.pow(l / 16, 0.25), 0.3, 1.1), share: [0.45, 1, 0.04, 0.05], w: [2 * PI * hz * 1.3, 2 * PI * hz, 2 * PI * hz * 2, 2 * PI * hz * 2], c: [0.3, 0.2, 0.4, 0.4], max: [0.6, 1.1, 0.3, 0.3] });
  }
  // the stem may turn under it: its stalk always bends back up. aside: how far it makes room for its neighbours
  const ASIDE = 0.6, stand = s => { if (s.leaf) s.restS = rise(s.float, s.C.ps.abs[s.leaf.seg] + s.leaf.rel, s.near) * s.keep; }, room = s => s.aside * (s.leaf ? Math.min(1, s.leaf.k ?? 1) : 1);
  // Where the bladder is: its foot (x, y) and the way it points (a). The stalk leaves (x, y) at angle a and turns by `turn` in an even curve, however wide the float is
  const FR = { x: 0, y: 0, a: 0 };
  function frame(S, x, y, a, turn, out = FR) { if (Math.abs(turn) < 1e-4) { out.x = x + Math.cos(a) * S; out.y = y + Math.sin(a) * S; } else { const R = S / turn; out.x = x + R * (Math.sin(a + turn) - Math.sin(a)); out.y = y - R * (Math.cos(a + turn) - Math.cos(a)); } out.a = a + turn; return out; }
  // the same for a map and a pose; then where the whole straight map would have to stand
  // However far it droops or is pushed, it stays on the soil: it rolls back up as far as it must, and a fallen one lies on top
  function origin(map, x, y, a, pose, scale) {
    const S = map.stalk * scale, f = frame(S, x, y, a, pose.stalk), half = map.shape.half * map.r * scale, long = map.shape.long * map.r * scale, low = A => f.y + Math.max(half * Math.abs(Math.cos(A)), Math.sin(A) * long, Math.sin(A) * long / 2 + half * 0.9); f.a += pose.blade;
    if (y <= map.soil && low(f.a) > map.soil + 2) { if (!pose.stalk) f.y -= low(f.a) - map.soil; else { const up = a + pose.stalk, to = up + wrap(UP0 - up) - f.a, A = f.a; for (let k = 0.1; k < 1.01 && low(f.a) > map.soil + 2; k += 0.1) f.a = A + to * k; } } f.x -= Math.cos(f.a) * S; f.y -= Math.sin(f.a) * S; return f;
  }

  // ---- drawing: the leaf renderer draws the dark dots and the skin, each by itself; only what is there goes on the picture
  let one = new Uint32Array(0), two = one;
  function draw(px, W, H, map, x, y, a, pose, D, L, edge, scale, coat) {
    if (edge) {      // the stalk; marks on the leaf come without an edge
      const S = map.stalk * scale + map.r * 0.15 * scale, r = Math.max(0.6, map.thick * scale), n = Math.ceil(S); for (let i = 0; i <= n; i++) { const { x: X, y: Y } = frame(S * i / n, x, y, a, pose.stalk * i / n); for (let v = Math.ceil(Y - r); v <= Y + r; v++) for (let u = Math.ceil(X - r); u <= X + r; u++) if (u >= 0 && v >= 0 && u < W && v < H && (u - X) ** 2 + (v - Y) ** 2 <= r * r) px[v * W + u] = D; }
    }
    const f = origin(map, x, y, a, pose, scale); x = f.x; y = f.y; a = f.a; if (D === L) return LeafRender.draw(px, W, H, map, x, y, a, D, L, edge, scale, coat);      // drawn in one number, to be found again (PlantView.pick)
    if (one.length !== W * H) { one = new Uint32Array(W * H); two = new Uint32Array(W * H); }
    const far = (map.reach + map.H / 2 + 4) * scale + 4, x0 = Math.max(0, Math.floor(x - far)), x1 = Math.min(W - 1, Math.ceil(x + far)), y0 = Math.max(0, Math.floor(y - far)), y1 = Math.min(H - 1, Math.ceil(y + far)), { n, t } = SCREENS.dither, thick = Math.round(0.64 * LEVELS) * n * n; if (x1 < x0 || y1 < y0) return;
    for (let Y = y0; Y <= y1; Y++) { one.fill(0, Y * W + x0, Y * W + x1 + 1); two.fill(0, Y * W + x0, Y * W + x1 + 1); }
    LeafRender.draw(one, W, H, map, x, y, a, 2, 1, edge, scale, coat * 0.35); LeafRender.draw(two, W, H, map.film, x, y, a, 2, 1, false, scale, 0);
    // over something else its skin is denser, or a float would get lost among the leaves
    for (let Y = y0; Y <= y1; Y++) for (let X = x0, o = Y * W + x0; X <= x1; X++, o++) if (one[o] === 2) px[o] = D; else if (one[o] && (two[o] === 2 || px[o] !== WHITE && t[thick + (Y % n) * n + X % n])) px[o] = L;
  }

  // ---- the pull. Per leaf-bearing piece of stem the bend its floats give; less where something would leave the case
  function attach(C) {
    const p = C.p, { segs } = p, PX = C.PX, was = p.droop, by = new Map(); if (!C.list.length) return C; p.droop = null; const rest = pose(p, 1, false), wall = Walls.of(p);
    const spot = (l, ps) => { const [x, y] = LeafPlan.spot(p, ps, l), a = ps.abs[l.seg] + l.rel, f = frame(l.map.stalk / PX, x, y, a, rise(l.map.float, a, l.mv.near) * l.mv.keep), R = l.map.shape.long * l.map.r / PX; return [f.x + Math.cos(f.a) * R / 2, f.y + Math.sin(f.a) * R / 2, Math.max(R / 2, l.map.H / 2 / PX)]; };
    for (const l of C.all) { l.map.soil = C.SOIL; l.mv.C = C; l.mv.leaf = l; l.mv.near = rise(l.map.float, rest.abs[l.seg] + l.rel); while (l.mv.keep > 0.1 && (([, y, h]) => y - h < 0)(spot(l, rest))) l.mv.keep -= 0.1; }      // under the lid it bends less
    for (const l of C.list) { const [x, y] = spot(l, rest), W = Math.pow(l.map.r / PX / 6, 2.5), o = by.get(l.seg) || { seg: l.seg, W: 0, x: 0, y: 0, birth: 0, dur: 0 }; by.set(l.seg, o); o.W += W; o.x += x * W; o.y += y * W; o.birth += l.birth * W; o.dur += l.dur * W; }
    const loads = [...by.values()].map(o => ({ seg: o.seg, W: -PULL * o.W, x: o.x / o.W, y: o.y / o.W, birth: o.birth / o.W, dur: o.dur / o.W, down: 0, half: 0 })), shares = FruitMove.bend(p, loads, C.list, PX), s = loads.map(() => 1), sum = k => { const D = new Float32Array(segs.length); shares.forEach((way, j) => { const q = s[j] * k(j); if (q) for (const [i, a] of way) D[i] += a * q; }); return D; };
    const first = C.list.map(l => spot(l, rest));
    for (let z = 0; z < 14; z++) {
      p.droop = sum(() => 1); const ps = pose(p, 1, false), up = new Set(), hit = i => { for (; i >= 0; i = segs[i].parent) up.add(i); };
      segs.forEach((g, i) => { if (!g.stub && ps.ey[i] < 2 && ps.ey[i] < rest.ey[i] - 0.3) hit(i); }); C.list.forEach((l, j) => { const [x, y, h] = spot(l, ps), [X, Y] = first[j]; if (x < wall + h && x < X - 0.3 || x > CW - wall - h && x > X + 0.3 || y < h && y < Y - 0.3) hit(l.seg); });
      if (!up.size) break; shares.forEach((way, j) => { if (way.some(([i]) => up.has(i))) s[j] = z > 11 ? 0 : s[j] * 0.75; });
    }
    p.droop = sum(() => 1); C.still = pose(p, 1, false); p.droop = was; apart(C); const weigh = C.weigh; let fruit = null, key = null;
    const now = () => sum(j => ease((C.t - loads[j].birth) / loads[j].dur) ** 2);
    C.weigh = () => { const more = weigh ? weigh() : false; if (more) fruit = C.load; if (!more && key === C.t) return false; key = C.t; const D = now(); if (fruit) fruit.forEach((a, i) => { D[i] += a; }); p.droop = C.load = D; return true; };
    p.droop = C.load = now(); C.ps = pose(p, C.t, false); return meet(C);
  }

  // ---- collisions. Only floats of the same layer meet
  // where a float is now, from its stem and its springs: the foot of its stalk, its circles, and how a turn at the foot moves it
  function where(C, l, ps, still, o) {
    const [x, y] = LeafPlan.spot(C.p, ps, l), s = l.mv, k = Math.min(1, l.k ?? 1), a = ps.abs[l.seg] + l.rel, n = s.aside * k, f = frame(l.map.stalk * k, x * C.PX, y * C.PX, a + n + (still ? 0 : s.x[0]), rise(s.float, a, s.near) * s.keep - n * ASIDE + (still ? 0 : s.x[1])), c = Math.cos(f.a), q = Math.sin(f.a), r = l.map.r * k, R = l.map.shape.round;
    o.x = x * C.PX; o.y = y * C.PX; for (let i = 0; i < R.length; i++) { const u = R[i][0] * r, v = R[i][1] * r * l.map.flip; o.c[i * 3] = f.x + c * u - q * v; o.c[i * 3 + 1] = f.y + q * u + c * v; o.c[i * 3 + 2] = R[i][2] * r; } return o;
  }
  const blank = l => ({ x: 0, y: 0, c: new Float64Array(l.map.shape.round.length * 3) }), HIT = { d: 0, nx: 0, ny: 0, ax: 0, ay: 0, bx: 0, by: 0 };
  function overlap(a, b) {      // the deepest of their circles: how deep, and which way b is from a
    HIT.d = -1e6; for (let i = 0; i < a.c.length; i += 3) for (let j = 0; j < b.c.length; j += 3) { const x = b.c[j] - a.c[i], y = b.c[j + 1] - a.c[i + 1], z = Math.sqrt(x * x + y * y), d = a.c[i + 2] + b.c[j + 2] - z; if (d > HIT.d) { HIT.d = d; HIT.nx = z > 0.01 ? x / z : 1; HIT.ny = z > 0.01 ? y / z : 0; HIT.ax = a.c[i]; HIT.ay = a.c[i + 1]; HIT.bx = b.c[j]; HIT.by = b.c[j + 1]; } } return HIT.d;
  }
  // the turn at the foot of o that moves its place (x, y) by d along (nx, ny)
  const turnBy = (o, x, y, nx, ny, d) => { const X = x - o.x, Y = y - o.y; return d * (nx * -Y + ny * X) / Math.max(60, X * X + Y * Y); };
  function pairs(C, more) {      // the ones that can ever meet
    const L = C.list, out = [], at = L.map(l => where(C, l, C.still, true, blank(l))); for (let i = 0; i < L.length; i++) for (let j = 0; j < i; j++) if (L[i].front === L[j].front && Math.hypot(at[i].c[0] - at[j].c[0], at[i].c[1] - at[j].c[1]) < (L[i].map.reach + L[j].map.reach) * more) out.push([i, j]); return out;
  }
  // At rest (C.still): each makes room for its neighbours, as far as there is any. Worked out once, for the grown plant
  function apart(C) {
    const L = C.list, wall = Walls.of(C.p) * C.PX; for (const l of L) { l.grown = l.k; l.k = 1; } const P = pairs(C, 1), at = L.map(blank), push = new Float64Array(L.length), free = [];
    const out = o => { let q = 0; for (let i = 0; i < o.c.length; i += 3) q = Math.max(q, wall + o.c[i + 2] - o.c[i], o.c[i] + o.c[i + 2] - C.W + wall, o.c[i + 2] - o.c[i + 1], o.c[i + 1] + o.c[i + 2] - C.SOIL); return q; }, all = () => { L.forEach((l, i) => where(C, l, C.still, true, at[i])); let d = 0; for (const [i, j] of P) d += Math.max(0, overlap(at[i], at[j])); return d; };
    const before = all(); at.forEach((o, i) => { free[i] = Math.max(0, out(o)); });
    if (before > 1) { for (let z = 0; z < 60; z++) { push.fill(0); for (const [i, j] of P) { const d = overlap(at[i], at[j]) + 0.5; if (d <= 0) continue; push[j] += turnBy(at[j], HIT.bx, HIT.by, HIT.nx, HIT.ny, d * 0.25); push[i] -= turnBy(at[i], HIT.ax, HIT.ay, HIT.nx, HIT.ny, d * 0.25); }
      L.forEach((l, i) => { const s = l.mv, a = s.aside; s.aside = clamp(a * 0.985 + clamp(push[i], -0.12, 0.12), -0.75, 0.75); if (out(where(C, l, C.still, true, at[i])) > free[i] + 0.5) { s.aside = a * 0.8; where(C, l, C.still, true, at[i]); } }); }
      if (all() > before) for (const l of L) l.mv.aside = 0; }
    for (const l of L) { l.k = l.grown; delete l.grown; } C.still = null;
  }
  // Touched: they bump their neighbours, softly. warm: 1 for a float under the cursor, less for each one further along, so a push stays near the cursor. Pressed together they lose speed, and
  // however many press on one, it only takes so much. Floats that overlap at rest push once they are closer than that; it all fades after the last touch, so they come back to where they were
  const BOUNCE = 420, FADE = 0.6, PASS = 0.45, MOST = 90, SOFT = 7;
  function meet(C) {
    const { p } = C, step = C.onStep, L = C.list; let key = null, P = [], rest = [], at = null; const push = new Float64Array(L.length), held = new Uint8Array(L.length); for (const l of L) l.mv.warm = 0;
    C.onStep = (dt, old, ps) => {
      let busy = step ? step(dt, old, ps) : false; if (!L.some(l => l.mv.warm)) return busy; at ??= L.map(blank);
      if (key !== C.t) { key = C.t; C.still = pose(p, C.t, false); P = pairs(C, 1.6); L.forEach((l, i) => where(C, l, C.still, true, at[i])); rest = P.map(([i, j]) => Math.max(0, overlap(at[i], at[j]))); }
      L.forEach((l, i) => where(C, l, ps, false, at[i])); push.fill(0); held.fill(0);
      P.forEach(([i, j], n) => {
        const a = L[i], b = L[j], A = a.mv, B = b.mv; if (!(A.warm || B.warm) || !(a.k > 0.3 && b.k > 0.3)) return; const d = overlap(at[i], at[j]) - rest[n] - 0.4; if (d <= 0) return; const f = Math.min(d, 10) * BOUNCE, wa = A.warm, wb = B.warm;
        for (const [k, o, x, y, q] of [[i, at[i], HIT.ax, HIT.ay, -f * wb], [j, at[j], HIT.bx, HIT.by, f * wa]]) { push[k] += turnBy(o, x, y, HIT.nx, HIT.ny, q); held[k] = 1; }
        const pass = PASS * Math.min(1, d / 3); A.warm = Math.max(wa, wb * pass); B.warm = Math.max(wb, wa * pass); });
      const slow = Math.exp(-dt * SOFT), cool = Math.exp(-dt / FADE); L.forEach((l, i) => { const s = l.mv; if (held[i]) { const v = clamp(push[i], -MOST, MOST) * dt; s.v[0] = (s.v[0] + v * 0.5) * slow; s.v[1] = (s.v[1] + v) * slow; s.awake = busy = true; } s.warm = s.warm < 0.06 ? 0 : s.warm * cool; });
      return busy;
    }; return C;
  }
  function sample(canvas, name, skin, dark = '#1d5a4c', light = '#8fdccb') {
    const W = canvas.width, H = canvas.height, x = canvas.getContext('2d'), im = x.createImageData(W, H), px = new Uint32Array(im.data.buffer).fill(WHITE), S = SHAPES[name], r = Math.min(H * 0.8 / S.long, W * 0.3), F = { name, skin, many: 3.4, seed: 7, size: 1, stalk: 0.1 }, geo = { ...build({ float: F }, 10, 1), r, stalk: 4, flip: 1, H: 2 * Math.ceil(S.half * r + 2), w: Math.ceil((7 + S.long * r) * SS) };
    draw(px, W, H, bake(geo, UP0), W / 2, H / 2 + (S.long * r + 4) / 2, UP0, { stalk: 0, blade: 0, narrow: 1 }, LeafRender.ink(dark), LeafRender.ink(light), true, 1, 0); x.putImageData(im, 0, 0);
  }
  // what LeafMove hands over: the pose, with the room it makes; a touch; and the stem turning under it by da, where it stays upright, a moment late
  function pose_(s, out) { stand(s); const n = room(s); out.turn = s.x[0] + n; out.stalk = s.restS + s.x[1] - n * ASIDE; out.blade = s.restB + s.x[2]; out.narrow = Math.cos(s.x[3]); out.tint = -s.x[3] * 0.28 * (s.stiff > 0.6 ? 0.4 : 1); return out; }
  function drag(s, da) { if (Math.abs(da) > 1e-5) { s.x[1] += da * 0.5; s.awake = true; } }
  return { SHAPES, SKINS, plant, put, before, build, bake, springs, pose: pose_, drag, origin, draw, attach, sample };
})();
if (typeof module !== 'undefined') module.exports = Floats;
