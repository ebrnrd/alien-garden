// Flower physics: how a flower reacts to a touch and to its stem moving. Like the leaves, nothing moves on its own.
// Everything follows from what the flower is: how it is held (up, out to the side, hanging), its size and how heavy its shape is.
// A flower has two damped springs:
//   swing:  it turns where it is attached (its stalk bends). A hanging flower sways back once or twice, an upright one springs back fast. All are still after two seconds or so, like the leaves and the fruit.
//   wobble: a quicker, smaller one. A side flower nods its head on the stalk; a front-view flower spins a little around its middle.
'use strict';
const FlowerMove = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;
  const HEAVY = { bell: 1, lantern: 1, urn: 1, tulip: 0.4, pompon: 0.6, round: 0.4, cupped: 0.4 };      // full, closed shapes carry more weight
  const AIRY = { spider: 1, rays: 0.8, pompon: 0.5, tassel: 1, star: 0.4, swept: 0.6 };               // thin parts that jiggle

  // f: a flower from FlowerGen. R: its size in pixels, as it is drawn. own: 0..1, a little difference between flowers of one plant.
  function make(f, R, own = 0.5) {
    const side = f.view === 'side', hold = side ? f.hold : 'front', heavy = HEAVY[f.look] || 0, airy = AIRY[f.look] || 0, big = Math.pow(clamp(9 / Math.max(3, R), 0.3, 2), 0.35);
    //            swing: how fast, how quickly it calms, how far a brush pushes it, how far it can go, how much it lags behind its stem
    const H = { down: [1.5, 0.25, 0.5, 0.9, 0.3], side: [1.7, 0.18, 0.35, 0.8, 0.5], up: [2.6, 0.2, 0.22, 0.5, 0.35], front: [2.2, 0.16, 0.28, 0.5, 0.5] }[hold];
    const hz = H[0] * big * mix(0.9, 1.1, own) * (1 - 0.15 * heavy), damp = H[1] * (1 - 0.12 * heavy) * mix(0.85, 1.15, own);
    const wz = hz * (side ? 2.1 : 1.6) * (1 + 0.3 * airy), wdamp = mix(0.2, 0.13, airy);
    return { side, hold, R, give: [H[2] * (1 + 0.3 * heavy), (side ? 0.25 : 0.35) * (0.6 + 0.8 * airy)], lag: H[4],
      w: [2 * PI * hz, 2 * PI * wz], c: [damp, wdamp], max: [H[3], side ? 0.5 : 0.9],
      x: [0, 0], v: [0, 0], awake: false };
  }
  // what the drawing needs: extra turn of the whole flower, and the head's own nod (side) or spin (front)
  const pose = (m, out = {}) => { out.swing = m.x[0]; out.wobble = m.x[1]; return out; };

  // A brush: the cursor at (cx, cy) moving with speed (vx, vy) in pixels a second. (ax, ay): where the flower is attached; a: the stem's direction there;
  // (mx, my, r): the middle of what is drawn and how far it reaches. Returns true if it was touched.
  function touch(m, ax, ay, a, mx, my, r, cx, cy, vx, vy, dt, br = 6) {
    if (Math.hypot(vx, vy) < 1) return false; const dx = cx - mx, dy = cy - my; if (dx * dx + dy * dy > (r + br) * (r + br)) return false;
    const grip = 1 - Math.exp(-dt * 60), lim = 14, push = (k, want) => { m.v[k] += (clamp(want, -lim, lim) - m.v[k]) * grip * m.give[k]; };
    // swing: the push across the line from where it is attached to where it was touched; a front flower has its middle on the attachment,
    // so it is pushed as if on a short neck along its stem
    let lx = cx - ax, ly = cy - ay; const neck = m.R * 0.8; if (lx * lx + ly * ly < neck * neck) { lx = Math.cos(a) * neck; ly = Math.sin(a) * neck; }
    push(0, (lx * vy - ly * vx) / (lx * lx + ly * ly));
    // wobble: a side flower's head nods the same way, a front flower spins with the cursor around its middle
    push(1, m.side ? (lx * vy - ly * vx) / (lx * lx + ly * ly) * 1.4 : (dx * vy - dy * vx) / (dx * dx + dy * dy + m.R * m.R) * 1.5);
    return (m.awake = true);
  }
  // The stem under the flower turned by da: the flower lags behind, then swings after it.
  function drag(m, da) { if (Math.abs(da) < 1e-5) return; m.x[0] -= da * m.lag; m.x[1] -= da * m.lag * 0.4; m.awake = true; }
  function step(m, dt) {
    if (!m.awake) return false; const n = Math.max(1, Math.ceil(dt * 240)), h = dt / n; let still = true;
    for (let k = 0; k < 2; k++) {
      let x = m.x[k], v = m.v[k]; const w = m.w[k], c = 2 * m.c[k] * w, M = m.max[k];
      for (let i = 0; i < n; i++) { const over = Math.abs(x) > M * 0.6 ? (Math.abs(x) - M * 0.6) * Math.sign(x) * 3 : 0; v += (-w * w * (x + over) - c * v) * h; x += v * h; if (Math.abs(x) > M) { x = M * Math.sign(x); v *= -0.2; } }
      if (Math.abs(x) > 0.004 || Math.abs(v) > 0.04) still = false; m.x[k] = x; m.v[k] = v;
    }
    if (still) { m.x.fill(0); m.v.fill(0); m.awake = false; } return true;
  }
  return { make, pose, touch, drag, step };
})();
if (typeof module !== 'undefined') module.exports = FlowerMove;
