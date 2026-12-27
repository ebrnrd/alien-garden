// The shared part: the star systems, the plants, the clock, and everything the player has.
// All names are placeholders. The plants are simple stand-ins for the real generator.
const $ = id => document.getElementById(id);
const one = (r, s) => r.querySelector(s), many = (r, s) => [...r.querySelectorAll(s)];
const F = x => x.toFixed(1), cl = x => Math.max(0, Math.min(1, x)), mix = (a, b, t) => a + (b - a) * t;
const two = v => String(v).padStart(2, '0');
// How much the sketch is scaled: on a small screen it shrinks or grows until all of it (390 x 748) fits.
let scale = 1;
function fit() {
  const small = Math.min(screen.width, innerWidth) < 600, a = document.activeElement;
  if (small && a && a.tagName === 'INPUT' && a.type === 'text') return; // the keyboard is open
  scale = small && innerHeight > 100 ? Math.min(innerWidth / 390, innerHeight / 748) : 1;
  document.documentElement.classList.toggle('phone', small);
  $('ph').style.transform = scale === 1 ? '' : `scale(${scale})`; $('ph').style.left = small ? (innerWidth - 390 * scale) / 2 + 'px' : '';
}
fit(); addEventListener('resize', fit);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HOUR = 36e5, DAY = 24 * HOUR, STAY = 14 * DAY;
const icon = (n, size) => `<i class="ti ti-${n}"${size ? ` style="font-size:${size}px"` : ''} aria-hidden="true"></i>`;
const esc = s => s.replace(/[&<>"]/g, c => '&#' + c.charCodeAt(0) + ';');
const rnd = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- star systems and planets ----------
const TYPES = [
  { hard: 2, t: [14, 36], d: '0.80 AU', l: ['Constant rain'] },
  { hard: 4, t: [-4, 18], d: '1.40 AU', l: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { hard: 1, t: [2, 20], d: '2.10 AU', l: ['Low gravity', 'Extreme winds'], ring: 1 },
  { hard: 5, t: [-20, 4], d: '3.20 AU', l: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] }];
const FIRST = 3; // the star the wireframe starts at; 1 and 2 are in the past
const SYS = {};
function sysOf(n) {
  return SYS[n] ||= {
    n, name: 'Star ' + n, kind: ['Orange dwarf', 'Yellow star', 'Red dwarf', 'White star'][n % 4], lum: ['0.60', '1.10', '0.30', '2.40'][n % 4] + ' L☉',
    dist: (3 + (n * 1.7) % 6).toFixed(1) + ' light years',
    spots: n % 2 ? [[212, 50], [384, 88], [578, 66]] : [[226, 66], [398, 46], [574, 82]],
    planets: [0, 1, 2].map(p => ({ p, name: 'Planet ' + 'ABC'[p], art: (p + n - FIRST + 8) % 4, ...TYPES[(p + n - FIRST + 8) % 4], all: n === FIRST ? [20, 20, 10][p] : [15, 12, 20, 10][(n + p) % 4] }))
  };
}
const degrees = q => `${q.t[0]} to ${q.t[1]} °C`;

// ---------- species ----------
const W1 = ['Amber', 'Hollow', 'Silent', 'Pale', 'Winter', 'Salt', 'Low', 'Glass', 'Long', 'Bent', 'Soft', 'Night', 'Quiet', 'Slow', 'Thin', 'Far'];
const W2 = ['lantern', 'bell', 'comb', 'coil', 'feather', 'ember', 'thistle', 'whisper', 'crown', 'needle', 'reed', 'spoon', 'ladder', 'veil', 'anchor', 'fork'];
const SPEC = {};
function spec(key) {
  if (SPEC[key]) return SPEC[key];
  const [n, p, i] = key.split('-').map(Number), q = sysOf(n).planets[p], r = rnd(n * 7919 + p * 977 + i * 131 + 5), k = (n * 60 + p * 20 + i) % 256;
  const c = 1 + Math.floor(r() * 4), h = 46 + r() * 26;
  return SPEC[key] = {
    key, n, p, i, planet: q, code: `${p + 1}-${two(i + 1)}`, name: `${W1[k % 16]} ${W2[((k >> 4) + k * 5) % 16]}`,
    s: Array.from({ length: c }, (_, j) => [c < 2 ? 3 : Math.round((j - (c - 1) / 2) * (38 / c) + r() * 5), h * (j % 2 ? .78 : 1), 4 + Math.floor(r() * 4)]),
    w: .18 + r() * .5, a: .35 + r() * .6, f: r() > .4, size: 350 + r() * 190,
    days: 3 + Math.floor(r() * 5), // how many days it grows
    want: { t: Math.max(0, Math.round((q.t[0] + q.t[1]) / 2)), l: 35 + Math.round(r() * 45), h: 30 + Math.round(r() * 45), s: 1 + Math.floor(r() * 3) }
  };
}
// The drawing, in a square of 100 with the ground at 92. g grown 0..1, dr hanging 0..1, b bent, v a variation
function plant(key, { g = 1, dr = 0, b = 0, v = 0 } = {}) {
  const q = spec(key), r = rnd(v * 131 + q.i), m = v ? () => (r() - .5) : () => 0; let o = '';
  q.s.forEach(([dx, H, n], s) => {
    const a = s ? cl((g - .25) / .75) : cl(g); if (a <= 0) return;
    const e = 1 - (1 - a) * (1 - a), hh = H * (1 + m() * .3), x1 = 50 + (dx + m() * 12) * e + dr * 9 * e + b * 9 * H / 60, y1 = 92 - hh * e + dr * 9 * e + Math.abs(b) * 2, cx = 50 + dx * .15, cy = 92 - hh * .55 * e;
    o += `<path d="M50 92Q${F(cx)} ${F(cy)} ${F(x1)} ${F(y1)}" fill="none" stroke="#222" stroke-width="1.3"/>`;
    for (let j = 0; j < n; j++) {
      const u = .2 + .76 * j / n, z = cl((a - u * .7) / .3); if (z <= 0) continue;
      const w1 = 1 - u, x = w1 * w1 * 50 + 2 * u * w1 * cx + u * u * x1, y = w1 * w1 * 92 + 2 * u * w1 * cy + u * u * y1, d = (j + s) % 2 ? 1 : -1, an = q.a - dr * 1.25 - b * d * .35 + m() * .4, L = (17 - u * 6) * z;
      const ex = x + d * L * Math.cos(an), ey = y - L * Math.sin(an), w = L * q.w, nx = Math.sin(an) * w, ny = d * Math.cos(an) * w, mx = (x + ex) / 2, my = (y + ey) / 2;
      o += `<path d="M${F(x)} ${F(y)}Q${F(mx + nx)} ${F(my + ny)} ${F(ex)} ${F(ey)}Q${F(mx - nx)} ${F(my - ny)} ${F(x)} ${F(y)}" fill="${dr > .6 ? '#ccc' : '#aaa'}" stroke="#222" stroke-width=".5"/>`;
    }
    const f = q.f * cl((a - .8) / .2);
    if (f > 0) o += `<circle cx="${F(x1)}" cy="${F(y1)}" r="${F(5.5 * f)}" fill="#fff" stroke="#222" stroke-width="1"/><circle cx="${F(x1)}" cy="${F(y1)}" r="${F(1.9 * f)}" fill="#222"/>`;
  });
  return o;
}
const picture = (key, o) => `<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M0 92H100" stroke="#999" stroke-width=".7"/>${plant(key, o)}</svg>`;
const bare = (key, o) => `<svg viewBox="0 0 100 100" aria-hidden="true">${plant(key, o)}</svg>`;

// ---------- everything the player has ----------
const SAVE = 'cosmic-garden-wireframe-1';
let S;
const now = () => Date.now() + S.off;
const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(S)); } catch { } };
const FEEL = ['Bone dry', 'Dry', 'Damp', 'Moist', 'Soaked'], feel = w => FEEL[Math.min(4, Math.floor(w / 20))];
const SOIL = ['Gritty', 'Lean', 'Loam', 'Rich', 'Peat'];
const grade = days => { const m = days.reduce((a, d) => a + d.c, 0) / days.length; return m > .94 ? 'S' : m > .82 ? 'A' : m > .66 ? 'B' : m > .48 ? 'C' : 'D'; };

