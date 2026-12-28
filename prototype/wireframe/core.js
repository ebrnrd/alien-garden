// The page's own part: the star systems, the plants, the clock, and everything the player has. What all players share is in world.js.
// All names are placeholders.
const $ = id => document.getElementById(id);
const one = (r, s) => r.querySelector(s), many = (r, s) => [...r.querySelectorAll(s)];
const F = x => x.toFixed(1), cl = x => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t;
const two = v => String(v).padStart(2, '0');
// The laboratory and the bars are laid out for the real size of the screen (geo). The other screens are still drawn for 390 x 748 and scaled as a whole (scale), below the same bars.
//   geo: W, H the screen;  head: height above the case;  G the glass of a case;  w, h the picture of the plant in it, always 160 x 216 in shape;  tight: a short screen, where the small cases move up into the top bar
const BASE = 135, NAV = 61, SHAPE = 'cosmic-garden-wireframe-shape', SHAPES = [[360, 640], [360, 800], [390, 844]];
let scale = 1, geo = {};
function measure(W, H) {
  const at = head => { const G = H - head - BASE - NAV, w = W - 2 * Math.ceil(Math.max(0, W - G * 160 / 216) / 2); return { W, H, head, G, w, h: w * 216 / 160 }; }, a = at(108);
  return a.w < W * .85 ? { ...at(58), tight: true } : { ...a, tight: false };
}
function fit() {
  const small = Math.min(screen.width, innerWidth) < 600, a = document.activeElement, ph = $('ph');
  if (small && a && a.tagName === 'INPUT' && a.type === 'text') return; // the keyboard is open
  let [W, H] = small ? [innerWidth, Math.max(480, innerHeight)] : SHAPES[localStorage.getItem(SHAPE) ?? 1] || SHAPES[1];
  geo = measure(W, H); scale = Math.min(W / 390, (H - NAV) / 686); document.documentElement.classList.toggle('phone', small);
  ph.style.width = W + 'px'; ph.style.height = H + 'px'; ph.style.setProperty('--head', geo.head + 'px'); ph.classList.toggle('tight', geo.tight);
  ph.style.setProperty('--fit', scale === 1 && W === 390 ? 'none' : `translateX(${(W - 390 * scale) / 2}px) scale(${scale})`);
}
fit(); addEventListener('resize', fit);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOUR = 36e5, DAY = 24 * HOUR, STAY = 14 * DAY;
const icon = (n, size) => `<i class="ti ti-${n}"${size ? ` style="font-size:${size}px"` : ''} aria-hidden="true"></i>`;
const esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const rnd = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- star systems and planets ----------
// t: how cold and how warm it gets, l: its labels. How far it is from its star follows from its light (kinds.js)
const TYPES = [
  { hard: 2, t: [24, 40], l: ['Constant rain'] },
  { hard: 4, t: [0, 30], l: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { hard: 1, t: [4, 26], l: ['Low gravity', 'Extreme winds'], ring: 1 },
  { hard: 5, t: [-6, 12], l: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] }];
const FIRST = 3; // the star the wireframe starts at; 1 and 2 are in the past
const SYS = {};
function sysOf(n) {
  const lum = [.6, 1.1, .3, 2.4][n % 4], types = [0, 1, 2].map(p => (p + n - FIRST + 8) % 4).sort((a, b) => Kinds.LIGHT[b] - Kinds.LIGHT[a]); // the brightest planet is the nearest
  return SYS[n] ||= {
    n, name: 'Star ' + n, kind: ['Orange dwarf', 'Yellow star', 'Red dwarf', 'White star'][n % 4], lum: lum.toFixed(2) + ' L☉',
    dist: (3 + (n * 1.7) % 6).toFixed(1) + ' light years',
    spots: n % 2 ? [[212, 50], [384, 88], [578, 66]] : [[226, 66], [398, 46], [574, 82]],
    planets: types.map((art, p) => ({ p, name: 'Planet ' + 'ABC'[p], art, d: Math.sqrt(50 * lum / Kinds.LIGHT[art]).toFixed(2) + ' AU', ...TYPES[art], get all() { return World.count(n, p); } })) // the Sun at 1 AU is 50 on the light setting
  };
}
const degrees = q => `${q.t[0]} to ${q.t[1]} °C`;

// ---------- species ----------
const SPEC = {};
function spec(key) {
  if (SPEC[key]) return SPEC[key];
  const [n, p, i] = key.split('-').map(Number), q = sysOf(n).planets[p];
  return SPEC[key] = {
    key, n, p, i, planet: q, code: `${p + 1}-${two(i + 1)}`,
    days: World.days(key), // how many days it grows
  };
}

