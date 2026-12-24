// Art: everything drawn in black and white that is not a plant. Two colours and a dither of 1 px, like the plants.
//   tile(level, colour):     an 8 x 8 dither as a CSS image, for greys;  dissolve(colour, swap): the page fades through that dither, swap() in the middle
//   globe(key, r, light):    a turning planet → { canvas, turn(angle) }
//   sky(canvas, star, at):   stars, a star at the left edge and the paths of the planets
//   land(canvas, rise, at):  white ground on black;  mono(view): from now on this plant (PlantView) is drawn in white on black, without its soil
'use strict';
const Art = (() => {
  const N = 8, B = (() => { let m = [[0]]; while (m.length < N) { const n = m.length, o = []; for (let y = 0; y < 2 * n; y++) o.push(Array.from({ length: 2 * n }, (_, x) => 4 * m[y % n][x % n] + [[0, 2], [3, 1]][y / n | 0][x / n | 0])); m = o; } return Float32Array.from(m.flat(), v => (v + 0.5) / (N * N)); })();
  const WHITE = 0xffffffff, BLACK = 0xff000000, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, calm = matchMedia('(prefers-reduced-motion: reduce)'), on = (v, x, y) => v > B[(y & 7) * 8 + (x & 7)];
  // noise in space, so that it closes around a ball
  const hash = (x, y, z) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1274126177); h = Math.imul(h ^ h >>> 13, 1103515245); return ((h ^ h >>> 16) >>> 0) / 4294967296; }, ease = t => t * t * (3 - 2 * t), mix = (a, b, t) => a + (b - a) * t;
  function noise(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = ease(x - i), v = ease(y - j), w = ease(z - k), e = (b, c) => mix(hash(i, j + b, k + c), hash(i + 1, j + b, k + c), u); return mix(mix(e(0, 0), e(1, 0), v), mix(e(0, 1), e(1, 1), v), w); }
  const fbm = (x, y, z, n = 4) => { let s = 0, a = 0.5, all = 0; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); all += a; a /= 2; x = x * 2 + 7; y = y * 2 + 3; z = z * 2 + 5; } return s / all; };
  function image(canvas, w, h, f) { canvas.width = w; canvas.height = h; const g = canvas.getContext('2d'), im = g.createImageData(w, h); f(new Uint32Array(im.data.buffer)); g.putImageData(im, 0, 0); return canvas; }

  const tiles = new Map();
  function tile(level, colour) {
    const key = level + colour; if (!tiles.has(key)) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = N; g.fillStyle = colour; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (on(level, x, y)) g.fillRect(x, y, 1, 1); tiles.set(key, 'url(' + c.toDataURL() + ')'); } return tiles.get(key);
  }
  const root = document.documentElement.style; for (const n of [25, 50, 75]) { root.setProperty('--w' + n, tile(n / 100, '#fff')); root.setProperty('--v' + n, tile(n / 100, '#000')); } root.setProperty('--d50', 'repeating-conic-gradient(currentColor 0 25%, transparent 0 50%) 0 0 / 2px 2px');
  let fading = 0;
  async function dissolve(colour, swap) {
    if (calm.matches) return swap(); const veil = document.getElementById('veil'), me = ++fading, wait = () => new Promise(done => setTimeout(done, 24)), STEPS = 10; for (let i = 1; i <= STEPS; i++) { if (me !== fading) return; veil.style.background = tile(i / STEPS, colour); await wait(); }
    swap(); await wait(); for (let i = STEPS - 1; i >= 0; i--) { if (me !== fading) return; veil.style.background = i ? tile(i / STEPS, colour) : 'none'; await wait(); }
  }

  // what covers each planet, 0..1, by a place on the ball: bands torn by wind, broken rain clouds, an almost closed fog
  const COVER = {
    wind: (x, y, z) => { const w = fbm(x * 1.4 + 9, y * 5 + 9, z * 1.4 + 9); return clamp(0.5 + 0.62 * Math.sin(y * 15 + (w - 0.5) * 9) + (fbm(x * 3 + 20, y * 26 + 20, z * 3 + 20, 2) - 0.5) * 0.7); },
    rain: (x, y, z) => { const a = fbm(x * 1.7 + 4, y * 1.7 + 4, z * 1.7 + 4) * 3; return clamp((fbm(x * 2.6 + a + 11, y * 3.4 + a + 11, z * 2.6 + 11, 5) - 0.42) * 4.6); },
    fog: (x, y, z) => clamp(0.62 + (fbm(x * 1.6 + 3, y * 4.5 + 3, z * 1.6 + 3, 3) - 0.42) * 1.5),
  };
  const TW = 512, TH = 256, skins = new Map();
  function skin(key) { if (!skins.has(key)) { const t = new Float32Array(TW * TH); for (let j = 0; j < TH; j++) { const y = 2 * (j + 0.5) / TH - 1, r = Math.sqrt(1 - y * y); for (let i = 0; i < TW; i++) { const a = i / TW * 2 * Math.PI; t[j * TW + i] = COVER[key](r * Math.cos(a), y, r * Math.sin(a)); } } skins.set(key, t); } return skins.get(key); }
  function globe(key, r, light = 1) {
    r = Math.round(r); const n = 2 * r + 1, canvas = document.createElement('canvas'), g = canvas.getContext('2d'), at = [], lon = [], row = [], sun = [], TILT = 0.3; canvas.width = canvas.height = n; const im = g.createImageData(n, n), px = new Uint32Array(im.data.buffer);
    for (let Y = 0; Y < n; Y++) for (let X = 0; X < n; X++) { const a = (X - r) / r, b = (Y - r) / r, d = a * a + b * b; if (d > 1) continue; const z = Math.sqrt(1 - d), x = a * Math.cos(TILT) + b * Math.sin(TILT), y = clamp(b * Math.cos(TILT) - a * Math.sin(TILT), -1, 1); at.push(Y * n + X); lon.push(Math.atan2(z, x) / (2 * Math.PI) * TW); row.push(Math.min(TH - 1, (y + 1) / 2 * TH | 0) * TW); sun.push(clamp(0.2 - 0.95 * a + 0.5 * z - 0.22 * b)); }
    const own = { canvas, turn(angle) { const t = skin(key), s = angle / (2 * Math.PI) * TW + TW * 4; for (let i = 0; i < at.length; i++) { const o = at[i], v = (0.05 + sun[i] * (0.16 + 0.84 * t[row[i] + (lon[i] + s & TW - 1)])) * light; px[o] = on(v, o % n, o / n | 0) ? WHITE : BLACK; } g.putImageData(im, 0, 0); return own; } }; return own.turn(0);
  }
  const spark = (px, W, H, many, seed) => { for (let i = 0; i < many; i++) { const x = hash(i, seed, 1) * W | 0, y = hash(i, seed, 2) * H | 0; px[y * W + x] = WHITE; if (hash(i, seed, 3) > 0.93 && x > 1 && y > 1 && x < W - 2 && y < H - 2) for (const d of [-1, 1, -W, W]) px[y * W + x + d] = WHITE; } };
  const stars = (canvas, W, H) => image(canvas, W, H, px => spark(px, W, H, W * H / 9000, 5));
  function sky(canvas, W, H, star, at) {      // star: { x, y, r }; at: the planets, { x, y }
    return image(canvas, W, H, px => { spark(px, W, H, W * H / 5200, 9);
      for (let y = 0; y < H; y++) for (let x = 0; x < Math.min(W, star.x + star.r * 2.4); x++) { const d = Math.hypot(x - star.x, y - star.y) / star.r; if (d < 1 || on(0.72 * Math.pow(clamp(1 - (d - 1) / 1.25), 2.6), x, y)) px[y * W + x] = WHITE; }
      for (const p of at) { const r = Math.hypot(p.x - star.x, p.y - star.y), n = Math.ceil(r * 2 * Math.PI / 4); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI, x = Math.round(star.x + r * Math.cos(a)), y = Math.round(star.y + r * Math.sin(a)); if (x >= 0 && y >= 0 && x < W && y < H) px[y * W + x] = WHITE; } } });
  }
  const swell = (x, H) => (fbm(x / 420 + 3, 0.5, 0.5, 2) - 0.5) * H * 0.75 + (fbm(x / 46 + 40, 2.5, 0.5, 3) - 0.5) * 16;      // how far the ground of the title rises at x
  const land = (canvas, W, H, deep) => image(canvas, W, H, px => { for (let x = 0; x < W; x++) { const top = Math.round(H - deep - swell(x, deep)); for (let y = Math.max(0, top); y < H; y++) { const v = 0.95 - 0.62 * fbm(x / 95 + 3, y / 34 + 3, 7, 3) * clamp((y - top) / 26, 0.12, 1); if (y < top + 2 || on(v, x, y)) px[y * W + x] = WHITE; else px[y * W + x] = BLACK; } } });
  function mono(v) {
    const g = v.canvas.getContext('2d'), { p } = v, ink = new Map(), pair = c => { if (c && c.dark && c.light) { ink.set(LeafRender.ink(c.dark), BLACK); ink.set(LeafRender.ink(c.light), WHITE); } }; pair(p.roots && p.roots.c); for (const k in p.look) pair(p.look[k] && p.look[k].c); pair(p.lg.c); v.clear = true;      // the lighter ink of every pair is white, even on a dark stem
    v.x = { putImageData(im) { const px = new Uint32Array(im.data.buffer), { top } = v.ground, W = v.W; for (let o = 0; o < px.length; o++) { const c = px[o]; if (!c) continue; if ((o / W | 0) >= top[o % W]) { px[o] = 0; continue; } px[o] = ink.get(c) ?? (0.3 * (c & 255) + 0.59 * (c >> 8 & 255) + 0.11 * (c >> 16 & 255) > 122 ? WHITE : BLACK); } g.putImageData(im, 0, 0); } };
    // stems that are mostly dark would vanish on black: they are drawn in negative
    const { x, t } = v; let white = 0, all = 0; v.x = { putImageData(im) { const px = new Uint32Array(im.data.buffer), { top } = v.ground; for (let o = 0; o < px.length; o++) if (px[o] && (o / v.W | 0) < top[o % v.W]) { all++; if ((ink.get(px[o]) ?? BLACK) === WHITE) white++; } } }; v.t = 1; v.leaves = false; v.ps = pose(p, 1, false); PlantView.paint(v); v.leaves = true; v.t = t; v.ps = pose(p, t, false); v.x = x;
    if (white < all * 0.5) { const look = {}; for (const k in p.look) { const c = p.look[k] && p.look[k].c; look[k] = c && c.dark && c.light ? { ...p.look[k], c: { ...c, dark: c.light, light: c.dark, D: c.L, L: c.D } } : p.look[k]; } p.look = look; } return v;
  }
  return { tile, dissolve, globe, stars, sky, land, swell, mono, calm };
})();
