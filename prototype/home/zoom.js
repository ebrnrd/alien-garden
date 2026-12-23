// Zoom: the cursor either touches the plants or zooms into them; one switch for the whole page, cases and garden (docs/game_experience.md, "Zoom").
// Zoomed, a plant is not enlarged but drawn again, TIMES as many pixels to everything: the dither stays 1 px and what small leaves and flowers leave out appears.
//   tools(parent, before): puts the switch there;  watch(box, get): makes a box zoomable. get(): what it shows now, { v: its PlantView, p, q, px }, or null
//   seen(box): what is showing in it, { canvas, left, top, times }, or null: for effects that lie over it (Climate)
//   step(): the page's clock, once per frame: the zoomed plant follows the real one
// The zoomed plant is a second view of the same plant, made when the cursor first comes to it and kept as long as the box shows that plant.
'use strict';
const Zoom = (() => {
  const TIMES = 2, WAIT = 60, KEY = 'alien-garden-cursor', MODES = { touch: ['Touch', 'Brush the plants with the cursor'], zoom: ['Zoom', 'Move over a plant to see it larger, in finer detail'] }, buttons = []; let mode = 'touch', over = null;      // over: the box under the cursor
  function set(m) { mode = m; document.body.classList.toggle('zooming', m === 'zoom'); for (const b of buttons) b.setAttribute('aria-pressed', b.dataset.mode === m); if (over && m !== 'zoom') over.hide(); try { localStorage.setItem(KEY, m); } catch { /* storage is blocked: forgotten when the page closes */ } }
  function tools(parent, before) {
    const g = el('span', 'tools'); g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'What the cursor does'); for (const [m, [text, tip]] of Object.entries(MODES)) { const b = el('button', '', text); b.dataset.mode = m; b.title = tip; b.setAttribute('aria-pressed', m === mode); b.onclick = () => set(m); buttons.push(b); g.append(b); } parent.insertBefore(g, before);
  }

  function follow(z, { v, q }, fresh) {      // the same moment as the real one
    z.t = v.t; z.fruit = v.fruit; z.wet = v.wet; z.live = !!v.live; Signs.follow(z, q.signs, fresh || !z.live); if (!fresh && z.live) return;
    z.fallen = []; z.all.forEach((l, i) => { l.lost = v.all[i].lost; }); z.ps = pose(z.p, z.t, false); z.hang = PlantView.hangs(z);
  }
  function watch(box, get) {
    const lens = el('div', 'lens'), canvas = el('canvas'); canvas.hidden = true; lens.append(canvas); box.append(lens); let z = null, of = null, late = 0, at = null;      // z: the zoomed view, of: the view it was made from
    const me = { lens, hide, step, box, seen: () => at && !canvas.hidden ? { canvas, left: Math.round(-parseFloat(canvas.style.left) || 0), top: Math.round(-parseFloat(canvas.style.top) || 0), times: TIMES } : null };
    function build() { late = 0; const s = get(); if (over !== me || !s) return; z = look(canvas, s.p, s.q, s.px * TIMES); of = s.v; z.signs.S.still = s.v.signs.S.still; z.clear = s.v.clear; follow(z, s, true); PlantView.paint(z); PlantView.wake(z); }
    function show(s) {      // at once the picture there is, enlarged; the fine one a moment later, so that just passing over costs nothing
      over = me; canvas.hidden = false; if (z && of === s.v) { follow(z, s, true); PlantView.wake(z); return; } drop();
      const c = s.v.canvas, x = canvas.getContext('2d'); canvas.width = Math.round(CW * s.px * TIMES); canvas.height = Math.round(CH * s.px * TIMES); x.imageSmoothingEnabled = false; x.drawImage(c, 0, 0, canvas.width, canvas.height); late = setTimeout(build, WAIT);
    }
    function drop() { clearTimeout(late); late = 0; if (z) PlantView.awake.delete(z); z = of = null; }
    function hide() { canvas.hidden = true; if (z) PlantView.awake.delete(z); else drop(); if (over === me) over = null; }
    // the place under the cursor stays under it: at the left edge of the box you see the left edge of the plant. A box can show only the upper part of its canvas (garden)
    function aim() { const r = lens.getBoundingClientRect(), dpr = devicePixelRatio, part = x => Math.max(0, Math.min(1, x)), snap = x => Math.round(x * dpr) / dpr; canvas.style.left = -snap(part((at[0] - r.left) / r.width) * (canvas.width - r.width)) + 'px'; canvas.style.top = -snap(part((at[1] - r.top) / r.height) * (Math.min(canvas.height, r.height * TIMES) - r.height)) + 'px'; }
    function step() {
      const s = lens.isConnected ? get() : null; if (!s) return hide(); if (z ? of !== s.v : !late) { show(s); aim(); return; } if (!z) return;
      if (PlantView.awake.has(s.v)) { follow(z, s); PlantView.awake.delete(s.v); PlantView.wake(z); PlantView.wake(s.v); } else if (Signs.restless(z)) PlantView.wake(z);      // first the zoomed one: whichever comes first shows what falls off
    }
    lens.onpointermove = lens.onpointerdown = e => { const s = get(); lens.style.cursor = s ? '' : 'default'; if (!s) return; at = [e.clientX, e.clientY]; if (over !== me) { if (over) over.hide(); show(s); } aim(); };
    lens.onpointerleave = lens.onpointercancel = hide;
  }
  let was = null; try { was = localStorage.getItem(KEY); } catch { /* as above */ } set(was === 'zoom' ? 'zoom' : 'touch');
  return { tools, watch, seen: box => over && over.box === box ? over.seen() : null, step: () => { if (over) over.step(); } };
})();