// ---------- everything the player has ----------
const SAVE = 'cosmic-garden-wireframe-6';
let S;
const now = () => Date.now() + S.off;
const save = () => { Grow.keep(); try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { } };
const FEEL = ['Bone dry', 'Dry', 'Damp', 'Moist', 'Soaked'], feel = w => FEEL[Math.min(4, Math.floor(w / 20))];
const SOIL = ['Gritty', 'Lean', 'Loam', 'Rich', 'Peat'];
const grade = days => { const m = days.reduce((a, d) => a + d.c, 0) / days.length; return m > .94 ? 'S' : m > .82 ? 'A' : m > .66 ? 'B' : m > .48 ? 'C' : 'D'; };

// Example history, invented: how well each day went, and the temperature of each day
const usual = key => { const r = rnd(h32(key)), [a, b] = spec(key).planet.t; return { t: Math.max(1, Math.round((a + b) / 2)), l: 35 + Math.round(r() * 45), h: 30 + Math.round(r() * 45), s: 1 + Math.floor(r() * 3) }; };
function past(key, c, t, more = {}) {
  const w = usual(key); let p = { t: t[0], l: w.l, h: w.h, s: w.s };
  const days = c.map((v, i) => {
    const e = {}, b = p, x = { ...p, t: t[i] ?? p.t }; if (i === 2 && v < .8) x.h = Math.max(0, p.h - 15);
    if (x.t !== b.t) e.t = i % 2 ? [['08:20', `${b.t}° → ${b.t + 3}°`], ['13:05', `${b.t + 3}° → ${x.t}°`]] : [['09:05', `${b.t}° → ${x.t}°`]];
    if (x.h !== b.h) e.h = [['09:06', `${b.h} % → ${x.h} %`]];
    const m = v < .3 ? 'Dry' : i % 3 === 2 ? 'Damp' : 'Moist'; if (m === 'Moist') e.w = [['09:10', 'Watered']];
    p = x; return { b, ...x, w: m, c: v, e };
  });
  return { key, days, r: more.end ? '' : grade(days), ...more };
}
const hard = (n, p) => sysOf(n).planets[p].hard;
const openWorld = () => { S.log = World.open({ ...S.world, hard, words: Words }, S.log); }; // sync() then brings it to this moment
// What you do reaches the others through here. It is remembered in S.log.
const tell = (...a) => { const ok = World.act(now(), ...a); save(); return ok; };
function fresh(size = 50) {
  Grow.clear(); const t = Date.now(), leave = t + 6 * DAY + 4 * HOUR + 32 * 6e4 + 18e3;
  S = { off: 0, sys: FIRST, leave, world: { seed: Math.floor(Math.random() * 1e6), size, t0: leave - STAY - (FIRST - 1) * (STAY + HOUR) }, log: [], seen: FIRST + 'm', found: [], seeds: [], cases: [], grown: [], at: 0, next: 1, remind: false };
  openWorld(); World.to(t);
  // The example history picks among what the others have found. In a small world there is less of it.
  const all = n => [0, 1, 2].flatMap(p => knownOf(n, p)), some = (l, n) => l.filter((_, i) => i % Math.max(1, Math.floor(l.length / n)) === 0).slice(0, n);
  const T = (key, d) => usual(key).t + d, [a, b, c, d, e] = some(all(FIRST), 5), g = some(all(2), 9), h = some(all(1), 6), y = (key, c, t, more) => key ? [past(key, c, t.map(d => T(key, d)), more)] : [];
  S.grown = [
    ...y(a, [1, 1, .9, .85, 1, 1], [0, 0, 0, 4, 1]), ...y(b, [.8, 1, .6, .9, .8], [0, 0, 6]), ...y(a, [1, .9, .6, .35, .7, .9], [-2, -2, -2, 9, 2]), ...y(c, [.9, .8, 1, .7], [0, 0, 0, -5]),
    ...y(a, [.9, .5, .2, .35, .4, .6], [-8, -8, 12, 12, 8]), ...y(c, [.7, .3, .1, .05], [14], { end: 'dead' }), ...y(d, [1, .95, 1, 1, .95], [0]),
    ...g.flatMap((x, i) => y(x, [.9, 1, .6 + i * .04, .8, .5 + i * .05], [0, i - 4])), ...y(g[0], [.6, .4, .5, .3, .5], [11]),
    ...h.flatMap((x, i) => y(x, [.7, .5 + i * .07, .8, .6], [5, 0]))];
  // Two plants that were looked after well until now. Their life so far is lived through as soon as the plants are ready (demo: until then the player never forgot the water)
  const grow = (key, un, days) => { const c = { ...empty(), s: 'grow', key, un, born: t - days * DAY, last: t - days * DAY, hours: 0, demo: t, seed: S.next++ }; c.days = [newDay(c)]; return c; };
  const left = [0, 1, 2].flatMap(p => goneOf(FIRST, p)), use = f => { const i = left.findIndex(f); return i < 0 ? null : left.splice(i, 1)[0]; };
  const ripe = use(x => spec(x).days < 8), slow = use(x => spec(x).days > 5) || use(() => true), other = use(() => true), z = ripe && spec(ripe).days;
  S.cases = [slow ? grow(slow, 1, 2.6) : empty(), ripe ? grow(ripe, 1, z + .5) : empty(), empty()];
  S.seeds = [[other, 1], [e, 0]].filter(x => x[0]).map(([key, un], i) => ({ id: i + 1, key, un })); S.next = 10; for (const x of [slow, ripe, other, e]) if (x) tell('take', x);
  S.grown.forEach(y => { y.seed = S.next++; });
}
const empty = () => ({ s: 'empty', t: 20, l: 50, h: 50, so: 2, wet: 0 });

