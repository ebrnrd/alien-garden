// Systems: gives five solar systems a character of their own, only by choosing among plants the generator already makes (docs/game_design.md, "The generator").
//   make(set, by): a generator function that searches bit by bit, so the page never freezes. Yields { sys, plant } for every plant found, or null while still searching.
//     set: which five systems (the same number always gives the same ones);  by: { shapes, colours, trait }: what holds a system together. All false: any plants, as today
//     returns nothing; the five rules come first, as { rules }: [{ shapes, colour, trait }]
//   grow(found): the whole plant, ready for PlantView.create
// Nothing in ../shared is changed by this. A body shape is asked for directly, so a plant's habitat fits its shape a little less often than in the game.
'use strict';
const Systems = (() => {
  const COUNT = 5, SHOWN = 12, EXTRA = 2, SHAPES = 5, POOL = 2500, TRIES = 2500, NEAR = 0.07, APART = 0.15, G = PlantGen;      // EXTRA: more plants of each system, for the test
  // Traits that can be told at a glance and that the generator rolls often enough. g: PlantGen.generate, l: its leaf
  const leaf = (name, ok) => [name, (g, l) => g.P.leaf !== 'none' && ok(l), true], stem = (name, k, ...levels) => [name, g => levels.includes(g.P[k]) && !G.ignoredParams(g.P).has(k), false];
  const TRAITS = [
    leaf('feathered leaves', l => l.str.startsWith('feather')), leaf('fan leaves', l => l.str === 'fan'), leaf('chained leaves', l => l.str === 'chain'), leaf('leaves in threes', l => l.str.startsWith('trio')), leaf('forked leaves', l => l.str === 'fork'), leaf('wheel leaves', l => l.str === 'wheel'),
    leaf('jagged leaves', l => ['saw', 'spiky'].includes(l.b.edge)), leaf('wavy leaves', l => l.b.edge === 'wavy'), leaf('leaves with holes', l => l.b.holes !== 'none'),
    stem('spiral stems', 'curve', 'spiral', 'coil'), stem('zig-zag stems', 'curve', 'zig-zag'), stem('arching stems', 'curve', 'arching'), stem('beaded stems', 'taper', 'beaded'), stem('segmented stems', 'taper', 'segmented'), stem('swollen stems', 'taper', 'swollen middle'), stem('spines', 'arm', 'spines'), stem('thorns', 'arm', 'thorns'),
  ];
  const lab = ([L, C, h]) => [L * 0.5, C * Math.cos(h * Math.PI / 180), C * Math.sin(h * Math.PI / 180)], gap = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const far = (a, b) => Math.max(gap(a.D, b.D), gap(a.L, b.L));      // how different two colour pairs are; brightness counts half
  const seen = seed => h32(seed + ':look') % 1e6;
  const roll = (seed, sub) => LeafPlan.prepare(G.generate(seed, { weird: 0.3, sub })), lean = g => LeafLean.roll({ ...g, P: { ...g.P } }, seen(g.seed), 'all');
  const shapeOf = g => G.FORMS[g.sub].build;

  function* make(set, by) {
    const R = G.rndOf('systems:' + set), pool = [];
    for (let i = 0; i < POOL; i++) { const g = roll('pool' + i); pool.push({ g, l: lean(g) }); if (i % 40 === 39) yield null; }
    // the rules: a trait first, then body shapes that can have it, then colours unlike those of the other systems
    const rules = [], taken = new Set(), hits = new Map(TRAITS.map(t => [t, pool.filter(p => t[1](p.g, p.l))]));
    for (let s = 0; s < COUNT; s++) {
      const r = k => R(s + ':' + k), free = TRAITS.filter(t => !taken.has(t)), trait = free[Math.floor(r('trait') * free.length)]; taken.add(trait);
      const many = {}; for (const p of by.trait ? hits.get(trait) : pool) { const f = shapeOf(p.g); many[f] = (many[f] || 0) + 1; }
      const shapes = Object.keys(many).filter(f => many[f] > 1).sort().map(f => [r('shape:' + f), f]).sort((a, b) => a[0] - b[0]).slice(0, SHAPES).map(x => x[1]);
      let colour = null; for (let i = 0; i < 4000 && !colour; i++) { const c = pool[Math.floor(r('colour' + i) * POOL)].l.c; if (rules.every(q => far(q.colour, c) > APART) && pool.filter(p => far(p.l.c, c) < NEAR).length > POOL * 0.03) colour = c; }
      rules.push({ trait, shapes, colour: colour || pool[s].l.c }); yield null;
    }
    yield { rules: rules.map(q => ({ shapes: q.shapes, colour: q.colour, trait: q.trait[0] })) };
    const subs = f => Object.keys(G.FORMS).filter(s => G.FORMS[s].build === f);
    for (let n = 0; n < SHOWN + EXTRA; n++) for (let s = 0; s < COUNT; s++) {
      const q = rules[s], others = rules.filter(x => x !== q).map(x => x.trait); let found = null, spare = null, best = 9;
      for (let i = 0; !found && i < TRIES; i++) {
        if (i % 40 === 39) yield null; const seed = `sys${set}-${s}-${n}-${i}`, f = q.shapes[n % q.shapes.length], all = subs(f), g = roll(seed, by.shapes ? all[Math.floor(G.rndOf(seed)('sub-of-shape') * all.length)] : undefined);
        if (by.trait && !q.trait[2] && !q.trait[1](g)) continue; const l = lean(g);
        if (by.trait && (!q.trait[1](g, l) || others.some(t => t[1](g, l)))) continue;
        const d = by.colours ? far(l.c, q.colour) : 0; if (d < NEAR) found = g; else if (d < best) { best = d; spare = g; }
      }
      const g = found || spare; if (g) yield { sys: s, n, plant: { seed: g.seed, sub: g.sub, locked: by.shapes, exact: !!found } };
    }
  }

  function grow({ seed, sub, locked }) {      // the same steps as Case.plant
    const g = roll(seed, locked ? sub : undefined), p = PlantView.make({ ...g, seed, P: { ...g.P } }, seed); p.plan = LeafPlan.plan(p, p.gen, p.lg, {});
    const f = p.flower = FlowerPlan.flower(p, 0); p.fplan = FlowerPlan.roll(p, { hold: f.view === 'side' ? f.hold : 'front' }); p.uplan = FruitPlan.roll(p, p.fplan, FruitPlan.fruit(p, 0), {}); return p;
  }
  return { COUNT, SHOWN, EXTRA, make, grow };
})();
if (typeof module !== 'undefined') module.exports = Systems;
