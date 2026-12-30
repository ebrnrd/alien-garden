// Shut: plants whose stems are held in for good, which changes their silhouette. Only plants whose recipe asks for it: p.shut = 'together' or 'curled'.
// Approved by the user on 2026-12-30, on the page ../shut.
//   plant(p, kind): the same plant held shut (a copy; the plant itself isn't changed)
//   room, bloom: also for turned plants (turned.js)
//   put(p, kind): shuts a finished plant for good, once its leaves, flowers and fruit have their places
// together: the stems and branches draw in around the middle, like a closed umbrella. curled: they wind in.
// Only the stems change (user, 2026-12-30): the leaves keep their shape and stay open, and ride along on their stem.
'use strict';
const Shut = (() => {
  const PI = Math.PI, UP0 = -PI / 2, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
  const KINDS = { together: 'Closed together', curled: 'Whole plant curled up' };

  const inside = (x, y, m = 0) => x > 2 + m && x < CW - 2 - m && y > 2 + m && y < GROUND - m;
  // ---- together: every stem turns most of the way to upright, and leans a little further in toward its tip.
  // curled: every stem winds up toward the middle of the plant, tighter to its tip, so the whole becomes a ball. A thick trunk stands, and its branches curl; fat bodies can't
  function hold(p, kind) {
    const segs = p.segs.map(s => ({ ...s })), runs = new Map(); segs.forEach((s, i) => { if (s.stub || s.shape || s.pinned || s.anchored) return; if (!runs.has(s.axis)) runs.set(s.axis, []); runs.get(s.axis).push(i); });
    const rest = pose(p, 1, false), flip = p.numb % 2 ? 1 : -1, q = Object.create(p); q.segs = segs; if (p.stilt) return q;
    const need = room(p), all = [...runs.values()].flat(), mean = f => all.reduce((n, i) => n + f(i), 0) / Math.max(1, all.length), cx = mean(i => rest.ex[i]), cy = mean(i => rest.ey[i]), info = new Map();
    for (const [axis, ids] of runs) {
      let len = 0; for (const i of ids) len += segs[i].len; const f = ids[0], w = rest.w[f], a = rest.abs[f], away = Math.cos(a) * (cy - rest.ay[f]) - Math.sin(a) * (cx - rest.ax[f]), side = segs[f].order === 0 && Math.abs(Math.cos(a)) < 0.12 || Math.abs(away) < 1.5 ? flip * (axis % 2 ? 1 : -1) : Math.sign(away);
      const soft = segs[f].kind === 'woody' ? 1 / (1 + Math.max(0, w - 1.5) ** 2 * 0.09) : 1 / (1 + Math.max(0, w - 4) * 0.06); // a thick trunk, or what carries branches, stands and only bows its top, or the whole plant would fall over
      const own = wrap(rest.abs[ids[ids.length - 1]] - a), arms = new Set(segs.filter(z => !z.stub && z.parent >= 0 && z.axis !== axis && segs[z.parent].axis === axis).map(z => z.axis)).size, stand = segs[f].order === 0 && (arms >= 2 || segs[f].kind === 'woody' && w > 5) ? 0.12 : 1; info.set(axis, { len, a, dev: wrap(a - UP0), side: segs[f].order === 0 && Math.abs(own) > 1 ? Math.sign(own) : side, turn: stand * (segs[f].order ? 3.4 : 5.6 + Math.abs(wrap(a - UP0)) * 0.5) * soft * clamp(len / 14), soft: soft * stand }); }
    const bend = () => { const abs = [], at = new Map(); p.segs.forEach((s, i) => { const pa = s.parent < 0 ? UP0 : abs[s.parent], g = info.get(s.axis); let a = pa + s.rel;
      if (kind === 'together') { if (g && !s.stub && !s.shape && !s.pinned && !s.anchored) { const z = at.get(s.axis) || { from: 0 }; at.set(s.axis, z); z.from += s.len; const to = UP0 + g.dev * 0.5 * (1 - 1.25 * z.from / g.len) + wrap(rest.abs[i] - g.a) * 0.35; a = rest.abs[i] + wrap(to - rest.abs[i]) * g.k; } }
      else if (g && !s.stub && !s.shape && !s.pinned && !s.anchored) { const z = at.get(s.axis); if (!z) at.set(s.axis, { a, from: s.len, r: rest.abs[i] }); else { z.from += s.len; a = z.a + wrap(rest.abs[i] - z.r) * (1 - 0.8 * g.k * g.soft) + g.side * g.turn * g.k * Math.pow(z.from / g.len, g.late); } }
      segs[i].rel = a - pa; abs[i] = a; }); };
    // a stem that would end up in the soil or outside the case stays straighter at its foot and winds tighter at its tip, like a fern; if that isn't enough it winds less
    for (const g of info.values()) { g.k = 1; g.late = 1.25; }
    for (let n = 0; n < 30; n++) { bend(); const ps = pose(q, 1, false), hit = new Set(); segs.forEach((s, i) => { if (!s.stub && !inside(ps.ex[i], ps.ey[i], need[i]) && inside(rest.ex[i], rest.ey[i], need[i])) for (let j = i; j >= 0; j = segs[j].parent) hit.add(segs[j].axis); }); let less = false; for (const a of hit) { const g = info.get(a); if (g && kind === 'curled' && g.late < 3.4) { g.late += 0.4; less = true; } else if (g && g.k > 0) { g.k = Math.max(0, g.k - 0.12); less = true; } } if (!less) break; }
    return q;
  }
  // how much room the flowers and fruit on each stem piece need
  function room(p) {
    const out = new Float32Array(p.segs.length), f = p.fplan, u = p.uplan; if (!f || f.none) return out;
    for (const g of f.groups) if (g.seg >= 0) g.mem.forEach((m, j) => { const fr = u && !u.none && u.set.get(g.i + ':' + j); out[g.seg] = Math.max(out[g.seg], f.R * m.k * 1.2, fr ? fr.R * Math.max(1, u.down || 1) * 1.6 : 0); }); return out;
  }
  // its flowers turn with their stems, and away from the soil and the glass
  function bloom(p, q, ps, old) {
    const f = p.fplan; if (!f || f.none) return;
    q.fplan = { ...f, groups: f.groups.map(g0 => { if (g0.seg < 0) return g0; const i = g0.seg, g = { ...g0, a0: g0.a0 + ps.abs[i] - old.abs[i] }; [g.x, g.y] = g.sp === 'armpit' ? LeafPlan.spot(q, ps, g) : [ps.ex[i], ps.ey[i]];
      const u = p.uplan && !p.uplan.none ? p.uplan : null, worst = a => { let w = 0; for (const sag of u ? [0, u.sag || 0] : [0]) for (const m of FlowerPlan.members({ groups: [{ ...g, a0: a }] }, sag)) { const fr = u && u.set.get(g.i + ':' + m.j), R = Math.max(f.R * g.mem[m.j].k, fr ? fr.R * Math.max(1, u.down || 1) : 0); w = Math.max(w, m.y + R - GROUND, Walls.left() + 2 + R - m.x, m.x + R - Walls.right() + 2, 2 + R - m.y); } return w; };
      let best = g.a0, low = worst(g.a0); for (let d = 0.15; d < PI && low > 0; d += 0.15) for (const s of [1, -1]) { const w = worst(g.a0 + s * d); if (w < low - 0.2) { low = w; best = g.a0 + s * d; } } g.a0 = best; return g; }) };
  }
  function plant(p, kind) {
    if (!(kind in KINDS)) return p; const q = hold(p, kind), ps = pose(q, 1, false), old = pose(p, 1, false);
    // a leaf keeps its angle to its stem; only where that would put it into the soil or the glass it turns away
    q.plan = { ...p.plan, leaves: p.plan.leaves.map(l => { const [x, y] = LeafPlan.spot(q, ps, l), d = ps.abs[l.seg] - old.abs[l.seg], a = l.a + d; if (Math.abs(d) + Math.abs(x - l.x) + Math.abs(y - l.y) < 0.01) return l; const [turn, short] = LeafPlan.fitIn(x, y, a, l.L); return { ...l, x, y, a: a + turn, rel: a + turn - ps.abs[l.seg], L: l.L * (short || 0.45) }; }) };
    bloom(p, q, ps, old); return q;
  }
  function put(p, kind) { const { segs, plan, fplan } = plant(p, kind); Object.assign(p, { segs, plan, fplan, shut: kind }); return p; }
  return { KINDS, plant, put, room, bloom };
})();
if (typeof module !== 'undefined') module.exports = Shut;
