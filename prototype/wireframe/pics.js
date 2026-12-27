// Pictures of real plants for the lists, the catalogue and the garden. Each is made once, in the background (painter.js), and kept in the browser (IndexedDB).
// They are placed as HTML: an <img> that fills itself as soon as it is about to be seen, so the pages don't have to know how pictures come about.
//   mine(y, size): one of the player's tries;  theirs(key, grower, size): another player's plant;  size: a name in SIZES
//   soil(plants, left, width): the soil under the garden's plants, { y, x }, x their middles;  TALL: height of a picture for its width
//   live(y, box, size): the plant itself, to play its life or to brush it → { v, show(x), el } or null if box is gone by then. For another player's plant y is other(key, grower);  forget(): a new game
const Pics = (() => {
  // A picture always has the proportions of a case (160 x 216), so the roots are in it. w: how wide the plant's part is on the page: drawn dot for dot at that size, scaled down smoothly wherever it is shown smaller.
  // all: only the soil goes on, until it is this wide; it hangs out of its box on both sides. bare: without soil, for the garden, where one piece of soil lies under all
  const SIZES = { list: { w: 171 }, cover: { w: 328, all: 390 }, page: { w: 216, all: 390 }, finish: { w: 262, all: 900 }, garden: { w: 328, bare: true } }, DB = 'cosmic-garden-wireframe-pics', LOOK = 2; // LOOK: raise it when plants are drawn differently
  const urls = new Map(), jobs = new Map(), records = new WeakMap(); let n = 0, busy = false, worker = null, main = false;
  const db = new Promise(done => { try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('pics'); q.onsuccess = () => done(q.result); q.onerror = () => done(null); } catch { done(null); } });
  const ask = async (mode, f) => { const d = await db; if (!d) return null; return new Promise(done => { try { const q = f(d.transaction('pics', mode).objectStore('pics')); q.onsuccess = () => done(q.result); q.onerror = () => done(null); } catch { done(null); } }); };

  // ---- what there is to draw
  const slim = days => days.map(d => ({ c: +d.c.toFixed(3), ...(d.m ? { m: d.m } : {}) }));
  function record(y) {
    const c = y.c || y.at !== undefined && S.cases[y.at]; if (c) { Grow.now(c); return { care: Case.pack(Grow.of(c).plant).care, days: slim(c.days), len: c.s === 'done' ? c.days.length : age(c), end: c.s === 'dead' ? 'dead' : '', full: spec(c.key).days }; }
    if (!records.has(y)) records.set(y, { care: y.care, days: slim(y.days), end: y.end || '', full: spec(y.key).days }); return records.get(y);
  }
  const TALL = CH / CW, px = w => Math.max(16, Math.round(w * scale * devicePixelRatio / Real.dots())) / CW, one_ = () => Real.dots() / devicePixelRatio / scale; // one_: a dot, in pixels of the page
  const side = (size, p) => { const { w, all } = SIZES[size]; return all ? Math.ceil((all - w) / 2 / one_()) : 0; }, place = (w, p, s) => `width:${((Math.round(CW * p) + 2 * s) * one_() / w * 100).toFixed(3)}%;margin-left:${(-s * one_() / w * 100).toFixed(3)}%`;
  const img = (job, id, cls, style) => { const url = urls.get(id); if (!url) jobs.set(id, { id, ...job }); return `<img class="pi${cls}${url ? '' : ' wait'}" alt="" draggable="false" style="${style}" ${url ? `src="${url}"` : `data-pic="${id}"`}>`; };
  function html(key, v, rec, size, small) {
    const { w, bare } = SIZES[size], p = px(w), s = side(size, p), id = [LOOK, key, v, size, Math.round(p * CW), h32(JSON.stringify(rec))].join('.'), W = Math.round(p * CW) + 2 * s;
    return img({ key, art: spec(key).planet.art, v, rec, px: p, ...(bare ? { side: 'none' } : s ? { side: s } : {}) }, id, small ? ' sm' : bare ? ' bare' : '', (small ? 'width:100%' : place(w, p, s)) + `;aspect-ratio:${W}/${Math.round(p * CH)}`);
  }
  function soil(plants, left, width) {
    const { w } = SIZES.garden, p = px(w), W = Math.round(width / one_()), H = Math.round(CH * p), l = plants.map(({ y, x }) => ({ key: y.key, art: spec(y.key).planet.art, v: y.seed, from: Math.round((x - w / 2 - left) / one_()) }));
    const at = Math.round(left / one_()); return img({ soil: l, W, H, px: p, at }, [LOOK, 'soil', W, H, at, h32(JSON.stringify(l))].join('.'), '', `width:${W * one_()}px;aspect-ratio:${W}/${H}`);
  }
  // A plant that is still growing is copied from its case: it changes all the time
  function mine(y, size, small) { const i = y.at ?? S.cases.indexOf(y.c); return i >= 0 && S.cases[i].s === 'grow' && size === 'list' ? `<canvas class="pi sm" data-case="${i}"></canvas>` : html(y.key, y.seed, record(y), size, small); }
  const other = (key, g) => ({ key, seed: 'p' + g.v, rec: { days: [{ c: +g.q.toFixed(3) }] } }), theirs = (key, g, size, small) => { const o = other(key, g); return html(key, o.seed, o.rec, size, small); };

  // ---- filling them in
  const eye = new IntersectionObserver(l => l.forEach(e => { if (e.isIntersecting) { want.add(e.target); next(); } else want.delete(e.target); }), { scrollMargin: '300px' }), want = new Set();
  const show = (id, blob) => { if (!urls.has(id)) urls.set(id, URL.createObjectURL(blob)); jobs.delete(id); for (const e of many(document, `[data-pic="${id}"]`)) { eye.unobserve(e); want.delete(e); e.src = urls.get(id); e.classList.remove('wait'); delete e.dataset.pic; } };
  function copy(e) { if (!e.isConnected) return; if (!Real.snap(+e.dataset.case, e)) setTimeout(copy, 200, e); }
  const meet = e => { if (e.nodeType !== 1) return; for (const x of [e, ...e.querySelectorAll('[data-pic],[data-case]')]) if (x.dataset.pic) urls.has(x.dataset.pic) ? show(x.dataset.pic) : eye.observe(x); else if (x.dataset.case) copy(x); };
  new MutationObserver(l => l.forEach(m => m.addedNodes.forEach(meet))).observe($('ph'), { childList: true, subtree: true });
  async function next() {
    if (busy) return; const e = [...want].find(x => { if (x.isConnected) return true; want.delete(x); eye.unobserve(x); return false; }); if (!e) return; busy = true; const id = e.dataset.pic, job = jobs.get(id);
    let blob = await ask('readonly', s => s.get(id)); if (!blob && job) { blob = await make(job); if (blob) ask('readwrite', s => s.put(blob, id)); }
    if (blob) show(id, blob); else { want.delete(e); eye.unobserve(e); } busy = false; next();
  }
  // In the worker; where a browser doesn't allow that, on the page, one at a time
  function start() {
    const list = many(document, 'script[src]').map(s => s.src), upto = list.findIndex(s => s.endsWith('/past.js'));
    return worker = new Promise(done => { try { const w = new Worker('painter.js'); w.onmessage = e => done(e.data.ready ? w : null); w.onerror = () => done(null); w.postMessage({ scripts: list.slice(0, upto + 1) }); } catch { done(null); } }).then(w => { main = !w; return w; });
  }
  async function make(job) {
    const w = await (worker || start()); n++;
    if (w) return new Promise(done => { w.onmessage = e => { if (e.data.error) console.error('A picture failed: ' + e.data.error); else Pics.ms = e.data.ms; done(e.data.blob); }; w.postMessage(job); });
    await new Promise(r => setTimeout(r, 60)); const c = document.createElement('canvas'), t = performance.now(); try { Past.picture(c, job); } catch (e) { console.error(e); return null; } Pics.ms = performance.now() - t; return new Promise(r => c.toBlob(r));
  }

  // ---- the plant itself. It takes a moment to prepare, so the picture stays until then
  const rest = ms => new Promise(r => setTimeout(r, ms));
  async function live(y, box, size, go = () => true) {
    await rest(30); if (!box.isConnected || !go()) return null; const p = Kinds.sibling(y.key, spec(y.key).planet.art, y.seed); await rest(10); if (!box.isConnected || !go()) return null;
    const { w, bare } = SIZES[size], c = document.createElement('canvas'), k = px(w), s = side(size, k), q = Past.player(c, p, y.rec || record(y), k, bare || s > 0); q.v.live = true; q.el = c; c.className = 'pi'; c.style.cssText = place(w, k, 0);
    if (s) { const b = q.el = document.createElement('div'), g = document.createElement('canvas'), W = q.v.W + 2 * s; Past.around(g, q.v, s); b.className = 'pi'; b.style.cssText = place(w, k, s); g.className = 'pi'; g.style.width = '100%'; c.style.cssText = `position:absolute;top:0;left:${s / W * 100}%;width:${q.v.W / W * 100}%`; b.append(g, c); }
    q.drop = () => PlantView.awake.delete(q.v); return q;
  }
  return { SIZES, TALL, mine, theirs, soil, other, live, ms: 0, made: () => n, inPage: () => main, forget: async () => { await ask('readwrite', s => s.clear()); } };
})();
