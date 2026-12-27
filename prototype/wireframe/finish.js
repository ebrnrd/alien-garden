// Finishing a plant: its life plays again, you choose if it goes into the garden, then the name (only for a discovery).
const Finish = (() => {
  const root = $('fin');
  root.innerHTML = `<div id="gl" class="ab"></div><div id="pt" class="ab"></div><div id="nd" class="ab" hidden>New Discovery!</div><div class="ab hd"><span id="wh"></span><span id="dy"></span></div><div id="ui" class="ab"></div>`;
  let y, N, d, run = 0, over = false, step = '';
  const at = (e, l, t, w) => { e.style.left = l + 'px'; e.style.top = t + 'px'; e.style.width = e.style.height = w + 'px'; };
  const stop = () => { cancelAnimationFrame(run); run = 0; sign(); }, sign = () => { const b = $('pb'); if (b) { b.innerHTML = icon('player-' + (run && over ? 'pause' : 'play')); b.setAttribute('aria-label', run && over ? 'Pause' : 'Play'); } };
  let q = null, mine = 0; const show = x => { if (q) q.show(x); };
  // The plant itself plays its life. Until it is ready its picture stands there (still: only the picture is needed)
  async function plant(still) { const m = ++mine; if (q) q.drop(); q = null; $('pt').innerHTML = still ? Pics.mine(y, 'garden') : ''; if (still) return; const l = await Pics.live(y, $('pt'), 'garden', () => m === mine); if (l && m === mine) { q = l; $('pt').replaceChildren(q.canvas); } }
  const info = x => { $('dy').textContent = `Day ${dayAt(x) + 1} of ${N}`; $('rg').innerHTML = rings(y, x, 0, !over); dayInfo($('nf'), y, x, over ? stop : null); };
  function base() { root.hidden = false; $('nd').hidden = true; root.classList.remove('vote'); $('wh').textContent = `${spec(y.key).planet.name}, ${spec(y.key).code}`; $('dy').textContent = ''; at($('pt'), 31, 67, 328); $('gl').style.top = '362px'; }
  function play(from, then) { let x = from, last = 0; const f = t => { if (last) x += (t - last) / 950; last = t; d = Math.min(N, Math.max(.05, x)); show(d); info(d); $('sl2').value = d; if (x >= N) { run = 0; sign(); if (then) then(); } else run = requestAnimationFrame(f); }; run = requestAnimationFrame(f); sign(); }
  function done() { stop(); over = true; d = N; show(N); info(N); $('sl2').value = N; $('ct').hidden = false; sign(); $('nx2').focus({ preventScroll: true }); }
  function life() {
    step = 'life'; base(); over = false;
    $('ui').innerHTML = `<div id="rg" class="ab" style="left:-2px;top:4px;width:192px;height:192px"></div><div id="nf" class="ab" style="left:202px;top:0;width:156px"></div><div id="ct" hidden><input id="sl2" class="ab" style="left:0;top:214px;width:304px" type="range" min="0.05" max="${N}" step="0.01" value="${N}" aria-label="Day"><button id="pb" class="ab" style="left:314px;top:214px;width:44px;height:44px;font-size:22px;text-align:center"></button><button id="nx3" class="ab bt no" style="left:0;top:270px;width:168px;padding:0">Only keep it in the diary</button><button id="nx2" class="ab bt fill" style="left:176px;top:270px;width:182px">Add to the garden</button></div>`;
    $('sl2').oninput = e => { stop(); d = +e.target.value; show(d); info(d); }; $('pb').onclick = () => run ? stop() : play(d >= N - .01 ? 0 : d);
    const go = out => () => { stop(); if (out) y.out = 1; save(); Garden.stale(); const then = out ? close : garden; y.first ? name(then, true) : then(); }; $('nx2').onclick = go(0); $('nx3').onclick = go(1);
    info(.05); plant().then(() => { if (step !== 'life' || over) return show(N); calm ? done() : play(0, done); });
  }
  // The names proposed so far come first; building another one is the last row of the list.
  function name(then, last) {
    const k = y.key; step = 'name'; show(N); root.classList.add('vote'); $('dy').textContent = ''; last ? at($('pt'), 115, 60, 160) : at($('pt'), 95, 24, 200); $('gl').style.top = '204px'; $('nd').hidden = !last; if (last) $('wh').textContent = ''; Names.tidy(k);
    const others = Cat.found(k).replace('You', 'you');
    const head = (a, b) => `<div id="vt">${a}</div><div id="vs">${b}</div>`;
    function vote(to) {
      const l = Names.rows(k); if (!l.length) return build(); const base = l.map(x => x.n - (x.name === Names.mine(k).vote));
      $('ui').innerHTML = head('', 'Discovered by ' + others) + `<div id="vh"><span>Vote for its name</span><span>${Names.left(k)}</span></div><div id="vl2">${l.map((x, i) => `<button class="vr" data-i="${i}"><span class="vo"></span><span class="vb"><span class="vn"><b>${esc(x.name)}</b><span></span></span><span class="pb"><span></span></span><small>Proposed by ${x.by === 'You' ? 'you' : x.by}</small></span></button>`).join('')}<button id="vp">${icon('plus', 20)}Propose another name</button></div><button id="nx2" class="ab bt" style="left:0;top:470px;width:358px"></button>`;
      const R = many($('vl2'), '.vr');
      // The order stays while you look at it, only the numbers change.
      const mark = () => {
        const v = Names.mine(k).vote, n = l.map((x, i) => base[i] + (x.name === v)), all = n.reduce((a, b) => a + b, 0);
        $('vt').textContent = nameOf(k);
        R.forEach((r, i) => { const on = l[i].name === v; r.setAttribute('aria-pressed', on); one(r, '.vo').innerHTML = on ? icon('check', 16) : ''; one(r, '.vn').lastChild.textContent = n[i] + (n[i] === 1 ? ' vote' : ' votes'); one(r, '.pb').firstChild.style.width = n[i] / all * 100 + '%'; });
        $('nx2').textContent = !v ? 'Decide later' : last ? 'Continue' : 'Done'; $('nx2').classList.toggle('go', !!v);
      };
      R.forEach((r, i) => r.onclick = () => { Names.back(k, l[i].name); mark(); }); mark();
      $('vp').onclick = build; $('nx2').onclick = then; if (to) R[l.findIndex(x => x.name === to)].scrollIntoView({ block: 'nearest' });
    }
    function build() {
      const l = Names.rows(k), pick = ['', '']; let ok = false, T = Names.taken(k);
      const col = (w, c) => `<div class="vc" data-c="${c}" role="group" aria-label="${c ? 'Second word' : 'First word'}">${w.map(x => `<button>${x}</button>`).join('')}</div>`;
      $('ui').innerHTML = head('', '') + `<div id="vh">${l.length ? `<button id="vk">${icon('arrow-left', 18)}All proposals</button>` : '<span>Nobody has proposed a name yet</span>'}<span>${Names.left(k)}</span></div><div id="vw">${col(Names.FIRST, 0)}${col(Names.SECOND, 1)}</div>${l.length ? '' : '<button id="lt" class="ab bt no" style="left:0;top:470px;width:120px">Decide later</button>'}<button id="nx2" class="ab bt" style="right:0;top:470px;width:${l.length ? 358 : 230}px"></button>`;
      const C = many($('vw'), '.vc'), full = (a, b) => a + ' ' + b;
      const mark = () => {
        const name = full(...pick), both = pick[0] && pick[1], who = both && T.get(name), old = both && l.find(x => x.name === name);
        C.forEach((c, i) => many(c, 'button').forEach(b => { const w = b.textContent, other = pick[1 - i]; b.setAttribute('aria-pressed', w === pick[i]); b.classList.toggle('used', !!other && T.has(i ? full(other, w) : full(w, other))); }));
        ok = both && !who; $('vt').textContent = both ? name : pick[0] ? pick[0] + ' …' : pick[1] ? '… ' + pick[1] : 'Choose two words';
        $('vs').textContent = who ? `Already used: ${spec(who).code}, ${sysOf(spec(who).n).name}` : old ? `Already proposed, ${old.n} vote${old.n === 1 ? '' : 's'}` : '';
        $('nx2').textContent = old ? 'Vote for this name' : 'Propose this name'; $('nx2').classList.toggle('go', !!ok); $('nx2').classList.toggle('off', !ok); $('nx2').setAttribute('aria-disabled', !ok);
      };
      C.forEach((c, i) => c.onclick = e => { const b = e.target.closest('button'); if (b) { pick[i] = b.textContent; mark(); } }); mark();
      if ($('vk')) $('vk').onclick = () => vote(); if ($('lt')) $('lt').onclick = then;
      $('nx2').onclick = () => { if (!ok) return; const n = full(...pick); if (!(l.some(x => x.name === n) ? Names.back(k, n) : Names.propose(k, n))) { T = Names.taken(k); mark(); return; } vote(n); };
    }
    // Whoever comes after the vote still gets the moment, but not the vote
    if (Names.open(k)) return vote();
    $('ui').innerHTML = head(esc(nameOf(k)), 'Discovered by ' + others) + '<div id="vh" style="justify-content:center">Its name is final</div><button id="nx2" class="ab bt go" style="left:0;top:470px;width:358px">Continue</button>'; $('nx2').onclick = then;
  }
  // It stays in the diary only: back to the laboratory
  function close() { root.hidden = true; root.classList.remove('vote'); Shell.go('lab'); Lab.show(); Shell.toast('Kept in the diary'); }
  // The plant moves to its place in the real garden, which then appears around it.
  function garden() {
    step = 'garden'; const z = 328, G = 548; $('ui').innerHTML = ''; root.classList.remove('vote'); $('wh').textContent = $('dy').textContent = ''; $('nd').hidden = true;
    $('gl').style.top = G + 'px'; at($('pt'), 195 - z / 2, G - .9 * z, z);
    Garden.find(y); Shell.go('gar');
    setTimeout(() => { root.classList.add('out'); setTimeout(() => { root.hidden = true; root.classList.remove('out'); }, calm ? 0 : 400); }, calm ? 0 : 900);
  }
  $('pt').onclick = () => { if (step === 'life' && !over) done(); };
  return {
    start(t) { y = t; N = d = y.days.length; life(); },
    name(key, then) { y = S.grown.find(g => g.key === key && g.first) || S.grown.find(g => g.key === key); N = y.days.length; over = true; base(); plant(true); name(() => { root.hidden = true; then(); }); }
  };
})();
