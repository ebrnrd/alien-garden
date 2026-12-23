// Climate: a case shows what its knobs are set to (docs/game_experience.md, "Climate on the glass").
//   make(canvas, px, seed):  layers over the canvas of one case → { behind, layers, to(set, atOnce), step(zoom) }.  to: { temp, light, hum } from the knobs;  step(): once per frame; zoom: { canvas, left, top, times }, the enlarged plant that is showing instead and which part of it (Zoom.seen), or null
// Zoomed, the effects are drawn again like the plant: everything times as large, the dither still 1 px
// Cold: a thin frost along the edges. Hot: the air shimmers, and the plant in it. Dark: a dither dims the air behind the plant, least at the top left, where the light comes from. Bright: that corner glows. This layer (behind) goes under the canvas, whose air has to be see-through (PlantView's clear). Humid: drops on the glass. Dry: dust hangs in the air.
// It follows the knobs at once, not the slower air inside (Case): it says what the player set and nothing about the plant. In the middle of a knob nothing shows and nothing is worked out.
'use strict';
const Climate = (() => {
  const clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, { noise } = LeafDeco, { SCREENS, LEVELS, ink } = LeafRender, D = SCREENS.dither, still = matchMedia('(prefers-reduced-motion: reduce)');
  const over = (c, a) => ((Math.round(a * 255) << 24 | c & 0xffffff) >>> 0), C = { rime: ink('#a9c6d6'), line: ink('#8fb4c8'), night: over(ink('#141824'), 0.5), sun: ink('#f7e08c'), rim: ink('#4f7488'), edge: ink('#a9c4d2'), glint: 0xffffffff, wet: over(ink('#9fc0d0'), 0.28) }, DUST = ['#a3906f', '#7d6b4e'], DUSK = ['#6b5a3e', '#4a3c26'], WATER = '#6d93a8';
  // how strong each one is, 0..1
  const LEVEL = { cold: s => clamp((11 - s.temp) / 11), hot: s => clamp((s.temp - 29) / 11), dark: s => clamp((45 - s.light) / 45), sun: s => clamp((s.light - 60) / 40), damp: s => clamp((s.hum - 60) / 40), dry: s => clamp((40 - s.hum) / 40) }, KEYS = Object.keys(LEVEL);

  // Frost: a thin rime all around, deeper in the corners, and lines that grow in from the edges.
  // Each begins as a few lines that zigzag toward each other and go on as one, which may split again. No two alike: small and large, coarse and fine, straight in or slanted
  function cracks(W, H, Z, R) {      // → pieces [x0, y0, x1, y1, v0, v1]. v: how cold it has to be before it freezes, at its start and at its end
    const out = [];
    const zigzag = (x0, y0, x1, y1, v0, v1, step, wild) => {
      const L = Math.hypot(x1 - x0, y1 - y0) || 1, n = Math.max(2, Math.round(L / (step * Z))), nx = -(y1 - y0) / L, ny = (x1 - x0) / L; let x = x0, y = y0, side = R() < 0.5 ? 1 : -1;
      for (let k = 1; k <= n; k++) { const u = k === n ? 1 : (k + 0.5 * (R() - 0.5)) / n, off = k === n ? 0 : side * wild * (0.4 + 1.2 * R()) * Z, X = x0 + (x1 - x0) * u + nx * off, Y = y0 + (y1 - y0) * u + ny * off; side = -side; out.push([x, y, X, Y, v0 + (v1 - v0) * (k - 1) / n, v0 + (v1 - v0) * k / n]); x = X; y = Y; } };
    const all = 2 * (W + H), many = 52, edge = q => { q = (q + all) % all; return q < W ? [q, 0, 0, 1] : (q -= W) < H ? [W - 1, q, -1, 0] : (q -= H) < W ? [W - 1 - q, H - 1, 0, -1] : [0, H - 1 - (q - W), 1, 0]; };
    for (let i = 0; i < many; i++) {
      const q = (i + R()) / many * all, [x, y, dx, dy] = edge(q), size = 0.45 + 1.25 * R() ** 1.7, slant = (R() - 0.5) * 2, step = 2.6 + 4.2 * R(), wild = step * (0.2 + 0.25 * R()), from = 0.08 + 0.5 * R(), deep = W * size * (0.02 + 0.03 * R()), jx = x + (dx - dy * slant) * deep, jy = y + (dy + dx * slant) * deep, feet = R() < 0.2 ? 2 : R() < 0.55 ? 3 : 4, wide = W * size * (0.04 + 0.05 * R()), on = W * size * (0.03 + 0.06 * R()), turn = slant + (R() - 0.5) * 0.8, ex = jx + (dx - dy * turn) * on, ey = jy + (dy + dx * turn) * on;
      for (let f = 0; f < feet; f++) { const [a, b] = edge(q + wide * ((f + 0.7 * (R() - 0.5)) / (feet - 1) - 0.5)); zigzag(a, b, jx, jy, from, from + 0.15, step, wild); } zigzag(jx, jy, ex, ey, from + 0.15, from + 0.32, step, wild);
      if (R() < 0.4) for (const d of [-1, 1]) { const w = turn + d * (0.5 + 0.7 * R()), l = on * (0.25 + 0.4 * R()); zigzag(ex, ey, ex + (dx - dy * w) * l, ey + (dy + dx * w) * l, from + 0.32, from + 0.42, step, wild); }
    }
    return out;
  }
  function grow(map, w, by) {      // a map of w across, by times as large
    const W = w * by, out = new Float32Array(map.length * by * by); for (let o = 0; o < out.length; o++) out[o] = map[((o / W | 0) / by | 0) * w + (o % W / by | 0)]; return out;
  }
  function frost(W, H, Z, pieces, by, small) {      // for every pixel how cold it has to be; by: how many times as large as the pieces, small: the rime at their size, if it is there
    const rime = small ? grow(small, W / by, by) : new Float32Array(W * H), lines = new Float32Array(W * H).fill(9), M = W * 0.15;
    if (!small) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const a = Math.min(x, W - x) / M, b = Math.min(y, H - y) / M; rime[y * W + x] = a * b / (a + b + 0.01) * 1.5 + 0.5 * noise(x / (16 * Z) + 3, y / (16 * Z) + 3, 41); }
    for (const [x, y, X, Y, v0, v1] of pieces) { const m = Math.ceil(Math.max(Math.abs(X - x), Math.abs(Y - y), 1) * by); for (let q = 0; q <= m; q++) { const a = Math.round((x + (X - x) * q / m) * by), b = Math.round((y + (Y - y) * q / m) * by), v = v0 + (v1 - v0) * q / m; for (let j = b; j < b + by; j++) for (let i = a; i < a + by; i++) if (i >= 0 && j >= 0 && i < W && j < H) lines[j * W + i] = Math.min(lines[j * W + i], v); } }
    return { rime, lines };
  }
  function beads(W, H, Z, R) {      // drops on the glass, down to the soil (H)
    const out = [], many = Math.round(W * H / (560 * Z * Z)); for (let i = 0; i < many * 3 && out.length < many; i++) { const r = (0.6 + 2.2 * R() ** 3) * Z, x = R() * W, y = R() * (H - r); if (out.every(b => Math.hypot(b.x - x, b.y - y) > b.r + r + 1.5 * Z)) out.push({ x, y, r, from: 0.05 + 0.6 * R() }); } return out;
  }

  function make(canvas, px, seed) {
    const W = canvas.width, H = canvas.height, Z = px / 2, soil = GROUND * px, layer = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.className = 'air'; return c; }, moving = layer(), glass = layer(), lens = document.createElement('div'), dust = layer(), light = layer(), mx = moving.getContext('2d'), dx = dust.getContext('2d'), n = D.n; lens.className = 'air'; lens.style.overflow = 'hidden'; lens.hidden = true;
    let k = 0; const R = () => (h32(seed + ':air:' + k++) % 100000) / 100000, now = Object.fromEntries(KEYS.map(q => [q, 0])), goal = { ...now }, specks = Array.from({ length: 150 }, () => ({ x: R() * W, y: R() * (soil - 6 * px), a: R() * 6.3, w: 0.3 + 0.5 * R(), big: R() < 0.3, far: R() < 0.5, from: 0.9 * R() }));
    const plain = { c: glass, x: glass.getContext('2d'), l: light, lx: light.getContext('2d'), by: 1, shown: '' }; let large = null, wait = 0;      // the glass as it is, and enlarged
    let lines = null, drops = null, last = performance.now(), T = 0, runs = [], clean = true;

    function pane(g) {      // everything on the glass, only when a knob has moved it. g: which glass
      const key = ['cold', 'dark', 'sun', 'damp'].map(q => Math.round(now[q] * 48)).join(); if (key === g.shown) return; g.shown = key; const { by } = g, W = g.c.width, H = g.c.height, Z = px / 2 * by, low = (soil + 10 * px) * by; g.image ??= new ImageData(W, H); const p = new Uint32Array(g.image.data.buffer), [cold, dark, sun, damp] = key.split(',').map(q => q / 48); p.fill(0);
      if (dark || sun) g.haze ??= by > 1 && plain.haze ? grow(plain.haze, W / by, by) : Float32Array.from({ length: W * H }, (_, o) => { const x = o % W, y = o / W | 0; return Math.hypot(x, y) / Math.hypot(W, H) + 0.16 * (noise(x / (30 * Z) + 5, y / (30 * Z) + 5, 23) - 0.5) + 0.06 * (h32(o + '') % 1000 / 1000 - 0.5); });      // far from the light, uneven, or the dither would show rings
      g.lx.clearRect(0, 0, W, H); if (dark || sun) { for (let y = 0; y < low; y++) for (let x = 0; x < W; x++) { const d = g.haze[y * W + x], v = dark ? dark * (0.12 + 0.85 * d) : sun * (0.62 - d * 1.15); if (v > 0 && D.t[Math.round(Math.min(1, v) * LEVELS) * n * n + y % n * n + x % n]) p[y * W + x] = dark ? C.night : C.sun; } g.lx.putImageData(g.image, 0, 0); p.fill(0); }
      const wet = damp * (1 - cold); if (wet) for (const e of drops ??= beads(W, soil - 5 * px, Z, R)) { const b = { x: e.x * by, y: e.y * by, from: e.from }, r = e.r * by * clamp((wet - b.from) / 0.35 + 0.25) * (wet > b.from ? 1 : 0); if (r < 0.5 * by) continue; for (let y = Math.max(0, Math.floor(b.y - r)); y <= Math.min(H - 1, b.y + r); y++) for (let x = Math.max(0, Math.floor(b.x - r)); x <= Math.min(W - 1, b.x + r); x++) { const u = x - b.x, v = y - b.y, d = Math.hypot(u, v); if (d <= r) p[y * W + x] = d > r - 1.2 * by ? (u + v > -r * 0.3 ? C.rim : C.edge) : r > 3 * by && Math.hypot(u + r * 0.35, v + r * 0.35) < r * 0.24 ? C.glint : C.wet; } }
      if (cold) { lines ??= cracks(glass.width, glass.height, px / 2, R); const ice = g.ice ??= frost(W, H, Z, lines, by, by > 1 && plain.ice?.rime); for (let o = 0; o < p.length; o++) { if (ice.lines[o] < cold) { p[o] = C.line; continue; } const v = (cold * 0.85 - ice.rime[o]) * 0.9; if (v > 0 && D.t[Math.round(Math.min(0.55, v) * LEVELS) * n * n + (o / W | 0) % n * n + o % W % n]) p[o] = C.rime; } }
      g.x.putImageData(g.image, 0, 0);
    }
    function enlarge(zoom) {      // at once the glass there is, enlarged; the fine one a moment later, so that just passing over costs nothing
      glass.hidden = !!zoom; lens.hidden = !zoom; if (large) large.l.hidden = !zoom; if (!zoom) { wait = 0; return; }
      if (!large) { const [c, l] = [0, 1].map(() => { const c = document.createElement('canvas'); c.width = W * zoom.times; c.height = H * zoom.times; c.style.position = 'absolute'; return c; }); lens.append(c); l.style.background = '#fff'; zoom.canvas.before(l); large = { c, x: c.getContext('2d'), l, lx: l.getContext('2d'), by: zoom.times, shown: '' }; }      // l also hides the small plant
      for (const c of [large.c, large.l]) { c.style.left = -zoom.left + 'px'; c.style.top = -zoom.top + 'px'; } if (large.shown === plain.shown) return; const t = performance.now(); wait ||= t;
      if (t - wait > 90) { pane(large); return; } large.shown = ''; for (const [x, from] of [[large.x, glass], [large.lx, light]]) { x.imageSmoothingEnabled = false; x.clearRect(0, 0, large.c.width, large.c.height); x.drawImage(from, 0, 0, large.c.width, large.c.height); }
    }
    function air(dt, zoom) {      // what moves: shimmer, dust, and now and then a drop that runs down
      const { hot, dry } = now, wet = now.damp * (1 - now.cold); if (!hot && !dry && !wet && !runs.length) { if (!clean) { mx.clearRect(0, 0, W, H); dx.clearRect(0, 0, W, H); } clean = true; return; } clean = false; T += dt; mx.clearRect(0, 0, W, H); dx.clearRect(0, 0, W, H); const { canvas: from, left, top, times } = zoom || { canvas, left: 0, top: 0, times: 1 }, dot = (x, y, w, h) => mx.fillRect(Math.round(x) * times - left, Math.round(y) * times - top, w * times, h * times), spot = (x, y, z) => dx.fillRect(Math.round(x * times) - left, Math.round(y * times) - top, z * times, z * times);
      if (hot) { const px1 = px * times, end = Math.min(H, Math.round((soil - 3 * px) * times - top)), t = T * 2.6; if (end > 0) { mx.fillStyle = '#fff'; mx.fillRect(0, 0, W, end); mx.drawImage(zoom ? large.l : light, left, top, W, end, 0, 0, W, end); } for (let y = 0; y < end; y += 2) { const up = ((soil - 3 * px) * times - top - y) / px1, k = hot * Math.min(1, up / 14) * (0.55 + 0.45 * Math.max(0, 1 - up / 130)), d = Math.round(k * px1 * (0.75 * Math.sin(up * 0.55 - t) + 0.5 * Math.sin(up * 0.23 - t * 0.7 + 1.3))); { const h = Math.min(2, end - y); mx.drawImage(from, left, y + top, W, h, d, y, W, h); } } }
      if (dry) for (const s of specks) { s.a += (Math.sin(T * s.w + s.x * 0.05) * 0.9) * dt; s.x = (s.x + (Math.cos(s.a) * 3 + 1.2) * px * s.w * dt + W) % W; s.y += (Math.sin(s.a) * 2.4) * px * s.w * dt; const low = soil - 6 * px; if (s.y < 0) s.y += low; else if (s.y > low) s.y -= low; if (s.from > dry) continue; const z = Math.max(1, Math.round((s.big ? 1.15 : 0.7) * px)); dx.fillStyle = (now.dark > 0.15 ? DUSK : DUST)[s.far ? 0 : 1];      // over the dimming, and darker in it, or it would be lost there
        spot(s.x, s.y, z); }
      if (wet > 0.35 && Math.random() < dt * 0.22 * wet) runs.push({ x: (0.04 + 0.92 * Math.random()) * W, y: Math.random() * soil * 0.4, r: (0.9 + 0.6 * Math.random()) * Z, go: 0, tail: [] });
      mx.fillStyle = WATER; for (const q of runs) { q.go = Math.random() < dt * 1.5 ? Math.random() : q.go; q.y += (4 + 46 * q.go) * px * dt; if (Math.random() < dt * 3) q.x += Math.round(Math.random() * 2 - 1) * Z; const e = q.tail[q.tail.length - 1]; if (q.y < soil - 5 * px && (!e || q.y - e[1] > 3.5 * Z)) q.tail.push([q.x, q.y, T]); q.tail = q.tail.filter(e => T - e[2] < 5); for (const [x, y, t] of q.tail) if (T - t < 5) dot(x, y, 1, Math.max(1, Math.round(2.4 * Z * (1 - (T - t) / 5)))); const r = Math.round(q.r); if (q.y < soil - 5 * px) { const e = (r + 0.5) * times, X = (Math.round(q.x) + 0.5) * times - left, Y = (Math.round(q.y) + 0.5) * times - top; for (let j = 0.5 - e; j < e; j++) { const w = Math.round(Math.sqrt(e * e - j * j)); mx.fillRect(Math.round(X - w), Math.round(Y + j - 0.5), 2 * w, 1); } } } runs = runs.filter(q => q.y < soil - 5 * px || q.tail.length);
    }
    return { behind: light, layers: [moving, glass, lens, dust], to(set, atOnce) { for (const q of KEYS) { goal[q] = LEVEL[q](set); if (atOnce) now[q] = goal[q]; } }, step(zoom) {
      const t = performance.now(), dt = Math.min(0.1, (t - last) / 1000), f = 1 - Math.exp(-dt * 5); last = t; for (const q of KEYS) now[q] = Math.abs(goal[q] - now[q]) < 0.01 ? goal[q] : now[q] + (goal[q] - now[q]) * f; pane(plain); enlarge(zoom); air(still.matches ? 0 : dt, zoom); } };
  }
  return { make, LEVEL };
})();
