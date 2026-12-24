// World: what the mock-up is filled with. Planets, plants and players as in ../catalogue (the same made-up numbers, so the same plants).
//   SYSTEM, of(key);  species(k, i): plant i of planet k, ready for a case (Case needs wants and days);  sibling(k, i, j): the same species, grown by someone else
//   called(k, i), proposals(k, i), vote(): names;  view(canvas, p, opts): a plant on a canvas, not yet painted;  shelf(items, px, rows): plants side by side on one ground
//   kase(k, i, how): a case with a plant that has already lived for a while
'use strict';
const World = (() => {
  const SYSTEM = { name: 'Solar system 9', day: 'Day 4 of 7', star: 0.8, planets: [
    { key: 'wind', name: 'Planet 1', labels: ['Low gravity', 'Extreme winds'], temp: [4, 26], far: 0.8, hard: 3, plants: 12, found: 3, size: 0.62 },
    { key: 'rain', name: 'Planet 2', labels: ['Constant rain'], temp: [29, 41], far: 0.98, hard: 4, plants: 12, found: 7, size: 1 },
    { key: 'fog', name: 'Planet 3', labels: ['Perennial fog'], temp: [3, 27], far: 1.1, hard: 2, plants: 12, found: 10, size: 0.8 },
  ] };
  const PLAYERS = 'mossmaggie, Tuber Dan, oona_k, petrichor, Lichenlad, slowbloom, juniper.exe, Ferris Root, nightsoil, Bea Sprout, quietgreen, wobblestem, Ilse V, pollenpaul, dampcorner, Marrow, ninefronds, Teodora, sporadic, kelpie_88, Old Compost, lumenlea, snailmail, Bramble, tinyspade, Yusuf R, overwatered, Hazel Null, orbitweed, mulchmaster'.split(', ');
  const of = k => SYSTEM.planets.find(p => p.key === k), rnd = s => (h32('catalogue:' + s) % 100003) / 100003, ODD = 6, made = new Map(), once = (id, f) => { if (!made.has(id)) made.set(id, f()); return made.get(id); };
  const species = (k, i) => once(k + i, () => { const P = Recipes.PLANETS[k], list = P.recipes.map((r, n) => [rnd(k + 'order' + n), r]).sort((a, b) => a[0] - b[0]).map(x => x[1]), seed = 'catalogue-' + k + i, p = Recipes.grow(P, i % ODD === ODD - 1 ? null : list[(i - Math.floor(i / ODD)) % list.length], seed); p.wants = Case.wants(p.gen, seed); p.days = Life.times(p.gen, seed); return p; });
  function sibling(k, i, j) {      // see ../catalogue/catalogue.js; fewer tries here
    if (!j) return species(k, i); return once(k + i + '.' + j, () => { const p = species(k, i), seed = 'sibling-' + k + i + '.' + j + '.0', q = PlantView.make({ ...p.gen, seed, P: { ...p.P } }, seed, { like: p }); q.roots = RootPlan.roll(q, { form: p.roots.form, hanging: p.roots.hang ? 'yes' : 'none' });
      const opts = { size: p.plan.size, ...(p.plan.habit ? { habit: p.plan.habit } : {}) }, free = LeafPlan.plan(q, q.gen, q.lg, opts); q.plan = LeafPlan.plan(q, q.gen, q.lg, { ...opts, full: p.plan.full / free.full * (0.8 + 0.4 * rnd(seed + 'full')), scale: p.plan.len / free.len * (0.9 + 0.2 * rnd(seed + 'len')) });
      const f = q.flower = p.flower; q.fplan = FlowerPlan.roll(q, { hold: f.view === 'side' ? f.hold : 'front', flowers: p.fplan.none ? 'none' : 'yes', ...(p.fplan.none ? {} : { spot: p.fplan.groups[0]?.sp, budget: p.fplan.budget }) }); q.uplan = FruitPlan.roll(q, q.fplan, p.uplan.f || FruitPlan.fruit(p, 0), { fruit: p.uplan.none ? 'none' : 'yes', size: p.uplan.size, ripen: p.uplan.ripen }); return q; });
  }
  const code = (k, i) => of(k).name.replace('Planet ', '') + '-' + String(i + 1).padStart(2, '0'), known = (k, i) => i < of(k).found;
  const versions = (k, i) => { const n = 3 + Math.floor(rnd(k + i + 'n') * 4), who = new Set(); for (let j = 0; who.size < n; j++) who.add(PLAYERS[Math.floor(rnd(k + i + 'who' + j) * PLAYERS.length)]); return [...who]; };
  const finders = (k, i) => { const v = versions(k, i); return v.slice(-1 - Math.floor(rnd(k + i + 'first') * Math.min(3, v.length))); };

  // ---- names: two words from ../catalogue/words.js
  const FIRST = Object.values(Words.FIRST).flat(), SECOND = Object.values(Words.SECOND).flat(), mine = {}, draw = s => FIRST[Math.floor(rnd(s + 'a0') * FIRST.length)] + ' ' + SECOND[Math.floor(rnd(s + 'b0') * SECOND.length)];
  const proposals = (k, i) => finders(k, i).length < 2 ? [{ name: draw(k + '/' + (i + 1) + 0), votes: 1 }] : [{ name: draw(k + '/' + (i + 1) + 0), votes: 2 }, { name: draw(k + '/' + (i + 1) + 1), votes: 1 }];
  const tally = (k, i) => proposals(k, i).map((x, n) => ({ ...x, mine: mine[k + i] === n, votes: x.votes + (mine[k + i] === n ? 1 : 0) })), vote = (k, i, n) => { mine[k + i] = mine[k + i] === n ? undefined : n; };
  const called = (k, i) => known(k, i) ? tally(k, i).reduce((a, b) => b.votes > a.votes ? b : a).name : 'Unknown plant';

  // ---- a plant on a canvas. o: { px, rows, q: a plant of Case, or t, f; signs }
  function view(canvas, p, o = {}) {
    const { q } = o, v = PlantView.create(canvas, p, p.plan, { px: o.px || 1, rows: o.rows || CH, t: q ? q.t : o.t ?? 1, ...(q ? { care: q.care, life: q.life } : {}) }); if (q) v.fruit = q.f; else if (o.f != null) v.fruit = o.f; FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan }); if (q && o.signs) { Signs.attach(v); Signs.follow(v, q.signs || {}, true); if (o.still) v.signs.S.still = true; } return v;
  }
  const paint = v => { v.ps = pose(v.p, v.t, false); v.hang = PlantView.hangs(v); PlantView.paint(v); return v; };
  // plants side by side on one ground: every plant keeps the soil at its own foot, and between them the surface goes on without a seam
  function shelf(list, px, rows = CH) {      // list: PlantViews of the same px and rows, from left to right; null: only soil. Returns the soils
    const n = list.length, W = Math.round(CW * px), H = Math.round(rows * px), rise = new Float32Array(CW * n + 1), wide = [], free = i => Ground.wild(i, 4711);
    list.forEach((v, a) => { if (!v) { for (let i = 0; i <= CW; i++) rise[a * CW + i] = free(a * CW + i); return; } const s = Ground.shape(v.base); for (let i = 0; i <= CW; i++) { const edge = Math.min(1, Math.min(i, CW - i) / 24), k = edge * edge * (3 - 2 * edge); rise[a * CW + i] = free(a * CW + i) * (1 - k) + s.rise[i] * k; } for (const [l, r] of s.wide) wide.push([l + a * CW, r + a * CW]); });
    const grounds = [], G = Ground.make(W * n, H, px, { ground: GROUND, surface: { rise, seed: 4711, wide } });
    list.forEach((v, a) => { const cut = b => { const o = new b.constructor(W * H); for (let y = 0; y < H; y++) o.set(b.subarray(y * W * n + a * W, y * W * n + (a + 1) * W), y * W); return o; }, own = { W, H, top: G.top.slice(a * W, (a + 1) * W), first: G.first, back: cut(G.back), veil: cut(G.veil), cols: G.cols.filter(x => x >= a * W && x < (a + 1) * W).map(x => x - a * W), line: G.line }; grounds.push(own); if (!v) return; v.ground = own; v.groundOf = v.p.roots; v.groundKey = (v.dim ?? Ground.dim) + ':null'; v.wet = null; }); return grounds;
  }

  // ---- cases that have been lived in. log: how far it was at the end of every day
  let next = 1; const empty = () => ({ c: Case.make(true), p: null, k: null, i: null, log: [] });
  function sow(U, k, i) { U.k = k; U.i = i; U.p = species(k, i); U.log = []; Case.sow(U.c, k + i, next++); }
  const mark = U => { const q = U.c.plant; U.log.push({ t: q.t, f: q.f }); };
  function kase(k, i, how) {
    const U = empty(), { c } = U; U.k = k; U.i = i; U.p = species(k, i); for (const x of ['temp', 'light', 'hum', 'soil']) c.set[x] = U.p.wants[x] + (how.off?.[x] || 0); sow(U, k, i); const v = view(document.createElement('canvas'), U.p, { q: c.plant });
    for (let d = 0; d < 60 && !(c.plant.t >= how.t && (how.t < 1 || Case.grown(c.plant, U.p, v))); d++) { c.air.water = U.p.wants.water; Case.live(c, U.p, v, 24, () => mark(U)); v.t = c.plant.t; } if (how.water != null) { c.air.water = how.water; Case.live(c, U.p, v, 9, () => mark(U)); } return U;
  }
  return { SYSTEM, of, species, sibling, code, known, versions, finders, tally, vote, called, view, paint, shelf, empty, sow, mark, kase };
})();
