// Fruit habitat: what nudges the design of a plant's fruit: the habitat it lives in, and the flower it grew from.
// Draft (2026-12-22). How many fruits, how big and how they ripen is in fruit-plan.js.
//   bias(habitat, flower): { form, skin, star, open, cap, end }: multipliers for FruitGen.roll (opts.bias); 1 = no opinion
//   count(flower): the flower's number of parts, which comes back in the fruit (opts.parts)
//   odds(habitat, flower), describe(...): the likeliest forms, for showing
// The habitat's multipliers are combined, softened and capped; the flower's then count in full, so a player can learn to read a fruit from its flower. Nothing is ever ruled out. The colours are left alone. Soil has no opinion.
'use strict';
const FruitHabitat = (() => {
  const STRENGTH = 0.9, MIN = 0.15, MAX = 6, CAP = 14;      // CAP: the most the habitat and the flower reach together
  // The habitat decides how seeds best travel and what the skin has to stand up to.
  const RULES = {
    temp: {      // cold: small closed berries, often furry. Hot: dry fruit with a tough, ribbed skin
      frigid: { form: { cluster: 1.8, round: 1.8, egg: 1.4, cage: 0.5, long: 0.5, hand: 0.6 }, skin: { fuzz: 3, hairs: 2.5, thorns: 0.6 }, star: { open: 0.4 } },
      cold: { form: { cluster: 1.5, round: 1.4 }, skin: { fuzz: 2, hairs: 1.7 }, star: { open: 0.7 } },
      hot: { form: { pod: 1.4, horn: 1.4, gourd: 1.3 }, skin: { ribs: 1.4, ridges: 1.4, cracks: 1.4 } },
      scorching: { form: { pod: 1.8, horn: 1.6, coil: 1.4, cluster: 0.5, lumpy: 0.6 }, skin: { cracks: 1.8, ridges: 1.6, thorns: 1.5, wrinkles: 1.4 }, star: { open: 1.3 } },
    },
    season: {      // before a cold rest: nuts in cups and wings on the autumn wind. Before a dry rest: dry fruit that splits
      'cold rest': { form: { winged: 1.8, egg: 1.5, round: 1.2 }, cap: { cup: 2.5 } },
      'dry rest': { form: { pod: 1.9, cage: 1.7, beads: 1.3 }, star: { open: 1.8 }, open: { seam: 1.5, husk: 1.4 } },
    },
    water: {      // dry: water kept behind a guarded skin. Wet: juicy; standing water: fruit that floats
      arid: { form: { gourd: 1.7, round: 1.4, head: 1.4, cluster: 0.4, lumpy: 0.6, pear: 0.7 }, skin: { thorns: 2.4, ribs: 1.8, cracks: 1.5, fuzz: 1.4 } },
      dry: { form: { gourd: 1.3, pod: 1.3, cluster: 0.7 }, skin: { thorns: 1.6, ribs: 1.4 } },
      moist: { form: { cluster: 1.4, lumpy: 1.3, pear: 1.2 } },
      waterlogged: { form: { gourd: 1.6, stack: 1.7, flat: 1.5, cage: 1.6, head: 1.4 }, skin: { pores: 1.5, net: 1.4, hairs: 0.5, cracks: 0.5 } },
    },
    hum: {      // dry air: furry or wrinkled. Saturated: smooth and drawn out to a tip, so the rain runs off
      'dry air': { skin: { fuzz: 1.5, wrinkles: 1.6, cracks: 1.4 }, star: { open: 1.3 } },
      humid: { form: { long: 1.3, spindle: 1.3 } },
      saturated: { form: { long: 1.7, spindle: 1.7, heart: 1.5, horn: 1.3, winged: 0.5, head: 0.6 }, skin: { fuzz: 0.3, hairs: 0.4, scales: 1.5, bumps: 1.4, maze: 1.4 }, end: { tuft: 0.4 } },
    },
    niche: {
      open: { form: { winged: 2.4, head: 1.8, cage: 1.5 }, end: { tuft: 2 } },      // the wind carries the seeds
      understory: { form: { winged: 0.3, gourd: 1.4, heart: 1.4, lumpy: 1.5, stack: 1.4, cluster: 1.4 }, star: { open: 1.4 }, open: { windows: 1.8 } },      // no wind: fleshy, or open to show its seeds to a visitor
      rocky: { form: { round: 1.4, beads: 1.5, coil: 1.5, long: 0.6 }, skin: { thorns: 1.6, horns: 1.5, hairs: 1.4 } },      // it hooks on, or rolls into a crack
      wetland: { form: { head: 1.7, stack: 1.4, cage: 1.4 } },
      perched: { form: { pod: 1.8, winged: 1.5, beads: 1.5, coil: 1.5, long: 1.3, flat: 0.6 }, star: { open: 1.5 }, open: { seam: 1.8 } },      // seeds let go from high up
    },
    light: {      // strong sun: ribs, hairs and thorns that shade the skin
      'deep shade': { form: { cluster: 1.4, heart: 1.2 }, skin: { thorns: 0.6, hairs: 0.6 }, open: { windows: 1.4 } },
      blazing: { skin: { ribs: 1.7, ridges: 1.6, hairs: 1.5, thorns: 1.5 }, form: { horn: 1.2 } },
    },
  };
  // The flower: a fruit is what its middle grows into, so its shape carries on.
  const LOOKS = {
    open: { round: 1.6, flat: 1.4, egg: 1.3 }, star: { hand: 2.5, heart: 1.4, flat: 1.3 }, round: { flat: 2, round: 1.6 }, rays: { head: 4, cluster: 1.8 }, pinwheel: { coil: 4, winged: 1.9 }, pompon: { cluster: 4, head: 1.8, stack: 1.4 },
    ring: { ring: 8, beads: 1.4 }, layered: { stack: 4.5, heart: 1.5, cluster: 1.3 }, spider: { hand: 5, winged: 1.6, coil: 1.4 }, lipped: { pod: 3, horn: 1.6, lumpy: 1.5 }, cupped: { head: 3.5, gourd: 1.6, round: 1.4 },
    trumpet: { horn: 3, gourd: 1.8, pear: 1.5 }, tube: { long: 3.5, pod: 1.8, spindle: 1.8 }, bell: { round: 1.6, pear: 1.7, gourd: 1.6 }, tulip: { spindle: 3, egg: 1.8, heart: 1.5 }, urn: { gourd: 3.5, round: 1.7, pear: 1.4 },
    swept: { winged: 4, spindle: 1.6, horn: 1.5 }, snap: { pod: 3.5, heart: 1.6, beads: 1.4 }, lantern: { cage: 6, round: 1.3 }, tassel: { beads: 3, pod: 1.7, hand: 1.6 },
  };
  const PATTERNS = { stripes: { ribs: 3, ridges: 3 }, rings: { rings: 5 }, dots: { bumps: 3, pores: 2.5, cobble: 2 }, flame: { ridges: 1.5, wrinkles: 1.5 }, arrows: { scales: 4 }, other: { net: 1.5 } };      // marks on the petals come back as texture
  const sepals = f => !!f && (f.view === 'side' ? !!f.side.sepals : f.whorls.some(w => w.k === 9));
  function rulesOf(f) {      // what one flower says, in the shape of a habitat rule
    if (!f) return []; const out = [{ form: LOOKS[f.look], skin: PATTERNS[f.pattern] }], s = f.side || {}, long = f.petal === 'tail' || f.petal === 'thread';
    if (sepals(f)) out.push({ cap: { star: 12, none: 0.1, cup: 0.3 } }); else if (s.calyx) out.push({ cap: { cup: 6, star: 2 } });      // what held the flower still holds the fruit
    if (s.spur) out.push({ form: { horn: 2, coil: 1.8 } });
    if (s.pistil || f.heartKind === 'club') out.push({ end: { thread: 3 } }); if (['stamens', 'brush'].includes(f.heartKind) || (s.stamens && s.stamens.n)) out.push({ end: { tuft: 9, crown: 2 } }); if (f.heartKind === 'star') out.push({ end: { crown: 4 } });      // the dried heart stays on the far end
    if (f.heartKind === 'disc') out.push({ form: { head: 1.4, cluster: 1.3 }, skin: { cobble: 1.6 } }); if (long) out.push({ end: { thread: 1.6 }, form: { long: 1.3, coil: 1.3 } });
    if (f.hold) out.push({ hold: { up: f.hold === 'up' ? 4 : f.hold === 'down' ? 0.3 : 1 } });
    return out;
  }
  function bias(habitat, flower) {
    const out = { form: {}, skin: {}, star: {}, open: {}, cap: {}, end: {}, hold: {} };
    const add = rule => { for (const part in rule) for (const k in rule[part]) out[part][k] = (out[part][k] || 1) * rule[part][k]; }, all = f => { for (const part in out) for (const k in out[part]) out[part][k] = f(out[part][k]); };
    for (const v in RULES) add(RULES[v][(habitat || {})[v]]); all(x => Math.min(MAX, Math.max(MIN, Math.pow(x, STRENGTH)))); rulesOf(flower).forEach(add); all(x => Math.min(CAP, Math.max(0.1, x))); return out;
  }
  // petals or lobes you can count. Fewer than three says nothing.
  const count = f => { if (!f) return 0; const n = f.view === 'side' ? (f.side.lobes ? f.side.lobes.k : f.side.petals || (f.look === 'tulip' ? 3 : 0)) : f.n; return n >= 3 ? n : 0; };
  const odds = (habitat, flower) => FruitGen.odds(bias(habitat, flower));
  const describe = (habitat, flower, n = 5) => Object.entries(odds(habitat, flower)).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k, p]) => `${FruitGen.FORMS[k].toLowerCase()} ${Math.round(p * 100)}%`).join(' · ');
  return { RULES, LOOKS, PATTERNS, bias, count, sepals, odds, describe };
})();
if (typeof module !== 'undefined') module.exports = FruitHabitat;
