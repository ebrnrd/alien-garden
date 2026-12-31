// Leaf lean: how the plant type, the stem and the habitat pull on the leaf's shape.
// Everything here is a multiplier on the leaf generator's own odds (leaf-shape.js), never a ban: 1 or absent = no pull.
//   structures: single pair trio feather fan2 wheel chain fork feather2 trio2   (fan2: the fan of leaflets; fan: one fan-shaped blade)
//   outlines:   needle ribbon lance oval wide disc fan star
//   fleshy:     bead finger paddle drop claw plank
//   details:    heart arrow (base), tail notch forktip (tip), cut, hole, curl, snake, waist, stalk (has one), longstalk
//   edges:      wavy round saw spiky ragged fringe
'use strict';
const LeafLean = (() => {
  // how many plants have fleshy leaves: by type, then by body plan where it differs
  const FLESH = { woody: 0.05, herb: 0.1, climber: 0.08, succulent: 0.85, geophyte: 0.08, 'leaf rosette': 1, strings: 1, caudex: 0.3, tentacle: 0.35, stilt: 0.12, lantern: 0.2 };

  const CLIMB = { heart: 2.5, arrow: 2.5, wide: 1.5, star: 2, needle: 0.3, ribbon: 0.4, longstalk: 1.6, stalk: 2 };
  const SUBS = {
    tree: { oval: 1.4, lance: 1.3, feather: 1.4, stalk: 1.5 },
    shrub: { oval: 1.5, lance: 1.4, needle: 1.3 },
    'palm-like': { single: 0.45, feather: 3.5, fan2: 2.5, feather2: 1.6, wheel: 1.6, ribbon: 3, fan: 3, star: 1.6, oval: 0.5, disc: 0.5, cut: 2, longstalk: 1.6 },
    creeping: { needle: 2, oval: 1.4, disc: 1.5, single: 1.4 },
    arch: { feather: 1.6, pair: 2, star: 1.5, lance: 1.3 },
    stilt: { fan2: 2, wheel: 2, oval: 1.4, wide: 1.4, stalk: 1.5 },
    'woody spring': { curl: 3, disc: 1.5, chain: 1.6, oval: 1.2 },
    rosette: { single: 1.7, oval: 1.5, lance: 1.6, ribbon: 1.4, disc: 0.5, cut: 1.7, stalk: 0.4, longstalk: 0.6, heart: 0.5 },
    upright: { lance: 1.3, feather: 1.2, star: 1.2 },
    tuft: { single: 3, ribbon: 8, needle: 6, lance: 1.4, oval: 0.3, wide: 0.25, disc: 0.2, fan: 0.4, star: 0.3, stalk: 0.4 },
    cushion: { single: 2, needle: 2.5, oval: 1.2, disc: 1.3, trio: 1.5, wide: 0.6 },
    mat: { disc: 3, oval: 1.3, trio: 3, heart: 2, fan: 1.6, needle: 0.4, ribbon: 0.4 },
    fountain: { ribbon: 3, needle: 3, lance: 1.6, feather: 1.6, snake: 2, curl: 2, wide: 0.5, disc: 0.5 },
    tentacle: { disc: 3, fork: 3, bead: 3, wide: 1.3, curl: 2, wheel: 1.6, needle: 0.5 },
    'soft spring': { curl: 4, snake: 3, chain: 2, ribbon: 1.6, drop: 1.6 },
    twiner: { ...CLIMB, tail: 1.6 },
    tendril: { ...CLIMB, feather: 2, pair: 3, snake: 2 },
    scrambler: { ...CLIMB, feather: 2, fan2: 1.6, spiky: 1.6 },
    'root climber': { ...CLIMB, disc: 1.6, hole: 2, cut: 1.5 },
    trailing: { ...CLIMB, disc: 2, chain: 2.5, tail: 1.6, longstalk: 1 },
    net: { ...CLIMB, fork: 3, star: 3, trio: 1.5, longstalk: 1 },
    ladder: { ...CLIMB, pair: 4, feather: 2, notch: 2, longstalk: 1 },
    column: { finger: 2, drop: 1.4, single: 2 }, candelabra: { finger: 1.6, paddle: 1.5, single: 2 }, globe: { bead: 1.6, claw: 1.6, finger: 1.3, single: 2 }, pads: { paddle: 2, bead: 1.6, single: 2 },
    'leaf rosette': { single: 3.5, paddle: 2, drop: 2, claw: 1.6, bead: 0.6, chain: 0.5, stalk: 0.35, longstalk: 0.4 },
    strings: { single: 2.5, chain: 2, bead: 5, drop: 2, claw: 1.8, plank: 0.4, longstalk: 0.6 },
    caudex: { lance: 1.4, fan2: 1.6, star: 1.6, paddle: 1.4 },
    'balloon stack': { bead: 2, paddle: 1.8, disc: 2, single: 1.6 }, spring: { claw: 3, finger: 1.5, curl: 3, chain: 1.6 },
    bulb: { single: 3, ribbon: 7, needle: 2.5, lance: 1.8, oval: 0.6, wide: 0.4, fan: 0.5, star: 0.4, snake: 1.6, stalk: 0.4 },
    corm: { single: 2.5, ribbon: 4, lance: 3, needle: 2, wide: 0.4, disc: 0.5, stalk: 0.5 },
    tuber: { heart: 3, arrow: 3, wide: 2, disc: 2, star: 1.6, fan2: 1.6, needle: 0.3, ribbon: 0.4, stalk: 3, longstalk: 3 },
    rhizome: { lance: 2.5, ribbon: 2, disc: 2, feather: 2, feather2: 2, fan: 1.6, longstalk: 1.6 },
    lantern: { ribbon: 2.5, lance: 2, fan: 1.8, forktip: 2, snake: 1.6 },
    periscope: { single: 2.2, wheel: 2.2, disc: 3, wide: 2, star: 2, fan: 2, heart: 2.5, hole: 2, needle: 0.2, ribbon: 0.3 },
  };

  // The stem's own rolls. Practical ones first, then echoes: whatever is odd about the stem tends to come back in the leaf.
  const STEM = {
    stout: { stout: { fan2: 1.6, feather: 1.6, feather2: 1.4, cut: 1.7, wide: 1.4, needle: 0.6 }, slender: { needle: 1.3, lance: 1.2 } },
    internodes: { short: { needle: 1.6, ribbon: 1.4, lance: 1.2, wide: 0.6 }, long: { wide: 1.5, disc: 1.3, heart: 1.4 } },      // crowded leaves are narrow, spaced ones can be broad
    lpn: { 3: { lance: 1.4, needle: 1.4 }, 6: { needle: 3, ribbon: 2.2, wide: 0.4, disc: 0.5 } },
    langle: { upright: { ribbon: 1.4, lance: 1.3 }, drooping: { tail: 1.8, heart: 1.4, stalk: 2 } },
    leaf: { tiny: { single: 1.8 }, large: { cut: 1.3, feather: 1.3 }, huge: { cut: 1.6, feather: 1.4, fan2: 1.3, hole: 1.4 } },
    pattern: { fork: { fork: 4, forktip: 3 } },
    curve: { 'zig-zag': { fork: 1.5, snake: 1.5 }, 'S-wave': { snake: 4, curl: 1.5 }, spiral: { curl: 3, wheel: 1.8 }, coil: { curl: 4, snake: 2 }, 'hooked tip': { curl: 2.5, claw: 3 }, arching: { curl: 1.5 }, kinked: { star: 1.5 } },
    taper: { beaded: { chain: 4, bead: 3 }, segmented: { chain: 3, waist: 4 }, lobed: { cut: 2, wheel: 1.4, notch: 1.6 }, 'swollen middle': { waist: 0.5, oval: 1.3, drop: 1.6 }, club: { paddle: 2, fan: 1.6 } },
    arm: { prickles: { spiky: 1.8 }, thorns: { spiky: 2.5, star: 1.3 }, spines: { spiky: 2.5, needle: 1.4 }, hooks: { spiky: 1.8, claw: 2, arrow: 1.5 } },
  };

  // The habitat. What a player can learn to read: shade = broad on long stalks, sun = narrow or finely divided, dry = fleshy,
  // humid = tails, humid shade = holes, cold = saw edges, wetland = ribbons, arrows and discs. flesh: multiplies the odds of fleshy leaves
  const HABITAT = {
    light: {
      'deep shade': { wide: 2.4, disc: 2, heart: 2, longstalk: 3.2, stalk: 2, hole: 1.5, single: 1.2, needle: 0.25, ribbon: 0.45, feather2: 0.6, flesh: 0.4 },
      partial: { wide: 1.5, disc: 1.3, heart: 1.4, longstalk: 1.8, stalk: 1.4, needle: 0.6, ribbon: 0.8 },
      bright: { lance: 1.3, ribbon: 1.5, needle: 1.8, wide: 0.75, longstalk: 0.6, feather2: 1.3 },
      blazing: { needle: 3, ribbon: 2.2, lance: 1.5, feather: 1.5, feather2: 2.4, trio2: 1.6, wide: 0.35, disc: 0.5, heart: 0.5, longstalk: 0.35, flesh: 1.6 },
    },
    water: { arid: { flesh: 6, needle: 1.8, ribbon: 1.2, wide: 0.5, disc: 0.6, stalk: 0.6, longstalk: 0.5 }, dry: { flesh: 3, needle: 1.4, wide: 0.7 }, moist: { flesh: 0.5, wide: 1.3 }, waterlogged: { flesh: 0.4, ribbon: 1.5, arrow: 2, disc: 1.6 } },
    hum: { 'dry air': { tail: 0.4, needle: 1.3, flesh: 1.4 }, humid: { tail: 2.6, hole: 1.5, heart: 1.2 }, saturated: { tail: 4, hole: 2.2, wide: 1.2 } },
    temp: { frigid: { saw: 5, round: 1.5, needle: 1.6, wide: 0.6, hole: 0.3, feather2: 0.4 }, cold: { saw: 4, needle: 1.2, hole: 0.5 }, cool: { saw: 2 }, warm: { saw: 0.7 }, hot: { saw: 0.4, feather: 1.4, feather2: 1.8, trio2: 1.5 }, scorching: { saw: 0.3, feather: 1.4, feather2: 2, flesh: 1.6 } },
    niche: {
      open: { feather: 1.6, feather2: 2, ribbon: 1.5, cut: 1.4, wide: 0.7, hole: 0.4 }, understory: { hole: 3, heart: 1.5, wide: 1.4, longstalk: 1.5, feather2: 0.7 },
      rocky: { single: 1.4, flesh: 1.6, paddle: 1.3, longstalk: 0.5 }, wetland: { ribbon: 3, arrow: 4, disc: 3, longstalk: 2, single: 1.4, star: 0.7 }, perched: { flesh: 2, tail: 1.6, ribbon: 1.4, chain: 1.4 },
    },
    soil: { gritty: { flesh: 1.4, needle: 1.3 }, lean: { needle: 1.4, wide: 0.8 }, rich: { wide: 1.3, cut: 1.3 }, peat: { lance: 1.2 } },
    season: { 'dry rest': { flesh: 1.3, trio: 1.3 }, 'cold rest': { saw: 1.4, cut: 1.3 } },
  };
  const HAB_STRENGTH = 0.8;      // the same as for the skeleton

  // The multipliers for one plant, and whether its leaves are fleshy. gen: from PlantGen.generate
  function of(gen, home = true) {
    const { P, sub, type, cross, habitat } = gen, m = {}, h = {}, by = t => { for (const k in t || {}) m[k] = (m[k] || 1) * t[k]; };
    by(SUBS[sub]); if (cross === 'climbing') by(CLIMB);
    for (const [k, t] of Object.entries(STEM)) by(t[P[k]]);
    if (home) for (const [k, t] of Object.entries(HABITAT)) for (const [q, x] of Object.entries(t[habitat[k]] || {})) h[q] = (h[q] || 1) * Math.pow(x, HAB_STRENGTH);
    for (const q in h) if (q !== 'flesh') m[q] = (m[q] || 1) * h[q];
    // the user's say (PlantGen.tune). A smooth edge and no holes have no odds of their own: the others get them the other way round
    const { told, liked } = PlantGen, more = (q, x) => { m[q] = (m[q] ?? 1) * x; }, NAMED = { str: { fan: 'fan2' }, tip: { fork: 'forktip' } };
    for (const what of ['str', 'outline', 'tip', 'fat']) if (told(what)) for (const [v, x] of Object.entries(PlantGen.TASTE.odds[what])) more((NAMED[what] || {})[v] || v, x);
    if (told('edge')) for (const v of ['wavy', 'round', 'saw', 'spiky', 'ragged', 'fringe']) more(v, liked('edge', v) / Math.max(1e-6, liked('edge', 'smooth')));
    if (told('holes')) { const w = LeafShape.HOLES; let a = 0, b = 0; for (const v in w) { a += w[v]; b += w[v] * liked('holes', v); } more('hole', b / a / Math.max(1e-6, liked('holes', 'none'))); }
    const r = PlantGen.rndOf(gen.seed)('leafflesh'); let p = FLESH[sub] ?? FLESH[type]; if (P.kind === 'fleshy' && type !== 'succulent') p = Math.max(p, 0.5); if (p < 1 && h.flesh) p = p * h.flesh / (1 - p + p * h.flesh); if (p < 1) p = PlantGen.chance('lflesh', p, { fleshy: 1 }, 'flat');
    return { lean: m, flesh: p === 1 || (P.sig || []).includes('lflesh') || (type === 'climber' && cross === 'succulent') ? P.lflesh === 'fleshy' || p === 1 : r < p, p };
  }
  // A plant's leaf: the leaf generator with the plant's lean on it. follow: 'all', 'plant' (type and stem only) or '' (pure chance). flesh: true or false decides it outright
  function roll(gen, seed, follow = 'all', flesh) {
    const q = follow ? of(gen, follow === 'all') : { flesh: gen.P.lflesh === 'fleshy' }, size = gen.P.leaf === 'none' ? 'small' : gen.P.leaf; return LeafShape.roll(seed, { flesh: flesh ?? q.flesh, lean: q.lean, size });
  }
  // Eight clear homes, for judging: parts of the habitat that are set, the rest is rolled
  const HOMES = {
    'Hot desert': { temp: 'scorching', water: 'arid', hum: 'dry air', niche: 'open', light: 'blazing' },
    'Dry, sunny plain': { temp: 'warm', water: 'dry', niche: 'open', light: 'bright', soil: 'lean' },
    'Frozen rocks': { temp: 'frigid', niche: 'rocky' },
    'Cold, gloomy forest': { temp: 'cold', niche: 'understory', light: 'partial', water: 'moderate' },
    'Dark, steamy undergrowth': { temp: 'warm', water: 'moist', hum: 'saturated', niche: 'understory', light: 'deep shade' },
    'Rich, mild garden': { temp: 'mild', water: 'moderate', hum: 'moderate', soil: 'rich', light: 'bright' },
    'Warm wetland': { temp: 'warm', water: 'waterlogged', niche: 'wetland' },
    'Perched in the mist': { temp: 'mild', hum: 'saturated', niche: 'perched', light: 'partial' },
  };
  return { SUBS, STEM, FLESH, HABITAT, HOMES, of, roll };
})();
if (typeof module !== 'undefined') module.exports = LeafLean;