// Example history: how well each day went, and the temperature of each day
function past(key, c, t, more = {}) {
  const w = spec(key).want; let p = { t: t[0], l: w.l, h: w.h, s: w.s };
  const days = c.map((v, i) => {
    const e = {}, b = p, x = { ...p, t: t[i] ?? p.t }; if (i === 2 && v < .8) x.h = Math.max(0, p.h - 15);
    if (x.t !== b.t) e.t = i % 2 ? [['08:20', `${b.t}° → ${b.t + 3}°`], ['13:05', `${b.t + 3}° → ${x.t}°`]] : [['09:05', `${b.t}° → ${x.t}°`]];
    if (x.h !== b.h) e.h = [['09:06', `${b.h} % → ${x.h} %`]];
    const m = v < .3 ? 'Dry' : i % 3 === 2 ? 'Damp' : 'Moist'; if (m === 'Moist') e.w = [['09:10', 'Watered']];
    p = x; return { b, ...x, w: m, c: v, e };
  });
  return { key, days, r: more.end ? '' : grade(days), ...more };
}
function fresh() {
  const t = Date.now(), k = (n, p, j) => knownOf(n, p)[j];
  S = { off: 0, sys: FIRST, leave: t + 9 * DAY + 4 * HOUR + 32 * 6e4 + 18e3, seen: FIRST + 'm', found: [], votes: {}, when: {}, packs: [], cases: [], grown: [], at: 0, next: 1, remind: false };
  const T = (key, d) => spec(key).want.t + d;
  const a = k(3, 0, 2), b = k(3, 1, 1), c = k(3, 2, 4), d = k(3, 0, 7), e = k(3, 2, 0), g = [0, 1, 2].map(p => [0, 3, 6].map(j => k(2, p, j))), h = [0, 1, 2].map(p => [1, 4].map(j => k(1, p, j)));
  S.grown = [
    past(a, [1, 1, .9, .85, 1, 1], [T(a, 0), T(a, 0), T(a, 0), T(a, 4), T(a, 1)]), past(b, [.8, 1, .6, .9, .8], [T(b, 0), T(b, 0), T(b, 6)]),
    past(a, [1, .9, .6, .35, .7, .9], [T(a, -2), T(a, -2), T(a, -2), T(a, 9), T(a, 2)]), past(c, [.9, .8, 1, .7], [T(c, 0), T(c, 0), T(c, 0), T(c, -5)]),
    past(a, [.9, .5, .2, .35, .4, .6], [T(a, -8), T(a, -8), T(a, 12), T(a, 12), T(a, 8)]), past(c, [.7, .3, .1, .05], [T(c, 14)], { end: 'dead' }), past(d, [1, .95, 1, 1, .95], [T(d, 0)]),
    ...g.flat().map((x, i) => past(x, [.9, 1, .6 + i * .04, .8, .5 + i * .05], [T(x, 0), T(x, i - 4)])), past(g[0][0], [.6, .4, .5, .3, .5], [T(g[0][0], 11)]),
    ...h.flat().map((x, i) => past(x, [.7, .5 + i * .07, .8, .6], [T(x, 5), T(x, 0)]))];
  const grow = (key, un, age, x) => { const w = spec(key).want, y = past(key, x, [T(key, 0), T(key, 0), T(key, 3)]), l = y.days.at(-1); return { s: 'grow', key, un, t: l.t, l: w.l, h: l.h, so: w.s, wet: 46, born: t - age * DAY, last: t, days: y.days, seed: S.next++ }; };
  const slow = goneOf(3, 1).find(x => spec(x).days > 5) || goneOf(3, 1)[0];
  const ripe = goneOf(3, 0)[1], z = spec(ripe).days;
  S.cases = [grow(slow, 1, 2.6, [1, .95, .9]), { ...grow(ripe, 1, z, Array.from({ length: z }, (_, i) => [.95, 1, .7, .4, .8, 1, 1][i])), s: 'done' }, empty()];
  S.packs = [{ id: 1, key: goneOf(3, 1).filter(x => x !== slow)[2], un: 1, n: 3 }, { id: 2, key: e, un: 0, n: 2 }]; S.next = 10;
  S.grown.forEach(y => { y.seed = S.next++; });
}
const empty = () => ({ s: 'empty', t: 20, l: 50, h: 50, so: 2, wet: 0 });

