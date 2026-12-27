// Pictures of real plants for the lists, the catalogue and the garden. Each is made once, in the background (painter.js), and kept in the browser (IndexedDB).
// They are placed as HTML: an <img> that fills itself as soon as it is about to be seen, so the pages don't have to know how pictures come about.
//   mine(y, size): one of the player's tries;  theirs(key, grower, size): another player's plant;  size: a name in SIZES
//   live(y, box, size): the plant itself, to play its life or to brush it → { v, show(x) } or null if box is gone by then. For another player's plant y is other(key, grower);  forget(): a new game
const Pics = (() => {
  // w: how wide on the page. It is drawn dot for dot at that size; wherever it is shown smaller, it is scaled down smoothly
  const SIZES = { list: { w: 171 }, cover: { w: 356 }, page: { w: 292 }, garden: { w: 328, flat: true } }, DB = 'cosmic-garden-wireframe-pics', LOOK = 1; // LOOK: raise it when plants are drawn differently
  const urls = new Map(), jobs = new Map(), records = new WeakMap(); let n = 0, busy = false, worker = null, main = false;
  const db = new Promise(done => { try { const q = indexedDB.open(DB, 1); q.onupgradeneeded = () => q.result.createObjectStore('pics'); q.onsuccess = () => done(q.result); q.onerror = () => done(null); } catch { done(null); } });
  const ask = async (mode, f) => { const d = await db; if (!d) return null; return new Promise(done => { try { const q = f(d.transaction('pics', mode).objectStore('pics')); q.onsuccess = () => done(q.result); q.onerror = () => done(null); } catch { done(null); } }); };

  // ---- what there is to draw
  const slim = days => days.map(d => ({ c: +d.c.toFixed(3), ...(d.m ? { m: d.m } : {}) }));
  function record(y) {
    const c = y.c || y.at !== undefined && S.cases[y.at]; if (c) { Grow.now(c); return { care: Case.pack(Grow.of(c).plant).care, days: slim(c.days), len: c.s === 'done' ? c.days.length : age(c), end: c.s === 'dead' ? 'dead' : '', full: spec(c.key).days }; }
    if (!records.has(y)) records.set(y, { care: y.care, days: slim(y.days), end: y.end || '', full: spec(y.key).days }); return records.get(y);
  }
  const px = w => Math.max(16, Math.round(w * scale * devicePixelRatio / Real.dots())) / CW, wide = (w, p) => Math.round(CW * p) * Real.dots() / devicePixelRatio / scale / w * 100;
  function html(key, v, rec, size, small) {
    const { w, flat } = SIZES[size], p = px(w), id = [LOOK, key, v, size, Math.round(p * CW), h32(JSON.stringify(rec))].join('.'), url = urls.get(id); if (!url) jobs.set(id, { id, key, art: spec(key).planet.art, v, rec, px: p, flat: !!flat });
    return `<img class="pi${small ? ' sm' : ''}${url ? '' : ' wait'}" alt="" draggable="false" style="width:${small ? 100 : wide(w, p).toFixed(3)}%" ${url ? `src="${url}"` : `data-pic="${id}"`}>`;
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
    const { w, flat } = SIZES[size], c = document.createElement('canvas'), k = px(w), q = Past.player(c, p, y.rec || record(y), k, flat); c.className = 'pi'; c.style.width = wide(w, k) + '%'; q.canvas = c; q.v.live = true; q.drop = () => PlantView.awake.delete(q.v); return q;
  }
  return { SIZES, mine, theirs, other, live, ms: 0, made: () => n, inPage: () => main, forget: async () => { await ask('readwrite', s => s.clear()); } };
})();
