// The real plants in the cases of the laboratory: which picture, which size, when to draw again. They are made in kinds.js and live in grow.js.
// The other pages show stored pictures (pics.js).
//   load(): prepares plants that are missing;  ready(c), plant(c): the plant of a case, { p, v }, v its PlantView
//   at(i): the picture of case i, an element to put on the page. Before the plant is ready it shows only the soil
//   sync(): brings all three to this moment;  tiny(i, canvas), snap(i, canvas): a small copy;  touch(v, e), tap(v, e): the same as brush for any plant, and a single tap;  brush(i, e), rest(): a finger or cursor passes through the plant
//   closer(i), away(): the same plant drawn again with twice the pixels, for zooming in;  took: how long the last plant needed, in ms
const Real = (() => {
  const TIMES = 2, SKY = '#dbcfcf', BRIGHT = '#ffffff', DIM = '#7f7575'; // the air in a case: as it is in the middle of the light setting, brightest, darkest
  const took = { make: 0, view: 0, paint: 0 }, kinds = new Map(), slots = [0, 1, 2].map(i => ({ i, box: Object.assign(document.createElement('div'), { className: 'real' }), sky: Object.assign(document.createElement('canvas'), { className: 'air' }) }));
  let busy = () => false, ready = () => { }, job = 0;

  // One canvas pixel is about one pixel of the page, also on a phone with a finer screen: the dither has to stay visible. "Finer" is for comparing
  const dots = () => { const k = Math.max(1, Math.round(devicePixelRatio)); return S.finer ? Math.max(1, k - 1) : k; };
  const pixels = () => Math.round(geo.w * devicePixelRatio / dots()) / CW;
  function size(canvas, px, times = 1) { const k = dots() / devicePixelRatio / times; canvas.style.width = Math.round(CW * px) * k + 'px'; canvas.style.height = Math.round(CH * px) * k + 'px'; }
  const clock = (name, f) => { const t = performance.now(), x = f(); took[name] = performance.now() - t; return x; };

  const kind = c => { const id = c.key + '.' + c.seed; if (!kinds.has(id)) kinds.set(id, clock('make', () => Kinds.sibling(c.key, spec(c.key).planet.art, c.seed))); return kinds.get(id); };
  function moment(v, c, all) { // how far it has grown, how wet its soil is, what is wrong with it
    const q = Grow.of(c).plant, wet = Math.round(c.wet / 2.5) / 40, m = v.shown || {}, new_ = all || Math.abs(m.t - q.t) > .002 || Math.abs(m.f - q.f) > .01 || Math.abs(m.s - q.life.s) > .01 || m.wet !== wet || m.care !== q.care.v; Signs.follow(v, q.signs, all); if (!new_) return false;
    v.shown = { t: q.t, f: q.f, s: q.life.s, wet, care: q.care.v }; v.t = q.t; v.fruit = q.f; v.wet = c.wet / 100; v.ps = pose(v.p, v.t, false); return true;
  }
  // The sky follows the light at once: above the middle white spreads from the top left, where the light comes from, below it a darker grey comes in from the other side. The same 1 px dither as the plants'
  let haze = null;
  function sky(s, c) {
    const k = dots() / devicePixelRatio, W = Math.round(geo.W / k), H = Math.ceil(geo.G / k), sig = [W, H, k, c.l].join(); if (s.air === sig) return; s.air = sig;
    const e = s.sky, { SCREENS, LEVELS, ink } = LeafRender, { n, t } = SCREENS.dither, up = cl((c.l - 50) / 50), down = cl((50 - c.l) / 50), base = ink(SKY), other = ink(up ? BRIGHT : DIM); e.width = W; e.height = H; e.style.width = W * k + 'px'; e.style.height = H * k + 'px';
    if (haze?.key !== W + '/' + H) { const u = W / CW, d = new Float32Array(W * H); for (let y = 0, o = 0; y < H; y++) for (let x = 0; x < W; x++, o++) d[o] = Math.hypot(x / W, y / H) / 1.2 + .22 * (LeafDeco.noise(x / (22 * u) + 5, y / (22 * u) + 5, 23) - .5) + .05 * (Math.imul(o ^ o >>> 7, 0x9E3779B1) >>> 16) / 65536; haze = { key: W + '/' + H, d }; }
    const x = e.getContext('2d'), im = x.createImageData(W, H), p = new Uint32Array(im.data.buffer); p.fill(base);
    if (up || down) for (let j = 0, o = 0; j < H; j++) for (let i = 0; i < W; i++, o++) { const d = haze.d[o], v = cl(up ? up * 2.2 - d * 1.25 : down * 2 - (1 - d) * 1.15); if (v && t[Math.round(v * LEVELS) * n * n + j % n * n + i % n]) p[o] = other; }
    x.putImageData(im, 0, 0);
  }
  // Where the screen is wider than the plant's picture, only the ground goes on
  function land(s, surface, wet, W, H, px) {
    const k = dots() / devicePixelRatio, side = Math.ceil(Math.max(0, (geo.W - geo.w) / 2) / k); if (!side) { s.land?.remove(); s.land = null; s.lay = ''; return; }
    const sig = [side, px, wet, surface.seed].join(); if (s.lay !== sig) { s.lay = sig; s.land ||= Object.assign(document.createElement('canvas'), { className: 'land' }); Past.around(s.land, { surface, W, H, PX: px, wet_: wet }, side); s.land.getContext('2d').clearRect(side, 0, W, H); s.land.style.cssText = `left:${-side * k}px;width:${(W + 2 * side) * k}px;height:${H * k}px`; }
    if (s.box.firstChild !== s.land) s.box.prepend(s.land);
  }
  function bare(s, c, px) {
    const wet = Math.round(c.wet / 2.5) / 40, sig = px + '/' + wet; if (s.bare === sig) return; s.bare = sig; s.sig = ''; away(s.i); if (s.v) PlantView.awake.delete(s.v); s.v = null;
    const e = document.createElement('canvas'), W = e.width = Math.round(CW * px), H = e.height = Math.round(CH * px), x = e.getContext('2d'), im = x.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    d.fill(0xffffffff); const surface = { rise: Float32Array.from({ length: CW + 1 }, (_, i) => Ground.wild(i, 77 + s.i)), seed: 77 + s.i, wide: [] }, g = Ground.make(W, H, px, { ground: GROUND, surface, wet }); Ground.lay(d, g); Ground.open(d, g); x.putImageData(im, 0, 0); size(e, px); s.box.replaceChildren(e); land(s, surface, wet, W, H, px);
  }
  const sign = (c, px) => [c.key, c.seed, px].join('/');
  const hollow = c => c.s === 'empty' || c.s === 'ready';
  // which case needs a plant that isn't there yet: the open one first
  const missing = px => [S.at, 0, 1, 2].find(i => !hollow(S.cases[i]) && slots[i].sig !== sign(S.cases[i], px));
  function load() { if (!job && missing(pixels()) !== undefined) job = setTimeout(prepare, 30); }
  function sync() {
    const px = pixels(); slots.forEach((s, i) => {
      const c = S.cases[i]; sky(s, c); if (hollow(c)) return bare(s, c, px); if (s.sig !== sign(c, px)) { if (!s.sig || s.of !== c.seed) bare(s, c, px); return; }
      if (moment(s.v, c)) { PlantView.paint(s.v); PlantView.wake(s.v); land(s, s.v.surface, s.v.shown.wet, s.v.W, s.v.H, px); if (s.fine) { moment(s.fine, c, true); PlantView.paint(s.fine); } }
    }); load();
  }
  // One plant at a time, the open case first, and never while a finger is on the page
  function prepare() {
    job = 0; if (busy()) { job = setTimeout(prepare, 100); return; }
    const px = pixels(), i = missing(px); if (i === undefined) return;
    const s = slots[i], c = S.cases[i]; if (!kinds.has(c.key + '.' + c.seed)) { kind(c); job = setTimeout(prepare, 10); return; }
    const p = Grow.ready(c, kind(c)), e = document.createElement('canvas'); away(i); if (s.v) PlantView.awake.delete(s.v);
    s.v = clock('view', () => Kinds.draw(e, p, Grow.of(c).plant, px)); s.v.clear = true; s.p = p; s.sig = sign(c, px); s.of = c.seed; s.bare = ''; moment(s.v, c, true); clock('paint', () => PlantView.paint(s.v)); s.v.live = true; size(e, px); s.box.replaceChildren(e); land(s, s.v.surface, s.v.shown.wet, s.v.W, s.v.H, px); ready(); job = setTimeout(prepare, 30);
  }

  function tiny(i, e) { const from = one(slots[i].box, 'canvas:not(.land)'); if (!from) return; const x = e.getContext('2d'), l = S.cases[i].l, h = e.width * CH / CW; x.imageSmoothingQuality = 'high'; x.fillStyle = SKY; x.fillRect(0, 0, e.width, e.height); x.globalAlpha = Math.abs(l - 50) / 50 * .85; x.fillStyle = l > 50 ? BRIGHT : DIM; x.fillRect(0, 0, e.width, e.height); x.globalAlpha = 1; x.drawImage(from, 0, e.height - h, e.width, h); }

  // the same for the lists. false: not ready yet
  function snap(i, e) { const s = slots[i], from = s.v && s.of === S.cases[i].seed && s.v.canvas; if (!from) return false; const r = e.getBoundingClientRect(), w = e.width = Math.max(40, Math.round(r.width * devicePixelRatio)), h = e.height = Math.round(w * CH / CW), x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, w, h); return true; }

  const brush = (i, e) => touch(slots[i].v, e);
  function touch(v, e) {
    const B = PlantView.brush; if (!v || calm) return; const r = v.canvas.getBoundingClientRect(), q = [(e.clientX - r.left) * v.W / r.width, (e.clientY - r.top) * v.H / r.height];
    if (B.C !== v) { B.C = v; B.path = [q]; } else B.path.push(q); PlantView.wake(v);
  }
  // a tap pushes it aside, away from the finger: as if a hand passed through the whole plant at that height
  function tap(v, e) { if (!v) return; const r = v.canvas.getBoundingClientRect(), d = e.clientX < r.left + r.width / 2 ? 1 : -1; for (let i = 0; i <= 12; i++) setTimeout(() => touch(v, { clientX: r.left + r.width * (.5 + d * (i / 18 - 1 / 3)), clientY: e.clientY }), i * 16); setTimeout(rest, 240); }
  const rest = () => { PlantView.brush.C = null; PlantView.brush.path = []; };

  function closer(i) {
    const s = slots[i]; if (!s.v || s.fine) return; const e = document.createElement('canvas'), px = pixels(); s.fine = Kinds.draw(e, s.p, Grow.of(S.cases[i]).plant, px * TIMES); s.fine.clear = true; s.fine.signs.S.still = true; moment(s.fine, S.cases[i], true); s.fine.hang = PlantView.hangs(s.fine); PlantView.paint(s.fine); size(e, px * TIMES, TIMES); e.className = 'fine'; s.box.append(e);
  }
  function away(i) { const s = slots[i]; if (s.fine) { s.fine.canvas.remove(); s.fine = null; } }
  // Signs that come or go move by themselves
  PlantView.onframe = () => { if (typeof Shell !== 'undefined' && Shell.tab() === 'lab') for (const s of slots) if (s.v && Signs.restless(s.v)) PlantView.wake(s.v); };
  const slot = c => slots[S.cases.indexOf(c)];
  return { at: i => slots[i].box, sky: i => slots[i].sky, dots, snap, touch, tap, load, ready: c => { const s = slot(c); return !!s.v && s.of === c.seed; }, plant: c => { const s = slot(c); return s.of === c.seed ? { p: s.p, v: s.v } : {}; }, sync, tiny, brush, rest, closer, away, took, has: i => !!slots[i].v, on(b, r) { busy = b; ready = r; } };
})();
