// The garden: one long path, newest star first, and the newest plant first within a star. Each star has one piece of soil under all its plants. The plants are stored pictures, as large as in the laboratory; the middle one is alive and can be touched.
const Garden = (() => {
  const root = $('gar'), Z = Pics.SIZES.garden.w, HIGH = Z * Pics.TALL, TOP = 486 - HIGH, GY = TOP + HIGH * GROUND / CH, NEXT = 210, STAR = 290; // Z, HIGH: how large a picture is. GY: where the ground is. NEXT, STAR: from one plant to the next, and to the next star
  root.innerHTML = `<div id="so" class="ab"></div><div id="gd" class="ab" tabindex="0" role="group" aria-label="Your garden, scroll sideways"><div id="in"></div></div><button id="ti" class="ab" aria-label="Search the garden">${icon('search', 18)}<span id="gs"></span></button><div id="gn" class="ab" aria-live="polite"></div><button id="od" class="ab bt go">Open in the catalogue</button><div id="sp" class="ab" hidden><button class="ic" id="gc" style="left:8px" aria-label="Back to the garden">${icon('arrow-left')}</button><input id="qf" class="ab" type="text" placeholder="Search a plant" aria-label="Search a plant" autocomplete="off" spellcheck="false"><div id="rs" class="ab" aria-live="polite"></div></div>`;
  const gd = $('gd'), inn = $('in'); let G = [], E = [], x = 195, old = true, now = -1, goal = null;
  const star = g => sysOf(spec(g.y.key).n).name, near = p => G.reduce((b, g, i) => Math.abs(g.x - p) < Math.abs(G[b].x - p) ? i : b, 0);
  function build() {
    old = false; const keep = G[now]?.y;
    // by star, then newest first: a late plant joins its own star
    G = S.grown.filter(y => !y.end && !y.out).sort((a, b) => spec(b.key).n - spec(a.key).n).map(y => ({ y })); x = 195; G.forEach((g, i) => { if (i) x += star(g) !== star(G[i - 1]) ? STAR : NEXT; g.x = x; });
    inn.style.width = x + 195 + 'px';
    inn.innerHTML = G.map(g => `<div class="sn" style="left:${g.x - 100}px"></div>`).join('') + G.map(g => `<div class="gp1" style="left:${g.x - Z / 2}px;top:${F(TOP)}px;width:${Z}px;height:${F(HIGH)}px">${Pics.mine(g.y, 'garden')}</div>`).join('') + G.map((g, i) => i && star(g) !== star(G[i - 1]) ? `<div class="dl" style="left:${(g.x + G[i - 1].x) / 2 - 1}px"></div>` : '').join('') + lands();
    E = many(inn, '.gp1'); wake(-1); now = -1;
    const k = goal || keep, i = G.findIndex(g => g.y === k); goal = null; gl++; gd.scrollLeft = i < 0 ? 0 : G[i].x - 195; mid();
  }
  // From one dashed line to the next. Placed last, so the plants are drawn first; it lies behind them (wire.css)
  function lands() {
    const l = []; G.forEach((g, i) => { if (!i || star(g) !== star(G[i - 1])) l.push([]); l.at(-1).push(g); }); let left = 0;
    return l.map((q, i) => { const right = l[i + 1] ? (q.at(-1).x + l[i + 1][0].x) / 2 : x + 195, s = `<div class="land" style="left:${left}px;top:${F(TOP)}px">${Pics.soil(q, left, right - left)}</div>`; left = right; return s; }).join('');
  }
  // The plant in the middle comes alive once you stay with it; the others are pictures of the same size, so nothing jumps
  let alive = null, soon = 0, turn = 0;
  function wake(i) {
    clearTimeout(soon); turn++; if (alive) { alive.drop(); if (alive.el.isConnected) alive.el.replaceWith(alive.was); alive = null; } if (i < 0 || !G[i] || calm) return; const m = turn, go = () => m === turn;
    soon = setTimeout(async () => { const q = await Pics.live(G[i].y, E[i], 'garden', go); if (!q) return; if (!go() || !E[i].firstChild) return q.drop(); q.show(q.len); q.was = E[i].firstChild; q.was.replaceWith(q.el); alive = q; }, 350);
  }
  function mid() { if (!G.length) { $('gs').textContent = 'Garden'; $('gn').textContent = ''; $('od').hidden = true; return; } const i = near(gd.scrollLeft + 195); if (i === now) return; now = i; wake(i); $('od').hidden = false; $('gs').textContent = star(G[i]); $('gn').innerHTML = esc(nameOf(G[i].y.key)) + tag(G[i].y.key); }
  const brush = e => { if (alive) Real.touch(alive.v, e); };
  const over = (X, Y) => { if (!G[now]) return false; const c = gd.getBoundingClientRect(), g = G[now], y = (Y - c.top) / scale; return Math.abs(g.x - 195 - gd.scrollLeft) < 4 && Math.abs((X - c.left) / scale - 195) < 110 && y < GY && y > TOP; };
  gd.onscroll = () => { mid(); if (!alive) wake(now); };
  let gl = 0, hx = null, hold = 0, held = null, dg = null, moved = false, start = null;
  const active = () => Shell.tab() === 'gar' && $('sp').hidden && $('veil').hidden;
  function glide(to, ms) { const a = gd.scrollLeft, t0 = performance.now(), id = ++gl; to = Math.max(0, Math.min(x - 195, to)); gd.style.scrollSnapType = 'none'; const end = () => { if (id !== gl) return; gl++; gd.scrollLeft = to; gd.style.scrollSnapType = ''; mid(); }; if (calm) return end(); const f = () => { if (id !== gl) return; const u = Math.min(1, (performance.now() - t0) / ms); gd.scrollLeft = a + (to - a) * (u < .5 && ms > 500 ? 4 * u * u * u : 1 - (ms > 500 ? 4 : 1) * (1 - u) ** 3); if (u < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); setTimeout(end, ms + 40); }
  const walk = i => glide(G[i].x - 195, Math.min(1600, 350 + Math.abs(G[i].x - 195 - gd.scrollLeft) * .6));
  gd.addEventListener('pointerdown', e => { moved = false; if (e.pointerType !== 'mouse') return; gl++; dg = { x: e.clientX, l: gd.scrollLeft, p: e.clientX, t: performance.now(), v: 0 }; });
  addEventListener('pointermove', e => { if (!dg) { if (e.pointerType === 'mouse' && hx !== null && active() && over(e.clientX, e.clientY)) brush(e); hx = e.clientX; return; } const n = performance.now(); if (Math.abs(e.clientX - dg.x) > 5) moved = true; if (moved) { gd.style.scrollSnapType = 'none'; gd.scrollLeft = dg.l - (e.clientX - dg.x) / scale; dg.v = .6 * dg.v + .4 * (e.clientX - dg.p) / Math.max(4, n - dg.t); dg.p = e.clientX; dg.t = n; } });
  addEventListener('pointerup', () => { if (!dg) return; const d = dg; dg = null; if (!moved || !G.length) return; const to = gd.scrollLeft - (performance.now() - d.t < 80 ? d.v * 260 : 0); glide(G[near(to + 195)].x - 195, 450); });
  gd.onclick = e => { if (moved) { moved = false; return; } if (!G.length) return; const l = gd.getBoundingClientRect().left; if (over(e.clientX, e.clientY)) return Real.tap(alive?.v, e); walk(near(gd.scrollLeft + (e.clientX - l) / scale)); };
  gd.addEventListener('touchstart', e => { const t = e.touches[0]; held = null; start = null; clearTimeout(hold); if (e.touches.length === 1 && over(t.clientX, t.clientY)) { start = { x: t.clientX, y: t.clientY }; const s = start; hold = setTimeout(() => { held = s; }, 260); } }, { passive: true });
  gd.addEventListener('touchmove', e => { const t = e.touches[0]; if (held) { if (e.cancelable) e.preventDefault(); moved = true; brush(t); held.x = t.clientX; } else if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) clearTimeout(hold); }, { passive: false });
  for (const n of ['touchend', 'touchcancel']) gd.addEventListener(n, () => { clearTimeout(hold); held = null; Real.rest(); }); gd.oncontextmenu = e => e.preventDefault();

  function results() {
    const q = $('qf').value.trim().toLowerCase(); let h;
    if (!q) h = [...new Set(G.map(star))].map(s => { const n = G.filter(g => star(g) === s).length; return `<button class="rr" data-i="${G.findIndex(g => star(g) === s)}"><span><b>${s}</b><small>${n} plant${n > 1 ? 's' : ''}</small></span></button>`; }).join('');
    else {
      const re = new RegExp('(^| )' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')), m = [...new Set(G.map(g => g.y.key))].map(k => [k, nameOf(k).toLowerCase().search(re)]).filter(a => a[1] >= 0).sort((a, b) => a[1] - b[1]);
      h = m.map(([k, p]) => { const n = nameOf(k), s = p && n[p] === ' ' ? p + 1 : p, c = G.filter(g => g.y.key === k); return `<button class="rr" data-i="${G.indexOf(c[0])}"><span class="th">${Pics.mine(c[0].y, 'list', true)}</span><span><b>${esc(n.slice(0, s))}<u>${esc(n.slice(s, s + q.length))}</u>${esc(n.slice(s + q.length))}</b><small>${star(c[0])}${c.length > 1 ? `, ${c.length} plants` : ''}</small></span></button>`; }).join('') || '<div style="padding:24px 16px;color:var(--soft)">No plant with this name</div>';
    }
    $('rs').innerHTML = h; many($('rs'), '[data-i]').forEach(b => { b.onpointerdown = e => e.preventDefault(); b.onclick = () => { shut(); walk(+b.dataset.i); }; });
  }
  function shut() { $('sp').hidden = true; $('qf').blur(); Shell.light(); }
  $('ti').onclick = () => { $('qf').value = ''; results(); $('sp').hidden = false; $('rs').scrollTop = 0; Shell.light(); }; $('gc').onclick = shut;
  $('qf').oninput = results; $('qf').onkeydown = e => { if (e.key === 'Enter' && $('qf').value.trim()) one($('rs'), '[data-i]')?.click(); if (e.key === 'Escape') shut(); };
  $('od').onclick = () => { if (G[now]) Cat.open(G[now].y.key); };
  return { root, show() { if (old) build(); else wake(now); }, hide() { shut(); wake(-1); }, tick() { }, stale() { old = true; }, find(y) { goal = y; old = true; }, searching: () => !$('sp').hidden };
})();
