// Fruit physics. Nothing moves on its own.
//   make, pose, touch, tug, step: a fruit swings on its stalk as one piece, like a weight on a short string
//   bend: how far the stems bend under the fruit they carry, without any touch
// One damped spring per fruit: the angle away from where it hangs (or stands) at rest. Big fruit moves slower and gives less; all of it is still again within two seconds or so.
// Classic script; bend needs stem-engine and leaf-plan.
'use strict';
const FruitMove = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;

  // hold: 'down' or 'up'. r: its size in screen pixels. own: 0..1, a little difference between the fruits of one plant
  function make(hold, r, own = 0.5) {
    const up = hold === 'up', hz = clamp(2.5 * Math.pow(9 / Math.max(3, r), 0.33), 1.6, 3.2) * mix(0.92, 1.08, own) * (up ? 1.35 : 1);
    return { r, up, w: 2 * PI * hz, c: mix(0.25, 0.31, own), give: clamp(Math.pow(9 / Math.max(3, r), 0.4), 0.5, 1.1) * (up ? 0.55 : 0.8), max: up ? 0.4 : 0.85, x: 0, v: 0, awake: false, px: null, vx: 0, vy: 0 };
  }
  // A brush: the cursor at (cx, cy) moving with (vx, vy) pixels a second. (ax, ay): where its stalk starts; (mx, my): its middle; (hw, hh): half its width and height
  function touch(m, ax, ay, mx, my, hw, hh, cx, cy, vx, vy, dt, br = 5) {
    if (Math.hypot(vx, vy) < 1) return false; const ex = (cx - mx) / (hw + br), ey = (cy - my) / (hh + br); if (ex * ex + ey * ey > 1) return false;
    // it can only go around the place it hangs from: the part of the push along that circle counts, measured at its middle, so it never spins from a touch near its stalk
    const lx = mx - ax, ly = my - ay, L = Math.max(Math.hypot(lx, ly), m.r * 0.8), want = clamp((lx * vy - ly * vx) / (L * L), -9, 9);
    m.v += (want - m.v) * (1 - Math.exp(-dt * 45)) * m.give; return (m.awake = true);
  }
  // the place it hangs from is now at (x, y): when that speeds up or stops, the fruit is left behind and swings after it. a: the way the fruit points
  function tug(m, x, y, a, L, dt) {
    if (!m.px) { m.px = [x, y]; return; } const vx = (x - m.px[0]) / dt, vy = (y - m.px[1]) / dt, dx = vx - m.vx, dy = vy - m.vy; m.px = [x, y]; m.vx = vx; m.vy = vy;
    const k = clamp(-(dy * Math.cos(a) - dx * Math.sin(a)) / Math.max(L, m.r) * (m.up ? 0.35 : 0.6), -1.5, 1.5); if (Math.abs(k) > 0.02) { m.v += k; m.awake = true; }
  }
  function step(m, dt) {
    if (!m.awake) return false; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n, M = m.max; let x = m.x, v = m.v;
    for (let i = 0; i < n; i++) { const over = Math.abs(x) > M * 0.5 ? (Math.abs(x) - M * 0.5) * Math.sign(x) * 3 : 0; v += (-m.w * m.w * (x + over) - 2 * m.c * m.w * v) * h; x += v * h; if (Math.abs(x) > M) { x = M * Math.sign(x); v = 0; } }
    if (Math.abs(x) * m.r < 0.15 && Math.abs(v) * m.r < 1.5) { x = v = 0; m.awake = false; } m.x = x; m.v = v; return true;      // under a sixth of a pixel: nobody sees it
  }

  // ---- weight on the stems
  // e: how hard a stem is to bend; all: about the most a whole branch gives; one: the most between two leaves, so nothing kinks. Thin stems give far more than thick ones.
  const STEMS = { woody: { e: 330, all: 0.26, one: 0.09 }, herbaceous: { e: 75, all: 0.75, one: 0.2 }, fleshy: { e: 60, all: 0.28, one: 0.1 } };
  const LIGHT = { winged: 0.35, cage: 0.45, pod: 0.6, coil: 0.55, head: 0.6, beads: 0.7, ring: 0.7 };      // dry or hollow fruit weighs less
  const weight = (f, R) => Math.pow(R / 6, 2.5) * (LIGHT[f.form] || 1);
  // loads: { seg: the stem piece it hangs from, x, y: where the fruit is, W: its weight, down, half: how far it reaches below and to the sides }, in plant pixels at rest.
  // leaves (from PlantView, prepared at PX screen pixels to a plant pixel): they must not be pushed into the soil. Returns for every load the bend it gives each stem piece: [[piece, angle], ...]
  function bend(p, loads, leaves = [], PX = 3) {
    const { segs } = p, n = segs.length, was = p.droop; p.droop = null; const ps0 = pose(p, 1, false), stuck = i => segs[i].pinned || segs[i].anchored;
    const L = loads.map(l => { const way = []; for (let i = l.seg; i >= 0 && !stuck(i); i = segs[i].parent) way.push(i); return { ...l, way, ox: l.x - ps0.ex[l.seg], oy: l.y - ps0.ey[l.seg], s: 1, d: way.map(() => 0) }; });
    const total = () => { const D = new Float32Array(n); for (const l of L) l.way.forEach((i, k) => { D[i] += l.d[k] * l.s; }); return D; };
    const where = (l, ps) => { const a = ps.abs[l.seg] - ps0.abs[l.seg], c = Math.cos(a), s = Math.sin(a); return [ps.ex[l.seg] + l.ox * c - l.oy * s, ps.ey[l.seg] + l.ox * s + l.oy * c]; };
    for (let z = 0; z < 14; z++) {      // a bent branch carries its fruit closer in, so it is worked out again until it balances
      p.droop = total(); const ps = pose(p, 1, false), raw = new Float32Array(n);
      const T = L.map(l => { const [x] = where(l, ps); return l.way.map(i => { const S = STEMS[segs[i].kind] || STEMS.herbaceous, v = l.W * (x - ps.ax[i]) * segs[i].len / (S.e * Math.pow(Math.max(0.6, ps.w[i]), 2.5)); raw[i] += v; return v; }); });
      const soft = raw.map((v, i) => 1 / (1 + Math.abs(v) / (STEMS[segs[i].kind] || STEMS.herbaceous).one)), least = new Float32Array(n).fill(1);
      for (const l of L) { let s = 0; for (const i of l.way) s += Math.abs(raw[i]) * soft[i] / (STEMS[segs[i].kind] || STEMS.herbaceous).all; const q = s > 1e-4 ? Math.tanh(s) / s : 1; for (const i of l.way) least[i] = Math.min(least[i], q); }
      L.forEach((l, j) => l.way.forEach((i, k) => { l.d[k] = mix(l.d[k], T[j][k] * soft[i] * least[i], 0.5); }));
    }
    // not into the soil or through the walls: whatever pushes something there weighs less
    // a leaf's reach: how low, how far left and right, followed along its stalk and blade as it hangs (as PlantView does when it hangs the leaves)
    const reach = (l, ps) => {
      let [x, y] = LeafPlan.spot(p, ps, l), a = ps.abs[l.seg] + l.rel; const m = l.mv, S = l.map.stalk / PX, B = l.map.reach / PX - S, wide = l.map.H * 0.25 / PX, stalky = l.map.stalk > 2, o = [y, x, x];
      for (let i = 0; i < 10; i++) { const st = i < 2, d = st ? S / 2 : B / 8; a += st ? (stalky ? m.restS / 2 : 0) : (m.restB + (stalky ? 0 : m.restS)) / 8; x += Math.cos(a) * d; y += Math.sin(a) * d; const h = st ? 0 : Math.abs(Math.cos(a)) * wide, v = st ? 0 : Math.abs(Math.sin(a)) * wide; o[0] = Math.max(o[0], y + h); o[1] = Math.min(o[1], x - v); o[2] = Math.max(o[2], x + v); } return o;
    }, tips = leaves.map(l => reach(l, ps0));
    const wall = Walls.of(p), out = (x, y, x0, y0) => (y > GROUND - 1 && y > y0 + 0.3) || (x < wall + 1 && x < x0 - 0.3) || (x > CW - wall - 1 && x > x0 + 0.3), blame = (i, hit) => { const up = new Set(); for (; i >= 0; i = segs[i].parent) up.add(i); for (const l of L) if (l.s > 0 && l.way.some(k => up.has(k))) hit.add(l); };
    for (let z = 0; z < 16; z++) {
      p.droop = total(); const ps = pose(p, 1, false), hit = new Set();
      for (let i = 0; i < n; i++) if (out(ps.ex[i], ps.ey[i], ps0.ex[i], ps0.ey[i])) blame(i, hit);
      leaves.forEach((l, j) => { const [y, x0, x1] = reach(l, ps), o = tips[j]; if (out(x0, y, o[1], o[0]) || out(x1, y, o[2], o[0])) blame(l.seg, hit); });
      for (const l of L) { const [x, y] = where(l, ps); if (out(x, y + l.down, l.x, l.y + l.down) || out(x - l.half, 0, l.x - l.half, 0) || out(x + l.half, 0, l.x + l.half, 0)) blame(l.seg, hit); }
      if (!hit.size) break; for (const l of hit) l.s = z > 13 ? 0 : l.s * 0.75;
    }
    p.droop = was; return L.map(l => l.way.map((i, k) => [i, l.d[k] * l.s]));
  }
  return { make, touch, tug, step, weight, bend };
})();
if (typeof module !== 'undefined') module.exports = FruitMove;