// ---------- the ship's clock: which system, travelling or not ----------
const travelling = () => now() >= S.leave;
const here = n => n === S.sys && !travelling();
const baseGot = (n, p) => { const a = sysOf(n).planets[p].all; if (n === FIRST) return [14, 6, 10][p]; if (n < FIRST || n < S.sys) return p ? a : a - 1; return Math.floor(a * Math.min(.9, Math.max(0, (now() - (S.leave - STAY)) / DAY / 12))); };
const order = (n, p) => { const a = sysOf(n).planets[p].all, f = i => (i * 7 + 3) % a + i / 100; return Array.from({ length: a }, (_, i) => i).sort((x, y) => f(x) - f(y)).map(i => `${n}-${p}-${i}`); };
const byCode = (a, b) => spec(a).i - spec(b).i;
const isKnown = key => { const q = spec(key); return S.found.includes(key) || order(q.n, q.p).indexOf(key) < baseGot(q.n, q.p); };
const knownOf = (n, p) => order(n, p).filter(isKnown).sort(byCode), goneOf = (n, p) => order(n, p).filter(k => !isKnown(k)).sort(byCode);
const total = n => sysOf(n).planets.reduce((a, q) => [a[0] + knownOf(n, q.p).length, a[1] + q.all], [0, 0]);
const nameOf = key => S.found.includes(key) ? Names.of(key) : spec(key).name;
const tag = key => Names.open(key) ? ' <i class="ti ti-pencil vi" role="img" aria-label="Name not final yet"></i>' : ''; // beside a name that is still being voted on
const mine = key => S.grown.some(y => y.key === key && !y.end);

