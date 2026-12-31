// The species of the wireframe: which real plant belongs to a key like "3-0-14". Nothing in ../shared or ../planets is changed.
//   species(key, art): the plant itself;  sibling(key, art, v): the same species in another shape, one per player and try (0: the species itself)
//   LIGHT: how bright each kind of planet is, on the scale of the light setting;  HARD: how hard its plants are to grow, 1 to 5;  wants(key, art, p, range): what the species wants, on every setting
const Kinds = (() => {
  const { rain, fog, wind } = Recipes.PLANETS, ODD = 6, TRY = 10; // every sixth plant follows no recipe
  // By kind of planet (art in core.js). The fourth has no recipes of its own yet: the wind plants, in its own climate
  const PLANETS = [rain, fog, wind, { ...wind, climate: { temp: 'frigid', water: 'dry', hum: 'saturated', light: 'deep shade', niche: 'open' } }], LIGHT = [38, 33, 62, 12], HARD = [2, 4, 1, 5];
  const made = new Map(), MOST = 24, keep = (id, f) => { const x = made.get(id) || f(); made.delete(id); made.set(id, x); if (made.size > MOST) made.delete(made.keys().next().value); return x; }, part = s => (h32('wireframe:' + s) % 100003) / 100003;
  // Where a page has room beside the case (the game), a plant that met a wall is grown once more without walls: the same plant, but its branches aren't cut short. boxed: how it was
  const met = p => { if (!WALL) return false; const ps = pose(p, 1, false); return p.segs.some((s, i) => ps.g[i] > 0 && !s.stub && (ps.ex[i] < WALL + 4 || ps.ex[i] > CW - WALL - 4)); };
  function freed(p, again) { if (!met(p)) return p; Walls.open = true; try { const q = again(); q.free = true; q.boxed = p; return q; } finally { Walls.open = false; } }
  // In the game art can also be how a plant was made: { seed, climate, rules, hue, hard }, rules from a recipe or null, hue: its planet's main colour, hard: its planet's difficulty. Kept with its star, so it stays the same plant whatever becomes of the recipe
  const made_ = (key, art) => typeof art === 'object' ? key + JSON.stringify(art) : key;
  // How picky it is follows from its planet's difficulty. Its siblings have it from here
  function picky(p, seed, hard) { for (const q of [p, p.boxed]) if (q) q.gen.tol = PlantGen.levelTolerance(seed, q.gen.habitat, hard); return p; }
  function species(key, art) {
    if (typeof art === 'object') return keep(made_(key, art), () => { const P = { weigh: true, climate: art.climate, hue: art.hue }, recipe = art.rules && { rules: art.rules }, p = Recipes.grow(P, recipe, art.seed); return picky(freed(p, () => Recipes.once(P, p.recipe, p.seed)), art.seed, art.hard); });
    return keep(key, () => { const [n, , i] = key.split('-').map(Number), P = PLANETS[art], recipe = i % ODD === ODD - 1 ? null : P.recipes[(i - Math.floor(i / ODD) + n) % P.recipes.length], p = Recipes.grow(P, recipe, 'wireframe-' + key); return picky(freed(p, () => Recipes.once(P, p.recipe, p.seed)), 'wireframe-' + key, HARD[art]); });
  }
  // As in the catalogue mock-up (../catalogue/catalogue.js): body, leaf, colours, flower, fruit, kind of roots and size stay; how it branches and where its leaves, flowers and roots sit is its own.
  // What a recipe asks for can get lost on the way, so a few seeds are tried until it stands like its species.
  const side = p => { let n = 0, x = 0; for (const l of p.plan.leaves) { x += (l.x + Math.cos(l.a) * l.L / 2) * l.L; n += l.L; } return n ? x / n - p.rootsAt[0].x : 0; }, high = p => GROUND - Math.min(...pose(p, 1, false).ey);
  function sibling(key, art, v) {
    const own = species(key, art), p = own.boxed || own; if (!v) return own;
    return keep(made_(key, art) + '.' + v, () => {
      const s = p.roots.spec, a = side(p); let best = null, least = 1e9, chosen = 0;
      const make = n => {
        const seed = `sibling-${key}.${v}.${n}`, q = PlantView.make({ ...p.gen, seed, P: { ...p.P } }, seed, { like: Floats.before(p) }); q.recipe = p.recipe; if (p.glow) q.glow = p.glow; if (p.coat) q.coat = p.coat; if (p.dyed || p.looked) q.look = p.look; if (p.twist) q.beat = Rhythm.roll(q, { twist: p.twist });
        const real = RootGen.grow; let first = true; RootGen.grow = (spec, env) => { if (first) { for (const x of ['depth', 'width', 'dense']) spec[x] = s[x] * (.85 + .3 * part(seed + x)); first = false; } return real(spec, env); };
        try { q.roots = RootPlan.roll(q, { form: p.roots.form, hanging: p.roots.hang ? 'yes' : 'none' }); } finally { RootGen.grow = real; } if (p.dyed) q.roots.c = p.roots.c;
        const o = { size: p.plan.one ? p.plan.asked : p.plan.size, one: p.plan.one, ...(p.plan.habit ? { habit: p.plan.habit } : {}) }, free = LeafPlan.plan(q, q.gen, q.lg, o); q.plan = LeafPlan.plan(q, q.gen, q.lg, { ...o, full: p.plan.full / free.full * (.8 + .4 * part(seed + 'full')), scale: p.plan.len / free.len * (.9 + .2 * part(seed + 'len')) });
        const f = q.flower = p.flower; q.fplan = FlowerPlan.roll(q, { hold: f.view === 'side' ? f.hold : 'front', flowers: p.fplan.none ? 'none' : 'yes', ...(p.fplan.none ? {} : { spot: p.fplan.groups[0]?.sp, budget: p.fplan.budget, ...p.fplan.made }) }); q.uplan = FruitPlan.roll(q, q.fplan, p.uplan.f || FruitPlan.fruit(p, 0), { fruit: p.uplan.none ? 'none' : 'yes', size: p.uplan.size, ripen: p.uplan.ripen, ...p.uplan.made });
        if (p.shut) Shut.put(q, p.shut); if (p.turned) Turned.put(q, p.turned); if (p.floats) Floats.put(q, p.floats); return q;
      };
      for (let n = 0; n < TRY && least > 0; n++) {
        const q = make(n), b = side(q), tall = high(q) / Math.max(1, high(p)), off = (Math.abs(a) > 8 && (b * a < 0 || Math.abs(b) < 5) ? 2 : 0) + ((p.rootsAt.length > 1) !== (q.rootsAt.length > 1) ? 3 : 0) + (tall < .65 || tall > 1.5 ? 1 : 0) + (q.plan.leaves.length < p.plan.leaves.length * .5 ? 1 : 0);
        if (off < least) { least = off; best = q; chosen = n; }
      }
      best = freed(best, () => make(chosen)); best.kin = own; return best;
    });
  }
  // The slow test starts from the plant and invents a planet around it (Case.origin). Here the planet comes first, so the same rule runs the other way, with the same spread:
  // temperature in the middle 70 % of the planet's range, light up to one level beside the planet's own. Humidity, water and soil as in Case
  function wants(key, art, p, [lo, hi]) {
    const w = Case.wants(p.gen, key), r = k => 2 * part(key + ':want:' + k) - 1, in_ = (x, a, b) => Math.round(Math.max(a, Math.min(b, x)));
    return { ...w, temp: in_((lo + hi) / 2 + .7 * (hi - lo) / 2 * r('temp'), 1, 39), light: in_((typeof art === 'object' ? art.light : LIGHT[art]) + Case.KNOBS.light.band * r('light'), 5, 95) };
  }
  // One plant drawn on one canvas, with its life so far. q: { t, f, care, life, signs }. Siblings show the same signs for the same problem, as they share what they want
  function draw(canvas, p, q, px, rows = CH) {
    const v = PlantView.create(canvas, p, p.plan, { rows, px, t: q.t, care: q.care, life: q.life }); v.fruit = q.f; FlowerPlan.attach(v, p.fplan, p.flower, { fruit: p.uplan });
    v.p.seed = (p.kin || p).seed; Signs.attach(v); delete v.p.seed; Signs.follow(v, q.signs, true); return v;
  }
  return { species, sibling, wants, draw, freed, LIGHT, HARD };
})();
