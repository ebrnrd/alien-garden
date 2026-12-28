// The laboratory: one large case, as wide as the screen, and three small ones to switch. A case is one object: glass, soil, and a base with its label, settings and water. All of it slides when the case changes. The plants are drawn by real.js.
const mi = n => `<i class="mi mi-${n}" aria-hidden="true"></i>`; // an icon of the new look (look-icons.css)
const Lab = (() => {
  const root = $('lab'), K = [['t', 'Temperature', 'temperature', 0, 40, v => v + '°'], ['l', 'Light', 'light', 0, 100, v => v + '%'], ['h', 'Humidity', 'humidity', 0, 100, v => v + '%'], ['so', 'Soil', 'soil', 0, 4, v => SOIL[v]]];
  root.innerHTML = `<div id="mini"></div><div id="stage"><div id="track"><div class="unit" id="pl" inert></div><div class="unit"><div id="case"><div id="cpic"></div><div id="cbtn"></div><button id="zb" class="sq" hidden aria-label="Zoom out">${icon('zoom-out')}</button></div><div class="base"><div id="row" class="lb"></div><div id="tiles" class="tl"></div></div></div><div class="unit" id="pr" inert></div></div></div>`;
  let open = null, sig = '', view = null, goal = null, cam = 0, near = 0;
  const C = () => S.cases[S.at], hollow = c => c.s === 'empty' || c.s === 'ready', seedOf = c => S.seeds.find(p => p.id === c.holds);
  const title = c => secret(c) || c.un && !World.name(c.key) ? 'Unknown' : nameOf(c.key);

  function mini() {
    $('mini').innerHTML = S.cases.map((c, i) => `<button aria-pressed="${i === S.at}" aria-label="Case ${i + 1}${hollow(c) ? ', empty' : c.s === 'done' ? ', fully grown' : c.s === 'dead' ? ', dead' : ''}">${hollow(c) ? '' : '<canvas width="124" height="156" aria-hidden="true"></canvas>'}${c.s === 'done' ? `<span class="flag">${mi('check')}</span>` : c.s === 'dead' ? `<span class="flag">${mi('cross')}</span>` : ''}</button>`).join('');
    many($('mini'), 'button').forEach((b, i) => { b.onclick = () => to(i); const e = one(b, 'canvas'); if (e) Real.tiny(i, e); });
  }
  // Changing the case: the track with the cases slides sideways. The neighbours wait outside the screen, 8 apart.
  const step = () => geo.W + 8, U = () => geo.w / 160, home = () => [80, 216 - geo.G / 2 / U(), 1]; let busy = 0, land = null; // home: the part of the picture in the middle of the glass when not zoomed in
  const shift = (x, ms) => { $('track').style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.2,1)` : 'none'; $('track').style.transform = x ? `translateX(${x}px)` : ''; };
  const button = c => c.s === 'empty' ? '<button class="btn">Choose a seed</button>' : c.s === 'ready' ? '<button class="btn">Plant the seed</button>' : '';
  const put = (e, i) => { const x = Real.at(i); x.style.left = (geo.W - geo.w) / 2 + 'px'; x.style.top = Math.round(geo.G - geo.h) + 'px'; if (x.parentNode !== e) { x.style.transform = ''; e.replaceChildren(Real.sky(i), x); } }; // each picture is in one place at a time
  const beside = (e, i) => { const c = S.cases[i]; e.innerHTML = c ? `<div class="glass"><span class="full"></span><span class="cb">${button(c)}</span></div><div class="base"><div class="lb">${label(c)}</div><div class="tl">${ended(c) ? end(c) : knobs(c)}</div></div>`.replace(/ id="\w+"/g, '') : ''; if (c) put(one(e, '.full'), i); };
  function finish() { if (busy) { clearTimeout(busy); busy = 0; land(); } }
  function to(i) {
    finish(); if (i < 0 || i > 2 || i === S.at) return shift(0, 200);
    const next = i > S.at; zoom(0, 0, 1, true); beside($(next ? 'pr' : 'pl'), i);
    many($('mini'), 'button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    land = () => { S.at = i; open = null; shift(0); draw(); save(); };
    shift(next ? -step() : step(), calm ? 1 : 280); busy = setTimeout(finish, calm ? 1 : 290);
  }
  function stage() {
    const c = C(); put($('cpic'), S.at); show();
    $('cbtn').innerHTML = button(c);
    const b = one($('cbtn'), 'button'); if (b) b.onclick = c.s === 'empty' ? () => Shell.seeds() : sow;
    $('pl').style.visibility = S.at > 0 ? '' : 'hidden'; $('pr').style.visibility = S.at < 2 ? '' : 'hidden'; beside($('pl'), S.at - 1); beside($('pr'), S.at + 1);
  }
  function sow() {
    const c = C(), p = seedOf(c); if (!p) return;
    Object.assign(c, { s: 'grow', key: p.key, un: p.un, wet: 0, born: now(), last: now(), hours: 0, seed: S.next++ }); c.days = [newDay(c)]; delete c.holds;
    S.seeds = S.seeds.filter(x => x !== p);
    open = null; save(); draw(); Shell.top();
  }
  // The planet's numbers, short: 4–26°C, 0.30L, 1.39AU
  const facts = q => [`${String(q.t[0]).replace('-', '−')}–${q.t[1]}°C`, sysOf(q.n ?? S.sys).lum.replace(' L☉', 'L'), q.d.replace(' ', '')].map(x => `<span class="tag">${x}</span>`).join('');
  const where = key => { const q = spec(key).planet; return `<button class="pl" data-key="${key}">${mi('planet')}<span>${q.name}</span></button>${facts({ ...q, n: spec(key).n })}`; };
  function row() {
    const r = $('row'); r.innerHTML = label(C()); if ($('more')) $('more').onclick = more;
    const p = one(r, '.pl'); if (p) p.onclick = () => { const x = spec(p.dataset.key); Cat.open(null, x.n, x.p); };
  }
  function label(c) {
    if (c.s === 'empty') return '<div class="who1"><span class="nm1 dim">Empty case</span></div>';
    if (c.s === 'ready') { const k = seedOf(c).key; return `<div class="who1 tightly"><div class="l2">${where(k)}</div><div class="l3">${spec(k).planet.l.map(x => `<span class="tag line">${x}</span>`).join('')}</div></div>`; }
    // The planet's numbers stay in view: they are needed to set the values. Its labels are behind the dots. The day gives way to a long name once the plant has ended.
    const state = c.s === 'done' ? 'Fully grown' : c.s === 'dead' ? 'Dead' : '', t = title(c);
    return `<div class="who1"><div class="l1"><span class="nm1">${esc(t)}</span>${state && t.length > 16 ? '' : `<span class="dim">Day ${dayAt(len(tryOf(c))) + 1}</span>`}${state ? `<span>${state}</span>` : ''}</div><div class="l2">${where(c.key)}</div></div>${state ? '' : `<button id="more" aria-label="More about this plant">${mi('more')}</button>`}`;
  }
  // The plant leaves its case: it moves into the diary, and into the garden if it lived.
  function harvest(end) {
    const c = C(); Grow.now(c); const y = { key: c.key, un: c.un, days: c.days, seed: c.seed, care: Case.pack(Grow.of(c).plant).care, r: '' };
    if (c.s === 'done') Object.assign(y, c.end); else y.end = c.s === 'dead' ? 'dead' : end; // c.end: its letter r, and q, how well it was kept
    if (c.first) y.first = 1;
    S.grown.unshift(y); Grow.drop(c); S.cases[S.at] = empty(); open = null; save(); Garden.stale(); return y;
  }
  function more(sure) {
    const c = C(), at = S.at, q = spec(c.key).planet, L = sysOf(spec(c.key).n);
    Shell.tray(title(c), `<div style="margin-top:8px;font-weight:500">${q.name}, ${L.name}</div><ul>${q.l.map(l => `<li>${l}</li>`).join('')}</ul><div class="f"><span>Temperature</span><span>${degrees(q)}</span></div><div class="f"><span>Star</span><span>${L.lum}, ${q.d}</span></div><button class="f t" id="m1"><span>Open in the diary</span>${icon('chevron-right', 18)}</button>${secret(c) ? '' : `<button class="f t" id="m2"><span>See it in the catalogue</span>${icon('chevron-right', 18)}</button>`}<div style="margin-top:auto;display:flex;gap:8px">${sure === true ? '<button class="bt big" id="no">Keep growing</button><button class="bt big go" id="yes">Remove it for good</button>' : c.s === 'grow' ? '<button class="bt big no" id="rm">Remove this plant</button>' : ''}</div>`);
    $('m1').onclick = () => { Shell.shut(); Diary.open('case', at); }; if ($('m2')) $('m2').onclick = () => { Shell.shut(); Cat.open(c.key); };
    if ($('rm')) $('rm').onclick = () => more(true); if ($('no')) $('no').onclick = () => more();
    if ($('yes')) $('yes').onclick = () => { harvest('gone'); Shell.shut(); draw(); };
  }
  let pour = 0;
  const ended = c => c.s === 'done' || c.s === 'dead', end = c => `<button id="end" class="btn">${c.s === 'dead' ? 'Clear the case' : 'Complete'}</button>`;
  const knob = (k, c) => `<button data-k="${k[0]}">${mi(k[2])}<b>${k[5](c[k[0]])}</b></button>`, water = c => `<button id="wat" class="wat" aria-label="Water, hold to pour">${mi('water')}<b id="wf">${feel(c.wet)}</b></button>`;
  const knobs = c => knob(K[0], c) + knob(K[1], c) + water(c) + knob(K[2], c) + knob(K[3], c);
  // The bottom row shows all settings, or the one that is being changed, or one button when nothing is left to set. shown: which of these is on the page
  let shown = '';
  function tiles() {
    const c = C(), box = $('tiles'), what = S.at + (ended(c) ? c.s : open || 'all');
    if (what !== shown || !box.firstChild) {
      shown = what; box.className = 'tl' + (open && !ended(c) ? ' set' : '');
      if (ended(c)) { box.innerHTML = end(c); $('end').onclick = c.s === 'done' ? () => Finish.start(harvest()) : () => { harvest(); draw(); }; return; }
      if (open) slider(c, box, K.find(k => k[0] === open)); else all(c, box);
    }
    if (ended(c)) return;
    many(box, '[data-k]').forEach(b => { const k = K.find(k => k[0] === b.dataset.k); b.setAttribute('aria-label', `${k[1]} ${k[5](c[k[0]])}`); one(b, 'b').textContent = k[5](c[k[0]]); });
    if ($('wf')) $('wf').textContent = feel(c.wet);
  }
  const choose_ = k => { open = k; tiles(); };
  function slider(c, box, k) {
    box.innerHTML = `${knob(k, c)}<div class="sl1"><label for="sl">${k[1]}</label><input id="sl" type="range" min="${k[3]}" max="${k[4]}" step="1" value="${c[open]}"></div><button class="ok" aria-label="Done">${mi('check')}</button>`;
    const sl = $('sl'), fill = () => sl.style.setProperty('--at', (sl.value - k[3]) / (k[4] - k[3])); let from = k[5](c[open]); fill();
    sl.oninput = () => { c[k[0]] = +sl.value; fill(); tiles(); if (k[0] === 'l') { Real.sync(); mini(); } };
    sl.onchange = () => { const v = k[5](c[k[0]]); if (v !== from) note(c, { so: 's' }[k[0]] || k[0], v, from); from = v; sync(); save(); };
    one(box, '[data-k]').onclick = one(box, '.ok').onclick = () => choose_(null);
  }
  function all(c, box) {
    box.innerHTML = knobs(c); many(box, '[data-k]').forEach(b => b.onclick = () => choose_(b.dataset.k));
    const w = $('wat'), stop = () => { w.classList.remove('on'); if (!pour) return; clearInterval(pour); pour = 0; note(C(), 'w', 'Watered'); sync(); mini(); save(); };
    const go = () => { const c = C(); if (pour || ended(c)) return; w.classList.add('on'); let was = performance.now(); pour = setInterval(() => { const t = performance.now(); Grow.pour(c, 9 * (t - was) / 1000); was = t; if ($('wf')) $('wf').textContent = feel(c.wet); Real.sync(); }, 40); };
    w.onpointerdown = e => { w.setPointerCapture(e.pointerId); go(); }; w.onpointerup = w.onpointercancel = w.onblur = stop; w.oncontextmenu = e => e.preventDefault();
    w.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } }; w.onkeyup = stop;
  }
  function draw() { sig = mark(); Real.sync(); mini(); stage(); row(); tiles(); }
  const mark = () => S.cases.map(c => hollow(c) ? c.s + c.holds : `${c.s}${c.key}${c.days.length}${Math.round(age(c) * 40)}${Math.round(c.days.at(-1).c * 25)}`).join() + S.at;
  function tick() { if (!d && !busy && !sw) Real.sync(); if (mark() === sig || pour || d || busy || sw) return; if (C().s !== 'grow' && !hollow(C())) open = null; draw(); }

  // ---------- touching: a drag brushes, a double tap or a pinch zooms; zoomed in, a drag moves the view ----------
  // The view is a point of the picture (160 x 216) that stands in the middle of the glass, and how many times enlarged
  const box = $('case'), lim = (q, all, half) => Math.max(half, Math.min(all - half, q)), big = () => goal[2] > 1, fingers = new Map(); goal = view = home();
  let d = null, last = null, gap = 0;
  function show() { const [x, y, z] = view, u = U() * z; Real.at(S.at).style.transform = !cam && z === 1 ? '' : `translate(${(geo.w / 2 - x * u).toFixed(2)}px,${(geo.h - geo.G / 2 - y * u).toFixed(2)}px) scale(${z.toFixed(3)})`; }
  function glide() { let far = 0; view = view.map((q, i) => { const e = goal[i] - q; far += Math.abs(e); return q + e * .2; }); if (far < .02) { view = goal.slice(); cam = 0; } else cam = requestAnimationFrame(glide); show(); }
  function zoom(x, y, z, now) { goal = z === 1 ? home() : [lim(x, 160, geo.W / 2 / U() / z), lim(y, 216, geo.G / 2 / U() / z), z]; $('zb').hidden = z === 1; if (z > 1) { Real.rest(); near ||= setTimeout(() => { if (big()) Real.closer(S.at); }, calm ? 0 : 450); } else { clearTimeout(near); near = 0; Real.away(S.at); } if (now || calm) { view = goal.slice(); show(); } else if (!cam) cam = requestAnimationFrame(glide); }
  const spot = e => { const r = box.getBoundingClientRect(), k = 1 / U() / view[2]; return [view[0] + (e.clientX - r.left - geo.W / 2) * k, view[1] + (e.clientY - r.top - geo.G / 2) * k]; };
  const ground = e => !big() && spot(e)[1] > 144; // roots don't react to touch, so a drag there changes the case
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  box.onpointerdown = e => { if (e.target.closest('button') || hollow(C())) return; box.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); if (fingers.size === 2) { gap = apart(); d = last = sw = null; shift(0); return; } d = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, at: spot(e), far: 0, ground: ground(e) }; };
  box.onpointermove = e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
    if (fingers.size === 2 && gap) { const a = apart(); if (a - gap > 40 && !big()) { const [p, q] = [...fingers.values()].map(spot); zoom((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 2); gap = 0; } else if (gap - a > 40 && big()) { zoom(0, 0, 1); gap = 0; } return; }
    if (!d) { if (e.pointerType === 'mouse' && !e.buttons && !big() && !hollow(C())) Real.brush(S.at, e); return; } const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; if (d.far < 8) return;
    if (big()) { const k = 1 / U() / goal[2]; zoom(goal[0] - dx * k, goal[1] - dy * k, goal[2], true); } else if (!d.ground) Real.brush(S.at, e);
  };
  const lift = e => { Real.rest(); fingers.delete(e.pointerId); if (!fingers.size) gap = 0; };
  box.onpointerup = e => { lift(e); if (d && d.far < 8) { const t = performance.now(); if (last && t - last.t < 320 && Math.hypot(d.px - last.x, d.py - last.y) < 30) { last = null; big() ? zoom(0, 0, 1) : zoom(d.at[0], d.at[1], 2); } else last = { t, x: d.px, y: d.py }; } else last = null; d = null; };
  box.onpointercancel = e => { lift(e); d = last = null; };
  box.onpointerleave = Real.rest;
  $('zb').onclick = () => zoom(0, 0, 1);
  // Swiping anywhere but on the plant above the ground, the slider and the water moves the cases with the finger.
  let sw = null, slid = false;
  root.addEventListener('pointerdown', e => { slid = false; if (!e.isPrimary || e.target.closest('input, #wat') || e.target.closest('#case') && !hollow(C()) && (fingers.size > 1 || !ground(e))) return; finish(); sw = { id: e.pointerId, x: e.clientX, l: e.clientX, t: performance.now(), v: 0, on: false }; });
  root.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return; let dx = e.clientX - sw.x; const t = performance.now();
    if (!sw.on) { if (Math.abs(dx) < 8) return; sw.on = slid = true; d = last = null; fingers.clear(); sw.x += Math.sign(dx) * 8; dx -= Math.sign(dx) * 8; root.setPointerCapture(e.pointerId); zoom(0, 0, 1, true); }
    sw.v = .6 * sw.v + .4 * (e.clientX - sw.l) / Math.max(4, t - sw.t); sw.l = e.clientX; sw.t = t;
    const end = dx > 0 ? S.at === 0 : S.at === 2; shift(end ? dx * .25 : Math.max(-step(), Math.min(step(), dx)));
  });
  const release = e => { if (!sw || e.pointerId !== sw.id) return; const q = sw, dx = e.clientX - q.x, v = performance.now() - q.t < 80 ? q.v : 0; sw = null; if (!q.on) return; const go = e.type === 'pointerup' && (Math.abs(dx) > 110 || Math.abs(v) > .35 && v * dx > 0); to(go ? S.at + (dx < 0 ? 1 : -1) : S.at); };
  root.addEventListener('pointerup', release); root.addEventListener('pointercancel', release);
  root.addEventListener('click', e => { if (slid) { slid = false; e.stopPropagation(); e.preventDefault(); } }, true);

  Real.on(() => pour || d || busy || sw || cam, () => { mini(); show(); if (big()) Real.closer(S.at); }); addEventListener('resize', () => { zoom(0, 0, 1, true); if (root.classList.contains('on')) draw(); });

  return {
    root, tick, show() { finish(); draw(); }, hide() { finish(); sw = null; shift(0); },
    choose(p, i) { const f = i ?? S.cases.findIndex(c => c.s === 'ready'), k = f >= 0 && hollow(S.cases[f]) ? f : S.cases.findIndex(c => c.s === 'empty'); if (k < 0) return false; this.drop(p); S.cases[k].s = 'ready'; S.cases[k].holds = p.id; S.at = k; open = null; save(); Shell.go('lab'); return true; },
    free: () => S.cases.some(hollow), drop(p) { S.cases.forEach(c => { if (c.holds === p.id) { c.s = 'empty'; delete c.holds; } }); }
  };
})();
