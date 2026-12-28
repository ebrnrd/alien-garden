// What is around the screens: the bars, the trays, and the controls for testing.
const Shell = (() => {
  const T = { sky: ['System', 'system', Sky], cat: ['Catalogue', 'catalogue', Cat], lab: ['Plants', 'plants', Lab], dia: ['Diary', 'diary', Diary], gar: ['Garden', 'garden', Garden] };
  let cur = '', sel = 0, sure = false, goal = null, tm = 0; // goal: the empty case waiting for a seed
  $('tabs').innerHTML = Object.entries(T).map(([k, [n, i]]) => `<button data-t="${k}">${mi(i)}${n}</button>`).join('');
  many($('tabs'), 'button').forEach(b => b.onclick = () => { const k = b.dataset.t; if (k !== 'sky' && k !== 'cat') goal = null; if (k === cur && (k === 'sky' || k === 'cat')) T[k][2].home(); else if (k === 'dia' && Diary.isOpen() && !Diary.held()) Diary.close(); go(k); });
  function go(k, keep) {
    if (k === cur) { light(); return; }
    if (cur) T[cur][2].hide?.(); if (k === 'dia' && !keep && Diary.isOpen() && !Diary.held()) Diary.close();
    cur = k; for (const t in T) { T[t][2].root.classList.toggle('on', t === k); T[t][2].root.inert = t !== k; }
    T[k][2].show(); tabs(); light();
  }
  function tabs() { const mark = cur !== 'sky' && S.seen !== S.sys + (travelling() ? 't' : 'm'); many($('tabs'), 'button').forEach(b => { b.classList.toggle('on', b.dataset.t === cur); if (b.dataset.t === cur) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); b.classList.toggle('new', b.dataset.t === 'sky' && mark); }); }
  function light() { const covered = cur === 'dia' && Diary.isOpen() || cur === 'gar' && Garden.searching(); document.documentElement.classList.toggle('black', cur === 'sky'); $('ph').classList.toggle('space', cur === 'sky' && !Sky.lit()); $('b-user').hidden = $('b-seeds').hidden = covered; $('b-guide').hidden = cur !== 'lab'; }
  function top() { const n = S.seeds.length; $('b-seeds').innerHTML = `${mi('seeds')}<b class="num">${n}</b>`; $('b-seeds').setAttribute('aria-label', `Seeds, ${n} of 3`); }
  const arrow = icon('chevron-right', 18);
  function tray(h, body) { $('veil').hidden = false; $('tray').setAttribute('aria-label', h); $('tray').innerHTML = `<div style="display:flex;align-items:center;flex:none"><span style="font-size:16px;font-weight:500;flex:1">${esc(h)}</span><button class="ic in" id="tx" aria-label="Close">${icon('x')}</button></div>${body}`; $('tx').onclick = shut; }
  function shut() { $('veil').hidden = true; sure = false; if (cur === 'lab') Lab.show(); }
  $('veil').onclick = e => { if (e.target === $('veil')) shut(); };
  function toast(t) { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(tm); tm = setTimeout(() => { $('toast').hidden = true; }, 1600); }
  const later = () => toast('Not part of the wireframe yet');
  function player() {
    const r = (id, a, b) => `<button class="f t" id="${id}"><span>${a}</span><span class="r">${b}</span></button>`;
    tray('Player', r('p1', 'Username', 'pale_gardener ' + arrow) + r('p2', 'Email', 'name@example.com ' + arrow) + r('p3', 'Tell me when a new solar system arrives', S.remind ? 'On' : 'Off') + r('p4', 'Privacy', arrow) + r('p5', 'Delete account', arrow) + (document.documentElement.classList.contains('phone') ? r('p6', 'For testing: skip time, start again', arrow) : '') + '<button class="bt big" id="p7" style="flex:none;margin-top:auto">Log out</button>');
    for (const i of [1, 2, 4, 5, 7]) $('p' + i).onclick = later; $('p3').setAttribute('role', 'switch'); $('p3').setAttribute('aria-checked', S.remind); $('p3').onclick = () => { S.remind = !S.remind; save(); player(); };
    if ($('p6')) $('p6').onclick = () => { tray('For testing', '<div id="tt"></div>'); test($('tt')); };
  }
  function seeds() {
    sel = Math.max(0, Math.min(sel, S.seeds.length - 1)); const p = S.seeds[sel], k = p && spec(p.key), f = Lab.free(), L = p && sysOf(k.n);
    tray('Seeds', '<div id="slots"></div>' + (p ? `<div style="margin-top:14px;font-weight:500">${k.planet.name}, ${L.name}</div><ul>${k.planet.l.map(l => `<li>${l}</li>`).join('')}</ul><div class="f"><span>Temperature</span><span>${degrees(k.planet)}</span></div><div class="f"><span>Star</span><span>${L.lum}, ${k.planet.d}</span></div>${secret(p) ? '<div class="f t" style="color:var(--soft)">Not discovered yet</div>' : `<button class="f t" id="pc"><span>${p.un && !S.found.includes(p.key) ? 'Discovered since you took it' : `See ${esc(nameOf(p.key))} in the catalogue`}</span>${arrow}</button>`}<div style="display:flex;gap:8px;margin-top:auto">${sure ? `<button class="bt big" id="no">Keep</button><button class="bt big go" id="yes">Throw this seed away</button>` : `<button class="bt big no" id="ta" style="flex:none;width:112px">Throw away</button><button class="bt big go${f ? '' : ' off'}" id="p1s" aria-disabled="${!f}">${f ? 'Plant this seed' : 'All cases are full'}</button>`}</div>` : ''));
    $('slots').innerHTML = [0, 1, 2].map(i => { const q = S.seeds[i]; return q ? `<button data-i="${i}" aria-pressed="${i === sel}"><span class="from${here(spec(q.key).n) ? ' now' : ''}">${here(spec(q.key).n) ? 'Current solar system' : sysOf(spec(q.key).n).name}</span>${secret(q) ? icon('question-mark', 32) : `<span class="tp">${Cat.tiny(q.key)}</span>`}<span style="font-weight:500">${secret(q) ? 'Unknown' : esc(nameOf(q.key))}</span><span>${spec(q.key).planet.name}</span></button>` : `<button class="none">${icon('planet', 22)}Get a seed</button>`; }).join('');
    many($('slots'), '[data-i]').forEach(b => b.onclick = () => { sel = +b.dataset.i; sure = false; seeds(); });
    many($('slots'), '.none').forEach(b => b.onclick = () => { const e = cur === 'lab' && S.cases[S.at].s === 'empty' ? S.at : null; shut(); go('sky'); goal = e; });
    if (!p) return; if ($('pc')) $('pc').onclick = () => { shut(); Cat.open(p.key); };
    if (sure) { $('no').onclick = () => { sure = false; seeds(); }; $('yes').onclick = () => { Lab.drop(p); throwAway(p); sure = false; top(); seeds(); }; return; }
    $('ta').onclick = () => { sure = true; seeds(); }; $('p1s').onclick = () => { if (!f) return; const here = cur === 'lab' && ['empty', 'ready'].includes(S.cases[S.at].s) ? S.at : undefined; shut(); Lab.choose(p, here); Lab.show(); };
  }
  // A seed was taken on the way from an empty case: go straight back and choose it.
  function back(p) { if (goal === null) return false; const g = goal; goal = null; top(); return Lab.choose(p, g); }
  $('b-user').onclick = player; $('b-seeds').onclick = () => { sure = false; seeds(); }; $('b-guide').onclick = Guide.open;

  function test(e) {
    e.innerHTML = (document.documentElement.classList.contains('phone') ? '' : '<p>Size of the phone:</p><div class="sz">' + SHAPES.map(([w, h], i) => `<button data-w="${i}" aria-pressed="${geo.W === w && geo.H === h}">${w} × ${h}</button>`).join('') + '</div>') + '<p id="spd"></p>' + (devicePixelRatio >= 1.5 ? `<div class="sz"><button data-f="" aria-pressed="${!S.finer}">Normal dots</button><button data-f="1" aria-pressed="${!!S.finer}">Finer dots</button></div>` : '') + '<p>A day here lasts a real day, as in the game. Skip ahead:</p><button data-j="6">6 hours later</button><button data-j="24">A day later</button><button data-j="l">Just before the departure</button><button data-j="a">Just before the arrival</button><button data-j="r">Start again</button><p>Players in this world, you included. Another number starts again:</p><div class="sz">' + [5, 50, 1000].map(n => `<button data-n="${n}" aria-pressed="${S.world.size === n}">${n.toLocaleString('en')}</button>`).join('') + '</div>' + (location.hostname === 'localhost' || location.protocol === 'file:' ? '<p><a href="sketches/index.html">All earlier sketches</a></p>' : '');
    const again = async n => { fresh(n); save(); await Pics.forget(); location.reload(); }; many(e, '[data-n]').forEach(b => b.onclick = () => again(+b.dataset.n));
    many(e, '[data-w]').forEach(b => b.onclick = () => { localStorage.setItem(SHAPE, b.dataset.w); dispatchEvent(new Event('resize')); many(e, '[data-w]').forEach(x => x.setAttribute('aria-pressed', x === b)); T[cur][2].show(); });
    speed(); many(e, '[data-f]').forEach(b => b.onclick = () => { S.finer = !!b.dataset.f; save(); many(e, '[data-f]').forEach(x => x.setAttribute('aria-pressed', x === b)); if (cur === 'lab') Lab.show(); });
    many(e, '[data-j]').forEach(b => b.onclick = () => {
      const j = b.dataset.j, t = now(), was = $('veil').hidden;
      if (j === 'r') return again(S.world.size);
      if (j === 'l') S.off += travelling() ? 0 : Math.max(0, S.leave - 5000 - t); else if (j === 'a') S.off += Math.max(0, S.leave + HOUR - 5000 - t); else S.off += +j * HOUR;
      sync(); save(); if (!was) shut(); if (j === 'l' || j === 'a') go('sky'); T[cur][2].show(); beat();
    });
  }
  // How fast this device is with the real plants, in thousandths of a second
  function speed() { const q = Real.took, r = Math.round, t = `Real plants: ${r(q.make)} ms to invent the last one, ${r(q.view)} to prepare it, ${PlantView.ms ? r(PlantView.ms * 10) / 10 + ' per picture while it moves' : 'touch a plant to see how fast it moves'}`; many(document, '#spd').forEach(e => { if (e.textContent !== t) e.textContent = t; }); }
  function beat() { sync(); T[cur][2].tick(); tabs(); speed(); }
  function start() {
    try { S = JSON.parse(localStorage.getItem(SAVE)); } catch { } if (!S || !S.cases) fresh(); else openWorld();
    sync(); $('test').innerHTML = '<h1>Cosmic Garden, wireframe</h1><div id="ts0"></div>'; test($('ts0')); top(); go('lab'); setInterval(beat, 250); setInterval(save, 10000); addEventListener('pagehide', save);
  }
  return { start, go, tab: () => cur, tabs, light, top, tray, shut, seeds, back, toast };
})();
Shell.start();
