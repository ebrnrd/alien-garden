// Guide: what does it mean, what I see on my plant? It opens on a wall of close-ups, one per thing a player can see, sorted by where to look. Each has a page: a healthy plant beside one
// that shows it, and the problems that could cause it. Nothing more: the player compares (most signs belong to several problems). See docs/game_experience.md, "The guide".
// Which problem shows what comes from Signs.causes, so the guide can't disagree with the game. Wireframe on purpose: no look of its own yet. Guide.open() shows it in the page's #guide dialog.
'use strict';
const Guide = (() => {
  const LEAFY = 'sign458', BROAD = 'sign335', CACTUS = 'sign199', WOODY = 'sign12', PLANTS = [BROAD, LEAFY, WOODY, CACTUS], PX = 2.25, THUMB = [150, 112], TOL = { light: 'medium', water: 'medium', temp: 'medium', hum: 'medium' };
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const PROBLEMS = { cold: 'Too cold', hot: 'Too hot', dark: 'Too dark', bright: 'Too bright', dry: 'Too little water', wet: 'Too much water', dryair: 'Air too dry', damp: 'Air too damp', poor: 'Soil too poor', rich: 'Soil too rich', many: 'Several problems at once', one: 'One problem it can hardly bear' };
  // name, plant of its close-up, where the close-up looks
  const SIGN = {
    droop: ['Leaves hang', LEAFY, 'all'], edges: ['Cracked leaf edges', BROAD, 'leaf'], tips: ['Dark leaf tips', BROAD, 'tip'], leafDark: ['Dark patches on leaves', BROAD, 'leaf'], drop: ['Lower leaves fall', LEAFY, 'all'],
    dull: ['Dull, pattern fades', BROAD, 'leaf'], bleach: ['Pale patches', BROAD, 'top'], mould: ['Grey mould', BROAD, 'mould'],
    stemDark: ['Dark patches on the stem', CACTUS, 'stem'], base: ['Dark at the foot', CACTUS, 'foot'], crack: ['Cracks in the stem', CACTUS, 'stem'], crease: ['Thin and creased', CACTUS, 'stem'], rot: ['Small round spots', CACTUS, 'stem'],
    rootDark: ['Dark patches on roots', BROAD, 'root'], rootTips: ['Dead root tips', BROAD, 'root'], rootThin: ['Thin, bare roots', LEAFY, 'root'],
    veins: ['Dark veins', BROAD, 'leaf'], beads: ['Drops on leaves', BROAD, 'leaf'], dieback: ['Stem tips die back', LEAFY, 'all'], airRoots: ['Roots grow from the stem', CACTUS, 'stem'], sap: ['Sap runs down the stem', CACTUS, 'stem'],
  };
  // what bad care leaves behind for good (care.js). care: the slider that shows it best; from: the problems that do it, the strongest first
  const GROWN = {
    long: ['Long, thin stems', LEAFY, 'all', ['light', -1], ['dark', 'hot']], small: ['Small and stunted', LEAFY, 'all', ['temp', -1], ['cold', 'dry', 'bright', 'poor']],
    bloom: ['Few or no flowers', LEAFY, 'all', ['soil', 1], ['dark', 'dry', 'rich', 'cold', 'hot', 'wet', 'poor', 'dryair']], few: ['Few, short roots', LEAFY, 'root', ['water', 1], ['wet', 'dark', 'cold']],
  };
  const PAGES = {
    ...Object.fromEntries(Object.entries(SIGN).map(([id, [name, on, spot]]) => [id, { id, name, on, spot, sign: id, from: Signs.causes(id) }])),
    ...Object.fromEntries(Object.entries(GROWN).map(([id, [name, on, spot, care, from]]) => [id, { id, name, on, spot, care, from }])),
    weak: { id: 'weak', name: 'Grey and drying out', on: LEAFY, spot: 'all', weak: true, from: ['many', 'one'] },
  };
  const WALL = [['Leaves', ['droop', 'edges', 'tips', 'leafDark', 'bleach', 'dull', 'veins', 'beads', 'drop']], ['Whole plant', ['weak']], ['Stem', ['stemDark', 'base', 'crack', 'crease', 'rot', 'sap', 'mould', 'dieback', 'airRoots']], ['Roots', ['rootDark', 'rootTips', 'rootThin']], ['How it has grown', ['long', 'small', 'bloom', 'few']]];

  // ---- drawing
  const made = new Map(), plant = s => { if (!made.has(s)) made.set(s, Case.plant(s)); return made.get(s); };
  function draw(p, page, px, young) {      // page: null for the healthy plant
    const care = Care.make(), t = young ? 0.5 : 1, life = Life.make(); if (page && page.care) Care.set(care, ...page.care, 0, true); if (page && page.weak) life.s = 0.42;
    const c = el('canvas'), v = PlantView.create(c, p, p.plan, { rows: CH, px, t, care, life, tol: TOL }); v.fruit = 0; FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); Signs.attach(v); v.signs.S.still = true; if (page && page.sign) Signs.alone(v, { [page.sign]: 1 });
    v.ps = pose(v.p, t, false); v.hang = PlantView.hangs(v); PlantView.paint(v); if (page && page.id === 'drop') { v.fallen = v.list.filter(l => l.shed && l.X > 0).slice(0, 4).map((l, i) => ({ map: l.map, coat: l.coat, x: l.X, y: v.SOIL - 2, a: i % 2 ? Math.PI : 0, k: 0.9, t: 0, down: 0 })); PlantView.paint(v); } return v;
  }
  const canShow = (page, s) => { if (!page.sign) return true; const v = draw.bodies ??= new Map(); if (!v.has(s)) v.set(s, Object.values(draw(plant(s), null, 1).signs.S.can).flat()); return v.get(s).includes(page.sign); };
  // the place a close-up looks at, in pixels of the canvas
  function focus(v, spot) {
    const { S } = v.signs, px = v.PX, leaves = v.list.filter(l => l.k > 0.3 && l.front), high = Math.min(...leaves.map(l => l.Y)), size = l => l.map.reach * l.k, on = (l, u) => [l.X + Math.cos(l.A) * size(l) * u, l.Y + Math.sin(l.A) * size(l) * u], best = f => leaves.reduce((a, b) => f(b) > f(a) ? b : a), cx = v.p.cx * px;
    if (spot === 'root') return [cx, v.SOIL + 17 * px]; if (spot === 'foot') return [cx, v.SOIL - 8 * px]; if (spot === 'mould' && S.spores.length) { const a = S.spores.find(a => !a.l) || S.spores[0]; return [a.x * px, a.y * px]; }
    if (spot === 'stem' && S.anchors.length) { const a = [...S.anchors].sort((a, b) => Math.abs(a.up - 0.55) - Math.abs(b.up - 0.55))[0]; return [(v.ps.ax[a.seg] + v.ps.ex[a.seg]) / 2 * px, (v.ps.ay[a.seg] + v.ps.ey[a.seg]) / 2 * px]; }
    if (spot === 'all' || !leaves.length) return [cx, v.SOIL - 30 * px]; if (spot === 'tip') return on(best(size), 0.8); if (spot === 'old') return on(best(l => (l.age ?? 0) * 60 + size(l)), 0.5); if (spot === 'top') return on(best(l => size(l) - (l.Y - high) * 0.6), 0.5); return on(best(size), 0.5);
  }
  function thumb(page, c) {
    const v = draw(plant(page.on), page, page.spot === 'all' ? 1.5 : 3), [w, h] = THUMB, [x, y] = focus(v, page.spot); c.getContext('2d').drawImage(v.canvas, -Math.round(Math.max(0, Math.min(v.W - w, x - w / 2))), -Math.round(Math.max(0, Math.min(v.H - h, y - h / 2))));
  }

  // ---- the wall and the pages
  let ui = null, at = null, which = null, young = false;
  function go(id) { at = PAGES[id]; which = at.on; show(); }
  function wall() { const from = at && at.id; at = null; ui.page.hidden = ui.all.hidden = true; ui.wall.hidden = false; if (from) ui.wall.querySelector(`[data-id=${from}]`).focus(); }
  function show() {
    ui.wall.hidden = true; ui.page.hidden = ui.all.hidden = false; const p = plant(which), pair = el('div', 'pair'), text = el('div', 'text'), others = PLANTS.filter(s => canShow(at, s));
    for (const page of [null, at]) { const f = el('figure'), pic = el('div', 'pic'), v = draw(p, page, PX, young); v.canvas.setAttribute('role', 'img'); v.canvas.setAttribute('aria-label', page ? 'The same plant: ' + page.name.toLowerCase() : 'A healthy plant'); pic.append(v.canvas); f.append(el('figcaption', '', page ? page.name : 'Healthy'), pic); pair.append(f); }
    const list = el('ul'); list.append(...at.from.map(k => el('li', '', PROBLEMS[k]))); text.append(el('h3', '', 'It could be'), list);
    const tools = el('div', 'tools'); if (others.length > 1) { const b = el('button', '', 'Show another plant'); b.onclick = () => { which = others[(others.indexOf(which) + 1) % others.length]; show(); }; tools.append(b); } { const b = el('button', '', young ? 'Show it grown' : 'Show it young'); b.onclick = () => { young = !young; show(); }; tools.append(b); }
    const left = el('div', 'left'); left.append(pair, tools); const row = el('div', 'row'); row.append(left, text); const h = el('h2', '', at.name); h.tabIndex = -1; ui.page.replaceChildren(h, row); ui.page.scrollTop = 0; h.focus();
  }
  function build() {
    const d = document.getElementById('guide'), bar = el('div', 'bar'), close = el('button', '', 'Close'), all = el('button', '', 'All signs'), box = el('div', 'wall'), page = el('div', 'page'), todo = [];
    for (const [name, ids] of WALL) { const s = el('section'), row = el('div', 'cards'); s.append(el('h3', '', name), row); for (const id of ids) { const b = el('button', 'card'), c = el('canvas'); [c.width, c.height] = THUMB; c.setAttribute('aria-hidden', 'true'); b.dataset.id = id; b.append(c, el('span', '', PAGES[id].name)); b.onclick = () => go(id); row.append(b); todo.push([PAGES[id], c]); } box.append(s); }
    close.onclick = () => d.close(); all.onclick = wall; bar.append(el('b', '', 'What do you see on your plant?'), all, close); d.append(bar, box, page); ui = { wall: box, page, all };
    const next = () => { const q = todo.shift(); if (!q) return; thumb(...q); setTimeout(next, 0); }; setTimeout(next, 30);      // one at a time, so the wall opens at once
  }
  function open() { const first = !ui; if (first) build(); document.getElementById('guide').showModal(); if (first || !at) wall(); }
  return { open, PAGES, go };
})();
