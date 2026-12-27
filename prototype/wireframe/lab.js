// The laboratory: one large case, three small ones to switch, the settings and the water.
const Lab = (() => {
  const root = $('lab'), K = [['t', 'Temperature', 'temperature', 0, 40, v => v + '°'], ['l', 'Light', 'sun', 0, 100, v => v + ' %'], ['h', 'Humidity', 'cloud', 0, 100, v => v + ' %'], ['so', 'Soil', 'shovel', 0, 4, v => SOIL[v]]];
  root.innerHTML = `<div id="mini"></div><div id="stage"><div id="track"><button class="peek" id="pl" aria-label="Case before"></button><div id="case"><div id="cpic"></div><div id="cbtn"></div><button id="zb" class="ic" hidden aria-label="Zoom out">${icon('zoom-out')}</button></div><button class="peek" id="pr" aria-label="Next case"></button></div></div><div id="row"></div><div id="tiles"></div>`;
  let open = null, sig = '', view = [80, 108, 1], goal = view, cam = 0, ang = 0, vel = 0, run = 0;
  const C = () => S.cases[S.at], hollow = c => c.s === 'empty' || c.s === 'ready', packOf = c => S.packs.find(p => p.id === c.pk);
  const title = c => secret(c) ? 'Unknown' : nameOf(c.key);

  function drawing(c, small) {
    const wet = `<rect class="wet" y="144" width="160" height="72" fill="#000" opacity="${F(.05 + c.wet / 330)}"/><path d="M0 144H160" stroke="#444" stroke-width="${small ? 2 : .7}"/>`;
    if (hollow(c)) return wet;
    const y = tryOf(c), o = look(y, len(y)), r = rnd(spec(c.key).i * 91 + 3), n = 3 + Math.floor(r() * 3), g = Math.sqrt(o.g); let roots = '';
    if (o.g > .06) for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .5 + (r() - .5) * .3, L = (34 + r() * 26) * g, x = 80 + Math.sin(a) * L, y2 = 144 + Math.cos(a) * L; roots += `<path d="M80 144Q${F(80 + Math.sin(a) * L * .2)} ${F(144 + L * .6)} ${F(x)} ${F(y2)}" stroke="#555" fill="none" stroke-width="${small ? 2.5 : 1}"/>`; }
    return `${wet}${roots}<g class="stem"><g transform="translate(15 24.4) scale(1.3)">${o.g < .06 ? '' : plant(c.key, o)}</g></g>`;
  }
  const svg = (c, small) => `<svg width="100%" height="100%" viewBox="0 0 160 216" preserveAspectRatio="none" aria-hidden="true">${drawing(c, small)}</svg>`;

  function mini() {
    $('mini').innerHTML = S.cases.map((c, i) => `<button aria-pressed="${i === S.at}" aria-label="Case ${i + 1}${hollow(c) ? ', empty' : c.s === 'done' ? ', fully grown' : c.s === 'dead' ? ', dead' : ''}">${hollow(c) ? icon('plus', 18) : svg(c, 1)}${c.s === 'done' ? `<span class="flag">${icon('check')}</span>` : c.s === 'dead' ? `<span class="flag">${icon('x')}</span>` : ''}</button>`).join('');
    many($('mini'), 'button').forEach((b, i) => b.onclick = () => to(i));
  }
  // Changing the case: the track with the cases slides sideways, the row below fades.
  const STEP = 338; let busy = 0, land = null;
  const shift = (x, ms) => { $('track').style.transition = ms ? `transform ${ms}ms cubic-bezier(.2,.7,.2,1)` : 'none'; $('track').style.transform = x ? `translateX(${x}px)` : ''; $('row').style.transition = ms ? `opacity ${ms}ms` : 'none'; $('row').style.opacity = 1 - Math.min(1, Math.abs(x) / 200); };
  const button = c => c.s === 'empty' ? '<button class="bt">Choose a packet</button>' : c.s === 'ready' ? '<button class="bt go">Plant the seed</button>' : '';
  const beside = (e, c) => { e.innerHTML = c ? `<span class="full">${svg(c)}</span><span class="cb">${button(c).replace(/button/g, 'span')}</span>` : ''; };
  function finish() { if (busy) { clearTimeout(busy); busy = 0; land(); } }
  function to(i) {
    finish(); if (i < 0 || i > 2 || i === S.at) return shift(0, 200);
    const next = i > S.at; zoom(80, 108, 1, true); beside($(next ? 'pr' : 'pl'), S.cases[i]);
    many($('mini'), 'button').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    land = () => { S.at = i; open = null; shift(0); $('row').style.opacity = 0; draw(); save(); void $('row').offsetWidth; $('row').style.transition = 'opacity 150ms'; $('row').style.opacity = 1; };
    shift(next ? -STEP : STEP, calm ? 1 : 280); busy = setTimeout(finish, calm ? 1 : 290);
  }
  function stage() {
    const c = C(); $('cpic').innerHTML = svg(c); show();
    $('cbtn').innerHTML = button(c);
    const b = one($('cbtn'), 'button'); if (b) b.onclick = c.s === 'empty' ? () => Shell.packs() : sow;
    $('pl').style.visibility = S.at > 0 ? '' : 'hidden'; $('pr').style.visibility = S.at < 2 ? '' : 'hidden'; beside($('pl'), S.cases[S.at - 1]); beside($('pr'), S.cases[S.at + 1]);
  }
  function sow() {
    const c = C(), p = packOf(c); if (!p) return;
    Object.assign(c, { s: 'grow', key: p.key, un: p.un, wet: 0, born: now(), last: now(), seed: S.next++ }); c.days = [newDay(c)]; delete c.pk;
    if (!--p.n) S.packs = S.packs.filter(x => x !== p);
    open = null; save(); draw(); Shell.top();
  }
  const facts = key => { const q = spec(key).planet; return `${q.name}, ${degrees(q)}, ${sysOf(spec(key).n).lum}, ${q.d}`; };
  function row() {
    const c = C(), r = $('row');
    if (open) {
      const k = K.find(k => k[0] === open);
      r.innerHTML = `<label for="sl" style="width:84px;flex:none">${k[1]}</label><input id="sl" type="range" min="${k[3]}" max="${k[4]}" step="1" value="${c[open]}" style="flex:1;min-width:0"><button class="ic in" aria-label="Close">${icon('check')}</button>`;
      let from = k[5](c[open]);
      $('sl').oninput = e => { c[k[0]] = +e.target.value; tiles(); };
      $('sl').onchange = () => { const v = k[5](c[k[0]]); if (v !== from) note(c, { so: 's' }[k[0]] || k[0], v, from); from = v; sync(); save(); };
      one(r, '.ic').onclick = () => { open = null; row(); tiles(); }; return;
    }
    if (c.s === 'empty') { r.innerHTML = '<div style="color:var(--soft)">Empty case</div>'; return; }
    if (c.s === 'ready') { const q = spec(packOf(c).key).planet; r.innerHTML = `<div style="flex:1;line-height:1.4;font-size:12px"><div style="font-weight:500">${facts(packOf(c).key)}</div><div style="color:var(--soft)">${q.l.join(' · ')}</div></div>`; return; }
    // The planet's numbers stay in view: they are needed to set the values. Its labels are behind the dots.
    const state = c.s === 'done' ? 'Fully grown' : c.s === 'dead' ? 'Dead' : '';
    r.innerHTML = `<div style="flex:1;min-width:0;white-space:nowrap"><div style="display:flex;align-items:baseline;gap:8px;font-size:12px"><span style="font-size:16px;font-weight:500;overflow:hidden;text-overflow:ellipsis">${esc(title(c))}</span><span style="color:var(--soft)">Day ${dayAt(len(tryOf(c))) + 1}</span>${state ? `<b style="font-weight:600">${state}</b>` : ''}</div><div style="font-size:12px">${facts(c.key)}</div></div><button class="ic in" id="more" aria-label="More about this plant">${icon('dots')}</button>`;
    $('more').onclick = more;
  }
  // Does finishing it count as a discovery? Yes, if it was planted before anybody had discovered it.
  const discovery = c => !S.found.includes(c.key) && (!isKnown(c.key) || c.born <= World.since(c.key));
  // The plant leaves its case: it moves into the diary, and into the garden if it lived.
  function harvest(end) {
    const c = C(), y = { key: c.key, un: c.un, days: c.days, seed: c.seed, r: '' };
    if (c.s === 'done') y.r = grade(c.days); else y.end = c.s === 'dead' ? 'dead' : end;
    if (c.s === 'done' && tell('grew', c.key, c.born, c.days.reduce((a, d) => a + d.c, 0) / c.days.length)) { S.found.push(c.key); y.first = 1; } // planted while it was undiscovered
    S.grown.unshift(y); S.cases[S.at] = empty(); open = null; save(); Garden.stale(); return y;
  }
  function more(sure) {
    const c = C(), at = S.at, q = spec(c.key).planet, L = sysOf(spec(c.key).n);
    Shell.tray(title(c), `<div style="margin-top:8px;font-weight:500">${q.name}, ${L.name}</div><ul>${q.l.map(l => `<li>${l}</li>`).join('')}</ul><div class="f"><span>Temperature</span><span>${degrees(q)}</span></div><div class="f"><span>Star</span><span>${L.lum}, ${q.d}</span></div><button class="f t" id="m1"><span>Open in the diary</span>${icon('chevron-right', 18)}</button>${secret(c) ? '' : `<button class="f t" id="m2"><span>See it in the catalogue</span>${icon('chevron-right', 18)}</button>`}<div style="margin-top:auto;display:flex;gap:8px">${sure === true ? '<button class="bt big" id="no">Keep growing</button><button class="bt big go" id="yes">Remove it for good</button>' : c.s === 'grow' ? '<button class="bt big no" id="rm">Remove this plant</button>' : ''}</div>`);
    $('m1').onclick = () => { Shell.shut(); Diary.open('case', at); }; if ($('m2')) $('m2').onclick = () => { Shell.shut(); Cat.open(c.key); };
    if ($('rm')) $('rm').onclick = () => more(true); if ($('no')) $('no').onclick = () => more();
    if ($('yes')) $('yes').onclick = () => { harvest('gone'); Shell.shut(); draw(); };
  }
  let pour = 0;
  function tiles() {
    const c = C(), box = $('tiles');
    // Nothing is left to set: one button takes the place of the controls
    if (c.s === 'done' || c.s === 'dead') {
      box.innerHTML = `<button id="end"${c.s === 'done' ? ' class="go"' : ''}>${c.s === 'dead' ? 'Clear the case' : discovery(c) ? 'Complete discovery' : 'Move to the garden'}</button>`;
      $('end').onclick = c.s === 'done' ? () => Finish.start(harvest()) : () => { harvest(); draw(); }; return;
    }
    if (!one(box, '#wat')) {
      box.innerHTML = K.map(k => `<button data-k="${k[0]}">${icon(k[2])}<b></b><div class="bar"><span></span></div></button>`).join('') + `<button id="wat" aria-label="Water, hold to pour">${icon('droplet')}<b>Water</b><span id="wf"></span></button>`;
      many(box, '[data-k]').forEach(b => b.onclick = () => { open = open === b.dataset.k ? null : b.dataset.k; row(); tiles(); });
      const w = $('wat'), stop = () => { if (!pour) return; clearInterval(pour); pour = 0; note(C(), 'w', 'Watered'); sync(); mini(); save(); };
      const go = () => { const c = C(); if (pour || c.s === 'done' || c.s === 'dead') return; pour = setInterval(() => { c.wet = Math.min(100, c.wet + 1); $("wf").textContent = feel(c.wet); const r = one($('cpic'), '.wet'); if (r) r.setAttribute('opacity', F(.05 + c.wet / 330)); }, 40); };
      w.onpointerdown = e => { w.setPointerCapture(e.pointerId); go(); }; w.onpointerup = w.onpointercancel = w.onblur = stop; w.oncontextmenu = e => e.preventDefault();
      w.onkeydown = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); go(); } }; w.onkeyup = stop;
    }
    K.forEach(k => { const b = one(box, `[data-k="${k[0]}"]`); b.setAttribute('aria-pressed', open === k[0]); b.setAttribute('aria-label', `${k[1]} ${k[5](c[k[0]])}`); one(b, 'b').textContent = k[5](c[k[0]]); one(b, 'span').style.width = (c[k[0]] - k[3]) / (k[4] - k[3]) * 100 + '%'; });
    $("wf").textContent = feel(c.wet);
  }
  function draw() { sig = mark(); mini(); stage(); row(); tiles(); }
  const mark = () => S.cases.map(c => hollow(c) ? c.s + c.pk : `${c.s}${c.key}${c.days.length}${Math.round(age(c) * 40)}${Math.round(c.days.at(-1).c * 25)}`).join() + S.at;
  function tick() { if (mark() === sig || pour || d || busy || sw) return; if (C().s !== 'grow' && !hollow(C())) open = null; if (open) { sig = mark(); mini(); stage(); } else draw(); }

  // ---------- touching: a drag brushes, a double tap or a pinch zooms; zoomed in, a drag moves the view ----------
  const box = $('case'), lim = (q, h, z) => Math.max(h / 2 / z, Math.min(h - h / 2 / z, q)), big = () => goal[2] > 1, fingers = new Map();
  let d = null, last = null, gap = 0;
  function show() { const [x, y, z] = view, s = one($('cpic'), 'svg'); if (s) s.setAttribute('viewBox', `${(x - 80 / z).toFixed(2)} ${(y - 108 / z).toFixed(2)} ${(160 / z).toFixed(2)} ${(216 / z).toFixed(2)}`); }
  function glide() { let far = 0; view = view.map((q, i) => { const e = goal[i] - q; far += Math.abs(e); return q + e * .2; }); if (far < .02) { view = goal.slice(); cam = 0; } else cam = requestAnimationFrame(glide); show(); }
  function zoom(x, y, z, now) { goal = [lim(x, 160, z), lim(y, 216, z), z]; $('zb').hidden = z === 1; if (z > 1) { vel = ang = 0; bend(); } if (now || calm) { view = goal.slice(); show(); } else if (!cam) cam = requestAnimationFrame(glide); }
  const bend = () => { const g = one($('cpic'), '.stem'); if (g) g.setAttribute('transform', `rotate(${ang.toFixed(2)} 80 144)`); };
  function sway() { if (big()) { run = 0; return; } vel += -ang * .06; vel *= .93; ang += vel; if (Math.abs(ang) + Math.abs(vel) > .03) run = requestAnimationFrame(sway); else run = ang = vel = 0; bend(); }
  const spot = e => { const r = box.getBoundingClientRect(), k = 160 / 330 / view[2] / scale; return [view[0] - 80 / view[2] + (e.clientX - r.left) * k, view[1] - 108 / view[2] + (e.clientY - r.top) * k]; };
  const ground = e => !big() && spot(e)[1] > 144; // roots don't react to touch, so a drag there changes the case
  const apart = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY); };
  const brush = dx => { if (calm) return; vel = Math.max(-2, Math.min(2, vel + dx * .05)); if (!run) run = requestAnimationFrame(sway); };
  box.onpointerdown = e => { if (e.target.closest('button') || hollow(C())) return; box.setPointerCapture(e.pointerId); fingers.set(e.pointerId, e); if (fingers.size === 2) { gap = apart(); d = last = sw = null; shift(0); return; } d = { x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, at: spot(e), far: 0, ground: ground(e) }; };
  box.onpointermove = e => {
    if (fingers.has(e.pointerId)) fingers.set(e.pointerId, e);
    if (fingers.size === 2 && gap) { const a = apart(); if (a - gap > 40 && !big()) { const [p, q] = [...fingers.values()].map(spot); zoom((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, 2); gap = 0; } else if (gap - a > 40 && big()) { zoom(80, 108, 1); gap = 0; } return; }
    if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; if (d.far < 8) return;
    if (big()) { const k = 160 / 330 / goal[2] / scale; zoom(goal[0] - dx * k, goal[1] - dy * k, goal[2], true); } else if (!d.ground) brush(dx);
  };
  const lift = e => { fingers.delete(e.pointerId); if (!fingers.size) gap = 0; };
  box.onpointerup = e => { lift(e); if (d && d.far < 8) { const t = performance.now(); if (last && t - last.t < 320 && Math.hypot(d.px - last.x, d.py - last.y) < 30) { last = null; big() ? zoom(80, 108, 1) : zoom(d.at[0], d.at[1], 2); } else last = { t, x: d.px, y: d.py }; } else last = null; d = null; };
  box.onpointercancel = e => { lift(e); d = last = null; };
  $('zb').onclick = () => zoom(80, 108, 1);
  // Swiping anywhere but on the plant above the ground, the slider and the water moves the cases with the finger.
  let sw = null, slid = false;
  root.addEventListener('pointerdown', e => { slid = false; if (!e.isPrimary || e.target.closest('input, #wat') || e.target.closest('#case') && !hollow(C()) && (fingers.size > 1 || !ground(e))) return; finish(); sw = { id: e.pointerId, x: e.clientX, l: e.clientX, t: performance.now(), v: 0, on: false }; });
  root.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return; let dx = (e.clientX - sw.x) / scale; const t = performance.now();
    if (!sw.on) { if (Math.abs(dx) < 8) return; sw.on = slid = true; d = last = null; fingers.clear(); sw.x += Math.sign(dx) * 8 * scale; dx -= Math.sign(dx) * 8; root.setPointerCapture(e.pointerId); zoom(80, 108, 1, true); }
    sw.v = .6 * sw.v + .4 * (e.clientX - sw.l) / scale / Math.max(4, t - sw.t); sw.l = e.clientX; sw.t = t;
    const end = dx > 0 ? S.at === 0 : S.at === 2; shift(end ? dx * .25 : Math.max(-STEP, Math.min(STEP, dx)));
  });
  const release = e => { if (!sw || e.pointerId !== sw.id) return; const q = sw, dx = (e.clientX - q.x) / scale, v = performance.now() - q.t < 80 ? q.v : 0; sw = null; if (!q.on) return; const go = e.type === 'pointerup' && (Math.abs(dx) > 110 || Math.abs(v) > .35 && v * dx > 0); to(go ? S.at + (dx < 0 ? 1 : -1) : S.at); };
  root.addEventListener('pointerup', release); root.addEventListener('pointercancel', release);
  root.addEventListener('click', e => { if (slid) { slid = false; e.stopPropagation(); e.preventDefault(); } }, true);
  $('pl').onclick = () => to(S.at - 1); $('pr').onclick = () => to(S.at + 1);

  return {
    root, tick, show() { finish(); draw(); }, hide() { finish(); sw = null; shift(0); },
    choose(p, i) { const f = i ?? S.cases.findIndex(c => c.s === 'ready') , k = f >= 0 && hollow(S.cases[f]) ? f : S.cases.findIndex(c => c.s === 'empty'); if (k < 0) return false; S.cases[k].s = 'ready'; S.cases[k].pk = p.id; S.at = k; open = null; save(); Shell.go('lab'); return true; },
    free: () => S.cases.some(hollow), drop(p) { S.cases.forEach(c => { if (c.pk === p.id) { c.s = 'empty'; delete c.pk; } }); }
  };
})();
