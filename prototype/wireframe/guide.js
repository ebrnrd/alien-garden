// The guide: what do I see, and what could it be? It never shows the player's own plant (looking and remembering is the game) and never says which cause is the right one.
// Signs and causes are those of the slow test (prototype/home/guide.js); the drawings are stand-ins.
const Guide = (() => {
  const CAUSE = { cold: 'Too cold', hot: 'Too hot', dark: 'Too dark', bright: 'Too bright', dry: 'Too little water', wet: 'Too much water', dryair: 'Air too dry', damp: 'Air too damp', poor: 'Soil too poor', rich: 'Soil too rich', many: 'Several problems at once', one: 'One problem it can hardly bear' };
  // part, then its signs: id, what is drawn, name, causes
  const PARTS = [
    ['Leaves', [['droop', 'plant', 'Leaves hang', 'cold wet dry'], ['roll', 'leaf', 'Leaves rolled up', 'hot bright'], ['edges', 'leaf', 'Cracked leaf edges', 'hot dryair dry'], ['tips', 'leaf', 'Dark leaf tips', 'dryair rich'], ['blot', 'leaf', 'Dark patches on leaves', 'cold damp'], ['drop', 'plant', 'Lower leaves fall', 'damp rich poor']]],
    ['Stem', [['sblot', 'stem', 'Dark patches on the stem', 'cold hot'], ['foot', 'stem', 'Dark at the foot', 'wet damp'], ['crack', 'stem', 'Cracks in the stem', 'dryair rich'], ['crease', 'stem', 'Thin and creased', 'dry'], ['rot', 'stem', 'Small round spots', 'damp']]],
    ['Roots', [['rblot', 'root', 'Dark patches on roots', 'cold wet'], ['rtip', 'root', 'Dead root tips', 'rich'], ['rthin', 'root', 'Thin, bare roots', 'dry poor']]],
    ['Whole plant', [['lean', 'plant', 'Leans to one side', 'dark'], ['dull', 'plant', 'Dull, pattern fades', 'dark'], ['old', 'plant', 'Oldest parts turn pale', 'poor'], ['bleach', 'plant', 'Pale patches', 'bright'], ['mould', 'plant', 'Grey mould', 'damp'], ['weak', 'plant', 'Grey and drying out', 'many one']]],
    ['Growth', [['long', 'plant', 'Long, thin stems', 'dark hot'], ['small', 'plant', 'Small and stunted', 'cold dry bright poor'], ['bloom', 'plant', 'Few or no flowers', 'dark dry rich cold hot wet poor dryair'], ['few', 'plant', 'Few, short roots', 'wet dark cold']]],
  ];

  // ---- drawings, each with an object that says which sign it shows
  const BLADE = 'M0 0C3 -13 14 -19 30 -17C28 -4 16 5 0 0Z', EDGE = 'stroke="#222" stroke-width="1.6"'; let ids = 0;
  const soil = y => `<path d="M-20 ${y}H120V100H-20Z" fill="#ddd"/><path d="M-20 ${y}H120" stroke="#555"/>`;
  const DRAW = {
    plant(o) {
      const n = o.small ? 3 : 5, h = o.small ? 28 : o.long ? 56 : 48, top = 68 - h; let g = '';
      for (let i = 0; i < n; i++) {
        const low = i < 2; if (o.drop && low) continue;
        const y = 66 - (h - 6) * (i + 1) / n, z = o.small ? .55 : o.long ? .6 : .85, fill = o.weak || o.dull || o.old && low ? '#eee' : '#aaa';
        const dots = [[8, 6], [12, 9], [16, 6], [19, 11], [13, 4]].map(([x, y]) => `<circle cx="${x}" cy="${-y}" r="1"/>`).join('');
        g += `<g transform="translate(50 ${y}) scale(${i % 2 ? z : -z} ${z}) rotate(${o.droop || o.weak ? 72 : 0})"><path d="${BLADE}" fill="${fill}" ${EDGE}/>${o.dull || o.weak ? '' : '<path d="M2 -1L22 -13" stroke="#555"/>'}${o.bleach && i > 2 ? '<ellipse cx="16" cy="-9" rx="8" ry="4" fill="#fff"/>' : ''}${o.mould && low ? `<g fill="#333">${dots}</g>` : ''}</g>`;
      }
      const flower = o.bloom || o.small || o.weak ? '' : `<circle cx="50" cy="${top}" r="6" fill="#fff" stroke="#222" stroke-width="2"/><circle cx="50" cy="${top}" r="2"/>`;
      const fallen = o.drop ? `<g fill="#aaa" ${EDGE}><path transform="translate(20 67) scale(.6) rotate(25)" d="${BLADE}"/><path transform="translate(66 67) scale(.6) rotate(25)" d="${BLADE}"/></g>` : '';
      return `${soil(68)}<path d="${o.few ? 'M50 68V76M50 69L43 74' : 'M50 68V90M50 70Q40 74 30 85M50 70Q60 74 71 86'}" fill="none" stroke="#555" stroke-width="1.5"/><g transform="rotate(${o.lean ? 24 : 0} 50 68)"><path d="M50 68V${top}" stroke="#222" stroke-width="${o.long ? 1.6 : 3}"/>${g}${flower}</g>${fallen}`;
    },
    leaf(o) {
      const d = o.roll ? 'M10 74C34 58 60 36 90 20C80 44 48 70 10 74Z' : 'M10 74C12 36 44 14 90 20C88 58 54 88 10 74Z', k = 'gu-c' + ++ids;
      return `<defs><clipPath id="${k}"><path d="${d}"/></clipPath></defs><path d="${d}" fill="#aaa" stroke="#222" stroke-width="2"/><path d="M10 74L${o.roll ? '84 25' : '74 33'}" stroke="#555" stroke-width="1.5"/><g clip-path="url(#${k})">${o.tips ? '<circle cx="92" cy="18" r="22" fill="#222"/>' : ''}${o.blot ? '<g fill="#333"><circle cx="38" cy="46" r="8"/><circle cx="60" cy="56" r="10"/><circle cx="64" cy="30" r="5"/></g>' : ''}</g>${o.edges ? '<path d="M34 28L42 40L46 22M62 14L64 30L73 14M66 74L58 60L54 80M85 48L70 46L82 56" fill="#fff" stroke="#222" stroke-width="1.6"/>' : ''}`;
    },
    stem(o) {
      const a = o.crease ? 40 : 32, b = 100 - a, spots = [[42, 34], [54, 42], [44, 54], [58, 62], [50, 72]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.5"/>`).join('');
      return `${soil(82)}<path d="M${a} 82V28Q50 8 ${b} 28V82Z" fill="#aaa" stroke="#222" stroke-width="2"/>${o.sblot ? '<g fill="#333"><circle cx="42" cy="36" r="6"/><circle cx="56" cy="54" r="8"/></g>' : ''}${o.foot ? '<path d="M33 82V66Q50 58 67 66V82Z" fill="#222"/>' : ''}${o.crack ? '<path d="M44 28L48 38L42 47L47 58M58 40L54 50L60 60L56 72" fill="none" stroke="#111" stroke-width="2.5"/>' : ''}${o.crease ? '<path d="M45 26V80M50 20V80M55 26V80" stroke="#333" stroke-width="1.5"/>' : ''}${o.rot ? `<g fill="#333">${spots}</g>` : ''}`;
    },
    root: o => `${soil(18)}<path d="M50 0V18" stroke="#222" stroke-width="6"/><g fill="none" stroke="#444" stroke-width="${o.rthin ? 1.2 : 3.5}"><path d="M50 18V88M50 24Q30 34 18 72M50 24Q70 34 84 70"/>${o.rthin ? '' : '<path d="M33 40L36 62M67 38L62 64M50 50L42 74M50 56L60 80" stroke-width="2"/>'}</g>${o.rblot ? '<g fill="#111"><ellipse cx="28" cy="46" rx="5" ry="8"/><ellipse cx="50" cy="58" rx="5" ry="9"/><ellipse cx="75" cy="50" rx="5" ry="7"/></g>' : ''}${o.rtip ? '<g stroke="#111" stroke-width="6"><path d="M50 74V88M23 58L17 74M80 56L85 72"/></g>' : ''}`,
  };
  const pic = (kind, id) => `<div class="im"><svg viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${DRAW[kind](id ? { [id]: 1 } : {})}</svg></div>`;

  // ---- the wall: all parts side by side on one track, which follows the finger
  const root = $('guide'), W = 390; let at = 0, moved = false, from = null;
  root.innerHTML = `<button class="ic" id="gu-b" style="left:8px" aria-label="Back to all signs" hidden>${icon('arrow-left')}</button><h2 id="gu-h" tabindex="-1"></h2><button class="ic" id="gu-x" style="right:8px" aria-label="Close the guide">${icon('x')}</button>
    <div id="gu-w"><div id="gu-t" role="group" aria-label="Where do you see it?">${PARTS.map(p => `<button>${p[0]}</button>`).join('')}</div><div id="gu-v"><div id="gu-k">${PARTS.map(([name, signs]) => `<div class="gu-p" role="group" aria-label="${name}">${signs.map(s => `<button data-s="${s[0]}">${pic(s[1], s[0])}${s[2]}</button>`).join('')}</div>`).join('')}</div></div></div><div id="gu-s" hidden></div>`;
  const track = $('gu-k'), tabs = many($('gu-t'), 'button'), panes = many(track, '.gu-p');
  const shift = (x, ms) => { track.style.transition = ms && !matchMedia('(prefers-reduced-motion:reduce)').matches ? `transform ${ms}ms cubic-bezier(.2,.7,.2,1)` : 'none'; track.style.transform = `translateX(${x}px)`; };
  function to(i, ms = 280) { at = i; shift(-W * i, ms); tabs.forEach((b, j) => b.setAttribute('aria-pressed', j === i)); panes.forEach((p, j) => { p.inert = j !== i; }); }
  tabs.forEach((b, i) => { b.onclick = () => to(i); });

  let sw = null; const view = $('gu-v');
  view.addEventListener('pointerdown', e => { if (!e.isPrimary) return; moved = false; sw = { id: e.pointerId, x: e.clientX, l: e.clientX, t: performance.now(), v: 0, on: false }; });
  view.addEventListener('pointermove', e => {
    if (!sw || e.pointerId !== sw.id) return; let dx = (e.clientX - sw.x) / scale; const t = performance.now();
    if (!sw.on) { if (Math.abs(dx) < 8) return; sw.on = moved = true; sw.x += Math.sign(dx) * 8 * scale; dx -= Math.sign(dx) * 8; view.setPointerCapture(e.pointerId); }
    if (t > sw.t) sw.v = (e.clientX - sw.l) / scale / (t - sw.t); sw.l = e.clientX; sw.t = t;
    const end = dx > 0 ? at === 0 : at === PARTS.length - 1; shift(-W * at + (end ? dx * .25 : Math.max(-W, Math.min(W, dx))));
  });
  const drop = e => {
    if (!sw || e.pointerId !== sw.id) return; const q = sw, dx = (e.clientX - q.x) / scale, v = performance.now() - q.t < 80 ? q.v : 0; sw = null; if (!q.on) return;
    const go = e.type === 'pointerup' && (Math.abs(dx) > 110 || Math.abs(v) > .35 && v * dx > 0); to(Math.max(0, Math.min(PARTS.length - 1, at + (go ? dx < 0 ? 1 : -1 : 0)))); setTimeout(() => { moved = false; }, 50);
  };
  view.addEventListener('pointerup', drop); view.addEventListener('pointercancel', drop);
  many(track, '[data-s]').forEach(b => { b.onclick = () => { if (!moved) { from = b; sign(PARTS[at][1].find(s => s[0] === b.dataset.s)); } }; });

  // ---- the page of one sign; no swiping here (user, 2026-12-27)
  function head(t, page) { $('gu-h').textContent = t; $('gu-b').hidden = $('gu-s').hidden = !page; $('gu-w').hidden = page; }
  function sign([id, kind, name, causes]) {
    head(name, true); $('gu-s').innerHTML = `<div class="two"><div>${pic(kind)}<span>Healthy</span></div><div class="ill">${pic(kind, id)}${name}</div></div><h3>It could be</h3><ul>${causes.split(' ').map(k => `<li>${CAUSE[k]}</li>`).join('')}</ul>`;
    $('gu-h').focus({ preventScroll: true });
  }
  function wall() { head('What do you see?', false); if (from) from.focus({ preventScroll: true }); from = null; }
  // It always opens on the leaves: every visit starts with the question.
  function open() { from = null; sw = null; moved = false; wall(); to(0, 0); root.hidden = false; behind(true); $('gu-h').focus({ preventScroll: true }); }
  function close() { root.hidden = true; behind(false); $('b-guide').focus({ preventScroll: true }); }
  const behind = off => { for (const e of [$('lab'), $('tabs'), $('b-user'), $('b-seeds'), $('b-guide')]) e.inert = off; };
  $('gu-b').onclick = wall; $('gu-x').onclick = close;
  root.addEventListener('keydown', e => { if (e.key === 'Escape') $('gu-s').hidden ? close() : wall(); });
  return { open };
})();
