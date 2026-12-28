// The catalogue: all plants of one star, filtered by planet, and one plant's page.
const Cat = (() => {
  const root = $('cat');
  root.innerHTML = `<button id="sy" class="ab"></button><div id="fl" class="ab"></div><div id="cb" class="sc" tabindex="0"></div><div id="dm" class="ab" hidden><div id="cp" class="ab" role="group" aria-label="Planets"></div></div><div id="cg" class="ab" hidden></div><div id="vl" class="ab" hidden><div id="tr" class="ab" role="dialog" aria-label="Choose a star system"></div></div>`;
  let s = 0, pl = -1, top = 0, key = '', was = '', sys = 0, outside = false; // outside: the page was opened from another place
  const TN = ['#bbb', '#ccc', '#999', '#777'], AR = ['<path d="M14 34q20-16 34-2t28-4q8 14-10 20t-30 4-22-18zM40 74q16-10 34-2-10 16-24 16-10-4-10-14z"/>', '<path d="M0 36q50 14 100 0v12q-50 14-100 0zM0 66q50 12 100 0v14q-50 10-100 0z"/>', '<circle cx="34" cy="32" r="12"/><circle cx="66" cy="66" r="15"/><circle cx="30" cy="74" r="7"/>', '<path d="M0 0H100V20q-50 18-100 0zM0 100H100V84q-50-16-100 0z"/>'];
  const badge = k => mine(k) ? `<span class="me" role="img" aria-label="You grew this">${icon('seeding')}</span>` : '';
  // A species is shown by the best plant anybody has grown: yours, if nobody has grown it better
  const img = k => `<div class="im">${face(k, 'list')}${badge(k)}</div>`;
  const { finders } = Names, others = n => n === 1 ? '1 other' : n + ' others';
  // The one name shown is picked at random, once per visit.
  const luck = Math.random();
  const found = k => { const l = finders(k), n = l.length, a = l[0] === 'You' ? 'You' : l[Math.floor(luck * n)]; return n > 1 ? a + ' and ' + others(n - 1) : a; };
  function crowd(k) {
    const l = finders(k); Shell.tray('Discovered by ' + l.length + ' people', `<div class="who" tabindex="0" role="list">${l.map(n => `<div role="listitem">${n}</div>`).join('')}</div>`);
  }
  const grew = k => World.growers(k).filter(g => g.who !== 'You').length;
  const grown = k => { const n = grew(k); return mine(k) ? n ? 'You and ' + others(n) : 'Only you' : n === 1 ? '1 person' : n + ' people'; };
  const finest = k => { const best = World.growers(k)[0], my = yours(k); return best?.who === 'You' && my.length ? { y: my.reduce((a, b) => worth(b) > worth(a) ? b : a) } : { g: best || { v: '-', q: 1 } }; };
  const face = (k, size) => { const { y, g } = finest(k); return y ? Pics.mine(y, size) : Pics.theirs(k, g, size); };
  // On its page the plant itself takes the place of the picture, and can be brushed. Moving a finger up or down still scrolls the page
  let alive = null, turn = 0;
  const sleep = () => { turn++; if (alive) { alive.drop(); Real.rest(); } alive = null; };
  async function wake(k) {
    sleep(); if (calm) return; const m = turn, box = one($('cg'), '.cover'), { y, g } = finest(k), q = await Pics.live(y || Pics.other(k, g), box, 'cover', () => m === turn); if (!q) return; if (m !== turn) return q.drop();
    q.show(q.len); box.replaceChildren(q.el); alive = q; let from = null;
    box.onpointerdown = e => { from = [e.clientX, e.clientY]; }; box.onpointermove = e => { if (e.pointerType === 'mouse' || from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) > 6) Real.touch(q.v, e); };
    box.onpointerup = e => { if (from && Math.hypot(e.clientX - from[0], e.clientY - from[1]) <= 6) Real.tap(q.v, e); else Real.rest(); from = null; }; box.onpointercancel = box.onpointerleave = () => { from = null; Real.rest(); };
  }
  const worth = y => y.q ?? y.end?.q ?? care(y.days);
  const order2 = l => l.sort((a, b) => World.since(b) - World.since(a));

  function head() {
    const y = sysOf(s), all = pl < 0, [g, a] = all ? total(s) : [knownOf(s, pl).length, y.planets[pl].all];
    $('sy').innerHTML = `${y.name} ${icon('chevron-down', 16)}`;
    $('fl').innerHTML = `<button id="sel" aria-expanded="false"><span><span style="font-size:18px;font-weight:500">${all ? 'All planets' : y.planets[pl].name}</span><small>${g} of ${a} plants discovered</small></span>${icon('chevron-down', 20)}</button>`;
    $('cp').innerHTML = [-1, 0, 1, 2].map(i => { const [m, n] = i < 0 ? total(s) : [knownOf(s, i).length, y.planets[i].all]; return `<button data-p="${i}" aria-pressed="${pl === i}"><span style="background:${i < 0 ? '#ddd' : TN[y.planets[i].art]}">${i < 0 ? 3 : `<svg viewBox="0 0 100 100" fill="#666" aria-hidden="true">${AR[y.planets[i].art]}</svg>`}</span>${i < 0 ? 'All' : y.planets[i].name}<small>${m} of ${n}</small></button>`; }).join('');
    $('sel').onclick = () => fold($('dm').hidden); many($('cp'), 'button').forEach(b => b.onclick = () => { pl = +b.dataset.p; fold(false); list(); $('cb').scrollTop = 0; });
  }
  function fold(o) { $('dm').hidden = !o; $('cb').inert = o; $('sel').setAttribute('aria-expanded', o); $('sel').lastChild.className = 'ti ti-chevron-' + (o ? 'up' : 'down'); }
  $('dm').onclick = e => { if (e.target === $('dm')) fold(false); };
  function list() {
    head(); const y = sysOf(s), [g, a] = total(s); let h;
    if (pl < 0) h = `<div class="ln" style="justify-content:flex-end;padding:10px 16px">Newest first</div><div class="gr">${order2([0, 1, 2].flatMap(p => knownOf(s, p))).map(k => `<button data-k="${k}">${img(k)}<span style="font-size:14px;font-weight:500">${esc(nameOf(k))}${tag(k)}</span><small>${spec(k).planet.name}</small></button>`).join('')}</div><div class="ln" style="justify-content:center;padding:22px">${a > g ? a - g + ' still undiscovered' : 'All plants discovered'}</div>`;
    else { const e = goneOf(s, pl), k = knownOf(s, pl), q = y.planets[pl]; h = `<div style="padding:7px 16px 14px"><div class="pb"><div style="width:${k.length / q.all * 100}%"></div></div><div style="color:var(--soft)">${q.l.join(' · ')}</div></div>${k.map(k => `<button class="cr" data-k="${k}">${img(k)}<div class="cx"><div><div style="font-size:17px;font-weight:500">${esc(nameOf(k))}${tag(k)}</div><small>${spec(k).code}</small></div><div><small>Discovered by</small>${found(k)}</div><div><small>Grown by</small>${grown(k)}</div></div></button>`).join('')}${e.length ? `<div class="ln" style="border-top:1px solid var(--line)">${e.length} still undiscovered</div><div class="em">${e.map(k => `<div>${spec(k).code}</div>`).join('')}</div>` : ''}`; }
    $('cb').innerHTML = h; many($('cb'), '[data-k]').forEach(b => b.onclick = () => { top = $('cb').scrollTop; page(b.dataset.k); });
  }
  function page(k) {
    key = k;
    const live = World.canTake(k), L = World.growers(k), full = S.seeds.length > 2, my = yours(k), me = my.length > 0;
    const best = L[0], rest = L.slice(1).filter(g => g.who !== 'You');
    $('cg').hidden = false; $('cb').inert = $('fl').inert = true;
    const vote = Names.open(k);
    $('cg').innerHTML = `<div class="sc" style="top:0;height:${live ? 554 : 624}px"><div class="im cover">${face(k, 'cover')}</div><div style="padding:12px 16px 14px"><div style="display:flex;justify-content:space-between;align-items:baseline"><b style="font-size:22px;font-weight:500">${esc(nameOf(k))}${tag(k)}</b><span style="color:var(--soft)">${spec(k).planet.name}, ${spec(k).code}</span></div>${vote ? `<button id="vo">Name still being voted on ${icon('chevron-right')}</button>` : '<div style="height:12px"></div>'}<div style="display:flex;gap:16px">${finders(k).length > 1 ? `<button id="dsc" aria-haspopup="dialog" style="flex:1"><small>Discovered by</small>${found(k).replace(/\S+$/, w => `<span style="white-space:nowrap">${w} ${icon('chevron-right', 16)}</span>`)}</button>` : `<div style="flex:1"><small>Discovered by</small>${found(k)}</div>`}<div style="flex:1"><small>This one grown by</small>${best ? best.who : ''}</div></div></div><div class="ln" style="border-top:1px solid var(--line)">Grown by ${grown(k).replace('You', 'you').replace('Only', 'only')}</div><div class="vs">${my.map((y, i) => `<button data-m="${i}"><div class="im">${Pics.mine(y, 'list', true)}${badge(k)}</div><small style="padding-top:4px">You</small></button>`).join('')}${rest.map(g => `<div><div class="im">${Pics.theirs(k, g, 'list', true)}</div><small style="padding-top:4px">${g.who}</small></div>`).join('')}</div><div style="height:20px"></div></div><button id="bk" class="ab" aria-label="Back to the plants">${icon('arrow-left')}</button>${live ? `<button id="ts" class="ab bt go${full ? ' off' : ''}" aria-disabled="${full}" style="left:16px;top:566px;width:358px">${full ? 'You hold 3 seeds' : 'Take a seed'}</button>` : ''}`;
    wake(k); $('bk').onclick = back; if ($('dsc')) $('dsc').onclick = () => crowd(k); if ($('vo')) $('vo').onclick = () => Finish.name(k, () => page(k));
    many($('cg'), '[data-m]').forEach(b => b.onclick = () => { const y = my[+b.dataset.m]; y.live ? Diary.open('case', y.at) : Diary.open('grown', S.grown.indexOf(y)); });
    if ($('ts')) $('ts').onclick = () => { if (full) return; const p = takeSeed(s, spec(k).p, k), t = $('cg').firstChild.scrollTop; if (p && !Shell.back(p)) { Shell.top(); page(k); $('cg').firstChild.scrollTop = t; } };
  }
  // Back in the list, a plant that was opened from another place is in view and marked for a moment.
  function reveal(k) { outside = false; const b = one($('cb'), `[data-k="${k}"]`), box = $('cb'); if (!b) return; box.scrollTop += b.getBoundingClientRect().top / scale - box.getBoundingClientRect().top / scale - (box.clientHeight - b.offsetHeight) / 2; b.classList.add('seen'); }
  function back() { const k = key; shutPage(); list(); $('cb').scrollTop = top; if (outside) reveal(k); }
  const shutPage = () => { sleep(); key = ''; $('cg').hidden = true; $('cb').inert = $('fl').inert = false; };
  const away = () => { $('vl').hidden = true; };
  $('sy').onclick = () => {
    fold(false); $('vl').hidden = false;
    $('tr').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center;height:44px;font-size:16px;font-weight:500">Star systems<button id="vx" aria-label="Close">${icon('x')}</button></div>${Array.from({ length: S.sys }, (_, i) => S.sys - i).map(n => `<button class="sl" data-s="${n}"><span><span style="font-size:15px;font-weight:500">${sysOf(n).name}</span><small>${here(n) ? 'You are here' : 'Departed'}</small></span><span>${total(n).join(' of ')} ${n === s ? '<i class="ti ti-check" aria-label="Selected"></i>' : ''}</span></button>`).join('')}`;
    $('vx').onclick = away; many($('tr'), '.sl').forEach(b => b.onclick = () => { s = +b.dataset.s; pl = -1; outside = false; shutPage(); list(); $('cb').scrollTop = 0; away(); });
  };
  $('vl').onclick = e => { if (e.target === $('vl')) away(); };
  // It stays where it was left. Only who was at the current star moves on with the ship.
  const state = () => S.sys + (travelling() ? 't' : '') + S.seeds.length;
  function show() {
    if (!s || s === sys && S.sys !== sys) { s = S.sys; pl = -1; top = 0; outside = false; shutPage(); list(); $('cb').scrollTop = 0; }
    else if (key) { const t = $('cg').firstChild.scrollTop; page(key); $('cg').firstChild.scrollTop = t; }
    else { const t = $('cb').scrollTop; list(); $('cb').scrollTop = t; }
    sys = S.sys; was = state();
  }
  return {
    open(k, n, p) { s = k ? spec(k).n : n ?? S.sys; pl = k ? -1 : p ?? -1; top = 0; outside = !!k; sys = S.sys; shutPage(); away(); list(); $('cb').scrollTop = 0; if (k) page(k); Shell.go('cat'); },
    root, show, found, tiny(k) { const { y, g } = finest(k); return y ? Pics.mine(y, 'list', true) : Pics.theirs(k, g, 'list', true); }, hide() { sleep(); away(); fold(false); }, tick() { if (state() !== was) show(); },
    home() { if (key) back(); else { fold(false); $('cb').scrollTop = 0; } }
  };
})();