// ---------- the ship's clock: which system, travelling or not ----------
const travelling = () => now() >= S.leave;
const here = n => n === S.sys && !travelling();
const byCode = (a, b) => spec(a).i - spec(b).i;
const isKnown = key => World.since(key) > 0;
const knownOf = (n, p) => World.known(n, p).sort(byCode), goneOf = (n, p) => World.undiscovered(n, p);
const total = n => sysOf(n).planets.reduce((a, q) => [a[0] + knownOf(n, q.p).length, a[1] + q.all], [0, 0]);
const nameOf = key => World.name(key) || 'Unnamed';
const tag = key => Names.open(key) ? ' <i class="ti ti-pencil vi" role="img" aria-label="Name not final yet"></i>' : ''; // beside a name that is still being voted on
// All fully grown plants of a kind: finished ones first, then those still waiting in a case
const yours = key => [...S.grown.filter(y => y.key === key && !y.end), ...S.cases.filter(c => c.s === 'done' && c.key === key).map(c => ({ ...tryOf(c), at: S.cases.indexOf(c) }))];
const mine = key => yours(key).length > 0;

// ---------- seeds in hand: three at most, each planted once ----------
const held = () => [...S.seeds, ...S.cases].map(x => x.key);
function takeSeed(n, p, key) {
  if (S.seeds.length > 2) return null; const un = !key;
  if (un ? !(key = here(n) && World.unknown(n, p, held())) : !World.canTake(key)) return null;
  const k = { id: S.next++, key, un: +un }; S.seeds.push(k); tell('take', key); return k;
}
const throwAway = p => { S.seeds = S.seeds.filter(x => x !== p); tell('drop', p.key); };
const anyUnknown = (n, p) => { const h = held(); return goneOf(n, p).some(k => !h.includes(k)); };
const secret = x => x.un && !isKnown(x.key); // taken as unknown, and nobody has discovered it since

// ---------- growing: the rules are in grow.js ----------
const vals = c => ({ t: c.t, l: c.l, h: c.h, s: c.so });
const newDay = c => ({ b: vals(c), ...vals(c), w: feel(c.wet), c: 1, e: {} }); // c: how well this day went, 0..1
const age = c => (c.hours || 0) / 24;
const care = days => days.reduce((a, d) => a + d.c, 0) / days.length;
// A fully grown plant enters the catalogue by itself. It is your discovery if you planted it in time.
function finished(c, t) { Object.assign(c, { end: Grow.end(c) }); if (World.act(t, 'grew', c.key, c.born, c.end.q)) { S.found.push(c.key); c.first = 1; } }
function sync() {
  let changed = false; const ripe = [], growing = S.cases.filter(c => c.s === 'grow');
  // Right after opening the page the plants are not ready yet. Until then everything waits at the moment you left, so what happens in between happens in the right order
  Real.load(); const t = Math.min(now(), ...growing.filter(c => !Real.ready(c)).map(c => c.last));
  for (const c of growing) if (Real.ready(c) && t - c.last > 1500) { const n = c.days.length, end = Grow.pass(c, t); if (end) { c.s = end; if (end === 'done') ripe.push([c.last, c]); } if (end || c.days.length !== n) changed = true; }
  // The others learn of each plant at the moment it was fully grown, also when that was while the page was closed
  ripe.sort((a, b) => a[0] - b[0]).forEach(([end, c]) => finished(c, end)); World.to(t);
  while (t >= S.leave + HOUR) { S.sys++; S.leave += HOUR + STAY; changed = true; }
  if (changed) save(); return changed;
}
// Changes to one setting within five minutes count as one edit.
function note(c, k, text, from) {
  const d = c.days?.at(-1); if (!d || c.s !== 'grow') return;
  const t = new Date(now()), at = `${two(t.getHours())}:${two(t.getMinutes())}`, l = d.e[k] ||= [], z = l.at(-1);
  if (z && z[2] && now() - z[2] < 3e5) { z[1] = k === 'w' ? text : z[3] + ' → ' + text; z[2] = now(); if (k !== 'w' && z[3] === text) l.pop(); if (!l.length) delete d.e[k]; }
  else l.push([at, k === 'w' ? text : from + ' → ' + text, now(), from]);
}
