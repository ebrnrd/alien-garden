// Guide: what is wrong with this plant? One page per problem: the same plant healthy and badly kept, drawn by the plant generator, with the same spots numbered on both.
// Wireframe on purpose: no look of its own yet (docs/game_experience.md, "The guide"). Guide.open(key) shows it in the page's #guide dialog.
'use strict';
const Guide = (() => {
  const EXAMPLES = ['guide470', 'guide236', 'guide571'], PX = 2.25, el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Only signs that can be seen in the drawings. spots: which part each note points at. like: [another page, how to tell them apart]
  const PAGES = [
    ['light', -1, 'Too dark', [['stem', 'Long, thin stems'], ['leaf', 'Small, pale leaves, far apart'], ['root', 'Smaller roots'], ['flower', 'Few or no flowers']], [['temp1', 'Too hot also stretches the stems, but the roots stay large.']]],
    ['light', 1, 'Too bright', [['stem', 'Short stems, everything close together'], ['leaf', 'Small, dark leaves'], ['root', 'Roots as large as ever']], [['temp-1', 'Too cold also keeps it small, but the roots are small too.'], ['soil-1', 'In poor soil the leaves are not darker, and flowers are missing.']]],
    ['water', -1, 'Too dry', [['leaf', 'Few, very small leaves'], ['stem', 'Short stems, bare in places'], ['root', 'Roots still fairly large'], ['flower', 'No flowers']], [['temp-1', 'Too cold also gives a small plant, but it keeps its leaves.']]],
    ['water', 1, 'Too wet', [['root', 'Roots stay tiny under a large plant'], ['leaf', 'Leaves of normal size, a little limp'], ['flower', 'Few or no flowers']], [['soil1', 'Soil that is too rich looks almost the same. Its leaves are a little larger.']]],
    ['temp', -1, 'Too cold', [['stem', 'Short stems, the whole plant is small'], ['leaf', 'Small leaves, but still many'], ['root', 'Smaller roots'], ['flower', 'Few or no flowers']], [['light1', 'Too bright also keeps it small, but the roots stay large.']]],
    ['temp', 1, 'Too hot', [['stem', 'Stems a little longer and thinner'], ['leaf', 'Smaller leaves'], ['flower', 'Buds dry up before they open'], ['root', 'Large roots']], [['light-1', 'Too dark stretches the stems much more, and the roots stay small.']]],
    ['hum', -1, 'Air too dry', [['leaf', 'Narrow leaves, curled in at the edges'], ['flower', 'Buds dry up before they open'], ['root', 'Normal roots']], [['water-1', 'A thirsty plant is much smaller and loses leaves.']]],
    ['hum', 1, 'Air too damp', [['leaf', 'Leaves a little limp. Everything else looks healthy']], [['water1', 'Too much water also makes leaves limp, but the roots stay tiny.']]],
    ['soil', -1, 'Soil too poor', [['leaf', 'Smaller leaves'], ['stem', 'Thinner, shorter stems'], ['flower', 'Few or no flowers'], ['root', 'Normal roots']], [['light1', 'Too bright makes leaves darker, and the plant still flowers.']]],
    ['soil', 1, 'Soil too rich', [['leaf', 'Large leaves'], ['flower', 'Few or no flowers'], ['root', 'Smaller roots']], [['water1', 'Too wet looks almost the same. Its leaves are not larger.']]],
  ].map(([k, x, name, notes, like]) => ({ id: k + x, k, x, name, notes, like }));
  const TOL = { light: 'medium', water: 'medium', temp: 'medium', hum: 'medium' }, plants = new Map(), plant = i => { if (!plants.has(i)) plants.set(i, Case.plant(EXAMPLES[i])); return plants.get(i); };
  let at = PAGES[0], which = 0, young = false, ui = null;

  function draw(canvas, p, page) {
    const care = Care.make(), t = young ? 0.5 : 1; if (page) Care.set(care, page.k, page.x, 0, true);
    const v = PlantView.create(canvas, p, p.plan, { rows: CH, px: PX, t, care, life: Life.make(), tol: TOL }); v.fruit = 0; FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); v.ps = pose(v.p, t, false); v.hang = PlantView.hangs(v); PlantView.paint(v); return v;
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
