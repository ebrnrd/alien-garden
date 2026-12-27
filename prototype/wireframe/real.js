// The real plants, from ../shared and ../planets, in the cases of the laboratory. They are only used here, never changed.
// So far they only grow: how well a plant is kept doesn't show on it yet, and all other pages still draw the simple stand-ins.
//   at(i): the picture of case i, an element to put on the page. Before the plant is ready it shows only the soil
//   sync(): brings all three to this moment;  tiny(i, canvas): a small copy;  brush(i, e), rest(): a finger or cursor passes through the plant
//   closer(i), away(): the same plant drawn again with twice the pixels, for zooming in;  took: how long the last plant needed, in ms
const Real = (() => {
  const WIDE = 328, TIMES = 2, FRUIT = .2; // WIDE: the inside of the large case. FRUIT: the last part of the days goes into fruit, if the plant bears any
  const PLANETS = ['rain', 'fog', 'wind', 'wind'], ODD = 6; // the planets of the wireframe borrow the plants of the three that have recipes. Every sixth plant follows none
  const took = { make: 0, view: 0, paint: 0 }, kinds = new Map(), slots = [0, 1, 2].map(i => ({ i, box: Object.assign(document.createElement('div'), { className: 'real' }) }));
  let busy = () => false, ready = () => { }, job = 0;

  // One canvas pixel is about one pixel of the page, also on a phone with a finer screen: the dither has to stay visible. "Finer" is for comparing
  const dots = () => { const k = Math.max(1, Math.round(devicePixelRatio)); return S.finer ? Math.max(1, k - 1) : k; };
  const pixels = () => Math.round(WIDE * scale * devicePixelRatio / dots()) / CW;
  function size(canvas, px, times = 1) { const k = dots() / devicePixelRatio / scale / times; canvas.style.width = Math.round(CW * px) * k + 'px'; canvas.style.height = Math.round(CH * px) * k + 'px'; }
  const clock = (name, f) => { const t = performance.now(), x = f(); took[name] = performance.now() - t; return x; };

  function kind(key) {
    if (kinds.has(key)) return kinds.get(key); const q = spec(key), P = Recipes.PLANETS[PLANETS[q.planet.art]], i = q.i;
    const p = clock('make', () => Recipes.grow(P, i % ODD === ODD - 1 ? null : P.recipes[(i - Math.floor(i / ODD) + q.n) % P.recipes.length], 'wireframe-' + key)); kinds.set(key, p); return p;
  }
  function view(canvas, p, dead, px) {
    const v = PlantView.create(canvas, p, p.plan, { rows: CH, px, t: 0, ...(dead ? { care: Care.make(), life: { ...Life.make(), s: 0, dead: true } } : {}) });
    FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); v.clear = true; return v;
  }
  function moment(v, p, c) { // how far it has grown, and how wet its soil is
    const x = len(tryOf(c)) / spec(c.key).days, a = p.uplan.none ? 1 : 1 - FRUIT, t = Math.min(1, x / a), f = p.uplan.none ? 0 : cl((x - a) / FRUIT), wet = c.wet / 100;
    if (v.t === t && v.fruit === f && v.wet === wet && v.set) return false;
    if (v.t !== t || v.fruit !== f || !v.set) { v.t = t; v.fruit = f; v.ps = pose(v.p, t, false); v.set = true; } v.wet = wet; return true;
  }
  function bare(s, c, px) {
    const wet = Math.round(c.wet / 2.5) / 40, sig = px + '/' + wet; if (s.bare === sig) return; s.bare = sig; s.sig = ''; away(s.i); if (s.v) PlantView.awake.delete(s.v); s.v = null;
    const e = document.createElement('canvas'), W = e.width = Math.round(CW * px), H = e.height = Math.round(CH * px), x = e.getContext('2d'), im = x.createImageData(W, H), d = new Uint32Array(im.data.buffer);
    d.fill(0xffffffff); const g = Ground.make(W, H, px, { ground: GROUND, surface: { rise: Float32Array.from({ length: CW + 1 }, (_, i) => Ground.wild(i, 77 + s.i)), seed: 77 + s.i, wide: [] }, wet }); Ground.lay(d, g); Ground.open(d, g); x.putImageData(im, 0, 0); size(e, px); s.box.replaceChildren(e);
  }
  const sign = (c, px) => [c.key, c.seed, c.s === 'dead', px].join('/');
  const hollow = c => c.s === 'empty' || c.s === 'ready';
  function sync() {
    const px = pixels(); let wait = false;
    slots.forEach((s, i) => {
      const c = S.cases[i]; if (hollow(c)) return bare(s, c, px);
      if (s.sig !== sign(c, px)) { if (!s.sig) bare(s, c, px); wait = true; return; }
      if (moment(s.v, s.p, c)) { PlantView.paint(s.v); PlantView.wake(s.v); if (s.fine) { moment(s.fine, s.p, c); PlantView.paint(s.fine); } }
    });
    if (wait && !job) job = setTimeout(prepare, 30);
  }
  // One plant at a time, the open case first, and never while a finger is on the page
  function prepare() {
    job = 0; if (busy()) { job = setTimeout(prepare, 100); return; }
    const px = pixels(), i = [S.at, 0, 1, 2].find(i => !hollow(S.cases[i]) && slots[i].sig !== sign(S.cases[i], px)); if (i === undefined) return;
    const s = slots[i], c = S.cases[i]; if (!kinds.has(c.key)) { kind(c.key); job = setTimeout(prepare, 10); return; }
    const p = kind(c.key), e = document.createElement('canvas'); away(i); if (s.v) PlantView.awake.delete(s.v);
    s.v = clock('view', () => view(e, p, c.s === 'dead', px)); s.p = p; s.sig = sign(c, px); s.bare = ''; moment(s.v, p, c); clock('paint', () => PlantView.paint(s.v)); size(e, px); s.box.replaceChildren(e); ready(); job = setTimeout(prepare, 30);
  }

  function tiny(i, e) { const from = one(slots[i].box, 'canvas'); if (!from) return; const x = e.getContext('2d'); x.imageSmoothingQuality = 'high'; x.clearRect(0, 0, e.width, e.height); x.drawImage(from, 0, 0, e.width, e.height); }

  function brush(i, e) {
    const v = slots[i].v, B = PlantView.brush; if (!v || calm) return; const r = v.canvas.getBoundingClientRect(), q = [(e.clientX - r.left) * v.W / r.width, (e.clientY - r.top) * v.H / r.height];
    if (B.C !== v) { B.C = v; B.path = [q]; } else B.path.push(q); PlantView.wake(v);
  }
  const rest = () => { PlantView.brush.C = null; PlantView.brush.path = []; };

  function closer(i) {
    const s = slots[i]; if (!s.v || s.fine) return; const e = document.createElement('canvas'), px = pixels(); s.fine = view(e, s.p, S.cases[i].s === 'dead', px * TIMES); moment(s.fine, s.p, S.cases[i]); PlantView.paint(s.fine); size(e, px * TIMES, TIMES); e.className = 'fine'; s.box.append(e);
  }
  function away(i) { const s = slots[i]; if (s.fine) { s.fine.canvas.remove(); s.fine = null; } }
  return { at: i => slots[i].box, sync, tiny, brush, rest, closer, away, took, has: i => !!slots[i].v, on(b, r) { busy = b; ready = r; } };
})();
