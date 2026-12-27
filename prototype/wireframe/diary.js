// The diary: every plant the player ever grew, and the page of one plant with its tries side by side.
const Diary = (() => {
  const root = $('dia');
  root.innerHTML = `<div id="ds" class="ab">${icon('search', 18)}<input id="dq" type="text" placeholder="Search the diary" aria-label="Search the diary" autocomplete="off" spellcheck="false" enterkeyhint="search"><button id="dx" aria-label="Clear the search" hidden>${icon('x', 18)}</button></div><div id="bd" class="ab" tabindex="0"></div><div id="pg" class="ab" hidden></div>`;
  let P = [], groups = [], opened = new Set(), cur = [0, 0], ks = [0], want = 1 / 0, run = 0, outside = false, held = false; // held: left for the catalogue, so the diary returns to this page
  const word = y => y.done ? 'Fully grown' : y.live ? `Growing, day ${dayAt(len(y)) + 1}` : y.end === 'dead' ? 'died on day ' + y.days.length : y.end ? 'removed on day ' + y.days.length : y.days.length + ' days';
  const best = p => p.y.reduce((a, b) => 'SABCD'.indexOf(b.r || 'X') < 0 ? a : !a.r || 'SABCD'.indexOf(b.r) <= 'SABCD'.indexOf(a.r) ? b : a);
  const label = y => secret(y) || y.live && y.un && !World.name(y.key) ? 'Unknown' : nameOf(y.key);
  function build() {
    P = S.cases.filter(c => c.days).map(c => { const y = tryOf(c); y.c = c; return { id: 'c' + c.seed, key: c.key, g: 'Growing now', y: [y] }; });
    for (const y of S.grown) { const n = sysOf(spec(y.key).n).name, p = P.find(p => p.key === y.key && p.g === n); p ? p.y.unshift(y) : P.push({ id: y.key, key: y.key, g: n, y: [y] }); }
    P.forEach(p => p.n = p.y.some(y => !y.un) ? nameOf(p.key) : label(p.y[0]));
    const stars = [...new Set(P.map(p => p.g))].filter(g => g !== 'Growing now').sort((a, b) => b.slice(5) - a.slice(5)); groups = (P.some(p => p.g === 'Growing now') ? ['Growing now'] : []).concat(stars);
  }
  // The search matches the start of any word in a name, or a star. The list itself shows what is left.
  const query = () => $('dq').value.trim().toLowerCase(), hit = (t, q) => { const m = (' ' + t.toLowerCase()).indexOf(' ' + q); return m; };
  const under = n => { const q = query(), m = q ? hit(n, q) : -1; return m < 0 ? esc(n) : `${esc(n.slice(0, m))}<u>${esc(n.slice(m, m + q.length))}</u>${esc(n.slice(m + q.length))}`; };
  const fits = p => { const q = query(); return !q || hit(p.n, q) >= 0 || p.g !== 'Growing now' && hit(p.g, q) >= 0; };
  $('dq').oninput = () => { $('dx').hidden = !$('dq').value; list(); $('bd').scrollTop = 0; };
  $('dx').onclick = () => { $('dq').value = ''; $('dq').oninput(); $('dq').focus(); };
  $('dq').onkeydown = e => { if (e.key === 'Enter') $('dq').blur(); if (e.key === 'Escape') { $('dq').value = ''; $('dq').oninput(); } };
  $('bd').addEventListener('pointerdown', () => $('dq').blur());
  function list() {
    build(); const t = $('bd').scrollTop;
    const line = (p, i, y, j, x) => `<button class="rw ${x || ''}" data-k="${i},${j}"><div class="im">${Pics.mine(y, 'list', true)}</div><div class="tx"><div>${x ? `<div class="nm">Try ${j + 1}</div>` : `<div class="nm">${under(p.n)}${tag(p.key)}</div><small>${spec(p.key).code}</small>`}<div style="margin-top:${x ? 2 : 6}px;color:var(--soft)">${word(y)}</div></div><div class="rg1">${rings(y, len(y), 1)}</div></div></button>`;
    $('bd').innerHTML = groups.filter(g => P.some(p => p.g === g && fits(p))).map(g => `<div class="gh">${g}</div>` + P.map((p, i) => {
      if (p.g !== g || !fits(p)) return ''; const n = p.y.length; if (n < 2) return line(p, i, p.y[0], 0);
      const o = opened.has(p.id), b = best(p), hd = `<button class="rw" data-x="${i}" aria-expanded="${o}"><div class="im">${Pics.mine(b, 'list', true)}</div><div class="tx"><div><div class="nm">${under(p.n)}${tag(p.key)}</div><small>${spec(p.key).code}</small><div style="margin-top:6px;display:flex;align-items:center;gap:4px">${n} tries${icon('chevron-' + (o ? 'up' : 'down'), 18)}</div></div><div class="rg1">${rings(b, len(b), 1)}</div></div></button>`;
      return o ? `<div class="grp">${hd}<div class="kids">${p.y.map((y, j) => line(p, i, y, j, 'sub')).reverse().join('')}</div></div>` : hd;
    }).join('')).join('') || `<div style="padding:24px 16px;color:var(--soft)">${P.length ? 'No plant with this name' : 'No plants yet'}</div>`;
    $('bd').scrollTop = t;
    many($('bd'), '[data-x]').forEach(b => b.onclick = () => { const id = P[+b.dataset.x].id; opened.has(id) ? opened.delete(id) : opened.add(id); list(); });
    many($('bd'), '[data-k]').forEach(b => b.onclick = () => { outside = false; page(...b.dataset.k.split(',').map(Number)); });
  }
  // ---------- one plant ----------
  const Y = () => P[cur[0]].y[cur[1]], at = y => Math.min(want, len(y)), pane = k => $('tk2').children[ks.indexOf(k)];
  // The plants themselves, one per try: made one after the other, the one you look at first
  let shown = [], turn = 0;
  const gone = () => { turn++; shown.forEach(q => q && q.drop()); shown = []; };
  async function load() {
    gone(); const mine = turn, p = P[cur[0]], all = [cur[1], ...ks.filter(k => k !== cur[1])]; for (const k of all) one(pane(k), '.pt').innerHTML = p.y[k].live ? '' : Pics.mine(p.y[k], 'page');
    for (const k of all) { const box = one(pane(k), '.pt'), q = await Pics.live(p.y[k], box, 'page', () => mine === turn); if (mine !== turn) return q && q.drop(); if (!q) continue; q.show(at(p.y[k])); shown[k] = q; box.replaceChildren(q.canvas); }
  }
  const draw = () => ks.forEach(k => { const e = pane(k), y = P[cur[0]].y[k], x = at(y); if (shown[k] && (k === cur[1] || !run)) shown[k].show(x); one(e, '.rg').innerHTML = rings(y, x); dayInfo(one(e, '.nf'), y, x, stop); });
  const sign = () => { $('pb2').innerHTML = icon('player-' + (run ? 'pause' : 'play')); $('pb2').setAttribute('aria-label', run ? 'Pause' : 'Play'); };
  function stop() { if (run) { cancelAnimationFrame(run); run = 0; sign(); } }
  function play() { if (run) return stop(); const N = len(Y()); let x = at(Y()), last = 0; if (x >= N - .01) x = 0; const g = t => { if (last) x += (t - last) / 1100; last = t; want = x >= N ? 1 / 0 : Math.max(.03, x); draw(); $('sd').value = at(Y()); if (x >= N) { run = 0; sign(); } else run = requestAnimationFrame(g); }; run = requestAnimationFrame(g); sign(); }
  // A finished plant can be put into the garden or taken out at any time
  function place() { const y = Y(), can = !y.live && !y.end; $('ga').hidden = !can; $('ga').textContent = y.out ? 'Add to the garden' : 'Take out of the garden'; if ($('oc')) $('oc').classList.toggle('half', can); }
  function land(k) { stop(); cur[1] = k; place(); const p = P[cur[0]], y = Y(); $('sb').textContent = `${spec(p.key).code}, ${ks.length > 1 ? `try ${k + 1}, ` : ''}${word(y)}`; $('sd').max = len(y); $('sd').value = at(y); ks.forEach((z, n) => { pane(z).inert = z !== k; if (ks.length > 1) $('dt').children[n].className = z === k ? 'on' : ''; }); }
  function page(i, j) {
    cur = [i, j]; want = 1 / 0; const p = P[i]; ks = p.y.map((_, k) => k).reverse(); $('pg').hidden = false; $('bd').inert = $('ds').inert = true;
    $('pg').innerHTML = `<button class="ic" id="db" style="left:8px" aria-label="Back">${icon('arrow-left')}</button><div class="ab" style="left:60px;top:11px"><div class="nm">${esc(p.n)}</div><small id="sb"></small></div><div class="ab" id="tk2" tabindex="0" role="group" aria-label="Tries, scroll sideways">${ks.map(() => '<div class="pane"><div class="ab pt" style="left:49px;top:0;width:292px;height:292px"></div><div class="ab rg" style="left:14px;top:298px;width:188px;height:188px"></div><div class="ab nf" style="left:218px;top:296px;width:156px"></div></div>').join('')}</div><input id="sd" class="ab" style="left:16px;top:554px;width:304px" type="range" min="0.03" step="0.01" aria-label="Day"><button id="pb2" class="ab" style="left:330px;top:554px;width:44px;height:44px;text-align:center;font-size:22px"></button><div id="dt" class="ab" aria-hidden="true">${ks.length > 1 ? ks.map(() => '<span></span>').join('') : ''}</div>${isKnown(p.key) ? '<button id="oc" class="ab bt go">Open in the catalogue</button>' : ''}<button id="ga" class="ab bt" hidden></button>`;
    $('ga').onclick = () => { const y = Y(); if (y.out) delete y.out; else y.out = 1; save(); Garden.stale(); place(); };
    if ($('oc')) $('oc').onclick = () => { stop(); held = true; Cat.open(p.key); };
    draw(); load(); run = 0; sign(); land(j); Shell.light(); const tk = $('tk2'); tk.scrollLeft = ks.indexOf(j) * 390; tk.onscroll = () => { const k = ks[Math.max(0, Math.min(ks.length - 1, Math.round(tk.scrollLeft / 390)))]; if (k !== cur[1]) land(k); };
    $('sd').oninput = e => { stop(); const v = +e.target.value; want = v >= len(Y()) - .005 ? 1 / 0 : v; draw(); }; $('pb2').onclick = play;
    $('db').onclick = close;
  }
  function close() { stop(); gone(); clearTimeout(tm); dg = null; const id = P[cur[0]].id, j = cur[1]; $('pg').hidden = true; $('bd').inert = $('ds').inert = false; Shell.light(); list(); reveal(id, j); }
  // Back in the list, the plant that was open is in view, also when it was opened from another place.
  function reveal(id, j) {
    const i = P.findIndex(p => p.id === id); if (i < 0) return; if (P[i].y.length > 1 && !opened.has(id)) { opened.add(id); list(); }
    const b = one($('bd'), `[data-k="${i},${j}"]`), box = $('bd'); if (!b) return; const y = b.offsetTop, h = b.offsetHeight;
    if (outside || y < box.scrollTop || y + h > box.scrollTop + box.clientHeight) box.scrollTop = y - (box.clientHeight - h) / 2;
    if (outside) b.classList.add('seen'); outside = false;
  }
  let dg = null, moved = false, tm = 0;
  $('pg').addEventListener('pointerdown', e => { moved = false; const t = e.target.closest('#tk2'); if (t && e.pointerType === 'mouse' && !e.target.closest('.ls')) { clearTimeout(tm); dg = { t, x: e.clientX, l: t.scrollLeft }; } });
  addEventListener('pointermove', e => { if (!dg) return; const dx = e.clientX - dg.x; if (Math.abs(dx) > 5) moved = true; if (moved) { dg.t.style.scrollSnapType = 'none'; dg.t.scrollLeft = dg.l - dx / scale; } });
  addEventListener('pointerup', e => { if (!dg) return; const { t, x, l } = dg, dx = e.clientX - x; dg = null; if (!moved) return; const n = Math.max(0, Math.min(ks.length - 1, Math.round(l / 390) + (dx < -50 ? 1 : dx > 50 ? -1 : 0))), a = t.scrollLeft, t0 = performance.now(), g = () => { if (dg || !tm) return; const u = cl((performance.now() - t0) / 260); t.scrollLeft = a + (n * 390 - a) * (1 - (1 - u) ** 3); if (u < 1) requestAnimationFrame(g); }; tm = setTimeout(() => { tm = 0; t.scrollLeft = n * 390; t.style.scrollSnapType = ''; if (t.onscroll && t.isConnected) t.onscroll(); }, calm ? 0 : 320); if (!calm) requestAnimationFrame(g); });
  $('pg').addEventListener('click', e => { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  let sig = '';
  const mark = () => S.cases.map(c => c.days ? c.s + c.days.length + Math.round(age(c) * 40) : '').join() + S.grown.length;
  return {
    root, show() { held = false; sig = mark(); if ($('pg').hidden) list(); }, hide: stop, isOpen: () => !$('pg').hidden, held: () => held, close,
    tick() { if ($('pg').hidden && mark() !== sig) { sig = mark(); list(); } },
    open(kind, n) { $('dq').value = ''; $('dx').hidden = true; build(); const y = kind === 'case' ? S.cases[n] : S.grown[n], i = P.findIndex(p => p.y.some(x => x === y || x.c === y)), j = P[i].y.findIndex(x => x === y || x.c === y); Shell.go('dia', true); outside = true; page(i, j); }
  };
})();
