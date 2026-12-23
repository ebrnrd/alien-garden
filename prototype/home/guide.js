// Guide: what is wrong with this plant? One page per problem: the same plant healthy and badly kept, drawn by the plant generator, with the same spots numbered on both.
// Wireframe on purpose: no look of its own yet (docs/game_experience.md, "The guide"). Guide.open(key) shows it in the page's #guide dialog.
'use strict';
const Guide = (() => {
  const EXAMPLES = ['guide470', 'guide236', 'guide571'], PX = 2.25, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Only signs that can be seen in the drawings. spots: which part each note points at. like: [another page, how to tell them apart]
  const PAGES = [
    ['light', -1, 'Too dark', [['stem', 'Stems long and thin, all leaning to one side'], ['leaf', 'Leaves turned the same way'], ['root', 'Smaller roots'], ['flower', 'Few or no flowers']], [['temp1', 'Too hot also stretches the stems, but the roots stay large.']]],
    ['light', 1, 'Too bright', [['stem', 'Short stems, everything close together'], ['leaf', 'Bleached patches, most at the top'], ['root', 'Roots as large as ever']], [['temp-1', 'Too cold also keeps it small, but the roots are small too.'], ['soil-1', 'In poor soil whole leaves turn pale, the oldest first. Bleaching comes in patches, from the top.']]],
    ['water', -1, 'Too dry', [['leaf', 'Leaves hang straight down. They rise again soon after watering'], ['stem', 'Fleshy stems get thinner and creased'], ['root', 'Shrunken root tips'], ['flower', 'No flowers']], [['temp-1', 'In the cold the leaves close up instead of hanging, and turn blue.']]],
    ['water', 1, 'Too wet', [['root', 'Few roots, dark and rotting'], ['stem', 'A dark, soaked stain rising from the soil'], ['flower', 'Few or no flowers']], [['soil1', 'Soil that is too rich also hurts the roots, but only their tips, and there is no stain.']]],
    ['temp', -1, 'Too cold', [['leaf', 'Leaves fold up against the stem and turn a dull blue from the tips'], ['stem', 'Short stems, the whole plant is small'], ['root', 'Smaller roots'], ['flower', 'Few or no flowers']], [['light1', 'Too bright also keeps it small, but it leaves pale patches, not blue ones.']]],
    ['temp', 1, 'Too hot', [['stem', 'Stems a little longer and thinner'], ['leaf', 'Burnt edges and tips'], ['flower', 'Buds dry up before they open'], ['root', 'Large roots']], [['light-1', 'Too dark stretches the stems much more, and the roots stay small.']]],
    ['hum', -1, 'Air too dry', [['leaf', 'Leaves roll up'], ['stem', 'Cracks in the stems, wood splits along the grain'], ['flower', 'Buds dry up before they open'], ['root', 'Normal roots']], [['water-1', 'A thirsty plant lets its leaves hang, but they stay open. Cracks always mean dry air.']]],
    ['hum', 1, 'Air too damp', [['stem', 'Mould on the stems. Everything else looks healthy']], [['water1', 'Too much water stains the plant from the soil up, and the roots rot.']]],
    ['soil', -1, 'Soil too poor', [['leaf', 'Leaves turn pale, the oldest first, with dark veins'], ['stem', 'Thinner, shorter stems'], ['flower', 'Few or no flowers'], ['root', 'Thin, sparse roots']], [['light1', 'Too bright bleaches patches, most at the top, and the plant still flowers.']]],
    ['soil', 1, 'Soil too rich', [['root', 'Burnt root tips, with salt crystals when it is bad'], ['leaf', 'Large leaves'], ['flower', 'Few or no flowers']], [['water1', 'Too wet rots whole roots, and a dark stain rises up the stems.']]],
  ].map(([k, x, name, notes, like]) => ({ id: k + x, k, x, name, notes, like }));
  const TOL = { light: 'medium', water: 'medium', temp: 'medium', hum: 'medium' }, plants = new Map(), plant = i => { if (!plants.has(i)) plants.set(i, Case.plant(EXAMPLES[i])); return plants.get(i); };
  let at = PAGES[0], which = 0, young = false, ui = null;

  function draw(canvas, p, page) {
    const care = Care.make(), t = young ? 0.5 : 1; if (page) Care.set(care, page.k, page.x, 0, true);
    const v = PlantView.create(canvas, p, p.plan, { rows: CH, px: PX, t, care, life: Life.make(), tol: TOL }); v.fruit = 0; FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); if (page) { Signs.attach(v); v.signs.S.still = true; Signs.follow(v, { [Case.SIGNS[page.k][page.x < 0 ? 0 : 1]]: 1 }, true); } v.ps = pose(v.p, t, false); v.hang = PlantView.hangs(v); PlantView.paint(v); return v;
  }
  // the same leaf, stem piece, root and flower on both drawings, so a number means the same thing on each
  function spots(p, good, bad) {
    const g = good.ps.g, segs = p.segs, leaf = bad.list.map((l, i) => [i, Math.min(l.k * l.map.reach, 1.5 * good.list[i].k * good.list[i].map.reach)]).filter(([i]) => bad.list[i].k > 0.12 && good.list[i].k > 0.12).sort((a, b) => b[1] - a[1])[0];
    let stem = -1, most = 0; segs.forEach((s, i) => { const len = Math.hypot(bad.ps.ex[i] - bad.ps.ax[i], bad.ps.ey[i] - bad.ps.ay[i]); if (!s.stub && (good.ps.ay[i] + good.ps.ey[i]) / 2 < GROUND - (young ? 5 : 14) && g[i] > 0.5 && bad.ps.g[i] > 0.5 && len > most) { most = len; stem = i; } });
    const group = p.fplan.none ? null : p.fplan.groups.find(q => q.seg >= 0), of = v => ({
      leaf: leaf && (l => [l.X + Math.cos(l.A) * l.map.reach * l.k * 0.65, l.Y + Math.sin(l.A) * l.map.reach * l.k * 0.65])(v.list[leaf[0]]), stem: stem >= 0 && [(v.ps.ax[stem] + v.ps.ex[stem]) / 2 * PX, (v.ps.ay[stem] + v.ps.ey[stem]) / 2 * PX],
      root: [p.cx * PX, (GROUND + 7) * PX], flower: !young && group && [v.ps.ex[group.seg] * PX, v.ps.ey[group.seg] * PX] }); return [of(good), of(bad)];
  }
  // numbers beside the plant, a line to the spot; pushed apart where they would cover each other
  function numbers(box, notes, where) {
    const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'), W = CW * PX, H = CH * PX, add = (tag, a, text) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); if (text) e.textContent = text; svg.append(e); }; svg.setAttribute('viewBox', `0 0 ${W} ${H}`); svg.setAttribute('aria-hidden', 'true');
    const put = []; notes.forEach(([part], i) => { const s = where[part]; if (!s) return; const right = part === 'root' ? true : s[0] >= W / 2; put.push({ n: i + 1, s, right, x: right ? W - 16 : 16, y: part === 'root' ? s[1] + 40 : s[1] }); });
    for (const side of [true, false]) { const q = put.filter(o => o.right === side).sort((a, b) => a.y - b.y); q.forEach((o, i) => { o.y = Math.max(16, o.y, i ? q[i - 1].y + 28 : 0); }); }
    for (const o of put) { const line = { x1: o.x, y1: o.y, x2: o.s[0], y2: o.s[1] }; add('line', { ...line, stroke: '#fff', 'stroke-width': 4 }); add('line', { ...line, stroke: '#111', 'stroke-width': 1.5 }); add('circle', { cx: o.s[0], cy: o.s[1], r: 3.5, fill: '#111', stroke: '#fff', 'stroke-width': 1.5 }); add('circle', { cx: o.x, cy: o.y, r: 11, fill: '#fff', stroke: '#111', 'stroke-width': 1.5 }); add('text', { x: o.x, y: o.y + 4.5, 'text-anchor': 'middle', 'font-size': 13, fill: '#111' }, o.n); }
    box.append(svg);
  }
  function show(page = at) {
    at = page; ui.list.querySelectorAll('button').forEach(b => b.setAttribute('aria-current', b.dataset.id === at.id)); ui.title.textContent = at.name; const p = plant(which), notes = at.notes.filter(([part]) => part !== 'flower' || !young), views = [null, at].map((q, i) => { const box = ui.pics[i]; box.replaceChildren(); const c = el('canvas'); box.append(c); c.setAttribute('role', 'img'); c.setAttribute('aria-label', q ? 'The same plant: ' + q.name.toLowerCase() : 'A healthy plant'); return draw(c, p, q); });
    spots(p, ...views).forEach((w, i) => numbers(ui.pics[i], notes, w)); ui.names[1].textContent = at.name; ui.notes.replaceChildren(...notes.map(([, t]) => el('li', '', t)));
    ui.like.replaceChildren(...at.like.map(([id, t]) => { const q = PAGES.find(o => o.id === id), d = el('p'), b = el('button', '', q.name); b.onclick = () => show(q); d.append(b, ' ' + t); return d; })); ui.age.textContent = young ? 'Show it grown' : 'Show it young';
  }
  function build() {
    const d = document.getElementById('guide'), bar = el('div', 'bar'), close = el('button', '', 'Close'), list = el('nav'), main = el('div', 'page'), title = el('h2'), row = el('div', 'pair'), names = [], pics = [], other = el('button', '', 'Show another plant'), age = el('button'), tools = el('div', 'tools'), notes = el('ol'), like = el('div'), text = el('div', 'text'); list.setAttribute('aria-label', 'Problems');
    close.onclick = () => d.close(); other.onclick = () => { which = (which + 1) % EXAMPLES.length; show(); }; age.onclick = () => { young = !young; show(); }; bar.append(el('b', '', 'What is wrong with my plant?'), close);
    for (const [k, q] of Object.entries(Case.KNOBS)) { list.append(el('h3', '', q.name)); for (const page of PAGES.filter(o => o.k === k)) { const b = el('button', '', page.name); b.dataset.id = page.id; b.onclick = () => show(page); list.append(b); } }
    for (const t of ['Healthy', '']) { const f = el('figure'), pic = el('div', 'pic'), n = el('figcaption', '', t); f.append(n, pic); names.push(n); pics.push(pic); row.append(f); } tools.append(other, age); text.append(el('h3', '', 'Look for'), notes, el('p', 'hint', 'This is the worst case. On your plant the signs may be fainter.'), el('h3', '', 'Easy to confuse with'), like, tools); row.append(text); main.append(title, row); const body = el('div', 'body'); body.append(list, main); d.append(bar, body); ui = { list, title, names, pics, notes, like, age };
  }
  function open() { if (!ui) build(); document.getElementById('guide').showModal(); show(); }
  return { open, show, PAGES };
})();
