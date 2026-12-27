// The solar system: the map, one planet up close, and the journey to the next star.
const Sky = (() => {
  const root = $('sky');
  root.innerHTML = `<canvas id="cv" width="780" height="1372" aria-hidden="true"></canvas><div id="orb" class="mv"></div><div id="A" class="sr"></div><div id="B" class="sr"></div><div id="pls"></div>
  <div id="nm" class="ab mv"><div id="mn" style="font-weight:500"></div><div id="mc" class="cd"></div><div id="ut">until departure</div></div>
  <div id="map" class="gp"><div id="rows"></div><button class="ab bt cat" style="left:16px;top:628px;width:358px">Open the catalogue</button></div>
  <div id="foc" class="gp gone"><button id="fb" class="ab">${icon('arrow-left', 18)}System</button><button id="pv" class="ab" style="left:0;top:216px;width:44px;height:92px"></button><button id="nx" class="ab" style="left:346px;top:216px;width:44px;height:92px"></button><div id="pn" class="ab"></div></div>
  <div id="gt" class="gp gone"><div class="ab" style="left:0;width:390px;top:196px;text-align:center"><div style="font-size:15px;color:#bbb">Travelling to</div><div id="tn" style="font-size:30px;font-weight:500;line-height:40px"></div><div id="tc" class="cd" style="font-size:20px;line-height:26px;margin-top:10px"></div><div style="font-size:12px;color:#bbb">until arrival</div></div><div class="ab" id="old"></div><button class="ab bt cat" style="left:16px;top:628px;width:358px">Open the catalogue</button></div>
  <div id="gw" class="gp gone"><div class="ab" style="left:0;width:390px;top:104px;text-align:center;color:#000"><div style="font-size:16px">Welcome to</div><div id="wn" style="font-size:34px;font-weight:500;line-height:44px"></div></div><div class="ab" style="left:16px;top:290px;width:358px" id="fs"></div><button id="go" class="ab bt go" style="left:16px;top:628px;width:358px">See the system</button></div>`;
  const A = $('A'), B = $('B'), X = 84;
  const ART = ['<circle r="50" fill="#bbb"/><g fill="#777"><path d="M-36-16q20-16 34-2t28-4q8 14-10 20t-30 4-22-18zM-10 24q16-10 34-2-10 16-24 16-10-4-10-14z"/></g><circle cx="62" cy="-38" r="8" fill="#ddd"/>', '<circle r="50" fill="#ccc"/><g fill="#888"><path d="M-48-14q48 14 96 0v12q-48 14-96 0zM-43 18q43 12 86 0l-7 14q-36 8-72 0z"/></g>', '<path d="M-67.900 16.900A70 15 -14 0 1 67.900-16.900" fill="none" stroke="#ddd" stroke-width="5"/><circle r="50" fill="#999"/><g fill="#5a5a5a"><circle cx="-16" cy="-18" r="12"/><circle cx="16" cy="24" r="14"/><circle cx="-20" cy="26" r="7"/></g><path d="M-67.900 16.900A70 15 -14 0 0 67.900-16.900" fill="none" stroke="#ddd" stroke-width="5"/>', '<circle r="50" fill="#777"/><path d="M-38-32q38 16 76 0a50 50 0 0 0-76 0zM-30 40q30-14 60 0a50 50 0 0 1-60 0z" fill="#ddd"/><path d="M-49-6q30 12 52 2t46 2v8q-28-6-46 2t-52-4z" fill="#aaa"/>'];
  let ph = '', shown = 0, f = -1, t0 = 0, raf = 0, gs = [], lit = true;
  const disc = (e, x, y, r, o = 1) => { e.style.left = x - r + 'px'; e.style.top = y - r + 'px'; e.style.width = e.style.height = 2 * r + 'px'; e.style.boxShadow = `0 0 0 ${Math.min(10, r * .12)}px #555`; e.style.opacity = o; };
  const plain = (e, x, y, r) => { e.style.left = x - r + 'px'; e.style.top = y - r + 'px'; e.style.width = e.style.height = 2 * r + 'px'; };
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (2 - 2 * t) ** 3 / 2, big = (s, edge) => disc(s, 195, edge - 900, 900);
  const light = v => { if (v !== lit) { lit = v; Shell.light(); } }, under = (x, y, r) => light(Math.hypot(x - 30, y - 30) < r);
  const clock = (ms, d) => { const s = Math.max(0, Math.ceil(ms / 1000)); return (d ? [Math.floor(s / 86400), Math.floor(s / 3600) % 24] : [Math.floor(s / 3600)]).concat(Math.floor(s / 60) % 60, s % 60).map(two).join(':'); };
  const groups = g => { for (const i of ['map', 'foc', 'gt', 'gw']) { $(i).classList.toggle('gone', i !== g); $(i).inert = i !== g; } const m = g === 'map' || g === 'foc'; $('nm').classList.toggle('gone', !m); $('pls').classList.toggle('gone', !m); $('orb').classList.toggle('gone', g !== 'map'); };

  // the stars around: dots that drift on the way (p), and stretch into lines before the jump (s, 0 to 1)
  const cx = $('cv').getContext('2d'), DT = Array.from({ length: 220 }, (_, i) => { const h = n => { const x = Math.sin(i * 91.7 + n * 37.3) * 43758.5; return x - Math.floor(x); }; return { a: h(1) * 6.283, d: 60 + h(2) * 560, w: .7 + h(3) }; });
  function dots(p, s, o) {
    cx.setTransform(2, 0, 0, 2, 0, 0); cx.clearRect(0, 0, 390, 686); if (!o) return; cx.lineCap = 'round';
    for (const [i, q] of DT.entries()) { const v = i < 60 ? o : o * Math.min(1, s * 3); if (!v) continue; const c = Math.cos(q.a), n = Math.sin(q.a), z = s * s * s, d = q.d * (.8 + .2 * p) + z * q.d * .5, l = .1 + z * (60 + q.d * 1.1), g = Math.round(110 + 120 * s); cx.strokeStyle = `rgba(${g},${g},${g},${v})`; cx.lineWidth = q.w * 2 * (1 + s * .4); cx.beginPath(); cx.moveTo(195 + c * d, 120 + n * d); cx.lineTo(195 + c * (d + l), 120 + n * (d + l)); cx.stroke(); }
  }

  // ---------- the map ----------
  function map() {
    const y = sysOf(shown); f = -1; $('mn').textContent = y.name;
    $('orb').innerHTML = y.spots.map(() => '<div class="ab rd" style="border:1px solid #2c2c2c"></div>').join('');
    [...$('orb').children].forEach((e, i) => plain(e, 195, -758, Math.round(Math.hypot(195 - X, y.spots[i][0] + 758))));
    $('pls').innerHTML = y.planets.map(q => `<div class="ab pl mv"><svg viewBox="-50 -50 100 100" aria-hidden="true">${ART[q.art]}</svg></div>`).join(''); gs = [...$('pls').children];
    const tops = y.spots.map(([c, r], i) => i ? (y.spots[i - 1][0] + y.spots[i - 1][1] + c - r) / 2 : 142).concat(622);
    $('rows').innerHTML = y.planets.map((q, i) => { const g = knownOf(shown, i).length; return `<div class="ab a" style="top:${y.spots[i][0] - 65}px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b>${q.name}</b><span>${g} of ${q.all}</span></div><div class="pb"><div style="width:${g / q.all * 100}%"></div></div><div>${degrees(q)}, ${q.d}<br>${q.l.join('<br>')}</div></div><button class="ab rw" style="left:0;width:390px;top:${tops[i]}px;height:${tops[i + 1] - tops[i]}px" aria-label="${q.name}, ${g} of ${q.all} discovered"></button>`; }).join('');
    many($('rows'), '.rw').forEach((b, i) => b.onclick = () => { f = i; place(); });
    place();
  }
  function place() {
    const on = f >= 0, y = sysOf(shown);
    gs.forEach((g, i) => { if (!on) plain(g, X, ...y.spots[i]); else if (i === f) plain(g, 195, 262, y.planets[i].ring ? 108 : 140); else plain(g, i < f ? -16 - (f - i - 1) * 110 : 406 + (i - f - 1) * 110, 262, 50); });
    A.classList.add('mv'); big(A, on ? 72 : 142); B.style.opacity = 0;
    $('nm').classList.toggle('sm', on); $('nm').style.top = on ? '8px' : '46px'; $('nm').style.fontSize = on ? '18px' : '30px'; groups(on ? 'foc' : 'map');
    if (on) { panel(); $('pv').hidden = !f; $('nx').hidden = f === 2; if (f) $('pv').setAttribute('aria-label', y.planets[f - 1].name); if (f < 2) $('nx').setAttribute('aria-label', y.planets[f + 1].name); }
  }
  function panel() {
    const q = sysOf(shown).planets[f], g = knownOf(shown, f).length, any = anyUnknown(shown, f), full = S.packs.length > 2, no = !any || full;
    $('pn').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:22px;font-weight:500">${q.name}</b><span>${g} of ${q.all} discovered</span></div><div class="pb" style="margin:8px 0 0"><div style="width:${g / q.all * 100}%"></div></div><ul>${q.l.map(x => `<li>${x}</li>`).join('')}</ul><div class="fc"><div><small>Temperature</small>${degrees(q)}</div><div><small>Distance</small>${q.d}</div><div><small>Difficulty</small>${q.hard} of 5</div></div><div style="display:flex;gap:8px;margin-top:auto"><button class="bt go${no ? ' off' : ''}" id="tk" aria-disabled="${no}">${g === q.all ? 'All discovered' : full ? 'You hold 3 packets' : any ? 'Take unknown seeds' : 'None left to take'}</button><button class="bt" id="kn">Choose a known plant</button></div>`;
    $('tk').onclick = () => { if (no) return; const k = takeSeeds(shown, f); if (k && !Shell.back(k)) { Shell.top(); panel(); } };
    $('kn').onclick = () => Cat.open(null, shown, f);
  }
  $('fb').onclick = () => { f = -1; place(); }; $('pv').onclick = () => { if (f > 0) { f--; place(); } }; $('nx').onclick = () => { if (f < 2) { f++; place(); } };
  let down = null, moved = false;
  root.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; moved = false; });
  root.addEventListener('pointerup', e => { if (!down) return; const dx = e.clientX - down[0], dy = e.clientY - down[1]; down = null; if (f < 0 || Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return; moved = true; const n = f + (dx < 0 ? 1 : -1); if (n >= 0 && n < 3) { f = n; place(); } setTimeout(() => { moved = false; }, 50); });
  root.addEventListener('pointercancel', () => { down = null; });
  root.addEventListener('click', e => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } }, true);
  many(root, '.cat').forEach(b => b.onclick = () => Cat.open());
  $('go').onclick = () => { S.seen = S.sys + 'm'; save(); Shell.tabs(); to('settle'); };

  // ---------- the journey ----------
  function to(p) {
    ph = p; t0 = performance.now(); if (p !== 'map') { A.classList.remove('mv'); f = -1; }
    if (p === 'map') { shown = S.sys; dots(0, 0, 0); map(); light(true); }
    if (p === 'leave' || p === 'arrive' || p === 'settle') groups('');
    if (p === 'travel') { shown = S.sys; const [g, a] = total(shown), m = S.grown.filter(y => spec(y.key).n === shown), n = m.filter(y => !y.end).length, d = S.found.filter(k => spec(k).n === shown).length; $('tn').textContent = sysOf(shown + 1).name; $('old').innerHTML = `<div style="font-size:20px;line-height:26px;font-weight:500;color:#fff">${sysOf(shown).name}</div><div>${g} of ${a} discovered</div><div class="pb" style="margin:7px 0 9px"><div style="width:${g / a * 100}%"></div></div><div>You grew ${n} plant${n === 1 ? '' : 's'}${d ? `<br>You discovered ${d}` : ''}</div>`; groups('gt'); light(false); S.seen = shown + 't'; Shell.tabs(); }
    if (p === 'welcome') { shown = S.sys; const y = sysOf(shown), d = Math.ceil((S.leave - now()) / DAY); $('wn').textContent = y.name; $('fs').innerHTML = [['Planets', 3], ['Plants to discover', total(shown)[1]], ['Distance travelled', y.dist], ['Star', y.kind], ['Players aboard', 48], ['Departure in', d + (d === 1 ? ' day' : ' days')]].map(([a, b]) => `<div class="fr"><span>${a}</span><b>${b}</b></div>`).join(''); dots(0, 0, 0); A.style.opacity = 0; big(B, 236); groups('gw'); light(true); }
  }
  const want = () => travelling() ? 'travel' : S.seen === S.sys + 'm' ? 'map' : 'welcome';
  function frame() {
    raf = requestAnimationFrame(frame); const t = performance.now() - t0, e = d => calm ? 1 : Math.min(1, t / d), w = want();
    sync(); $('ut').hidden = false;
    if (ph === 'map') { if (w === 'travel') { now() - S.leave < 4000 ? to('leave') : to('travel'); return; } if (w === 'welcome') return to('welcome'); $('mc').textContent = clock(S.leave - now(), 1); }
    else if (ph === 'leave') { const u = e(2400), k = ease(u), r = 900 * (44 / 900) ** k, y = mix(142, 446, k) - r; under(195, y, r); disc(A, 195, y, r); dots(0, 0, k); disc(B, 195, 120, 2, Math.max(0, k * 5 - 4)); if (u >= 1) to('travel'); }
    else if (ph === 'travel') { if (w !== 'travel') return now() - (S.leave - STAY) < 4000 && S.sys === shown + 1 ? to('arrive') : to(w); const p = cl((now() - S.leave) / HOUR), a = mix(44, 6, p); disc(A, 195, 446 - a, a); disc(B, 195, 120, 2 + 42 * p * p); dots(p, 0, 1); $('tc').textContent = clock(S.leave + HOUR - now()); }
    else if (ph === 'arrive') {
      if (calm) return to('welcome');
      if (t < 700) { const s = t / 700; dots(1, s, 1); disc(A, 195, 440 + s * s * 60, 6, Math.max(0, 1 - s * 3)); disc(B, 195, 120, 44); }
      else if (t < 810) { dots(0, 0, 0); A.style.opacity = B.style.opacity = 0; }
      else { const u = Math.min(1, (t - 810) / 900), k = u >= 1 ? 1 : 1 - 2 ** (-16 * u), R = 60 * 15 ** k, j = u < 1 ? 9 * Math.exp(-7 * u) : 0, hit = u < 1 ? 46 * Math.exp(-6 * u) * Math.sin(u * 8) : 0, x = 195 + j * Math.sin(t / 13), y = mix(180, 236, k) + hit + j * Math.cos(t / 17) - R; disc(B, x, y, R); under(x, y, R); if (u >= 1) to('welcome'); }
    }
    else if (ph === 'welcome') { if (w !== 'welcome') to(w); }
    else if (ph === 'settle') { const u = e(800); big(B, mix(236, 142, ease(u))); if (u >= 1) { big(A, 142); to('map'); } }
  }
  function on() { cancelAnimationFrame(raf); if (ph !== want()) to(want()); else if (ph === 'map') { const k = f; map(); if (k >= 0) { f = k; place(); } } else to(ph); frame(); }
  return { root, show: on, hide() { cancelAnimationFrame(raf); if (['leave', 'arrive', 'settle'].includes(ph)) ph = ''; }, tick() { }, lit: () => lit, home() { if (f >= 0) { f = -1; place(); } }, phase: () => ph };
})();
