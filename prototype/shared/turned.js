// Turned: plants whose leaves all face, and whose branches all point, the same way. Only plants whose recipe asks for it: p.turned = { kind, side, only }.
// Approved by the user on 2026-12-30, on the page ../turned.
//   plant(p, kind, side, only): the same plant, turned (a copy; the plant itself isn't changed). side: 1 right, -1 left. only: turn just the leaves, not the branches
//   put(p, { kind, side, only }): turns a finished plant for good, once its leaves, flowers and fruit have their places (after Shut)
//   sideOf(planet): 1 or -1, the same for every plant of a planet, as they share one wind and one sun. From its climate and main colour, which every plant keeps
// light: every leaf and branch aims at one spot, the upper left corner, where the light of the case comes from (as in Climate and Signs), whatever the side.
//   So the angle follows from where a leaf sits: low ones point steeply up, high ones more to the side.
// side, up, down, light: where the leaves face and the branches point. The trunk and the main stems never change (user, 2026-12-30: the whole plant must not lean).
// A leaf only turns at its foot and a branch only where it starts: their shape, size and pattern stay. Not a movement: the plant grows like this.
'use strict';
const Turned = (() => {
  const PI = Math.PI, UP0 = -PI / 2, mix = (a, b, t) => a + (b - a) * t, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const KINDS = { side: 'To one side', up: 'Up', down: 'Down', light: 'Toward the light' }, BASAL = ['rosette', 'tuft', 'leaf rosette', 'bulb', 'corm', 'tuber', 'rhizome', 'periscope', 'palm-like'];
  const over = (x, y, m = 0) => Math.max(0, Walls.left() + 2 + m - x, x - Walls.right() + 2 + m, 2 + m - y, y - GROUND + 1 + m), flip = (a, side) => side > 0 ? a : PI - a;

  // ---- every branch turns as a whole where it starts, most of the way; what grows on it goes along and then turns the rest of its own way.
  // To the side always goes over the top, never down through the soil. Down goes outwards, so the branches weep instead of folding onto the trunk
  const TO = -0.3, WEEP = 1.1, sun = (x, y) => Math.atan2(-8 - y, WALL - 8 - x);   // sun: which way the light is from here. It is just outside the corner, so leaves close to it still agree
  function branches(p, kind, side) {
    const lit = kind === 'light'; if (lit) side = -1;
    const segs = p.segs.map(s => ({ ...s })), q = Object.create(p); q.segs = segs; if (p.stilt) return q; const rest = pose(p, 1, false), need = Shut.room(p), runs = new Map(), free = s => !s.stub && !s.shape && !s.pinned && !s.anchored && s.order > 0;
    segs.forEach((s, i) => { if (!free(s)) return; const g = runs.get(s.axis); if (g) g.last = i; else runs.set(s.axis, { first: i, last: i, k: 1 }); });
    const aim = at => { for (const g of runs.values()) {
      const x = rest.ex[g.last] - rest.ax[g.first], y = rest.ey[g.last] - rest.ay[g.first], a = Math.atan2(y, x); let d;
      if (kind === 'up') d = wrap(UP0 - a); else if (kind === 'down') { const out = Math.abs(x) > 1 ? x : rest.ex[g.last] - p.cx || 1; d = wrap((out > 0 ? WEEP : PI - WEEP) - a); } else { let r = wrap(flip(a, side)); if (r > PI / 2) r -= 2 * PI; d = ((lit ? wrap(PI - sun(at.ax[g.first], at.ay[g.first])) : TO) - r) * side; }
      g.d = d * 0.75;
    } };
    aim(rest);
    const bend = () => { const abs = []; segs.forEach((s, i) => { const pa = s.parent < 0 ? UP0 : abs[s.parent], g = free(s) && runs.get(s.axis); s.rel = p.segs[i].rel; if (g) s.rel = rest.abs[i] + g.d * g.k - pa; abs[i] = pa + s.rel; }); };
    if (lit) for (let n = 0; n < 3; n++) { bend(); aim(pose(q, 1, false)); }   // a branch that was carried along sees the light from somewhere else
    // a branch that would end up in the soil or the glass turns less, and so do those that carry it
    for (let n = 0; n < 16; n++) { bend(); const ps = pose(q, 1, false), hit = new Set(); segs.forEach((s, i) => { if (!s.stub && [0, need[i]].some(m => over(ps.ex[i], ps.ey[i], m) > over(rest.ex[i], rest.ey[i], m) + 0.3)) for (let j = i; j >= 0; j = segs[j].parent) hit.add(segs[j].axis); }); let less = false; for (const a of hit) { const g = runs.get(a); if (g && g.k > 0) { g.k = Math.max(0, g.k - 0.1); less = true; } } if (!less) break; }
    return q;
  }
  function plant(p, kind, side = 1, only = false) {
    if (!(kind in KINDS)) return p; const q = only ? Object.create(p) : branches(p, kind, side), ps = pose(q, 1, false), old = pose(p, 1, false);
    // every leaf turns nearly all the way; the rest of its own direction keeps them from being ruler-straight. Leaves out of one point fan out more, or they'd hide each other
    const lit = kind === 'light', to = kind === 'up' ? UP0 : kind === 'down' ? PI / 2 : flip(TO + 0.1, side), own = (mix(0.12, 0.26, LeafShape.keyed(p.numb + 83)('own')) + (BASAL.includes(p.P.form) ? 0.14 : 0)) * (lit ? 0.4 : 1);
    q.plan = { ...p.plan, leaves: p.plan.leaves.map(l => { const [x, y] = LeafPlan.spot(q, ps, l), t = lit ? sun(x, y) : to, a = t + wrap(l.a - t) * own, [turn, short] = LeafPlan.fitIn(x, y, a, l.L), A = a + turn, away = short ? A : l.a; return { ...l, x, y, a: away, rel: away - ps.abs[l.seg], L: l.L * (short || 1) }; }) };
    if (!only) Shut.bloom(p, q, ps, old); return q;
  }
  function put(p, t) { const { segs, plan, fplan } = plant(p, t.kind, t.side, t.only); Object.assign(p, { segs, plan, fplan, turned: t }); return p; }
  const sideOf = ({ climate = {}, hue = '' }) => h32('side:' + hue + ':' + Object.keys(climate).sort().map(k => k + climate[k]).join()) % 2 ? 1 : -1;
  return { KINDS, plant, put, sideOf };
})();
if (typeof module !== 'undefined') module.exports = Turned;