// ---------- packets ----------
function takeSeeds(n, p, key) {
  if (S.packs.length > 2 || !here(n)) return null;
  const held = [...S.packs, ...S.cases].map(x => x.key), free = goneOf(n, p).filter(k => !held.includes(k)), un = !key;
  if (un) key = free[Math.floor(Math.random() * free.length)]; if (!key) return null;
  const k = { id: S.next++, key, un: +un, n: 3 }; S.packs.push(k); save(); return k;
}
const anyUnknown = (n, p) => { const held = [...S.packs, ...S.cases].map(x => x.key); return goneOf(n, p).some(k => !held.includes(k)); };

// ---------- growing ----------
function score(c) {
  const w = spec(c.key).want, off = (a, b, free) => Math.max(0, Math.abs(a - b) - free);
  return Math.max(.05, Math.min(1, 1 - .045 * off(c.t, w.t, 3) - .009 * off(c.h, w.h, 12) - .009 * off(c.l, w.l, 15) - .06 * Math.abs(c.so - w.s) - (c.wet < 25 ? (25 - c.wet) * .02 : 0) - (c.wet > 90 ? .15 : 0)));
}
const vals = c => ({ t: c.t, l: c.l, h: c.h, s: c.so });
const newDay = c => ({ b: vals(c), ...vals(c), w: feel(c.wet), c: score(c), e: {} });
const age = c => Math.min(spec(c.key).days, Math.max(0, (now() - c.born) / DAY));
function sync() {
  const t = now(); let changed = false;
  for (const c of S.cases) {
    if (c.s !== 'grow') continue;
    const dry = to => { c.wet = Math.max(0, c.wet - 24 * Math.max(0, to - c.last) / DAY); c.last = Math.max(c.last, to); const d = c.days.at(-1); Object.assign(d, vals(c), { w: feel(c.wet), c: score(c) }); };
    for (;;) {
      const end = c.born + c.days.length * DAY; if (t < end) { dry(t); break; }
      dry(end); changed = true;
      if (c.days.length >= 3 && c.days.slice(-2).every(d => d.c < .12)) { c.s = 'dead'; break; }
      if (c.days.length >= spec(c.key).days) { c.s = 'done'; break; }
      c.days.push(newDay(c));
    }
  }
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
