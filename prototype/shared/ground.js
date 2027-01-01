// Ground: the soil of the case. A layer of its own: it knows where a plant stands, but changes nothing on it.
//   shape(p):   the surface for a plant: how far the soil rises above the ground line in each plant pixel of width (below 0: a dip)
//   make(...):  works out a canvas's soil once: { back: its pixels, top: first soil row of every column, veil: which pixels of buried things are black }
//   lay(px, g): puts the soil on a picture, before the plant
//   mark(px, g), cover(px, g): darkens everything drawn since mark() that lies below the surface. Mark before the stems, cover after the stems and roots, before what stands in front
//   open(px, g): makes the empty air above the soil see-through
// The soil is a very dark grey that turns black toward the bottom, in a 1 px dither like the plants'. The same dither darkens what is buried, so roots sink into the dark with the soil around them.
// They follow it only part of the way (dim), or the deepest ones would vanish.
'use strict';
const Ground = (() => {
  const LR = LeafRender, { noise } = LeafDeco, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t;
  const GREY = LR.ink('#343434'), BLACK = 0xff000000, SLOPE = 0.45;      // SLOPE: the steepest the surface gets on its way to a limit

  // free ground: long swells, smaller humps, a few clods
  const wild = (x, s) => 2.6 + 6 * (noise(x / 46 + 9, 1.5, s) - 0.5) + 3 * (noise(x / 15 + 30, 4.5, s) - 0.5) + 1.3 * (noise(x / 5 + 60, 7.5, s) - 0.5);
  function shape(p) {
    const ps = pose(p, 1, false), s = h32(p.seed + ':ground') % 1e6, up = new Float32Array(CW + 1).fill(8), low = new Float32Array(CW + 1).fill(-4), out = new Float32Array(CW + 1), feet = []; let top = GROUND;
    p.segs.forEach((q, i) => { top = Math.min(top, ps.ey[i]); if (q.parent < 0 && q.by > GROUND - 2 && !q.stub) feet.push([ps.ax[i], ps.w[i] / 2]); });
    const at = (a, x, v, f) => { const i = Math.round(x); if (i >= 0 && i <= CW) a[i] = f(a[i], v); }, foot = r => Math.min(clamp((GROUND - top) * 0.09, 1, 4.5), 1 + 5 / Math.max(1, r));      // soil heaps up around a foot, less around a wide one
    // a stem that lies on the soil stays on top of it
    p.segs.forEach((q, i) => { const n = Math.ceil(q.len) + 1; for (let k = 0; k <= n; k++) { const x = mix(ps.ax[i], ps.ex[i], k / n), y = mix(ps.ay[i], ps.ey[i], k / n), under = GROUND - y - ps.w[i] / 2; if (under < 8 && Math.abs(Math.cos(ps.abs[i])) > 0.5 && feet.every(f => Math.abs(x - f[0]) > f[1] + 2)) for (let d = -1; d <= 1; d++) at(up, x + d, Math.max(0, under), Math.min); } });
    // roots stay under it
    if (p.roots) for (const A of p.roots.sys.axes) if (!(A.pts[0].y < GROUND - 1)) for (const q of A.pts) if (q.y > GROUND) at(low, q.x, Math.min(1, GROUND + 1.5 - (q.y - q.r)), Math.max);
    for (const [x, r] of feet) for (let i = Math.floor(x - r - 2); i <= x + r + 2; i++) { at(low, i, 1, Math.max); at(up, i, foot(r), Math.min); }
    const spread = (a, k, f) => { for (let i = 1; i <= CW; i++) a[i] = f(a[i], a[i - 1] + k); for (let i = CW - 1; i >= 0; i--) a[i] = f(a[i], a[i + 1] + k); }; spread(up, SLOPE, Math.min); spread(low, -SLOPE, Math.max);
    for (let i = 0; i <= CW; i++) { let v = wild(i, s); for (const [x, r] of feet) v += foot(r) * 0.5 * Math.exp(-(((i - x) / (r + 9)) ** 2)); out[i] = Math.max(Math.min(v, up[i]), Math.min(low[i], up[i])); }
    const wide = feet.filter(f => f[1] > 2).map(([x, r]) => [x - r * 2.5 - 3, x + r * 2.5 + 3]); if (p.fins) for (const f of p.fins.list) wide.push([p.fins.x - f.reach - 2, p.fins.x + f.reach + 2]); return { rise: out, seed: s, wide };
  }

  // o: { ground: the ground line in plant pixels, surface: from shape(), dim: how far buried things follow the soil into the dark, 0..1, wet: 0 bone dry .. 1 soaked; without it, the plain soil, black: all of it black, without grey }
  // Soil dries from the top down: a pale layer that gets deeper. Wet soil is darker, and glistens at the surface when it is soaked.
  const PALE = LR.ink('#5e5b56'), WET = LR.ink('#232323'), GLINT = LR.ink('#9fb2bd');
  function make(W, H, px, o) {
    const { rise, seed: s } = o.surface, top = new Int32Array(W), size = W * H, back = new Uint32Array(size), veil = new Uint8Array(size), { n, t: lut } = LR.SCREENS.dither, nn = n * n, dim = o.dim ?? api.dim, Z = px / 3; let first = H;
    for (let x = 0; x < W; x++) { const u = x / px, i = Math.min(rise.length - 2, Math.floor(u)), crumb = (noise(x / 4.5 + 5, 2.5, s) - 0.5) * 3.2 * Math.sqrt(Z); top[x] = Math.round((o.ground - mix(rise[i], rise[i + 1], u - i)) * px + crumb); first = Math.min(first, top[x]); }
    for (let x = 0; x < W; x++) for (let y = Math.max(0, top[x]); y < H; y++) {
      const O = y * W + x, down = (y - top[x]) / ((o.ground + CH - GROUND) * px - top[x]), dark = clamp(mix(0.1, 1, down / 0.95) + (noise(x / 50 + 7, y / 34 + 7, s) - 0.5) * 0.16 * Math.min(1, down * 5), 0.07), at = y % n * n + (x + 1) % n;      // one pixel aside from the plants' own dither: so it darkens a root's bright pixels first. In step with it, the shadows would go first and leave bright beads
      let c = GREY, deep = dark; if (o.wet != null) { const dry = clamp((0.62 - o.wet) / 0.62), wet = clamp((o.wet - 0.5) / 0.4), pale = dry ? clamp((dry * 0.55 - down + (noise(x / 26 + 3, y / 18 + 3, s) - 0.5) * 0.16 * dry) / 0.12) : 0; if (pale && lut[Math.round(pale * 16) * nn + (at + nn / 2 + 1 | 0) % nn]) { c = PALE; deep = clamp(dark - 0.05, 0.07); } else if (wet) { deep = clamp(dark + 0.3 * wet); c = wet > 0.5 ? WET : GREY; } if (wet > 0.6 && y - top[x] < 3 * Z && y > top[x] && noise(x / 5 + 11, 3.5, s) > 0.62) c = GLINT, deep = 0.07; }
      back[O] = o.black || lut[Math.round(deep * 16) * nn + at] || y < top[x] + 1 ? BLACK : c; veil[O] = lut[Math.round(dark * dim * 16) * nn + at];      // the surface has the plants' own 1 px edge line
    }
    // where a wide foot stands: columns in which the soil hides the foot's flat underside, unless a root goes on below
    const cols = []; for (const [a, b] of o.surface.wide || []) for (let x = Math.max(0, Math.floor(a * px)); x < Math.min(W, b * px); x++) if (!cols.includes(x)) cols.push(x);
    return { W, H, top, first: Math.max(0, first), back, veil, cols, line: Math.round(o.ground * px) };
  }
  function lay(px, g) { for (let o = g.first * g.W, n = g.W * g.H; o < n; o++) if (g.back[o]) px[o] = g.back[o]; if (!g.was) g.was = new Uint32Array(g.W * g.H); }
  const mark = (px, g) => { g.was.set(px.subarray(g.first * g.W), g.first * g.W); };      // what was there before the stems and roots
  function cover(px, g) {
    const { veil, back, was, W, top, line } = g;
    for (const x of g.cols) { let root = false; for (let y = line + 1; y < line + 4; y++) if (px[y * W + x] !== was[y * W + x]) root = true; if (!root) for (let y = Math.max(0, top[x]); y <= line; y++) px[y * W + x] = back[y * W + x]; }
    for (let o = g.first * g.W, n = g.W * g.H; o < n; o++) if (veil[o] && px[o] !== was[o]) px[o] = back[o];
  }
  function open(px, g) { const { W, top } = g; let low = 0; for (let x = 0; x < W; x++) low = Math.max(low, top[x]); for (let y = 0, o = 0; y < low; y++) for (let x = 0; x < W; x++, o++) if (px[o] === 0xffffffff && y < top[x]) px[o] = 0; }      // row by row: much quicker than column by column
  const api = { shape, wild, make, lay, mark, cover, open, dim: 0.75 };      // dim: what pages use when they don't say
  return api;
})();
if (typeof module !== 'undefined') module.exports = Ground;
