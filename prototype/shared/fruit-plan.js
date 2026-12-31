// Fruit plan: which flowers turn into fruit, how big the fruits get and how they ripen.
//   roll(plant, flowerPlan, fruit, opts): the plan. FlowerPlan.attach draws it: a fruit takes the place of the flower it grew from.
// Fruit has no places of its own: it sits exactly where a flower was, on the same stalk, in the same group.
//   size:    big, middle or small. Leans on the flowers (few big flowers, big fruit) and on the plant's type.
//   set:     how many flowers become fruit: most, rarely all (some were never pollinated); of big fruit only a few. Two fruits never sit on top of each other.
//   ripening: together, or over time (flowers, green and ripe fruit side by side)
// Lengths are in plant pixels. Classic script; needs stem-engine, flower-plan, fruit-gen, fruit-habitat, fruit-render.
'use strict';
const FruitPlan = (() => {
  const mix = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x, PI = Math.PI;
  const pick = (w, r) => { const e = Object.entries(w); let s = 0; for (const x of e) s += x[1]; r *= s; for (const [k, x] of e) { r -= x; if (r < 0) return k; } return e[e.length - 1][0]; };
  const SIZES = { small: 'small', middle: 'middle', big: 'big' }, RIPEN = { together: 'all together', time: 'over time' };
  const BY_BUDGET = { few: { small: 0.3, middle: 1.4, big: 2 }, middle: { small: 1, middle: 2, big: 0.8 }, many: { small: 2.4, middle: 0.8, big: 0.2 } };
  const BY_TYPE = { woody: { small: 1, middle: 1.2, big: 0.8 }, herb: { small: 1.3, middle: 1, big: 0.6 }, climber: { small: 0.8, middle: 1, big: 1.8 }, succulent: { small: 0.7, middle: 1.4, big: 0.8 }, geophyte: { small: 1, middle: 1.3, big: 0.7 } };
  const R_OF = { small: [2.7, 3.7], middle: [4, 5.8], big: [6.2, 9.5] }, MOST = { small: [8, 30], middle: [4, 14], big: [2, 5] }, A_GROUP = { small: 14, middle: 4, big: 2 }, SAG = { small: 0.12, middle: 0.28, big: 0.5 };

  // a flowering plant without fruit: its seeds are dust, or it spreads by its bulbs
  const NO_FRUIT = { woody: 0.2, herb: 0.4, climber: 0.6, succulent: 0.8, geophyte: 0.8 }, noneOdds = gen => PlantGen.chance('fruits', NO_FRUIT[gen.type], { none: 1 }, 'yes');
  // the plant's fruit: one design for the whole plant, its hue from the stem, its shape nudged by the habitat and by the flower it grew from
  const fruit = (plant, n = 0, flower = plant.flower, fixed = {}) => FruitGen.roll(h32(plant.seed + ':fruit:' + n) % 1e6, { stemHue: FlowerPlan.stemHue(plant), bias: FruitHabitat.bias(plant.gen.habitat, flower), parts: FruitHabitat.count(flower), ...fixed });

  // how likely each size is, for a plant with this many flowers (FlowerPlan's budget)
  function sizes({ type, habitat: h }, budget) {
    const w = {}; for (const k in SIZES) w[k] = BY_BUDGET[budget][k] * BY_TYPE[type][k];
    if (h.water === 'arid' || h.water === 'dry') { w.big *= 0.6; w.small *= 1.3; } if (h.niche === 'understory') w.big *= 1.4;      // flesh costs water; in the shade a big seed needs a big fruit
    return PlantGen.say('usize', w);
  }
  // opts: { fruit: 'none' | 'yes', size, ripen, count: [from, to], R: [from, to] }: fixed by hand; otherwise rolled. count: how many, as far as there are flowers and room. R: how big, whatever the size is called
  function roll(plant, q, f, opts = {}) {
    const gen = plant.gen, R = rndOf(plant.seed + ':fruitplan'), pNone = noneOdds(gen), plan = { none: true, pNone, set: new Map(), count: 0, flowers: q.count || 0, f };
    if (q.none || opts.fruit === 'none' || (opts.fruit !== 'yes' && R('none') < pNone)) return plan;
    const size = opts.size || pick(sizes(gen, q.budget), R('size')), ripen = opts.ripen || (R('ripen') < 0.4 ? 'time' : 'together');
    // how much room this design takes for its size, from a small trial drawing: a long pod is drawn smaller than a round berry
    const box = FruitRender.bake(f, 12, { own: 0 }), ext = Math.max(box.bw, box.bh) / 12, k = clamp(Math.sqrt(2.3 / ext), 0.62, 1.1), up = f.hold === 'up';
    const ys = plant.segs.length ? Math.min(...FlowerPlan.members(q, 0).map(m => m.y), GROUND - 12) : GROUND - 40, tall = GROUND - ys, leaf = (plant.plan && plant.plan.len) || 12;
    const R0 = Math.max(2, Math.min(mix(...(opts.R || R_OF[size]), R('r')) * clamp(Math.pow(tall / 90, 0.35), 0.7, 1.15) * clamp(Math.pow(leaf / 14, 0.3), 0.85, 1.35), tall * (opts.R ? 0.34 : 0.2)) * k);
    // every flower that could turn into fruit, the best first; the size it can reach there without touching the soil or the walls
    const down = (box.cy + box.bh / 2) / 12, half = Math.max(Math.abs(box.cx) + box.bw / 2, 1) / 12, sag = SAG[size];
    const list = FlowerPlan.members(q, sag).map(m => { let r = R0 * (0.85 + 0.3 * R('k' + m.g + ':' + m.j)); const room = Math.min(m.x - Walls.left(), Walls.right() - m.x) - 1; r = Math.min(r, 0.84 * Math.min(room / (up ? mix(half, ext, Math.abs(Math.cos(m.a)) * 0.7) : half), up ? Math.min((m.y - 2) / ext, (GROUND - 2 - m.y) / half) : (GROUND - 2 - m.y) / down));      // some to spare: each fruit is a bit different, and hangs a bit tilted
      return { ...m, r, score: R('s' + m.g + ':' + m.j) + 0.6 * clamp(r / R0) }; })
      .filter(m => m.r > Math.max(1.8, R0 * 0.5)).sort((a, b) => b.score - a.score);
    // most flowers set fruit, but some were never pollinated; now and then all of them do. A lone flower always does, or the plant would have no fruit.
    const n = q.count, lucky = R('lucky') < (n < 3 ? 0.45 : 0.12), set = n < 2 || lucky ? n : Math.min(n - 1, Math.max(Math.ceil(n / 2), Math.round(n * mix(0.55, 0.9, R('set')))));
    const most = opts.count ? Math.min(n, Math.round(mix(...opts.count, R('most')))) : Math.min(set, Math.round(size === 'small' ? MOST.small[1] : mix(...MOST[size], R('most')))), got = [], per = new Map(), gap = size === 'small' ? 1 : 1.35;
    for (const m of list) {
      if (got.length >= most) break; if (!opts.count && (per.get(m.g) || 0) >= A_GROUP[size]) continue;
      const wide = Math.max(gap, size === 'small' ? 0 : half * 1.2); if (got.some(o => Math.abs(o.x - m.x) < wide * (o.r + m.r) / 2 && Math.abs(o.y - m.y) < Math.max(gap, up ? 0 : down * 0.65) * (o.r + m.r) / 2)) continue;
      got.push(m); per.set(m.g, (per.get(m.g) || 0) + 1);
    }
    if (!got.length) return Object.assign(plan, { noRoom: true });
    const shapes = got.length > 12 ? 6 : 40;      // many small fruits share a few shapes
    got.forEach((m, i) => { const z = R('t' + m.g + ':' + m.j); plan.set.set(m.g + ':' + m.j, { R: m.r, own: i % shapes + 1, t0: ripen === 'together' ? 0.25 * z : i < got.length / 3 ? 0.1 * z : 0.75 * z, dur: ripen === 'together' ? 0.75 : 0.9 }); });
    return Object.assign(plan, { none: false, size, ripen, R: R0, sag, down, half, count: got.length, stays: ripen === 'time' ? 0.6 : 0 });      // stays: the share of flowers without fruit still open at the end
  }
  const describe = (p, q) => q.none ? 'none (no flowers)' : p.none ? (p.noRoom ? 'none: no flower has room for one' : `none: its seeds are too small to see (${Math.round(p.pNone * 100)}% chance for this plant)`) : `${p.count} from ${p.flowers} flower${p.flowers > 1 ? 's' : ''}, ${SIZES[p.size]} (size ${p.R.toFixed(1)}), ripening ${RIPEN[p.ripen]}`;
  return { SIZES, RIPEN, R_OF, sizes, roll, fruit, describe, noneOdds };
})();
if (typeof module !== 'undefined') module.exports = FruitPlan;
