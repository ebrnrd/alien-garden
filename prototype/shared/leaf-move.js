// Leaf physics: how a leaf hangs and how it reacts to a touch. Nothing moves on its own.
// Everything follows from what the leaf is: thin or thick, long or short, narrow or wide, folded or plain, long stalk or none.
// A leaf has four damped springs: it turns at its base, its stalk bends, its blade bends, and it tilts around its length.
'use strict';
const LeafMove = (() => {
  const LR = typeof LeafRender !== 'undefined' ? LeafRender : require('./leaf-render.js'), mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;
  const PX = 3;       // screen pixels in a plant pixel
  const NATURES = { normal: 'Usual', limp: 'Limp', springy: 'Springy', jelly: 'Jelly', rigid: 'Rigid' };
  const RIBS = { fold: 0.2, pleat: 0.32, roll: 0.24, twist: 0.1, quilt: 0.06, cup: 0.12, ridge: 0.05 };      // a folded sheet is stiffer than a flat one, on real leaves too
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[0][0]; };

  function roll(R, g, opts = {}) {
    const nature = opts.nature || pick(g.flesh ? { normal: 8.6, jelly: 1, rigid: 0.4 } : { normal: 7.8, limp: 1, springy: 0.8, rigid: 0.4 }, R('mna'));
    let thick = g.flesh ? R.in('mth', 0.7, 1) : R('mth') < 0.7 ? R.in('mt2', 0.05, 0.22) : R.in('mt2', 0.22, 0.42);      // paper-thin to leathery, or fleshy
    let stiff = clamp(thick * 0.85 + (g.flesh ? 0.1 : (RIBS[g.s.form] || 0) + (g.b.out === 'needle' ? 0.35 : g.b.out === 'ribbon' ? -0.06 : 0)), 0.03, 1);
    if (nature === 'limp') stiff *= 0.35; else if (nature === 'rigid') stiff = Math.max(stiff, 0.92); else if (nature === 'jelly') stiff = 0.45;
    return { nature, thick, stiff, own: R('mow') };
  }

  // One leaf, L long on screen, pointing toward angle A at rest.
  function make(g, map, A, L = map.L) {
    const m = g.m, l = Math.max(3, L / PX), soft = 1 - m.stiff, fat = g.flesh, big = Math.pow(l / 16, 0.5), side = Math.cos(A), stalk = map.stalk / L, thin = clamp(stalk * (fat ? 1.1 : 1.5) - 0.12);      // thin: how much of the movement a long stalk takes
    let hz = clamp(3.1 / Math.pow(l / 16, 0.6) * mix(0.75, 1.45, m.stiff) * (fat ? 0.85 : 1) * mix(0.9, 1.1, m.own), 0.7, 6.5), damp = fat ? mix(0.34, 0.5, m.own) : mix(0.13, 0.3, m.thick * 2);
    if (m.nature === 'springy') { hz *= 1.25; damp = 0.07; } else if (m.nature === 'jelly') { hz = clamp(hz * 1.5, 1.6, 5.5); damp = 0.075; } else if (m.nature === 'limp') { hz *= 0.72; damp = 0.24; }
    const heavy = m.nature === 'limp' ? 1.7 : 1, blade = clamp(soft * soft * 0.85 * Math.pow(l / 22, 0.8) * heavy, 0, 1.25) * (fat ? 0.12 : 1), hang = thin * clamp((fat ? 0.75 : 0.4) * big, 0, 0.8);
    const s = { map, L, A, stiff: m.stiff,
      restB: blade * side * 0.75, restS: hang * side,      // its own weight bends it toward the ground
      give: clamp((fat ? (m.nature === 'jelly' ? 0.6 : 0.3) : mix(1, 0.5, m.stiff)) / Math.pow(l / 16, 0.25), 0.12, 1.1),      // how far a brush pushes it
      share: [mix(0.55, 1, m.stiff) * (1 - 0.6 * thin) * (m.nature === 'jelly' ? 0.45 : 1), thin * 0.9, fat ? (m.nature === 'jelly' ? 1.5 : 0.05) : soft * 1.25, fat ? 0.08 : soft * 1.1],
      w: [2 * PI * hz, 2 * PI * hz * mix(1, 0.62, thin), 2 * PI * hz * 1.35, 2 * PI * Math.min(8, hz * 1.7)], c: [damp, damp * 0.8, damp * 0.9, damp * 0.8], max: [0.95 - 0.35 * m.stiff, 1.2, 1.5, 1.05],
      x: [0, 0, 0, 0], v: [0, 0, 0, 0], awake: false };
    return map.float ? Floats.springs(s, map, A, L) : s;
  }
  // what the drawing needs: angle at the base, bend of the stalk, bend of the blade, how narrow it looks, and light caught by tilting
  const pose = (s, out = {}) => { if (s.float) return Floats.pose(s, out); out.turn = s.x[0]; out.stalk = s.restS + s.x[1]; out.blade = s.restB + s.x[2]; out.narrow = Math.cos(s.x[3]); out.tint = -s.x[3] * 0.28 * (s.stiff > 0.6 ? 0.4 : 1); return out; };

  // A brush: the cursor at (cx, cy) moving with speed (vx, vy) in pixels a second. (bx, by, a): the base and angle the stem gives the leaf now.
  const P = {}, HIT = { u: 0, v: 0, head: 0 };
  // now: a leaf still growing, as it is drawn: { map (folded), scale, stalk, blade (how much more than at rest it bends) }
  const OPEN = { map: null, scale: 1, stalk: 0, blade: 0 };
  function touch(s, bx, by, a, cx, cy, vx, vy, dt, r = 7, now = OPEN) {
    const speed = Math.hypot(vx, vy); if (speed < 1) return false; const z = now.scale, L = s.L * z, reach = (s.L * 1.5 + s.map.stalk + s.map.back) * z + r; if (Math.abs(cx - bx) > reach || Math.abs(cy - by) > reach) return false;
    pose(s, P); P.stalk += now.stalk; P.blade += now.blade; if (!LR.locate(now.map || s.map, bx, by, a + P.turn, P, cx, cy, r, HIT, z)) return false;
    const c = Math.cos(HIT.head), n = Math.sin(HIT.head), across = c * vy - n * vx, along = c * vx + n * vy, S = s.map.stalk * z, B = s.map.reach * z - S, grip = 1 - Math.exp(-dt * 60), lim = 17;
    const push = (k, want) => { s.v[k] += (clamp(want, -lim, lim) - s.v[k]) * grip * s.give; };
    push(0, across / Math.max(HIT.u, L * 0.35) * s.share[0]);
    if (s.share[1] > 0.02) push(1, across / Math.max(HIT.u, S * 0.8) * 1.6 * s.share[1]);
    if (HIT.u > S) push(2, across / Math.max(HIT.u - S, B * 0.4) * 1.8 * s.share[2]);
    push(3, ((HIT.v < 0 ? -1 : 1) * Math.abs(across) + along * 0.5) / Math.max(18, L * 0.3) * s.share[3]);
    if (s.float) s.warm = 1; return (s.awake = true);      // warm: it can bump its neighbours
  }
  // The stem under the leaf turned by da: the leaf lags behind, then swings after it.
  function drag(s, da) { if (s.float) return Floats.drag(s, da); if (Math.abs(da) < 1e-5) return; const k = clamp(1.05 - s.stiff * 0.75); s.x[0] -= da * k * 0.75; s.x[2] -= da * k * s.share[2] * 0.7; s.x[1] -= da * s.share[1] * 0.7; s.awake = true; }
  function step(s, dt) {
    if (!s.awake) return false; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; let still = true;
    for (let k = 0; k < 4; k++) {
      let x = s.x[k], v = s.v[k]; const w = s.w[k], c = 2 * s.c[k] * w, M = s.max[k];
      for (let i = 0; i < n; i++) { const over = Math.abs(x) > M * 0.6 ? (Math.abs(x) - M * 0.6) * Math.sign(x) * 3 : 0; v += (-w * w * (x + over) - c * v) * h; x += v * h; if (Math.abs(x) > M) { x = M * Math.sign(x); v *= -0.2; } }      // pushes back harder the further it goes
      if (Math.abs(x) > 0.004 || Math.abs(v) > 0.04) still = false; s.x[k] = x; s.v[k] = v;
    }
    if (still) { s.x.fill(0); s.v.fill(0); s.awake = false; } return true;
  }
  const describe = (g, L = g.len * PX) => { const m = g.m, l = L / PX; if (m.nature !== 'normal') return { limp: 'limp', springy: 'springy', jelly: 'jelly-like', rigid: 'rigid' }[m.nature]; return g.flesh ? 'thick and heavy' : m.stiff > 0.5 ? 'stiff' : m.stiff > 0.28 ? 'firm' : l > 26 ? 'thin and floppy' : 'thin and light'; };
  return { NATURES, roll, make, pose, touch, drag, step, describe };
})();
if (typeof module !== 'undefined') module.exports = LeafMove;
