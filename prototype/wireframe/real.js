// The real plants in the cases of the laboratory: which picture, which size, when to draw again. They are made in kinds.js and live in grow.js.
// The other pages show stored pictures (pics.js).
//   load(): prepares plants that are missing;  ready(c), plant(c): the plant of a case, { p, v }, v its PlantView
//   at(i): the picture of case i, an element to put on the page. Before the plant is ready it shows only the soil
//   sync(): brings all three to this moment;  tiny(i, canvas), snap(i, canvas): a small copy, whole or square;  touch(v, e), tap(v, e): the same as brush for any plant, and a single tap;  brush(i, e), rest(): a finger or cursor passes through the plant
//   closer(i), away(): the same plant drawn again with twice the pixels, for zooming in;  took: how long the last plant needed, in ms
const Real = (() => {
  const WIDE = 328, TIMES = 2; // WIDE: the inside of the large case
  const took = { make: 0, view: 0, paint: 0 }, kinds = new Map(), slots = [0, 1, 2].map(i => ({ i, box: Object.assign(document.createElement('div'), { className: 'real' }) }));
  let busy = () => false, ready = () => { }, job = 0;

  // One canvas pixel is about one pixel of the page, also on a phone with a finer screen: the dither has to stay visible. "Finer" is for comparing
  const dots = () => { const k = Math.max(1, Math.round(devicePixelRatio)); return S.finer ? Math.max(1, k - 1) : k; };
  const pixels = () => Math.round(WIDE * scale * devicePixelRatio / dots()) / CW;
  function size(canvas, px, times = 1) { const k = dots() / devicePixelRatio / scale / times; canvas.style.width = Math.round(CW * px) * k + 'px'; canvas.style.height = Math.round(CH * px) * k + 'px'; }
  const clock = (name, f) => { const t = performance.now(), x = f(); took[name] = performance.now() - t; return x; };

  const kind = c => { const id = c.key + '.' + c.seed; if (!kinds.has(id)) kinds.set(id, clock('make', () => Kinds.sibling(c.key, spec(c.key).planet.art, c.seed))); return kinds.get(id); };
  function moment(v, c, all) { // how far it has grown, how wet its soil is, what is wrong with it
    const q = Grow.of(c).plant, wet = Math.round(c.wet / 2.5) / 40, m = v.shown || {}, new_ = all || Math.abs(m.t - q.t) > .002 || Math.abs(m.f - q.f) > .01 || Math.abs(m.s - q.life.s) > .01 || m.wet !== wet || m.care !== q.care.v; Signs.follow(v, q.signs, all); if (!new_) return false;
    v.shown = { t: q.t, f: q.f, s: q.life.s, wet, care: q.care.v }; v.t = q.t; v.fruit = q.f; v.wet = c.wet / 100; v.ps = pose(v.p, v.t, false); return true;
  }
  function bare(s, c, px) {
    const wet = Math.round(c.wet / 2.5) / 40, sig = px + '/' + wet; if (s.bare === sig) return; s.bare = sig; s.sig = ''; away(s.i); if (s.v) PlantView.awake.delete(s.v); s.v = null;
    const e = document.createElement('canvas'), W = e.width = Math.round(CW * px), H = e.height = Math.round(CH * px), x = e.getContext('2d'), im = x.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    d.fill(0xffffffff); const g = Ground.make(W, H, px, { ground: GROUND, surface: { rise: Float32Array.from({ length: CW + 1 }, (_, i) => Ground.wild(i, 77 + s.i)), seed: 77 + s.i, wide: [] }, wet }); Ground.lay(d, g); Ground.open(d, g); x.putImageData(im, 0, 0); size(e, px); s.box.replaceChildren(e);
  }
  const sign = (c, px) => [c.key, c.seed, px].join('/');
  const hollow = c => c.s === 'empty' || c.s === 'ready';
  // which case needs a plant that isn't there yet: the open one first
  const missing = px => [S.at, 0, 1, 2].find(i => !hollow(S.cases[i]) && slots[i].sig !== sign(S.cases[i], px));
  function load() { if (!job && missing(pixels()) !== undefined) job = setTimeout(prepare, 30); }
  function sync() {
    const px = pixels(); slots.forEach((s, i) => {
      const c = S.cases[i]; if (hollow(c)) return bare(s, c, px); if (s.sig !== sign(c, px)) { if (!s.sig || s.of !== c.seed) bare(s, c, px); return; }
      if (moment(s.v, c)) { PlantView.paint(s.v); PlantView.wake(s.v); if (s.fine) { moment(s.fine, c, true); PlantView.paint(s.fine); } }
    }); load();
  }
  // One plant at a time, the open case first, and never while a finger is on the page
  function prepare() {
    job = 0; if (busy()) { job = setTimeout(prepare, 100); return; }
    const px = pixels(), i = missing(px); if (i === undefined) return;
    const s = slots[i], c = S.cases[i]; if (!kinds.has(c.key + '.' + c.seed)) { kind(c); job = setTimeout(prepare, 10); return; }
    const p = Grow.ready(c, kind(c)), e = document.createElement('canvas'); away(i); if (s.v) PlantView.awake.delete(s.v);
    s.v = clock('view', () => Kinds.draw(e, p, Grow.of(c).plant, px)); s.v.clear = true; s.p = p; s.sig = sign(c, px); s.of = c.seed; s.bare = ''; moment(s.v, c, true); clock('paint', () => PlantView.paint(s.v)); s.v.live = true; size(e, px); s.box.replaceChildren(e); ready(); job = setTimeout(prepare, 30);
  }

  function tiny(i, e) { const from = one(slots[i].box, 'canvas'); if (!from) return; const x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, e.width, e.height); x.drawImage(from, 0, 0, e.width, e.height); }

  // the same for the lists: a square, cut a little below the ground. false: not ready yet
  function snap(i, e) { const s = slots[i], from = s.v && s.of === S.cases[i].seed && s.v.canvas; if (!from) return false; const r = e.getBoundingClientRect(), w = e.width = e.height = Math.max(40, Math.round(r.width * devicePixelRatio)), x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(from, 0, 0, from.width, from.width, 0, 0, w, w); return true; }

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
  PlantView.onframe = () => { if (Shell.tab() === 'lab') for (const s of slots) if (s.v && Signs.restless(s.v)) PlantView.wake(s.v); };
  const slot = c => slots[S.cases.indexOf(c)];
  return { at: i => slots[i].box, dots, snap, touch, tap, load, ready: c => { const s = slot(c); return !!s.v && s.of === c.seed; }, plant: c => { const s = slot(c); return s.of === c.seed ? { p: s.p, v: s.v } : {}; }, sync, tiny, brush, rest, closer, away, took, has: i => !!slots[i].v, on(b, r) { busy = b; ready = r; } };
})();
