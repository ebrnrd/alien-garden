// Glow: flowers that give off light. Approved by the user on 2026-12-31, on the page ../glow. docs/plant_generation.md, "Glowing flowers".
//   KINDS:            how strong the light is. p.glow is one of them, from a recipe or by chance (../shared/chance.js)
//   attach(C, f):     called by FlowerPlan.attach for a plant with p.glow. Draws the light of every flower on a PlantView canvas. f: the flower
//   C.dark, 0..1:     how dark the case is: 1 without any light. Light shows most in the dark. Where nobody says, the middle
// Flowers with a mouth shine out of it like a lamp, all others have a halo (user, 2026-12-31). The light has no edge: it only fades.
// The smaller a flower, the weaker its light: a tiny one alone can hardly be seen to glow, a bunch of them adds up (user).
// The light comes from the coloured part of each flower as it is drawn, so a bud gives off none and a fading flower less and less.
// The same dither as everything else, fixed to the screen. In the air it lies behind the plant; the soil and the roots stay as they are.
'use strict';
const Glow = (() => {
  const { ink } = LeafRender, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, mix = (a, b, t) => a + (b - a) * t, AIR = 0xffffffff;
  // power: the light of a large flower. most: however many flowers add up, never more light than this
  const KINDS = { faint: { power: 0.16, most: 0.3 }, medium: { power: 0.28, most: 0.5 }, strong: { power: 0.46, most: 0.65 } }, BLUR = 2.6;
  const MOUTH = ['trumpet', 'tube', 'bell', 'tulip', 'urn', 'snap'];      // side flowers with an open mouth: a lamp shines out of it
  const blend = (a, b, t) => { let o = 0xff000000; for (const s of [0, 8, 16]) o |= Math.round(mix(a >>> s & 255, b >>> s & 255, t)) << s; return o >>> 0; };
  const bright = c => [[0, 0.2126], [8, 0.7152], [16, 0.0722]].reduce((l, [s, w]) => l + w * ((c >>> s & 255) / 255) ** 2.2, 0);
  // The dither of the plants has 16 steps, too few for light that fades this slowly: its steps would show. This is the same pattern with 64
  const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], FINE = Float32Array.from({ length: 64 }, (_, o) => { const x = o % 8, y = o >> 3; return (B4[(y & 3) * 4 + (x & 3)] * 4 + [0, 2, 3, 1][(y >> 2) * 2 + (x >> 2)] + 0.5) / 64; });
  // the colour of the light: always the petals' main colour (user), paler until it is this bright. Then it stands out from the sky by brightness too, not only by hue
  const light = (c, least) => { let t = 0.25; while (t < 1 && bright(blend(c, AIR, t)) < least) t += 0.03; return blend(c, AIR, Math.min(1, t)); };

  // where the light of one drawn flower comes from: the middle and the size of its coloured part
  const known = new WeakMap();
  function source(v) {
    let s = known.get(v); if (s) return s; let n = 0, x = 0, y = 0, far = 0;
    for (let j = 0, o = 0; j < v.h; j++) for (let i = 0; i < v.w; i++, o++) if (v.id[o] && v.set[o] !== 3) { n++; x += i; y += j; }
    if (n) for (let j = 0, o = 0; j < v.h; j++) for (let i = 0; i < v.w; i++, o++) if (v.id[o] && v.set[o] !== 3) far = Math.max(far, Math.hypot(i - x / n, j - y / n));      // thin petals reach far with few pixels: they count half by how far they reach
    s = n ? { x: x / n - v.ox, y: y / n - v.oy, r: Math.max(Math.sqrt(n / Math.PI), far * 0.75) } : null; if (s) s.a = Math.atan2(s.y, s.x); known.set(v, s || { r: 0 }); return s || { r: 0 };
  }
  // a little unevenness, always the same at one place, or the dither would show rings
  let grain = null; const uneven = (W, H) => { if (!grain || grain.W !== W || grain.H !== H) { const a = new Float32Array(W * H); for (let o = 0; o < a.length; o++) a[o] = ((Math.imul(o ^ o >>> 7, 0x9e3779b1) >>> 16) / 65536 - 0.5) * 0.05; grain = { W, H, a }; } return grain.a; };

  function attach(C, f) {
    const plain = C.bloom, { power, most: MOST } = KINDS[C.p.glow], c = f.c, near = light(ink(c.main), 0.86), far = light(ink(c.main), 0.74), lamp = f.view === 'side' && MOUTH.includes(f.look);
    let found = [], own = new Set(), field = null, drawn = '';
    // how strong a flower's light is for its size: full from about 6 plant pixels on
    const SIZE = 6, strong = v => clamp(source(v).r / C.PX / SIZE) ** 1.3;
    // the flower itself is lit from inside: its shadows are softer and its colours paler. Its outline stays
    const shine = (I, k) => { const up = q => blend(q, AIR, 0.3 * k), soft = (d, m) => blend(d, m, 0.45 * k); return { ...I, main: up(I.main), second: up(I.second), heart: blend(I.heart, AIR, 0.6 * k), dark: soft(I.dark, I.main), dark2: soft(I.dark2, I.second), darkHeart: soft(I.darkHeart, I.heart) }; };
    C.bloom = (px, W, H, C2, layer, ids) => {
      if (ids) return plain(px, W, H, C2, layer, ids);
      if (layer === 'back') { found = []; own = new Set(); }
      const k = power * mix(0.5, 1, C.dark ?? 0.5);
      C.shine = (px, W, H, v, x, y, I) => { const J = shine(I, clamp(k * 1.3) * strong(v)); for (const q of ['main', 'second', 'heart', 'dark', 'dark2', 'darkHeart', 'line']) own.add(J[q]); found.push([v, x, y]); FlowerRender.draw(px, W, H, v, x, y, J); };
      plain(px, W, H, C2, layer, ids);
      if (layer === 'front') spread(px, W, H, k);
    };
    // Light this soft needs no detail: it is worked out on a coarse grid, only when a flower has moved, and every pixel takes what lies between its four nearest points
    const FAINT = 0.006; let box = null;
    function gather(w, h, G, k) {
      if (!field || field.length !== w * h) field = new Float32Array(w * h); else field.fill(0); let x0 = w, x1 = 0, y0 = h, y1 = 0; const { PX } = C;
      for (const [v, X, Y] of found) {
        const s = source(v), peak = s.r < 1 ? 0 : k * 1.3 * strong(v); if (peak <= FAINT) continue; const cx = (X + s.x) / G, cy = (Y + s.y) / G, wide = (s.r * 0.95 + 2.6 * PX * clamp(s.r / (2 * PX))) * BLUR / G, long = lamp ? wide * 1.9 : wide, far2 = long * long * Math.log(peak / FAINT), far = Math.sqrt(far2), ux = Math.cos(s.a), uy = Math.sin(s.a), A = 1 / (wide * wide), B = 1 / (0.55 * wide * wide), L = 1 / (long * long);      // wide: where about a third of the light is left; beyond far it can't be seen
        const a0 = Math.max(0, Math.ceil(cx - far)), a1 = Math.min(w - 2, Math.floor(cx + far)), b0 = Math.max(0, Math.ceil(cy - far)), b1 = Math.min(h - 2, Math.floor(cy + far)); x0 = Math.min(x0, a0); x1 = Math.max(x1, a1); y0 = Math.min(y0, b0); y1 = Math.max(y1, b1);
        for (let j = b0; j <= b1; j++) for (let i = a0, q = j * w + a0; i <= a1; i++, q++) { const dx = i - cx, dy = j - cy, d2 = dx * dx + dy * dy; if (d2 > far2) continue;
          field[q] += peak * (lamp ? 0.45 * Math.exp(-d2 * B) + 0.75 * Math.exp(-d2 * L - 7.4 * (1 - (dx * ux + dy * uy) / Math.sqrt(d2 + 0.01))) : Math.exp(-d2 * A)); }
      }
      for (let j = y0; j <= y1; j++) for (let q = j * w + x0; q <= j * w + x1; q++) if (field[q]) field[q] = MOST * (1 - Math.exp(-field[q] / MOST));
      box = [Math.max(0, x0 - 1), x1 + 1, Math.max(0, y0 - 1), y1 + 1];
    }
    function spread(px, W, H, k) {
      const G = Math.max(3, Math.round(C.PX * 2)), w = Math.ceil(W / G) + 2, h = Math.ceil(H / G) + 2, now = k.toFixed(3) + found.map(([v, x, y]) => [Math.round(x), Math.round(y), source(v).r.toFixed(1), (source(v).a || 0).toFixed(2)]).join(';');
      if (now !== drawn) { drawn = now; gather(w, h, G, k); } const [x0, x1, y0, y1] = box, top = C.ground && C.ground.top, soil = C.SOIL, rough = uneven(W, H), Y1 = Math.min(H - 1, y1 * G), row = new Float32Array(w);
      for (let y = y0 * G; y <= Y1; y++) {
        const j = y / G | 0, v = y / G - j, line = (y & 7) * 8, Q = y * W; for (let i = x0; i <= x1; i++) row[i] = field[j * w + i] * (1 - v) + field[j * w + w + i] * v;
        for (let i = x0; i < x1; i++) {
          const ea = row[i], step = (row[i + 1] - ea) / G; if (ea < FAINT && row[i + 1] < FAINT) continue; const end = Math.min(W, (i + 1) * G);
          for (let x = i * G, e = ea; x < end; x++, e += step) {
            const least = FINE[line + (x & 7)], l = e + rough[Q + x] * (e < 0.125 ? e * 8 : 1); if (l * 1.0001 <= least || y >= (top ? top[x] : soil)) continue; const p = px[Q + x];
            if (p === AIR) px[Q + x] = (l - 0.2) * 1.5 > least ? near : far; else if (l * 0.85 > least && !own.has(p)) px[Q + x] = blend(p, near, 0.5);
          }
        }
      }
    }
  }
  return { KINDS, attach };
})();
