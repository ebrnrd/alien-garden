// A life that is over, or the life so far: how a plant looked at any moment. Used by the page and by the worker that makes the pictures (painter.js), so nothing here touches the page.
// rec: { care, days: [{ c, m }], len, end, full }, as kept by grow.js. care: its diary of care (Case.pack). m: how it was when that day ended: { t, f, s, g signs, l what it lost }
//      Without care the life is invented from c, how well each day went (0..1): the example history and the plants of the other players, who only have a result.
//   open(rec, p): → { care, at(x) }, x in days;  mark(q): m;  player(canvas, p, rec, px, glass, over): a plant to look at at any moment → { v, show(x) }
//   glass: the soil itself is see-through, only the plant with its roots is drawn. The soil is a picture of its own behind it, so it can go on past the plant, or lie under many:
//   over: the soil lies in front of the stems and roots, so nothing of them is seen below its surface
//   ground(canvas, parts, W, H, px, seed, at): that soil, W dots wide; at: how many dots of it come before, so the next piece goes on where the last one ended. parts: { surface, from }: under a plant whose left edge is at from (dots), the soil has the shape that plant needs
const Past = (() => {
  const FRUIT = .2, AT = 2 / 7, EDGE = .35, hash = s => (h32('past:' + s) % 9973) / 9973, lerp = (a, b, k) => a + (b - a) * k, short = x => Math.round(x * 1000) / 1000;
  function mark(q) {
    const g = {}, { life } = q; for (const k in q.signs) if (q.signs[k] > .02) g[k] = short(q.signs[k]);
    return { t: q.t, f: q.f, s: short(life.s), g, ...(Object.keys(life.low).length || life.fallen.size ? { l: { low: { ...life.low }, cap: { ...life.cap }, fallen: [...life.fallen] } } : {}) };
  }
  // Days that went badly get mistakes that add up to that result, always the same ones for the same plant
  function invent(rec, p) {
    const care = Care.make(), n = rec.days.length, id = p.seed, tol = p.gen.tol, ripe = !p.uplan.none, all = rec.end ? rec.full : n, keys = ['temp', 'light', 'water', 'hum'].sort((a, b) => hash(id + a) - hash(id + b)), end = i => { const x = (i + 1) / all, a = ripe ? 1 - FRUIT : 1; return { t: Math.min(1, x / a), f: ripe ? Math.max(0, Math.min(1, (x - a) / FRUIT)) : 0 }; };
    const days = rec.days.map((d, i) => {
      let left = (1 - d.c) * Life.LIMIT; const g = {}, from = i ? end(i - 1).t : 0; for (const k of keys) Care.set(care, k, 0, from);
      for (const k of keys) { if (left < .05) break; const side = hash(id + k + 'side') < .5 ? -1 : 1; let x = 0; while (x < 1 && Math.abs(Care.harm(k, x, tol[k])) < Math.min(1, left)) x += .02; Care.set(care, k, side * Math.min(1, x), from); left -= Math.min(1, left); const a = Math.abs(Care.harm(k, x, tol[k])); g[Case.SIGNS[k][side < 0 ? 0 : 1]] = a <= AT ? EDGE * a / AT : EDGE + (1 - EDGE) * (a - AT) / (1 - AT); }
      return { m: { ...end(i), s: rec.end === 'dead' ? Math.max(0, Math.min(1, (n - 1 - i) / 2)) : 1, g } };
    });
    return { care, days };
  }
  function open(rec, p) {
    const { care, days } = rec.care ? { care: Case.unpack({ care: rec.care, life: { fallen: [] } }).care, days: rec.days } : invent(rec, p), n = days.length, len = rec.len || n, start = { t: 0, f: 0, s: 1, g: {} };
    return { care, len, at(x) {
      const i = Math.max(0, Math.min(n - 1, Math.ceil(x - 1e-6) - 1)), a = i ? days[i - 1].m : start, b = days[i].m, k = Math.max(0, Math.min(1, (x - i) / Math.max(.01, Math.min(1, len - i)))), s = lerp(a.s, b.s, k), g = {};
      for (const q in { ...a.g, ...b.g }) g[q] = lerp(a.g[q] || 0, b.g[q] || 0, k); let low = s; for (let j = 0; j < i; j++) low = Math.min(low, days[j].m.s);
      return { t: lerp(a.t, b.t, k), f: lerp(a.f, b.f, k), s, low, dead: s <= 0, signs: g, lost: k < 1 && a.l || (k < 1 ? null : b.l) };
    } };
  }
  const GLASS = 0xff030201, open_ = Ground.open; Ground.open = (d, g) => { open_(d, g); if (g.glass) for (let o = g.first * g.W; o < d.length; o++) if (d[o] === GLASS) d[o] = 0; }; // a colour no plant has
  function settle(v, glass, over) { const s = Ground.shape(v.base), g = Ground.make(v.W, v.H, v.PX, { ground: GROUND, surface: s, dim: Ground.dim, wet: .5 }); for (let o = 0; o < g.back.length; o++) if (g.back[o]) { if (glass) g.back[o] = GLASS; if (over) g.veil[o] = 1; } g.glass = glass; Object.assign(v, { surface: s, ground: g, groundKey: Ground.dim + ':0.5', groundOf: v.p.roots }); } // as PlantView would keep it
  function ground(canvas, parts, W, H, px, seed, at = 0, wet = .5) {
    const rise = new Float32Array(Math.ceil(W / px) + 3), many = parts.length > 1, [full, none] = many ? [30, 51] : [CW / 2, CW / 2 + 12], wild = i => Ground.wild(i + at / px, seed);
    for (let i = 0; i < rise.length; i++) {
      let best = null, d = 1e9; for (const q of parts) { const e = Math.abs(i - q.from / px - CW / 2); if (e < d) { d = e; best = q; } } let r = wild(i);
      if (d < none) { const u = Math.max(0, Math.min(CW - .001, i - best.from / px)), j = Math.floor(u), a = best.surface.rise; r = lerp(r, lerp(a[j], a[j + 1], u - j), d < full ? 1 : (none - d) / (none - full)); } rise[i] = r;
    }
    canvas.width = W; canvas.height = H; const x = canvas.getContext('2d'), im = x.createImageData(W, H); Ground.lay(new Uint32Array(im.data.buffer), Ground.make(W, H, px, { ground: GROUND, surface: { rise, seed, wide: [] }, wet })); x.putImageData(im, 0, 0);
  }
  // the soil of one plant, going on for side dots to the left and right
  const around = (canvas, v, side) => ground(canvas, [{ surface: v.surface, from: side }], v.W + 2 * side, v.H, v.PX, v.surface.seed, 0, v.wet_);
  function player(canvas, p, rec, px, glass, over) {
    const o = open(rec, p), q = { t: 0, f: 0, care: o.care, life: Life.make(), signs: {} }, v = Kinds.draw(canvas, p, q, px), life = v.p.life.life; v.clear = true; v.wet = .5;
    if (glass || over) settle(v, glass, over);
    return { v, len: o.len, show(x) {
      const m = o.at(x), l = m.lost || { low: {}, cap: {}, fallen: [] }; Object.assign(life, { dead: m.dead, low: { ...l.low }, cap: { ...l.cap }, fallen: new Set(l.fallen), s: m.low }); v.t = m.t; v.fruit = m.f;
      // the leaves it had lost by then, also when it recovered since
      v.fallen = []; v.all.forEach(z => { z.lost = false; }); v.ps = pose(v.p, v.t, false); PlantView.wilt(v); if (life.s !== m.s) { life.s = m.s; PlantView.wilt(v); }
      Signs.follow(v, m.signs, true); v.hang = PlantView.hangs(v); PlantView.awake.delete(v); PlantView.paint(v);
    } };
  }
  // a finished picture; job: { key, art, v, rec, x, px, side }: one plant, with side: over soil that goes on to both sides, side 'none': without soil; or { soil: [{ key, art, v, from }], W, H, px }: only the soil under many plants
  function picture(canvas, job) {
    if (job.soil) return ground(canvas, job.soil.map(s => ({ from: s.from, surface: Ground.shape(Kinds.sibling(s.key, s.art, s.v)) })), job.W, job.H, job.px, 7, job.at);
    const wide = job.side > 0, c = wide ? new OffscreenCanvas(1, 1) : canvas, q = player(c, Kinds.sibling(job.key, job.art, job.v), job.rec, job.px, job.side !== undefined, job.over); q.v.signs.S.still = true; q.show(job.x ?? q.len); PlantView.awake.delete(q.v);
    if (wide) { around(canvas, q.v, job.side); canvas.getContext('2d').drawImage(c, job.side, 0); }
  }
  return { mark, open, player, around, picture };
})();
