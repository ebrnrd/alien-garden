// Garden: what comes after a plant is grown (docs/game_experience.md, "Finishing a plant"). Uses the page's S, ui, look, ask, diary...
//   finish(U):  the plant in this case gets its letters and moves to the garden;  open(): the garden, all finished plants side by side as they looked that day
//   seeds(U):   pick a seed planted before and plant it again;  known(): those seeds, newest first, each with its best letter
// A plant in S.past that has q.grade is in the garden: it also keeps q.end, everything needed to draw it.
'use strict';
const Garden = (() => {
  const $ = id => document.getElementById(id), PX_ = 1.5, BIG = 2.25, BELOW = 26, ORDER = 'SABCD', drawn = new Map(); let turn = 0;
  const kept = () => S.past.filter(q => q.grade), letter = (g, cls) => el('b', 'letter ' + (cls || ''), g);
  function paint(canvas, q, px) { const p = Case.plant(q.seed), e = Case.unpack(q.end), v = look(canvas, p, e, px); v.wet = 0.5; v.signs.S.still = true; v.ps = pose(v.p, v.t, false); v.hang = PlantView.hangs(v); PlantView.paint(v); v.end = e; return v; }
  function cut(q, px) { const box = el('div', 'cut'), c = el('canvas'); box.style.height = Math.round((GROUND + BELOW) * px) + 'px'; box.style.width = Math.round(CW * px) + 'px'; c.setAttribute('role', 'img'); c.setAttribute('aria-label', title(q)); box.append(c); return [box, c]; }

  // ---- evaluation: once, and for good. Otherwise it could be asked again after every turn of a knob
  async function finish(U) {
    const c = S.cases[U.i], q = c.plant, ready = () => c.plant === q && !q.life.dead && Case.grown(q, U.p, U.view); if (!ready() || !await ask('Evaluate this plant? It moves to your garden and the case is free again.', 'Evaluate') || !ready()) return;
    const grade = Grade.of(q, U.p.gen.tol), end = Case.pack({ t: q.t, f: q.f, life: q.life, care: q.care, signs: q.signs }); await picture(U); if (!ready()) return; remove(U.i, { grade, end }); result(U, S.past[S.past.length - 1]);
  }
  function result(U, q) {
    const d = $('result'), [box, c] = cut(q, BIG), side = el('div', 'side'), name = el('input'), row = (t, g) => { const r = el('p'); r.append(el('span', '', t), letter(g)); return r; }, act = (t, f) => { const b = el('button', '', t); b.onclick = () => { d.close(); f(); }; return b; };
    name.maxLength = 40; name.placeholder = 'Give it a name'; name.setAttribute('aria-label', 'Its name'); name.value = q.name; name.oninput = () => { q.name = name.value.trim(); saveSoon(); };
    const acts = el('div', 'acts'); acts.append(act('See the garden', open), act('Plant the same seed again', () => plantIn(U.i, q)), act('Close', () => {})); const big = letter(q.grade.all, 'big'); big.setAttribute('aria-label', 'Evaluation: ' + q.grade.all);
    side.append(big, row('How it grew', q.grade.grew), row('How it is now', q.grade.now), name, acts); d.replaceChildren(box, side); d.showModal(); paint(c, q, BIG);
  }

  // ---- the garden
  function open() {
    const list = kept(), box = $('plants'), mine = ++turn, todo = []; drawn.clear(); box.replaceChildren(); $('garden').showModal(); if (!list.length) { box.append(el('p', 'hint', 'Nothing here yet. A plant can move here once it is fully grown.')); return; }
    for (const q of list) { const b = el('button', 'plot'), [pic, c] = cut(q, PX_), foot = el('span', 'sign'); foot.append(letter(q.grade.all), el('span', '', title(q))); b.append(pic, foot); b.onclick = () => { $('garden').close(); $('diary').showModal(); diary(q); }; box.append(b); todo.push([c, q]); }
    const next = () => { const z = todo.shift(); if (!z || mine !== turn || !$('garden').open) return; const v = paint(z[0], z[1], PX_); drawn.set(z[1].id, v); PlantView.feel(v); Zoom.watch(z[0].parentNode, () => ({ v, p: v.base, q: v.end, px: PX_ })); setTimeout(next, 0); }; next();      // one at a time; the cursor brushes them or zooms in (Zoom)
  }

  // ---- the same seed again
  function known() {
    const seeds = new Map(); for (const q of [...S.past].reverse()) { const k = seeds.get(q.seed); if (!k) seeds.set(q.seed, { last: q, best: q.grade?.all, tries: 1 }); else { k.tries++; if (q.grade && (!k.best || ORDER.indexOf(q.grade.all) < ORDER.indexOf(k.best))) k.best = q.grade.all; } } return [...seeds.values()];
  }
  let urls = [];
  function seeds(U) {
    const d = $('seeds'), box = $('packets'); urls.forEach(URL.revokeObjectURL); urls = []; box.replaceChildren(...known().map(k => {
      const q = k.last, b = el('button', 'packet'), pic = el('div', 'pic'), last = q.log[q.log.length - 1].day; b.append(pic, el('span', '', base(q)), el('span', 'hint', (k.best ? 'best: ' + k.best : 'never finished') + ', planted ' + (k.tries > 1 ? k.tries + ' times' : 'once'))); b.onclick = () => { d.close(); plantIn(U.i, q); };
      (async () => { let blob = null; for (let i = last; i > 0 && i > last - 3 && !blob; i--) blob = await Pics.get(q.id + ':' + i); if (!blob) { pic.textContent = 'No picture'; return; } const im = el('img'), u = URL.createObjectURL(blob); urls.push(u); im.alt = ''; im.src = u; pic.append(im); })(); return b;
    })); d.showModal();
  }
  for (const id of ['garden', 'seeds']) $(id).querySelector('.close').onclick = () => $(id).close(); $('bGarden').onclick = open; $('garden').addEventListener('close', () => { for (const v of drawn.values()) { PlantView.unfeel(v); PlantView.awake.delete(v); } drawn.clear(); $('plants').replaceChildren(); });
  return { finish, open, seeds, known, kept };
})();
