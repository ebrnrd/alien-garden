// Finishing a plant: its life plays again, then the name (only for a discovery), then it moves into the garden.
const Finish = (() => {
  const root = $('fin');
  root.innerHTML = `<div id="gl" class="ab"></div><div id="pt" class="ab"></div><div class="ab hd"><span id="wh"></span><span id="dy"></span></div><div id="ui" class="ab"></div>`;
  let y, N, d, run = 0, over = false, step = '';
  const at = (e, l, t, w) => { e.style.left = l + 'px'; e.style.top = t + 'px'; e.style.width = e.style.height = w + 'px'; };
  const stop = () => { cancelAnimationFrame(run); run = 0; sign(); }, sign = () => { const b = $('pb'); if (b) { b.innerHTML = icon('player-' + (run && over ? 'pause' : 'play')); b.setAttribute('aria-label', run && over ? 'Pause' : 'Play'); } };
  const show = x => { $('pt').innerHTML = bare(y.key, look(y, x)); };
  const info = x => { $('dy').textContent = `Day ${dayAt(x) + 1} of ${N}`; $('rg').innerHTML = rings(y, x, 0, !over); dayInfo($('nf'), y, x, over ? stop : null); };
  const names = () => { const o = (l, n) => l.map(w => `<option${n === w.toLowerCase() ? ' selected' : ''}>${w}</option>`).join(''), [a, b] = (S.names[y.key] || '').toLowerCase().split(' '); return `<div style="display:flex;gap:8px;margin-top:24px"><select id="n1" aria-label="First word">${o(W1, a)}</select><select id="n2" aria-label="Second word">${o(W2, b)}</select></div>`; };
  const others = () => { const n = (spec(y.key).i * 3 + spec(y.key).p) % 4; return n ? ` and ${n} other${n > 1 ? 's' : ''}` : ''; };
  function base() { root.hidden = false; $('wh').textContent = `${spec(y.key).planet.name}, ${spec(y.key).code}`; $('dy').textContent = ''; at($('pt'), 5, 12, 380); $('gl').style.top = '362px'; }
  function play(from, then) { let x = from, last = 0; const f = t => { if (last) x += (t - last) / 950; last = t; d = Math.min(N, Math.max(.05, x)); show(d); info(d); $('sl2').value = d; if (x >= N) { run = 0; sign(); if (then) then(); } else run = requestAnimationFrame(f); }; run = requestAnimationFrame(f); sign(); }
  function done() { stop(); over = true; d = N; show(N); info(N); $('sl2').value = N; $('ct').hidden = false; sign(); $('nx2').focus({ preventScroll: true }); }
  function life() {
    step = 'life'; base(); over = false;
    $('ui').innerHTML = `<div id="rg" class="ab" style="left:-2px;top:4px;width:192px;height:192px"></div><div id="nf" class="ab" style="left:202px;top:0;width:156px"></div><div id="ct" hidden><input id="sl2" class="ab" style="left:0;top:214px;width:304px" type="range" min="0.05" max="${N}" step="0.01" value="${N}" aria-label="Day"><button id="pb" class="ab" style="left:314px;top:214px;width:44px;height:44px;font-size:22px;text-align:center"></button><button id="nx2" class="ab bt go" style="left:0;top:276px;width:358px">Continue</button></div>`;
    $('sl2').oninput = e => { stop(); d = +e.target.value; show(d); info(d); }; $('pb').onclick = () => run ? stop() : play(d >= N - .01 ? 0 : d);
    $('nx2').onclick = () => { stop(); y.first ? name(garden) : garden(); };
    show(.05); info(.05); calm ? done() : play(0, done);
  }
  function name(then) {
    step = 'name'; show(N);
    $('ui').innerHTML = `<div style="text-align:center;padding-top:6px"><div style="font-size:22px;font-weight:500">A new discovery</div><div style="color:var(--soft);margin-top:4px">Discovered by you${others()}</div></div>${names()}<button id="nx2" class="ab bt go" style="left:0;top:218px;width:358px">Propose this name</button><button id="lt" class="ab bt no" style="left:0;top:276px;width:358px">Decide later</button>`;
    $('nx2').onclick = () => { S.names[y.key] = $('n1').value + ' ' + $('n2').value.toLowerCase(); save(); Garden.stale(); then(); }; $('lt').onclick = then;
  }
  // The plant moves to its place in the real garden, which then appears around it.
  function garden() {
    step = 'garden'; const z = spec(y.key).size, G = 548; $('ui').innerHTML = ''; $('wh').textContent = $('dy').textContent = '';
    $('gl').style.top = G + 'px'; at($('pt'), 195 - z / 2, G - .92 * z, z);
    Garden.find(y); Shell.go('gar');
    setTimeout(() => { root.classList.add('out'); setTimeout(() => { root.hidden = true; root.classList.remove('out'); }, calm ? 0 : 400); }, calm ? 0 : 900);
  }
  $('pt').onclick = () => { if (step === 'life' && !over) done(); };
  return {
    start(t) { y = t; N = d = y.days.length; life(); },
    name(key, then) { y = S.grown.find(g => g.key === key && g.first) || S.grown.find(g => g.key === key); N = y.days.length; over = true; base(); name(() => { root.hidden = true; then(); }); }
  };
})();
