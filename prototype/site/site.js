// The pages: title (#), laboratory (#lab), one case close up (#lab/1), garden (#garden), solar system (#system), planet (#rain), plant (#rain/3). The back button of the browser works.
// What works for real: the knobs and the glass, watering, skipping a day, evaluating, packets, planting, replay. Nothing is kept after a reload.
'use strict';
(() => {
  const { SYSTEM, of } = World, $ = id => document.getElementById(id), MOST = 3, SEEDS = 3, percent = p => Math.round(p.found / p.plants * 100), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const el = (tag, cls, ...kids) => { const e = document.createElement(tag); if (cls) e.className = cls; e.append(...kids.flat().filter(x => x != null)); return e; }, link = (to, cls, ...kids) => { const a = el('a', cls, ...kids); a.href = '#' + to; return a; }, act = (text, f, cls) => { const b = el('button', cls, text); b.type = 'button'; b.onclick = f; return b; };
  let jobs = [], frames = [], shown = [];      // work waiting for its turn; what runs every frame on this page; plants on this page that can be touched
  const later = f => jobs.push(f), touch = v => { v.live = true; PlantView.feel(v); shown.push(v); return v; };
  setInterval(() => { const f = jobs.shift(); if (f) try { f(); } catch (e) { console.error(e); } }, 8);
  const facts = rows => el('dl', 'facts', rows.flatMap(([a, b]) => [el('dt', '', a), el('dd', '', b)])), labels = p => el('ul', 'labels', p.labels.map(t => el('li', '', t))), degrees = t => t.join(' to ') + ' °C';
  const pips = p => { const s = el('span', 'pips', [1, 2, 3, 4, 5].map(n => el('i', n <= p.hard ? 'on' : ''))); s.setAttribute('role', 'img'); s.setAttribute('aria-label', p.hard + ' of 5'); return s; }, progress = p => { const i = el('i'); i.style.width = percent(p) + '%'; return el('div', 'prog', percent(p) + '% discovered', el('div', 'bar', i)); };
  const turning = (globe, speed, start = 0) => { let a = start, was = -1; globe.turn(a); frames.push(dt => { if (Art.calm.matches) return; a += dt * speed; const n = Math.floor(a * 90); if (n !== was) { was = n; globe.turn(a); } }); return globe.canvas; };

  // ---- packets: three at most, each with seeds of one plant
  const packets = [{ k: 'rain', i: 1, left: 3 }, { k: 'wind', i: 10, left: 2 }], packName = q => World.called(q.k, q.i);
  function bag() {
    const b = $('bag'), s = el('span'); for (let n = 0; n < MOST; n++) s.append(el('i', !packets[n] ? '' : World.known(packets[n].k, packets[n].i) ? 'known' : 'unknown')); b.replaceChildren('Packets', s); b.setAttribute('aria-label', 'Packets: ' + packets.length + ' of ' + MOST); for (const t of document.querySelectorAll('.takes')) full(t); }
  const full = b => { b.disabled = packets.length >= MOST; b.textContent = b.disabled ? 'You hold ' + MOST + ' packets' : 'Take ' + SEEDS + ' seeds'; };
  const take = (k, i) => { const b = act('', () => { if (packets.length >= MOST) return; const n = i ?? of(k).found + Math.floor(Math.random() * (of(k).plants - of(k).found)); packets.push({ k, i: n, left: SEEDS }); bag(); open(); }, 'takes'); full(b); return b; };
  function open() {
    const ul = el('ul'); for (let n = 0; n < MOST; n++) { const q = packets[n]; if (!q) { ul.append(el('li', 'none', 'Empty')); continue; } const known = World.known(q.k, q.i), pic = known ? el('canvas') : el('i', '', '?'); if (known) later(() => World.paint(World.view(pic, World.species(q.k, q.i), { px: 1.25 })));
      ul.append(el('li', '', pic, el('div', '', el('b', '', packName(q)), of(q.k).name, el('br'), q.left + (q.left > 1 ? ' seeds' : ' seed'), act('Put it back', () => { packets.splice(n, 1); bag(); open(); if (page === 'lab') go(); })))); }
    show(el('div', 'packs', el('div', 'line', el('h2', '', 'Packets'), act('Close', () => $('box').close())), ul));
  }
  function show(what) { const d = $('box'); d.replaceChildren(what); if (!d.open) d.showModal(); }
  $('bag').onclick = open; $('box').onclick = e => { if (e.target === $('box')) $('box').close(); };

  // ---- title: the plants grow while you look
  function title() {
    const W = innerWidth, H = Math.max(560, innerHeight), box = el('div', 'land'), deep = Math.round(H * 0.13), wide = W > 760, put = (c, x, y, z) => { c.style.left = Math.round(x) + 'px'; c.style.top = Math.round(y) + 'px'; if (z != null) c.style.zIndex = z; box.append(c); return c; };
    put(Art.stars(el('canvas'), W, H), 0, 0, 0); const r = H * (wide ? 0.33 : 0.2), moon = Art.globe('rain', r, 0.42); put(moon.canvas, W * (wide ? 0.735 : 0.62) - r, H * (wide ? 0.41 : 0.5) - r, 0); turning(moon, 0.02, 2);
    box.append(el('div', 'words', el('h1', '', 'COSMIC', el('br'), 'GARDEN'), link('lab', 'btn', 'ENTER YOUR GARDEN')));
    // where each plant stands (part of the width), how large, when it starts
    const cast = wide ? [['fog', 6, 0.735, 0.80, 0], ['rain', 0, 0.075, 0.33, 0.9], ['wind', 8, 0.215, 0.24, 1.8], ['fog', 9, 0.375, 0.34, 1.3], ['wind', 9, 0.535, 0.33, 2.2], ['rain', 5, 0.955, 0.36, 2.6]] : [['fog', 6, 0.6, 0.5, 0], ['wind', 8, 0.17, 0.24, 1]];
    const land = Art.land(el('canvas'), W, H, deep); cast.forEach(([k, i, at, tall, wait], n) => later(() => {
      const px = clamp(Math.round(H * tall / GROUND * 4) / 4, 1, 5), c = el('canvas', 'plant'), v = Art.mono(World.view(c, World.species(k, i), { px, rows: GROUND + 10, t: 0, f: 0 })), x = W * at; if (!box.isConnected) return; put(c, x - c.width / 2, H - deep - Art.swell(x, deep) + 5 - GROUND * px, n ? 2 : 1); World.paint(v); touch(v);
      if (Art.calm.matches) { v.t = v.fruit = 1; World.paint(v); return; } let T = -wait; frames.push(dt => { if (v.t >= 1 && v.fruit >= 1) return; T += dt; if (T <= 0) return; const u = Math.min(1, T / 9); v.t = Math.min(1, 1.12 * (1 - (1 - u) ** 1.7)); v.fruit = clamp((T - 7) / 3, 0, 1); PlantView.wake(v); });
    })); put(land, 0, 0, 2); return [box];
  }

  // ---- the cases
  const cases = [], garden = []; let owed = 0, rate = 0; const START = [['rain', 3, { t: 0.62, water: 9 }], ['fog', 6, { t: 1 }], ['wind', 9, { t: 0.42, off: { light: 6 } }]];
  const ready = () => { while (cases.length < 3) cases.push(World.kase(...START[cases.length])); return cases; }, days = U => U.c.plant ? Math.floor(U.c.plant.hours / 24 + 1e-7) + 1 : 0, done = U => !!U.c.plant && !U.c.plant.life.dead && Case.grown(U.c.plant, U.p, U.ui && U.ui.view);
  const MARK = 'fill="none" stroke="#000" stroke-width="2.4"';
  function knob(U, k) {
    const q = Case.KNOBS[k], span = q.max - q.min, d = el('div', 'mod'), val = el('b'); d.innerHTML = `<span>${q.name}</span><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13.5" fill="#fff"/><path d="M14 13V2" ${MARK}/></svg>`; const hand = d.querySelector('path'); d.append(val); d.tabIndex = 0; for (const [a, v] of Object.entries({ role: 'slider', 'aria-label': q.name, 'aria-valuemin': q.min, 'aria-valuemax': q.max })) d.setAttribute(a, v);
    const draw = () => { const x = U.c.set[k]; hand.setAttribute('transform', `rotate(${-135 + 270 * (x - q.min) / span} 14 14)`); val.textContent = Case.show(k, x); d.setAttribute('aria-valuenow', x); d.setAttribute('aria-valuetext', val.textContent); }, to = x => { x = clamp(Math.round(x), q.min, q.max); const was = U.c.set[k]; if (x === was) return; U.c.set[k] = x; if (!U.c.plant && k !== 'soil') U.c.air[k] = x; Case.note(U.c, k, was, x); draw(); };
    let y0 = 0, x0 = 0; d.onpointerdown = e => { d.setPointerCapture(e.pointerId); y0 = e.clientY; x0 = U.c.set[k]; }; d.onpointermove = e => { if (d.hasPointerCapture(e.pointerId)) to(x0 + (y0 - e.clientY) / 180 * span); }; d.onkeydown = e => { const s = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1, PageUp: 10, PageDown: -10 }[e.key]; if (s) { e.preventDefault(); to(U.c.set[k] + (k === 'soil' ? Math.sign(s) : s)); } }; draw(); return d;
  }
  function can(U, ui) {      // hold to pour
    const b = el('button', 'mod pour'), val = el('b'); b.innerHTML = '<span>Water</span><svg viewBox="0 0 28 28" aria-hidden="true"><circle cx="14" cy="14" r="13" fill="#fff"/><path d="M14 5C17 10 20 12.500 20 16.500A6 6 0 0 1 8 16.500C8 12.500 11 10 14 5Z" fill="#000"/></svg>'; b.append(val); b.title = 'Hold to pour'; b.setAttribute('aria-label', 'Water: hold to pour');
    const on = e => { if (e.pointerId != null) b.setPointerCapture(e.pointerId); ui.pouring = true; b.classList.add('on'); }, off = () => { ui.pouring = false; b.classList.remove('on'); }; b.onpointerdown = on; b.onpointerup = b.onpointercancel = b.onblur = off; b.onkeydown = e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) on({}); }; b.onkeyup = off; b.oncontextmenu = e => e.preventDefault(); ui.wet = () => { const t = Case.feel(U.c.air.water); if (val.textContent !== t) val.textContent = t; }; ui.wet(); return b;
  }
  function bare(U, ui) {      // an empty case: only its soil
    const wet = Math.round(U.c.air.water / 2.5) / 40; if (ui.bareAt === wet) return; ui.bareAt = wet; const W = ui.canvas.width, H = ui.canvas.height, x = ui.canvas.getContext('2d'), im = x.createImageData(W, H), px = new Uint32Array(im.data.buffer); px.fill(0xffffffff); const g = Ground.make(W, H, ui.px, { ground: GROUND, surface: { rise: Float32Array.from({ length: CW + 1 }, (_, i) => Ground.wild(i, 77)), seed: 77, wide: [] }, wet }); Ground.lay(px, g); Ground.open(px, g); x.putImageData(im, 0, 0);
  }
  function shell(U, n, px) {      // glass and panel of one case
    const canvas = el('canvas'), rain = el('canvas', 'rain'), glass = el('div', 'glass', canvas), panel = el('div', 'panel'), ui = U.ui = { px, canvas, rain, glass, panel, drops: [], pouring: false, view: null }; canvas.width = rain.width = Math.round(CW * px); canvas.height = rain.height = Math.round(CH * px); ui.air = Climate.make(canvas, px, 'site' + n); ui.air.to(U.c.set, true); canvas.before(ui.air.behind); glass.append(...ui.air.layers, rain); glass.style.width = canvas.width + 'px';
    panel.append(...['temp', 'light', 'hum'].map(k => knob(U, k)), can(U, ui), knob(U, 'soil')); const q = U.c.plant; if (q) { const v = ui.view = World.view(canvas, U.p, { px, q, signs: true }); v.clear = true; v.wet = U.c.air.water / 100; World.paint(v); touch(v); } else { bare(U, ui); glass.append(sow(U)); } return el('div', 'shell', glass, panel);
  }
  function sow(U) { return el('div', 'sow', packets.length ? packets.map((q, n) => act('Plant: ' + packName(q), () => { World.sow(U, q.k, q.i); if (!--q.left) packets.splice(n, 1); bag(); go(); })) : link('system', 'btn', 'Find seeds')); }
  // time
  function pass(h) { for (const U of cases) { const q = U.c.plant, v = U.ui && U.ui.view, on = v && v.canvas.isConnected; if (!q) { Case.live(U.c, null, null, h); continue; } const w = on ? v : U.spare?.q === q ? U.spare.v : (U.spare = { q, v: World.view(el('canvas'), U.p, { q }) }).v; Case.live(U.c, U.p, w, h, () => World.mark(U)); if (!U.past) { w.t = q.t; w.fruit = q.f; } if (on && !U.past) { v.wet = U.c.air.water / 100; Signs.follow(v, q.signs); PlantView.wake(v); } } }
  const skip = () => { const b = act('Skip a day', () => { if (owed > 0) return; owed = 24; rate = 24 / 1.8; b.disabled = true; frames.push(() => { if (owed <= 0 && b.disabled) { b.disabled = false; b.isConnected && (page === 'lab' ? tags() : go()); } }); }); b.title = 'For testing'; return b; };
  let tags = () => {};
  function water(U, dt) {
    const { ui, c } = U; if (!ui.pouring && !ui.drops.length) return; const Z = ui.px, x = ui.rain.getContext('2d'), floor = (GROUND - 1) * Z;
    if (ui.pouring) { Case.pour(c, 11 * dt); if (ui.view) { Case.sense(c, U.p); Case.trouble(c, U.p, 0); Signs.follow(ui.view, c.plant.signs); ui.view.wet = c.air.water / 100; PlantView.wake(ui.view); } else bare(U, ui); ui.wet(); for (let n = dt * 90; Math.random() < n; n--) ui.drops.push({ x: Math.random() * ui.rain.width, y: -8 * Z * Math.random(), v: 87 * Z }); }
    x.clearRect(0, 0, ui.rain.width, ui.rain.height); x.fillStyle = '#000'; for (const d of ui.drops) { d.v += 500 * Z * dt; d.y += d.v * dt; x.fillRect(Math.round(d.x), Math.round(d.y), 1, Math.round(4 * Z)); } ui.drops = ui.drops.filter(d => d.y < floor); if (!ui.drops.length) x.clearRect(0, 0, ui.rain.width, ui.rain.height);
  }
  function living(list) { frames.push(dt => { if (owed > 0) { const h = Math.min(owed, Math.max(1 / 60, rate * dt)); owed -= h; if (owed < 1e-6) owed = 0; pass(h); for (const U of list) U.ui.wet(); } for (const U of list) { U.ui.air.to(U.c.set); U.ui.air.step(null); water(U, dt); const v = U.ui.view; if (!v || U.past) continue; if (Case.rising(U.c, U.p) && !U.ui.pouring) { Case.trouble(U.c, U.p, dt * 0.022); Signs.follow(v, U.c.plant.signs); PlantView.wake(v); } if (Signs.restless(v)) PlantView.wake(v); } }); }

  function lab() {
    const list = ready(), room = document.documentElement.clientWidth, side = clamp(room * 0.034, 16, 56), one = room < 760, px = clamp(Math.floor(Math.min(one ? (room - 2 * side - 2) / CW : (room - 2 * side - 46) / 3 / CW, (innerHeight - 325) / CH) * 4) / 4, 1.75, 3);
    const names = [], box = el('div', 'cases', list.map((U, n) => { const name = el('b'), day = el('span'), under = el('span', 'end'), c = el('section', 'case', el('div', 'tag', name, day, under), shell(U, n, px)); c.setAttribute('aria-label', 'Case ' + (n + 1)); names.push(() => { const q = U.c.plant; const a = q ? link('lab/' + (n + 1), '', World.called(U.k, U.i)) : 'Empty case'; name.replaceChildren(a); day.textContent = q ? (q.life.dead ? 'died' : 'day ' + days(U)) : ''; under.replaceChildren(...(done(U) ? [act('Evaluate', () => evaluate(U), 'solid')] : [])); }); return c; }));
    tags = () => names.forEach(f => f()); tags(); living(list); return [el('div', 'page', el('div', 'line', el('h1', '', 'Laboratory'), skip()), box)];
  }
  function near(n) {
    const U = ready()[n], q = U.c.plant; if (!q) return null; const p = of(U.k), room = document.documentElement.clientWidth, px = clamp(Math.floor(Math.min((innerHeight - 160) / CH, (room > 1000 ? room * 0.55 - 140 : room > 720 ? room - 210 : room - 34) / CW) * 4) / 4, 1, 3.5), box = shell(U, n, px), last = U.log.length, strip = el('div', 'days'), when = el('span'), at = el('input'), { ui } = U; living([U]);
    at.type = 'range'; at.min = 0; at.max = last; at.step = 0.02; at.value = last; at.setAttribute('aria-label', 'Moment'); const chips = [], to = x => { const now = x >= last - 0.01, i = Math.floor(x), a = i ? U.log[i - 1] : { t: 0, f: 0 }, b = U.log[i] || a, u = x - i, v = ui.view; U.past = !now; ui.panel.inert = !now; v.t = now ? q.t : a.t + (b.t - a.t) * u; v.fruit = now ? q.f : a.f + (b.f - a.f) * u; const S = q.signs || {}; Signs.follow(v, now ? S : {}, true); PlantView.wake(v); when.textContent = now ? 'today' : 'day ' + (i + 1); chips.forEach(([d, c]) => c.setAttribute('aria-pressed', now ? d === last : d === i)); const c = chips.find(([d]) => now ? d === last : d === i); if (c) strip.scrollLeft = c[1].offsetLeft - strip.offsetLeft - (strip.clientWidth - c[1].offsetWidth) / 2; };
    at.oninput = () => to(+at.value); const every = Math.max(1, Math.ceil(last / 12)); for (let d = last; d > 0; d -= every) { const c = el('canvas'), b = act('', () => { at.value = d; to(d); }), e = U.log[d - 1]; c.width = 120; c.height = 162; b.append(c, d === last ? 'today' : 'day ' + (d + 1)); strip.prepend(b); chips.push([d, b]); later(() => World.paint(World.view(c, U.p, { px: 0.75, q: { ...q, t: e.t, f: e.f } }))); } if (!last) strip.hidden = at.hidden = true; U.past = false;
    const name = World.called(U.k, U.i), about = el('div', 'about', el('div', '', el('h1', '', name), el('span', 'mute', 'Day ' + days(U) + ', ' + World.code(U.k, U.i))), facts([['Planet of origin', link(U.k, '', p.name)], ['Temperature', degrees(p.temp)], ['Distance to star', p.far.toFixed(2) + ' AU'], ['Star', SYSTEM.star.toFixed(2) + ' L☉']]), el('div', '', el('div', 'line', el('h2', '', 'Diary'), when), strip, at), el('div', '', done(U) ? act('Evaluate', () => evaluate(U), 'solid') : null)); if (last) to(last); later(() => { strip.scrollLeft = strip.scrollWidth; });
    return [el('div', 'page', el('div', 'line', link('lab', 'btn', '← Laboratory'), skip()), el('div', 'near', box, about))];
  }
  function evaluate(U) {
    const { c } = U, q = c.plant, g = Grade.of(q, U.p.gen.tol), item = { k: U.k, i: U.i, p: U.p, q, grade: g.all }, canvas = el('canvas'), px = clamp(Math.floor((innerHeight * 0.86) / CH * 4) / 4, 1.5, 3), leave = to => { $('box').close(); location.hash === to ? go() : location.hash = to; };
    garden.unshift(item); c.plant = null; U.p = null; U.log = []; const big = el('strong', '', g.all); big.setAttribute('aria-label', 'Evaluation: ' + g.all); const first = act('See your garden', () => leave('#garden')); show(el('div', 'result', canvas, el('div', 'side', big, el('h2', '', World.called(item.k, item.i)), el('p', 'mute', 'Grew ' + g.grew + ', now ' + g.now), first, act('Back to the laboratory', () => leave('#lab'))))); first.focus(); World.paint(World.view(canvas, item.p, { px, q, signs: true, still: true })); $('box').addEventListener('close', () => { if (/^#lab/.test(location.hash) && page) leave('#lab'); }, { once: true });
  }

  // ---- the garden: one ground, everything you have grown
  const OLD = [['rain', 2, 'A'], ['fog', 8, 'S'], ['wind', 1, 'B'], ['fog', 9, 'S'], ['fog', 3, 'A'], ['rain', 0, 'C'], ['fog', 7, 'A']];
  function yard() {
    if (!yard.filled) { yard.filled = true; garden.push(...OLD.map(([k, i, grade]) => ({ k, i, grade }))); }
    const px = clamp(Math.floor((innerHeight - 64 - 190) / CH * 4) / 4, 1.5, 3.5), w = CW * px, row = el('div', 'row'), walk = el('div', 'walk', row), pots = garden.map(z => { const c = el('canvas'), d = el('div', 'plot', c, el('div', 'plate', el('b', '', z.grade), link(z.k + '/' + (z.i + 1), '', World.called(z.k, z.i)), el('span', '', of(z.k).name))); c.width = w; c.height = CH * px; d.style.width = w + 'px'; row.append(d); return [c, z]; });
    walk.tabIndex = 0; walk.setAttribute('aria-label', 'Your garden'); walk.onwheel = e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX) && walk.scrollWidth > walk.clientWidth) { const was = walk.scrollLeft; walk.scrollLeft += e.deltaY; if (walk.scrollLeft !== was) e.preventDefault(); } };
    const views = []; pots.forEach(([c, z]) => later(() => { views.push(World.view(c, z.p || (World.known(z.k, z.i) ? World.sibling(z.k, z.i, 0) : World.species(z.k, z.i)), { px, q: z.q })); })); later(() => { World.shelf(views, px); }); pots.forEach((_, n) => later(() => { World.paint(views[n]); touch(views[n]); }));
    return [el('div', 'page', el('div', 'line', el('h1', '', 'Your Garden'), el('span', 'mute', garden.length + ' plants'))), walk];
  }

  // ---- the solar system
  function system() {
    const W = document.documentElement.clientWidth, H = Math.round(clamp(innerHeight * 0.46, 270, 520)), box = el('div', 'sky'), star = { x: -H * 0.42, y: H / 2, r: H * 0.62 }, narrow = W < 720, at = SYSTEM.planets.map((p, n) => ({ p, x: narrow ? W * (0.44 + 0.2 * n) : W * (0.15 + 0.85 * (n + 0.5) / 3), y: H * [0.62, 0.45, 0.6][n], r: H * 0.25 * p.size * (narrow ? 0.55 : 1) })); box.append(Art.sky(el('canvas'), W, H, star, at));
    for (const { p, x, y, r } of at) { const a = link(p.key, '', turning(Art.globe(p.key, r), 0.12)); a.setAttribute('aria-hidden', 'true'); a.tabIndex = -1; a.style.left = Math.round(x - r) + 'px'; a.style.top = Math.round(y - r) + 'px'; box.append(a); }
    const all = SYSTEM.planets, sum = f => all.reduce((s, p) => s + p[f], 0); return [el('div', 'page', el('div', 'line', el('h1', '', SYSTEM.name), el('span', 'mute', SYSTEM.day + ', ' + Math.round(sum('found') / sum('plants') * 100) + '% discovered'))), box, el('div', 'trio', el('div', '', 'Star', el('br'), SYSTEM.star.toFixed(2) + ' L☉'), all.map(p => link(p.key, '', el('h2', '', p.name), labels(p), progress(p), el('div', 'prog', 'Difficulty ', pips(p)))))];
  }
  function planet(p) {
    const W = document.documentElement.clientWidth, n = [6, 4, 3, 2].reduce((a, b) => Math.abs(W / 250 - b) < Math.abs(W / 250 - a) ? b : a), w = Math.floor(W / n), px = w / CW, box = el('div', 'shelf'), cells = [], spot = i => { const c = el('canvas'); c.width = w; c.height = Math.round(CH * px); cells.push([c, i]); return c; }; box.style.gridTemplateColumns = 'repeat(' + n + ', ' + w + 'px)'; box.style.justifyContent = 'center';
    const unknown = first => el('div', 'cell', spot(null), el('div', 'take', el('strong', '', '?'), first ? take(p.key, null) : null), el('div', '', el('b', '', 'Undiscovered'), '\u00a0')); box.append(unknown(true)); for (let i = p.found - 1; i >= 0; i--) box.append(link(p.key + '/' + (i + 1), 'cell', spot(i), el('div', '', el('b', '', World.called(p.key, i)), World.code(p.key, i)))); for (let i = p.found + 1; i < p.plants; i++) box.append(unknown(false));
    const soil = (c, ground) => { const g = c.getContext('2d'), im = g.createImageData(c.width, c.height), q = new Uint32Array(im.data.buffer); q.fill(0xffffffff); Ground.lay(q, ground); g.putImageData(im, 0, 0); };
    for (let a = 0; a < cells.length; a += n) { const views = [], line = cells.slice(a, a + n); let soils; for (const [c, i] of line) later(() => views.push(i === null ? null : World.view(c, World.species(p.key, i), { px }))); later(() => { soils = World.shelf(views, px); }); line.forEach(([c, i], m) => later(() => { if (i === null) soil(c, soils[m]); else { World.paint(views[m]); touch(views[m]); } })); }
    const r = Math.min(360, W * 0.3) * (0.75 + 0.25 * p.size); return [el('section', 'globe', turning(Art.globe(p.key, W < 720 ? 210 : r), 0.05), el('div', 'about', el('div', '', el('h1', '', p.name), labels(p)), progress(p), facts([['Temperature', degrees(p.temp)], ['Distance to star', p.far.toFixed(2) + ' AU'], ['Star', SYSTEM.star.toFixed(2) + ' L☉'], ['Difficulty', pips(p)]]))), box];
  }
  function plant(p, i) {
    const k = p.key, who = World.versions(k, i), c = el('canvas'), by = el('p'), room = document.documentElement.clientWidth, px = clamp(Math.floor(Math.min((innerHeight - 190) / CH, (room > 1000 ? room * 0.42 : room - 40) / CW) * 4) / 4, 1.75, 3.25), strip = el('div', 'days'), votes = el('div', 'votes'), h1 = el('h1'); c.width = CW * px; c.height = Math.round(CH * px); c.style.background = '#fff'; let big = null;
    const see = j => { by.textContent = (j ? 'Grown by ' : 'Picture grown by ') + who[j]; [...strip.children].forEach((b, n) => b.setAttribute('aria-pressed', n === j)); later(() => { if (big) { PlantView.unfeel(big); PlantView.awake.delete(big); } big = touch(World.paint(World.view(c, World.sibling(k, i, j), { px }))); }); };
    who.forEach((name, j) => { const s = el('canvas'), b = act('', () => see(j)); s.width = 160; s.height = 216; b.append(s, name); strip.append(b); later(() => World.paint(World.view(s, World.sibling(k, i, j)))); });
    const fill = () => { h1.textContent = World.called(k, i); votes.replaceChildren(...World.tally(k, i).map((x, n) => { const b = act('', () => { World.vote(k, i, n); fill(); votes.children[n].focus(); bag(); }); b.setAttribute('aria-pressed', x.mine); b.append(el('b', '', x.name), x.votes + (x.votes > 1 ? ' votes' : ' vote')); return b; })); }; fill(); const go1 = el('div', 'about', el('div', '', h1, el('span', 'mute', World.code(k, i))), facts([['Planet', link(k, '', p.name)], ['Discovered by', World.finders(k, i).join(', ')], ['Picture grown by', who[0]]]), el('div', '', take(k, i)), el('div', '', el('h2', '', 'Name'), votes), el('div', '', el('div', 'line', el('h2', '', 'Everyone’s'), el('span', 'mute', who.length + ' players')), strip)); see(0);
    return [el('div', 'page', el('div', 'line', link(k, 'btn', '← ' + p.name)), el('div', 'near', el('div', 'big', el('div', 'shell', el('div', '', c, by))), go1))];
  }

  // ---- finding the way
  let page = null, dark = null; const NAV = { lab: '#lab', garden: '#garden' };
  function go() {
    const [k, n] = location.hash.slice(1).split('/'), p = of(k); for (const v of shown) { PlantView.unfeel(v); PlantView.awake.delete(v); } shown = []; jobs = []; frames = []; for (const U of cases) { U.past = false; U.ui = null; }
    const i = +n - 1, what = k === 'lab' ? (n && near(clamp(i || 0, 0, 2))) || lab() : k === 'garden' ? yard() : k === 'system' ? system() : p ? (n && World.known(k, i) && i >= 0 ? plant(p, i) : planet(p)) : null; page = k === 'lab' ? (n ? 'near' : 'lab') : k || 'title';
    document.body.className = (!what ? 'title ' : '') + (isSpace() ? 'space' : k === 'garden' ? 'earth' : ''); $('view').replaceChildren(...(what || title())); for (const a of document.querySelectorAll('nav a')) if (a.getAttribute('href') === (NAV[k] || (k ? '#system' : ''))) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); bag();
  }
  const isSpace = () => { const [k, n] = location.hash.slice(1).split('/'); return !(k === 'lab' || k === 'garden' || of(k) && n); };
  addEventListener('hashchange', () => { if ($('box').open) $('box').close(); const to = isSpace(), turn = () => { go(); scrollTo(0, 0); $('view').focus({ preventScroll: true }); }; if (to === dark) turn(); else { dark = to; Art.dissolve(to ? '#000' : '#fff', turn); } });
  let size = innerWidth, wait = 0; addEventListener('resize', () => { if (innerWidth === size && page !== 'title') return; size = innerWidth; clearTimeout(wait); wait = setTimeout(go, 200); });
  PlantView.onframe = dt => { for (const f of [...frames]) f(dt); };
  dark = isSpace(); go();
})();
