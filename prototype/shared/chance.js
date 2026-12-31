// Coats, turned plants, shut stems and floats by chance, without a recipe. Approved by the user on 2026-12-30, on the page ../chance. docs/plant_generation.md, "Features by chance".
// Recipes (../planets/recipes.js) asks, wherever the climate has a say (planet.weigh).
//   ODDS:            how many plants in how many have each, over all climates (the user's numbers, 2026-12-30)
//   likely(g):       the chance of each for one plant (g: from PlantGen.generate), in its climate. 0 where its body can't have it
//   pick(g, seed):   null, or { what, kind }: at most one per plant
//   glow(g):         how likely the light of its flowers is of each kind (../shared/glow.js), 'none' too, for a plant with flowers. Apart from the others: a glowing plant can have one of them as well
//   odds(k, g):      how likely each value of one of them is for this plant, 'none' too, for a recipe that only makes some likelier
'use strict';
const Chance = (() => {
  const ODDS = { coat: 1 / 20, turned: 1 / 25, shut: 1 / 30, floats: 1 / 80 };
  // how many times likelier each climate makes them. What isn't named: 1
  const CLIMATE = {
    coat: { temp: { frigid: 2.5, cold: 2, cool: 1.2, mild: 0.8, warm: 0.7, scorching: 1.4 }, water: { arid: 2, dry: 1.5, moderate: 0.8, moist: 0.6, waterlogged: 0.4 } },
    turned: { light: { 'deep shade': 2.5, partial: 1.3, bright: 0.8, blazing: 0.6 } },
    shut: { temp: { frigid: 1.8, cold: 1.8 }, water: { arid: 2.5, dry: 1.6, moderate: 0.8, moist: 0.6, waterlogged: 0.4 } },
    floats: { hum: { saturated: 3, humid: 1.5, moderate: 0.5, 'dry air': 0.15 }, water: { waterlogged: 2, moist: 1.3, moderate: 0.7, dry: 0.3, arid: 0.1 } },
  };
  const KINDS = {
    coat: { wool: [1, { temp: { frigid: 4, cold: 3, cool: 1.5 } }], hairs: [1, { hum: { 'dry air': 2 }, water: { arid: 2, dry: 1.5 }, light: { blazing: 1.5 } }], crystals: [0.5, { water: { arid: 4, dry: 1.5 }, soil: { gritty: 1.5 } }], crust: [0.5, { water: { arid: 3, dry: 1.5 }, temp: { scorching: 2 } }] },
    turned: { light: [0.7, { light: { 'deep shade': 8, partial: 3 } }], side: [1, {}], up: [1, {}], down: [1, {}] },
    shut: { together: [1, {}], curled: [1, {}] },
    floats: Object.fromEntries(Object.keys(Floats.SHAPES).map(k => [k, [1, {}]])),
  };
  // bodies that can't have them (measured for the dashboard)
  const NOT = { coat: ['leaf rosette'], turned: [], floats: [], shut: ['stilt', 'ladder', 'globe', 'pads', 'balloon stack', 'leaf rosette'] };
  // what the climates and bodies come to on average, so that ODDS stay true over all plants. Measured with average()
  const MEAN = { coat: 0.511, turned: 1.141, shut: 0.957, floats: 0.854 };
  const MOST = 2.5;      // however extreme the climate, never more than this many times likelier
  const times = (by, h) => Object.entries(by).reduce((x, [k, m]) => x * (m[h[k]] ?? 1), 1);
  // by chance a coat only comes where it can be seen: large leaves hide it, and tiny plants and bulbs have too little stem (measured 2026-12-30). A recipe can put one on any plant
  const bareEnough = ({ type, P }) => type !== 'geophyte' && P.size !== 'tiny' && (['none', 'tiny', 'small'].includes(P.leaf) || P.leaf === 'medium' && P.size !== 'small');
  const weight = (k, g) => NOT[k].includes(g.sub) || k === 'coat' && !bareEnough(g) || k === 'floats' && g.P.leaf === 'none' ? 0 : Math.min(MOST, times(CLIMATE[k], g.habitat));
  // The user's say (PlantGen.tune) comes on top: over each kind and over having none; floats are one of the leaf's structures there
  const say = (k, v) => k === 'floats' ? v === 'none' ? 1 : PlantGen.liked('str', 'float') : PlantGen.liked(k, v), said = k => PlantGen.told(k === 'floats' ? 'str' : k);
  const wild = (k, g) => Object.entries(KINDS[k]).map(([v, [x, by]]) => [v, x * times(by, g.habitat)]), sum = w => w.reduce((a, x) => a + x[1], 0);
  const kinds = (k, g) => wild(k, g).map(([v, x]) => [v, x * say(k, v)]);
  function likely(g) {
    const p = Object.fromEntries(Object.keys(ODDS).map(k => [k, ODDS[k] * weight(k, g) / MEAN[k]])); let any = false;
    for (const k in p) if (said(k) && p[k] > 0) { any = true; const yes = p[k] * sum(kinds(k, g)) / sum(wild(k, g)), no = (1 - p[k]) * say(k, 'none'); p[k] = yes ? yes / (yes + no) : 0; }
    const all = Object.values(p).reduce((a, b) => a + b, 0); if (any && all > 1) for (const k in p) p[k] /= all;      // at most one per plant
    return p;
  }
  function odds(k, g) { const p = likely(g)[k], w = kinds(k, g), all = sum(w) || 1, o = Object.fromEntries(w.map(([v, x]) => [v, Math.max(1e-6, p) * x / all])); o.none = 1 - p; return v => o[v]; }      // never quite 0, so a recipe can always choose among them
  function pick(g, seed) {
    const R = PlantGen.rndOf(seed + ':chance'), p = likely(g); let r = R('which');
    for (const k in p) {
      if ((r -= p[k]) >= 0) continue;
      const w = kinds(k, g); let q = R('kind') * w.reduce((a, x) => a + x[1], 0); const kind = (w.find(x => (q -= x[1]) < 0) || w[0])[0];
      return { what: k, kind };
    }
    return null;
  }
  // Glowing flowers (the user, 2026-12-31): rare, a bit less so in deep shade, basically impossible in strong light. By the light of the climate, of all plants with flowers
  const GLOWS = { 'deep shade': 1 / 25, partial: 1 / 150, bright: 1 / 2000, blazing: 0 }, STRENGTHS = { faint: 2, medium: 3, strong: 1 };
  function glow(g) {
    const p = PlantGen.chance('glow', GLOWS[g.habitat.light] ?? 0, STRENGTHS), w = PlantGen.say('glow', STRENGTHS), all = Object.values(w).reduce((a, x) => a + x, 0);
    return { none: 1 - p, ...Object.fromEntries(Object.entries(w).map(([k, x]) => [k, p * x / all])) };
  }
  const average = n => { const s = Object.fromEntries(Object.keys(ODDS).map(k => [k, 0])); for (let i = 0; i < n; i++) { const g = PlantGen.generate('mean' + i, { weird: 0.3, habitat: {} }); for (const k in s) s[k] += weight(k, g) / n; } return s; };
  const able = (k, g) => weight(k, g) > 0;      // can this plant have it at all
  return { ODDS, KINDS, able, likely, pick, odds, glow, average };
})();
