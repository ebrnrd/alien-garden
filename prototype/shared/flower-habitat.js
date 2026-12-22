// Flower habitat: how the habitat nudges the design of a plant's flower: its shape, petals, pattern, second colour and how it is held.
// Draft (2026-12-22). Where flowers sit, how they bunch and how many there are is in flower-plan.js.
//   bias(habitat): { look, petal, pattern, harmony, hold }: multipliers for FlowerGen.roll (opts.bias); 1 = no opinion
//   odds(habitat): the chance of each look, for showing
// Every level multiplies the options it has an opinion on; the product is softened and capped, so nothing is ever ruled out.
// The main colour is left alone: its hue comes from the stem and it stays vivid everywhere. Soil has no opinion.
'use strict';
const FlowerHabitat = (() => {
  const STRENGTH = 0.7, MIN = 0.2, MAX = 5;
  const RULES = {
    temp: {      // cold: closed, rounded cups that keep warmth in. Hot: narrow or thready flowers with little to dry out
      frigid: { look: { tulip: 2.5, cupped: 2.2, bell: 1.8, round: 1.5, spider: 0.3, tassel: 0.5, swept: 0.6 }, petal: { round: 1.6, oval: 1.3, thread: 0.3, tail: 0.4 } },
      cold: { look: { tulip: 1.8, cupped: 1.6, bell: 1.5, round: 1.3, spider: 0.5, tassel: 0.7 }, petal: { round: 1.3, thread: 0.5, tail: 0.6 } },
      hot: { look: { tube: 1.4, tassel: 1.4, spider: 1.3, cupped: 0.7 }, petal: { strap: 1.3, point: 1.2 } },
      scorching: { look: { tube: 1.8, tassel: 1.8, spider: 1.5, cupped: 0.5, layered: 0.6 }, petal: { strap: 1.6, point: 1.4, round: 0.7 } },
    },
    season: {      // after a cold rest: simple early cups. After a dry rest: big funnels that open fast
      'cold rest': { look: { tulip: 1.6, cupped: 1.3, star: 1.3 } },
      'dry rest': { look: { trumpet: 1.6, star: 1.4 } },
    },
    water: {      // dry: long closed tubes. Waterlogged: full, bowl-like flowers, as water lilies
      arid: { look: { tube: 2, trumpet: 1.6, rays: 1.3, layered: 0.5, cupped: 0.5, lipped: 0.6 }, petal: { point: 1.4, strap: 1.4, fan: 0.6 } },
      dry: { look: { tube: 1.5, trumpet: 1.3, layered: 0.7, cupped: 0.8 }, petal: { point: 1.2, strap: 1.2 } },
      waterlogged: { look: { cupped: 2.2, layered: 2.2, ring: 1.4, tube: 0.6 }, petal: { round: 1.3, oval: 1.5 } },
    },
    hum: {      // dry air: mouths nearly shut. Saturated: flowers that hang, so the mist runs off them
      'dry air': { look: { urn: 1.8, tube: 1.4, layered: 0.8 } },
      humid: { look: { lipped: 1.4, spider: 1.3, lantern: 1.2 }, petal: { tail: 1.4 } },
      saturated: { look: { bell: 1.8, lantern: 1.8, swept: 1.4, spider: 1.4, tulip: 0.5 }, petal: { tail: 1.7, thread: 1.4 }, hold: { down: 2, up: 0.5 } },
    },
    niche: {
      open: { look: { rays: 1.8, open: 1.4, pinwheel: 1.5, layered: 1.2, lipped: 0.7 } },      // wide flat flowers, seen from far away
      understory: { look: { lipped: 1.6, ring: 1.6, lantern: 1.5, bell: 1.4, rays: 0.6, pompon: 0.7 } },      // odd shapes for a visitor close by
      rocky: { look: { star: 1.8, swept: 1.5, round: 1.4, tassel: 1.3, layered: 0.6, spider: 0.6 }, petal: { point: 1.3, tail: 0.5, thread: 0.5 } },      // compact, holding up in the wind
      wetland: { look: { cupped: 1.6, layered: 1.6, snap: 1.4 } },
      perched: { look: { lipped: 2.6, spider: 2, snap: 1.8, swept: 1.4, rays: 0.5, tulip: 0.4 }, hold: { down: 1.6, up: 0.6 } },      // orchid-like, hanging in the air
    },
    light: {      // shade: simple shapes and near-white, which show in the dark. Strong sun: busy suns and targets, colour against colour
      'deep shade': { look: { cupped: 1.8, round: 1.6, star: 1.6, bell: 1.7, lantern: 1.7, trumpet: 1.3, rays: 0.4, pompon: 0.5, layered: 0.6 }, pattern: { rim: 1.8, base: 1.6, eye: 1.6, dots: 0.6, rings: 0.7 }, harmony: { pale: 4, opposite: 0.7 } },
      partial: { look: { bell: 1.3, lipped: 1.3, round: 1.2, rays: 0.8 }, harmony: { pale: 1.6 } },
      bright: { look: { rays: 1.3, open: 1.2, layered: 1.2 } },
      blazing: { look: { rays: 2, pompon: 1.7, pinwheel: 1.4, spider: 1.2, cupped: 0.6, bell: 0.6, lantern: 0.6 }, pattern: { eye: 1.8, rings: 1.8, tip: 1.4, stripes: 1.2 }, harmony: { opposite: 1.8, triad: 1.3, pale: 0.4 } },
    },
  };
  function bias(habitat) {
    const out = { look: {}, petal: {}, pattern: {}, harmony: {}, hold: {} };
    for (const v in RULES) { const rule = RULES[v][(habitat || {})[v]]; for (const part in rule) for (const k in rule[part]) out[part][k] = (out[part][k] || 1) * rule[part][k]; }
    for (const part in out) for (const k in out[part]) out[part][k] = Math.min(MAX, Math.max(MIN, Math.pow(out[part][k], STRENGTH)));
    return out;
  }
  const odds = habitat => FlowerGen.odds(bias(habitat));
  const describe = (habitat, n = 5) => { const o = odds(habitat), names = { ...FlowerGen.LOOKS, ...FlowerGen.SIDE }; return `side view ${Math.round(o.side * 100)}% · ` + Object.entries(o.look).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, p]) => `${names[k].toLowerCase()} ${Math.round(p * 100)}%`).join(' · '); };
  return { RULES, bias, odds, describe };
})();
if (typeof module !== 'undefined') module.exports = FlowerHabitat;
