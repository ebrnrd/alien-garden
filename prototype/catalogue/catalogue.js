// The catalogue, a mock-up: solar system (#), planet (#wind), plant (#wind/2). The back button of the browser works.
//   SYSTEM: everything that is made up: planets, how many plants each has, how many are found
//   grow(k, i): plant i of planet k, always the same one; versions(k, i): who grew it, each one a sibling with its own shape and its own care. The plants themselves are real
//   names: every discovered plant has a name of two words (words.js). Its discoverers vote; the most votes win, and with equal votes the one that was there first. Here you can vote on any plant
// The packets and your votes are kept in the browser; everything else is made up again from the same numbers at every visit.
'use strict';
(() => {
  const SYSTEM = { name: 'Solar system 9', day: 'Day 4 of 7', star: 0.8, planets: [      // from the star outwards
    { key: 'wind', name: 'Planet 1', labels: ['Low gravity', 'Extreme winds'], temp: [4, 26], far: 0.8, hard: 3, plants: 12, found: 3, size: 46, hue: 85 },
    { key: 'rain', name: 'Planet 2', labels: ['Constant rain'], temp: [29, 41], far: 0.98, hard: 4, plants: 12, found: 7, size: 74, hue: 235 },
    { key: 'fog', name: 'Planet 3', labels: ['Perennial fog'], temp: [3, 27], far: 1.1, hard: 2, plants: 12, found: 10, size: 62, hue: 180 },
  ] };
  const PLAYERS = 'mossmaggie, Tuber Dan, oona_k, petrichor, Lichenlad, slowbloom, juniper.exe, Ferris Root, nightsoil, Bea Sprout, quietgreen, wobblestem, Ilse V, pollenpaul, dampcorner, Marrow, ninefronds, Teodora, sporadic, kelpie_88, Old Compost, lumenlea, snailmail, Bramble, tinyspade, Yusuf R, overwatered, Hazel Null, orbitweed, mulchmaster, Pim, rootbound, cloudpruner, Anselm, softsoil, Greta Dew, zerogardener, thistledown, Mirko, leafmealone, Saffi, underbrush, Captain Bulb, eveningprimrose, noodleplant, Runa, sunward, Barnaby Peat, perlite, vinevine'.split(', ');
  const MOST = 3, SEEDS = 3, ODD = 6, KEY = 'catalogue-packets', $ = id => document.getElementById(id), of = k => SYSTEM.planets.find(p => p.key === k), rnd = s => (h32('catalogue:' + s) % 100003) / 100003, percent = (a, b) => Math.round(a / b * 100), found = p => percent(p.found, p.plants);
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids); return e; }, link = (to, cls, ...kids) => { const a = el('a', cls, ...kids); a.href = '#' + to; return a; }, act = (text, f) => { const b = el('button', '', text); b.onclick = f; return b; };

  // ---- plants. Each follows one of the planet's recipes, and every sixth follows none
  const grown = new Map();
  function grow(k, i) {
    const id = k + i; if (!grown.has(id)) { const P = Recipes.PLANETS[k], list = P.recipes.map((r, n) => [rnd(k + 'order' + n), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]); grown.set(id, Recipes.grow(P, i % ODD === ODD - 1 ? null : list[(i - Math.floor(i / ODD)) % list.length], 'catalogue-' + id)); } return grown.get(id);
  }
  // A sibling: the same species from another seed. Body shape, leaf, colours, flower, fruit, kind of roots and size stay; how it branches, where its leaves and flowers sit and how its roots run are its own.
  // The generator can do this already (P.gseed: the shape gene). What a recipe asks for can get lost on the way (leaning with the wind, an arch that lands), so other seeds are tried until it stands like its species.
  const TRY = 25, side = p => { let n = 0, x = 0; for (const l of p.plan.leaves) { x += (l.x + Math.cos(l.a) * l.L / 2) * l.L; n += l.L; } return n ? x / n - p.rootsAt[0].x : 0; }, high = p => { const ps = pose(p, 1, false); return GROUND - Math.min(...ps.ey); };
  function sibling(k, i, j) {
    const id = k + i + '.' + j; if (!j) return grow(k, i); if (grown.has(id)) return grown.get(id); const p = grow(k, i); let best = null, least = 1e9;
    for (let n = 0; n < TRY && least > 0; n++) {
      const seed = 'sibling-' + id + '.' + n, q = PlantView.make({ ...p.gen, seed, P: { ...p.P } }, seed, { like: p }), s = p.roots.spec; q.recipe = p.recipe;
      const real = RootGen.grow; let first = true; RootGen.grow = (spec, env) => { if (first) { for (const x of ['depth', 'width', 'dense']) spec[x] = s[x] * (0.85 + 0.3 * rnd(seed + x)); first = false; } return real(spec, env); };
      try { q.roots = RootPlan.roll(q, { form: p.roots.form, hanging: p.roots.hang ? 'yes' : 'none' }); } finally { RootGen.grow = real; }
      const opts = { size: p.plan.size, ...(p.plan.habit ? { habit: p.plan.habit } : {}) }, free = LeafPlan.plan(q, q.gen, q.lg, opts); q.plan = LeafPlan.plan(q, q.gen, q.lg, { ...opts, full: p.plan.full / free.full * (0.8 + 0.4 * rnd(seed + 'full')), scale: p.plan.len / free.len * (0.9 + 0.2 * rnd(seed + 'len')) });
      const f = q.flower = p.flower; q.fplan = FlowerPlan.roll(q, { hold: f.view === 'side' ? f.hold : 'front', flowers: p.fplan.none ? 'none' : 'yes', ...(p.fplan.none ? {} : { spot: p.fplan.groups[0]?.sp, budget: p.fplan.budget }) }); q.uplan = FruitPlan.roll(q, q.fplan, p.uplan.f || FruitPlan.fruit(p, 0), { fruit: p.uplan.none ? 'none' : 'yes', size: p.uplan.size, ripen: p.uplan.ripen });
      const a = side(p), b = side(q), tall = high(q) / Math.max(1, high(p)), off = (Math.abs(a) > 8 && (b * a < 0 || Math.abs(b) < 5) ? 2 : 0) + ((p.rootsAt.length > 1) !== (q.rootsAt.length > 1) ? 3 : 0) + (tall < 0.65 || tall > 1.5 ? 1 : 0) + (q.plan.leaves.length < p.plan.leaves.length * 0.5 ? 1 : 0); if (off < least) { least = off; best = q; }
    }
    grown.set(id, best); return best;
  }
  // everyone who has grown it to full; the first one has grown it best and gives the picture. off: what was wrong with the care, from which moment, on which knob
  function versions(k, i) {
    const n = 3 + Math.floor(rnd(k + i + 'n') * 4), who = new Set(); for (let j = 0; who.size < n; j++) who.add(PLAYERS[Math.floor(rnd(k + i + 'who' + j) * PLAYERS.length)]); const KNOBS = ['light', 'water', 'temp', 'hum'];
    return [...who].map((name, j) => ({ name, off: j ? [0, 1].map(m => ({ key: KNOBS[Math.floor(rnd(k + i + j + 'key' + m) * 4)], x: (rnd(k + i + j + 'way' + m) < 0.5 ? -1 : 1) * (0.15 + 0.1 * j) * (m ? 0.6 : 1), from: rnd(k + i + j + 'from' + m) * 0.5 })) : [] }));
  }
  const code = (p, i) => p.name.replace('Planet ', '') + '-' + String(i + 1).padStart(2, '0');
  const finders = (k, i) => { const v = versions(k, i), n = 1 + Math.floor(rnd(k + i + 'first') * Math.min(3, v.length)); return [...v].sort((a, b) => rnd(k + i + a.name) - rnd(k + i + b.name)).slice(0, n).map(x => x.name); };
  const names = list => list.length < 2 ? list[0] : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1], since = (p, i) => 1 + Math.floor(i / p.found * 4);
  function draw(canvas, k, i, px, off = [], j = 0) {
    const p = sibling(k, i, j), care = off.length ? Care.make() : null; for (const o of off) Care.set(care, o.key, o.x, o.from); const v = PlantView.create(canvas, p, p.plan, { px, rows: CH, ...(care ? { care } : {}) }); FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); PlantView.paint(v); return v;
  }

  // ---- names. votes: per plant the proposals in the order they were made, each with who is for it; mine: your own votes
  const VOTES = 'catalogue-names', FIRSTS = Object.values(Words.FIRST).flat(), SECONDS = Object.values(Words.SECOND).flat(), votes = new Map(); let mine = {}; try { mine = JSON.parse(localStorage.getItem(VOTES)) || {}; } catch (e) { /* nothing kept */ }
  for (const [id, n] of Object.entries(mine)) { const [k, i] = id.split('/'); if (typeof n !== 'string' || !of(k) || !(+i >= 1 && +i <= of(k).found)) delete mine[id]; }
  // names of plants from past systems are used for good. Made up as well: 8 systems of 36 plants
  const past = new Map(), draws = (s, n) => FIRSTS[Math.floor(rnd(s + 'a' + n) * FIRSTS.length)] + ' ' + SECONDS[Math.floor(rnd(s + 'b' + n) * SECONDS.length)]; for (let s = 1; s <= 8; s++) for (let i = 0; i < 36; i++) { const name = draws('past' + s + '.' + i, 0); if (!past.has(name) && !Object.values(mine).includes(name)) past.set(name, 'Solar system ' + s + ', ' + (1 + Math.floor(i / 12)) + '-' + String(i % 12 + 1).padStart(2, '0')); }
  // who has this name already, leaving out one plant: { where, to: its page, if it has one }
  const taken = (name, but) => { const at = id => { const [k, n] = id.split('/'); return { where: code(of(k), n - 1), to: id }; }; if (past.has(name)) return { where: past.get(name) }; for (const [id, list] of votes) if (id !== but && list.some(x => x.name === name)) return at(id); for (const id in mine) if (id !== but && mine[id] === name) return at(id); return null; };
  for (const p of SYSTEM.planets) for (let i = 0; i < p.found; i++) {      // the made-up votes: the first one proposes, about half of the others agree
    const id = p.key + '/' + (i + 1), list = []; votes.set(id, list); finders(p.key, i).forEach((who, j) => { if (j && rnd(id + 'agree' + j) < 0.5) { list[0].by.push(who); return; } let name, n = 0; do name = draws(id + j, n++); while (taken(name, id) || list.some(x => x.name === name)); list.push({ name, by: [who] }); });
  }
  function proposals(id) { const list = votes.get(id).map(x => ({ name: x.name, by: [...x.by] })), my = mine[id]; if (my) { const x = list.find(y => y.name === my); if (x) x.by.push('you'); else list.push({ name: my, by: ['you'] }); } return list; }
  const best = list => list.reduce((a, b) => b.by.length > a.by.length ? b : a), called = id => best(proposals(id)).name, tag = id => { const s = el('span', '', called(id)); s.dataset.plant = id; return s; };      // a tag changes with the vote, wherever it stands
  function vote(id, name) { if (name && mine[id] !== name) mine[id] = name; else delete mine[id]; try { localStorage.setItem(VOTES, JSON.stringify(mine)); } catch (e) { /* it only lasts until the page closes */ } for (const s of document.querySelectorAll('[data-plant="' + id + '"]')) s.textContent = called(id); }
  function naming(id) {
    const box = el('div', 'votes'), say = el('b'), go = act('Propose', () => { const n = word.join(' '); if (mine[id] !== n) vote(id, n); fill(); }), word = ['', ''], lists = el('div', 'lists'), chips = [[], []], used = el('p', 'used'), pair = (s, w) => s ? word[0] + ' ' + w : w + ' ' + word[1];
    function fill() {
      const list = proposals(id), top = best(list), at = document.activeElement && document.activeElement.dataset.name; box.replaceChildren(...[...list].sort((a, b) => b.by.length - a.by.length).map(x => { const b = act('', () => { vote(id, x.name); fill(); }); b.dataset.name = x.name; b.setAttribute('aria-pressed', x.by.includes('you')); b.append(el('span', '', x === top ? '★' : ''), el('b', '', x.name), el('span', '', x.by.length + (x.by.length > 1 ? ' votes' : ' vote')), el('small', '', names(x.by))); if (x === top) b.children[0].setAttribute('aria-label', 'Its name now:'); return b; }));
      if (at) for (const b of box.children) if (b.dataset.name === at) b.focus(); check();
    }
    function check() { const n = word.join(' '); used.replaceChildren(); say.textContent = (word[0] || '…') + ' ' + (word[1] || '…'); go.disabled = !word[0] || !word[1] || mine[id] === n; go.textContent = mine[id] === n ? 'Your vote' : proposals(id).some(x => x.name === n) ? 'Vote for it' : 'Propose'; chips.forEach((c, s) => c.forEach(b => { b.setAttribute('aria-pressed', b.textContent === word[s]); b.setAttribute('aria-disabled', !!word[1 - s] && !!taken(pair(s, b.textContent), id)); })); }
    // a word that would make a used name is grey; choosing it says who has that name. Choosing a chosen word again lets it go
    function choose(s, w) { const n = pair(s, w), who = word[1 - s] && taken(n, id); if (who) { used.replaceChildren(n + ' is taken: ', who.to ? link(who.to, '', who.where) : who.where); return; } word[s] = word[s] === w ? '' : w; check(); }
    [Words.FIRST, Words.SECOND].forEach((groups, s) => { const col = el('div'); for (const [g, list] of Object.entries(groups)) { const row = el('div'); for (const w of list) { const b = act(w, () => choose(s, w)); chips[s].push(b); row.append(b); } col.append(el('h3', '', g), row); } lists.append(col); });
    const any = act('Surprise me', () => { let n = 0; do [FIRSTS, SECONDS].forEach((l, s) => { word[s] = l[Math.floor(Math.random() * l.length)]; }); while (taken(word.join(' '), id) && n++ < 200); if (taken(word.join(' '), id)) word[1] = ''; check(); }), maker = el('details', 'maker', el('summary', '', 'Make another name'), lists, el('div', 'try', used, say, go, any)); used.setAttribute('role', 'status'); fill(); return [el('h2', '', 'Name'), box, maker];
  }
  let jobs = [], touched = null; const later = f => jobs.push(f);      // one plant at a time, so the page never freezes
  setInterval(() => { const f = jobs.shift(); if (f) try { f(); } catch (e) { console.error(e); } }, 10);

  // ---- planets and the star: two brightnesses and a dither of 1 px, lit from the side of the star
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(x => (x + 0.5) / 16), smooth = (x, y, s) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), w = b * b * (3 - 2 * b), h = (m, n) => (h32(s + ':' + m + ':' + n) % 1009) / 1009; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - w) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * w; };
  const SKY = {      // what covers it, 0..1, from its place on the ball
    wind: (x, y) => { const t = y * 7 + (smooth(x * 1.2 + 5, y * 5, 'w') - 0.5) * 1.5; return 0.5 + 0.42 * Math.sin(t * Math.PI); },
    rain: (x, y) => Math.max(0, Math.min(1, (smooth(x * 3 + 9, y * 3 + 9, 'r') * 0.6 + smooth(x * 7 + 9, y * 7 + 9, 'q') * 0.4 - 0.32) * 2.6)),
    fog: (x, y) => 0.78 + 0.22 * smooth(x * 1.5 + 9, y * 6 + 9, 'f'),
  };
  function orb(p, scale = 1) {
    const r = Math.round(p.size * scale), c = el('canvas'), n = c.width = c.height = 2 * r + 2, g = c.getContext('2d'); c.style.width = c.style.height = n + 'px'; const dark = LeafColor.hex(0.3, 0.05, p.hue), light = LeafColor.hex(0.88, 0.06, p.hue);
    for (let Y = 0; Y < n; Y++) for (let X = 0; X < n; X++) { const x = (X - r) / r, y = (Y - r) / r, d = x * x + y * y; if (d > 1) continue; const z = Math.sqrt(1 - d), sun = Math.max(0, Math.min(1, 0.32 - 0.85 * x + 0.35 * z - 0.12 * y)), u = Math.asin(Math.max(-1, Math.min(1, x / Math.sqrt(1 - y * y + 1e-6)))), v = sun * (0.25 + 0.75 * SKY[p.key](u, y)), b = BAYER[(Y & 3) * 4 + (X & 3)]; g.fillStyle = v > b ? light : sun > b * 0.5 ? dark : '#000'; g.fillRect(X, Y, 1, 1); }
    return c;
  }
  function star() { const c = el('canvas'), g = c.getContext('2d'); c.width = 90; c.height = 230; g.fillStyle = '#000'; g.fillRect(0, 0, 90, 230); g.fillStyle = '#fff4d6'; for (let y = 0; y < 230; y++) for (let x = 0; x < 90; x++) { const d = Math.hypot(x + 60, y - 115), v = d < 100 ? 1 : Math.pow(Math.max(0, 1 - (d - 100) / 48), 2) * 0.8; if (v > BAYER[(y & 3) * 4 + (x & 3)]) g.fillRect(x, y, 1, 1); } return c; }

  // ---- packets
  let packets = []; try { packets = JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { /* nothing kept */ } packets = Array.isArray(packets) ? packets.filter(q => q && of(q.k) && (q.i === null || q.i >= 0 && q.i < of(q.k).found)).slice(0, MOST) : [];
  const changed = () => { try { localStorage.setItem(KEY, JSON.stringify(packets)); } catch (e) { /* it only lasts until the page closes */ } bag(); };
  function bag() {
    const box = $('packets'); box.replaceChildren(el('span', 'mute', 'Packets')); for (let n = 0; n < MOST; n++) {
      const q = packets[n], s = el('div', 'slot' + (q ? ' full' : '')); box.append(s); if (!q) { s.append(el('span', '', 'Empty')); s.style.justifyContent = 'center'; s.firstChild.style.textAlign = 'center'; continue; }
      const p = of(q.k), pic = el('div', 'pic'), x = act('×', () => { packets.splice(n, 1); changed(); }), what = q.i === null ? 'Unknown' : called(q.k + '/' + (q.i + 1)), name = q.i === null ? 'Unknown' : tag(q.k + '/' + (q.i + 1)); if (q.i === null) pic.append('?'); else { const c = el('canvas'); pic.append(c); later(() => draw(c, q.k, q.i, 1)); }
      x.title = 'Put it back'; x.setAttribute('aria-label', 'Put back the packet: ' + what + ', ' + p.name); s.append(pic, el('span', '', name, el('br'), p.name), x);
    }
    for (const b of document.querySelectorAll('.take')) fullness(b);
  }
  const fullness = b => { b.disabled = packets.length >= MOST; b.textContent = b.disabled ? 'You hold ' + MOST + ' packets' : 'Take ' + SEEDS + ' seeds'; }, take = (k, i) => { const b = act('', () => { if (packets.length < MOST) { packets.push({ k, i }); changed(); } }); b.classList.add('take'); fullness(b); return b; };

  // ---- the three views
  const labels = p => el('ul', 'labels', ...p.labels.map(t => el('li', '', t))), pips = p => { const s = el('span', 'pips', '●'.repeat(p.hard) + '○'.repeat(5 - p.hard)); s.setAttribute('role', 'img'); s.setAttribute('aria-label', p.hard + ' of 5'); return s; };
  const progress = p => { const i = el('i'); i.style.width = found(p) + '%'; return el('div', '', found(p) + '% discovered', el('div', 'bar', i)); }, facts = rows => el('dl', 'facts', ...rows.flatMap(([t, d]) => [el('dt', '', t), el('dd', '', d)]));
  function system() {
    const all = SYSTEM.planets, sky = el('div', 'sky', star()), info = el('div', 'infos two', el('div', 'star mute', 'Star', el('br'), SYSTEM.star.toFixed(2) + ' L☉')); for (const p of all) { const a = link(p.key, '', orb(p)); a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; sky.append(a); info.append(link(p.key, '', el('h2', '', p.name), labels(p), progress(p))); }
    return [el('h1', '', SYSTEM.name), el('div', 'mute', SYSTEM.day + ', ' + percent(all.reduce((s, p) => s + p.found, 0), all.reduce((s, p) => s + p.plants, 0)) + '% discovered'), sky, info];
  }
  function planet(p) {
    const grid = el('div', 'grid', el('div', 'unknown', el('i', '', '?'), el('span', '', 'Undiscovered plant'), take(p.key, null)));
    for (let i = p.found - 1; i >= 0; i--) { const c = el('canvas'); c.width = 160; c.height = 216; grid.append(link(p.key + '/' + (i + 1), '', c, el('b', '', tag(p.key + '/' + (i + 1))), el('small', '', code(p, i)), el('small', '', names(finders(p.key, i))))); later(() => draw(c, p.key, i, 1)); }
    return [el('div', 'planet', el('div', 'orb', orb(p, 1.25)), el('div', '', el('h1', '', p.name), labels(p), progress(p)), facts([['Temperature', p.temp.join(' to ') + ' °C'], ['Distance to the star', p.far.toFixed(2) + ' AU'], ['Star', SYSTEM.star.toFixed(2) + ' L☉'], ['Difficulty', pips(p)]])), el('h2', '', 'Plants'), grid];
  }
  function plant(p, i) {
    const k = p.key, list = versions(k, i), c = el('canvas'), by = el('div', 'by'), rest = el('div', 'others'); c.width = 360; c.height = 486;
    const show = j => { by.textContent = list[j].name; [...rest.children].forEach((b, n) => b.setAttribute('aria-pressed', n === j)); later(() => { if (!c.isConnected) return; if (touched) PlantView.unfeel(touched); touched = draw(c, k, i, 2.25, list[j].off, j); PlantView.feel(touched); }); };
    list.forEach((v, j) => { const s = el('canvas'), b = act('', () => show(j)); s.width = 160; s.height = 216; b.append(s, v.name); rest.append(b); later(() => draw(s, k, i, 1, v.off, j)); });
    const box = el('div', '', el('h1', '', tag(k + '/' + (i + 1))), el('div', 'mute', code(p, i) + ', being voted on'), el('dl', 'facts', el('dt', '', 'Discovered by'), el('dd', '', names(finders(k, i)) + ', day ' + since(p, i)), el('dt', '', 'Picture grown by'), el('dd', '', list[0].name), el('dt', '', 'Grown by'), el('dd', '', list.length + ' players')), take(k, i), ...naming(k + '/' + (i + 1)), el('h2', '', 'Everyone\u2019s'), rest); jobs.unshift(() => show(0)); return [el('div', 'plant', el('div', '', el('div', 'big', c), by), box)];
  }
  function go() {
    const [k, n] = location.hash.slice(1).split('/'), p = of(k), i = n ? +n - 1 : -1, known = p && Number.isInteger(i) && i >= 0 && i < p.found; if (touched) { PlantView.unfeel(touched); PlantView.awake.delete(touched); touched = null; } jobs = []; bag();
    const path = [link('', '', SYSTEM.name)]; if (p) path.push(link(k, '', p.name)); if (known) path.push(link(k + '/' + n, '', tag(k + '/' + n))); path[path.length - 1].setAttribute('aria-current', 'page'); $('path').replaceChildren(...path.flatMap((a, m) => m ? ['/', a] : [a]));
    $('view').replaceChildren(...(known ? plant(p, i) : p ? planet(p) : system())); scrollTo(0, 0);
  }
  addEventListener('hashchange', () => { go(); $('view').focus({ preventScroll: true }); }); go();
})();
