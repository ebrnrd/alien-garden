// Replay: what happened in the cases since the last visit, to play or to drag through (docs/game_experience.md).
// Nothing is filmed. S.visit holds the cases as they were when the player left, and nobody touched them after that, so the same hours can simply be lived again, on copies.
// Every moment on the way is kept as a few numbers, so the slider can go back as well. The real plants wait meanwhile and are never touched; time that passes during a replay is lived through after it.
//   ready():  is there anything to show;  open(), close();  on(): is it running;  step(): the page's clock, once per frame
// U.past: the old case of one case on the page, with its own plant and view: { set, air, plant, p, view, frames }
'use strict';
const Replay = (() => {
  const N = 120, SECONDS = d => Math.min(12, 5 + d), mix = (a, b, k) => a + (b - a) * k, $ = id => document.getElementById(id); let on = false, playing = false, x = 0, then = 0, hours = 0;
  const ready = () => !!S.visit && S.visit.cases.some(c => c.plant && !c.plant.life.dead);

  const copy = l => ({ s: l.s, dead: l.dead, low: { ...l.low }, cap: { ...l.cap }, fallen: new Set(l.fallen) }), diary = d => Object.fromEntries(Object.keys(Care.KEYS).map(k => [k, d[k].slice()]));
  function moment(c, was) {
    const q = c.plant, m = { wet: c.air.water }; if (!q) return m; const same = was && was.v === q.care.v;
    return Object.assign(m, { hours: q.hours, t: q.t, f: q.f, life: copy(q.life), signs: { ...q.signs }, v: q.care.v, care: same ? was.care : diary(q.care), lost: c.view.all.map(l => !!l.lost) });
  }
  function live(U, old) {      // one case, from the last visit to now
    const c = Case.unsnap(old), q = c.plant; if (q) { c.p = Case.plant(q.seed); c.view = look(U.canvas, c.p, q, PX); c.view.clear = true; } c.frames = []; const v = c.view;
    for (let n = 0; n <= N; n++) { if (n) Case.live(c, c.p, v, hours / N); if (q) { v.t = q.t; v.fruit = q.f; if (v.weigh) v.weigh(); v.ps = pose(v.p, v.t, false); PlantView.wilt(v); } c.frames.push(moment(c, c.frames[n - 1])); } return c;
  }

  // everything as it was at x, 0..1. jump: the slider was dragged, so nothing moves there by itself
  function put(jump) {
    const at = x * N, i = Math.min(N - 1, Math.floor(at)), k = at - i;
    for (const U of ui) {
      const c = U.past, q = c.plant, a = c.frames[i], b = c.frames[i + 1], v = c.view; c.air.water = mix(a.wet, b.wet, k); if (!q) { bare(U); if (U.turn.water) U.turn.water(); continue; }
      const now = k < 1 ? a : b; for (const z of ['t', 'f', 'hours']) q[z] = mix(a[z], b[z], k); Object.assign(q.life, copy(now.life), { s: mix(a.life.s, b.life.s, k) }); q.signs = now.signs;
      if (c.shown !== now.care) { c.shown = now.care; for (const z in now.care) q.care[z].set(now.care[z]); q.care.v++; }
      v.t = q.t; v.fruit = q.f; v.wet = c.air.water / 100; v.live = !jump; if (jump) { v.fallen = []; v.all.forEach((l, j) => { l.lost = now.lost[j]; }); } Signs.follow(v, q.signs, jump); if (jump) v.hang = PlantView.hangs(v); PlantView.wake(v); if (U.turn.water) U.turn.water(); refresh(U);
    }
    const left = Math.round(hours * (1 - x)), d = Math.floor(left / 24), h = left % 24, text = !left ? 'now' : [d && d + ' d', h && h + ' h'].filter(Boolean).join(' ') + ' ago'; $('rAt').value = x * 1000; $('rAt').setAttribute('aria-valuetext', text); $('rWhen').textContent = text;
  }
  function play(yes) { playing = yes; if (yes && x >= 1) { x = 0; put(true); } then = performance.now(); $('rPlay').textContent = yes ? 'Pause' : 'Play'; }
  function step() {
    if (playing) { const T = performance.now(); x = Math.min(1, x + (T - then) / 1000 / SECONDS(hours / 24)); then = T; put(false); if (x >= 1) play(false); }
    for (const U of ui) if (U.past.view && Signs.restless(U.past.view)) PlantView.wake(U.past.view);
  }

  function open() {
    if (on || !ready()) return; on = true; hours = S.visit.hours; x = 0;
    ui.forEach((U, i) => { if (U.view) { PlantView.unfeel(U.view); PlantView.awake.delete(U.view); } U.pouring = false; U.drops = []; U.rain.getContext('2d').clearRect(0, 0, U.rain.width, U.rain.height); U.past = live(U, S.visit.cases[i]); U.bareShown = false; U.sow.hidden = U.out.hidden = U.knobs.inert = true; for (const k in U.turn) U.turn[k](); home(U); refresh(U); });
    $('top').classList.add('past'); $('replay').hidden = false; put(true); play(true); $('rPlay').focus();
  }
  function close() {
    if (!on) return; on = playing = false; $('top').classList.remove('past'); $('replay').hidden = true;
    for (const U of ui) { if (U.past.view) PlantView.awake.delete(U.past.view); U.past = null; U.bareShown = false; U.knobs.inert = false; const q = S.cases[U.i].plant; U.sow.hidden = !!q; U.out.hidden = !q; if (U.view) { PlantView.feel(U.view); PlantView.wake(U.view); } else bare(U); for (const k in U.turn) U.turn[k](); home(U); refresh(U); }
    $('bReplay').focus();
  }
  $('bReplay').onclick = open; $('rEnd').onclick = close; $('rPlay').onclick = () => play(!playing); $('rAt').oninput = e => { play(false); x = e.target.value / 1000; put(true); };
  addEventListener('keydown', e => { if (on && e.key === 'Escape') close(); });
  return { ready, open, close, step, on: () => on };
})();
