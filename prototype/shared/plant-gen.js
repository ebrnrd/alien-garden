// Plant generator: habitat -> type -> sub-form -> cross-trait -> skeleton parameters (docs/plant_generation.md).
// Works in the browser (window.PlantGen) and in Node (require). Leaf details, flowers and fruit are placeholders.
//
// WHENEVER THE GENERATOR CHANGES (here or in any other script of plants), the dashboard's page Plants Generator has to change with it: docs/game_design.md, "The Plants Generator page".
//
// There are no "Earth" and "alien" levels: every level has a base weight and habitat nudges. Whether a plant feels
// alien is an outcome of chance, never a category in the code. Only the traits that define a type are fixed.
(function (root) {
  'use strict';

  // ---------------------------------------------------------------------------
  //  Keyed randomness: every choice is a hash of the seed and a key naming it
  // ---------------------------------------------------------------------------
  function h32(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return h >>> 0;
  }
  const rndOf = seed => key => h32(seed + '|' + key) / 4294967296;

  // weights = (base × multipliers)^strength, normalized, every option kept above the floor
  function combine(base, mults, strength, floor) {
    let w = base.map((b, i) => Math.pow(b * mults.reduce((p, row) => p * row[i], 1), strength));
    let s = w.reduce((a, b) => a + b, 0);
    w = w.map(x => Math.max(x / s, floor));
    s = w.reduce((a, b) => a + b, 0);
    return w.map(x => x / s);
  }
  // The user's own say, from the Plants Generator page of the dashboard (content/generator.json). It comes on top of everything below.
  //   strange: the weirdness of every plant;  odds: { what: { value: how many times likelier } }. What isn't named counts 1, 0 is never
  //   what: 'body' (sub-forms), a parameter of PARAMS, 'coat', 'shut', 'turned' (chance.js), 'str' (leaf structures, and 'float'), 'outline' and others (leaf-lean.js);
  //   the other scripts name theirs where they ask: say(what, weights) for a choice, chance(what, p, weights) for a choice that comes with chance p
  // Nothing in it: every plant is exactly as without it.
  const TASTE = { strange: 0.3, odds: {} };
  const tune = taste => Object.assign(TASTE, { strange: 0.3, odds: {} }, taste);
  let muted = new Set();
  const told = what => !!TASTE.odds[what] && !muted.has(what), liked = (what, v) => told(what) ? TASTE.odds[what][v] ?? 1 : 1;
  function say(what, w) { if (!told(what)) return w; const o = {}; let s = 0; for (const k in w) s += o[k] = w[k] * liked(what, k); return s > 0 ? o : w; }
  // p: the chance to have any of w at all; none: what the rest is called
  function chance(what, p, w, none = 'none') { if (!told(what) || !(p > 0)) return p; let a = 0, b = 0; for (const k in w) { a += w[k]; b += w[k] * liked(what, k); } const yes = p * b / a, no = (1 - p) * liked(what, none); return yes + no > 0 ? yes / (yes + no) : p; }
  // makes something without the user's say on these: a recipe asks for them
  function aside(whats, make) { const was = muted; muted = new Set([...was, ...whats]); try { return make(); } finally { muted = was; } }
  function tasted(what, names, p) {
    if (!told(what)) return p;
    const w = p.map((x, i) => x * liked(what, names[i])), s = w.reduce((a, b) => a + b, 0);
    return s > 0 ? w.map(x => x / s) : p;      // nothing left to choose from: as if there were no say
  }
  function pick(p, r) { let a = 0; for (let i = 0; i < p.length; i++) { a += p[i]; if (r < a) return i; } return p.length - 1; }

  // ---------------------------------------------------------------------------
  //  1 · Habitat (generation chain)
  // ---------------------------------------------------------------------------
  const LV = {
    temp: ['frigid', 'cold', 'cool', 'mild', 'warm', 'hot', 'scorching'],
    season: ['none', 'dry rest', 'cold rest'],
    water: ['arid', 'dry', 'moderate', 'moist', 'waterlogged'],
    hum: ['dry air', 'moderate', 'humid', 'saturated'],
    niche: ['open', 'understory', 'rocky', 'wetland', 'perched'],
    light: ['deep shade', 'partial', 'bright', 'blazing'],
    soil: ['gritty', 'lean', 'loam', 'rich', 'peat'],
  };
  const ORDER = ['temp', 'season', 'water', 'hum', 'niche', 'light', 'soil'];
  const HAB_STRENGTH = 0.7, HAB_FLOOR = 0.01;
  const CHAIN = {
    temp: { base: [0.25, 0.8, 1.6, 2.4, 2.2, 1.2, 0.35], by: {} },
    season: {
      base: [1.8, 0.6, 0.6], by: {
        temp: {
          frigid: [0.3, 0.1, 4], cold: [0.4, 0.2, 3.5], cool: [0.7, 0.4, 2.5], mild: [1.2, 1, 0.8],
          warm: [1.3, 1.6, 0.2], hot: [1, 2.2, 0.08], scorching: [0.8, 2.5, 0.05],
        },
      },
    },
    water: {
      base: [0.35, 0.9, 2, 1.7, 0.6], by: {
        temp: {
          frigid: [1.3, 1.2, 1, 0.9, 1], cold: [1, 1, 1, 1.1, 1.2], cool: [0.6, 0.9, 1, 1.2, 1.2], mild: [0.7, 0.9, 1.1, 1.1, 1],
          warm: [1, 1, 1, 1, 1], hot: [1.8, 1.4, 0.9, 0.9, 0.8], scorching: [4, 2, 0.6, 0.4, 0.3],
        },
        season: { none: [0.7, 0.8, 1, 1.4, 1.2], 'dry rest': [2.5, 2.2, 1, 0.4, 0.3], 'cold rest': [1, 1, 1.1, 1.1, 1] },
      },
    },
    hum: {
      base: [0.7, 1.8, 1.4, 0.6], by: {
        water: {
          arid: [5, 1, 0.2, 0.05], dry: [2.5, 1.2, 0.5, 0.15], moderate: [1, 1.2, 1, 0.5],
          moist: [0.4, 1, 1.8, 2], waterlogged: [0.3, 0.9, 1.8, 2.2],
        },
        temp: {
          frigid: [1.5, 1.1, 0.7, 0.5], cold: [1.2, 1.1, 0.9, 0.7], cool: [1, 1, 1, 1], mild: [1, 1, 1, 1],
          warm: [0.9, 0.9, 1.1, 1.3], hot: [0.9, 0.8, 1.1, 1.6], scorching: [1.8, 1, 0.6, 0.5],
        },
        season: { none: [1, 1, 1, 1], 'dry rest': [1.4, 1, 0.8, 0.6], 'cold rest': [1, 1, 1, 1] },
      },
    },
    niche: {
      base: [1.4, 1.4, 0.7, 0.7, 0.7], by: {
        water: {
          arid: [1.2, 0.2, 1.8, 0.02, 0.3], dry: [1.2, 0.5, 1.5, 0.05, 0.5], moderate: [1, 1, 1, 0.3, 1],
          moist: [0.8, 1.4, 0.7, 1.5, 1.2], waterlogged: [0.5, 0.8, 0.3, 6, 0.6],
        },
        hum: {
          'dry air': [1.2, 0.6, 1.3, 0.8, 0.2], moderate: [1, 1, 1, 1, 0.7],
          humid: [0.9, 1.3, 0.8, 1.1, 1.8], saturated: [0.7, 1.6, 0.6, 1.1, 3],
        },
        temp: {
          frigid: [1.4, 0.3, 1.8, 1, 0.1], cold: [1.2, 0.6, 1.5, 1, 0.3], cool: [1, 1, 1, 1, 0.7], mild: [1, 1, 1, 1, 1],
          warm: [1, 1.1, 0.9, 1, 1.3], hot: [1, 1, 1, 1, 1.3], scorching: [1.2, 0.5, 1.5, 0.6, 0.4],
        },
      },
    },
    light: {
      base: [0.6, 1.2, 1.4, 0.7], by: {
        niche: {
          open: [0.1, 0.6, 1.4, 2.2], understory: [4, 2, 0.3, 0.03], rocky: [0.2, 0.7, 1.3, 2],
          wetland: [0.3, 0.9, 1.4, 1.3], perched: [0.5, 2, 1.2, 0.4],
        },
        hum: { 'dry air': [0.6, 0.8, 1.1, 1.8], moderate: [1, 1, 1, 1], humid: [1.1, 1.1, 1, 0.8], saturated: [1.4, 1.2, 0.9, 0.6] },
        temp: {
          frigid: [1, 1, 1, 1], cold: [1, 1, 1, 1], cool: [1, 1, 1, 1], mild: [1, 1, 1, 1],
          warm: [1, 1, 1, 1], hot: [0.8, 0.9, 1, 1.4], scorching: [0.5, 0.7, 1, 2],
        },
      },
    },
    soil: {
      base: [0.8, 1, 1.4, 1, 0.5], by: {
        water: {
          arid: [4, 1.8, 0.6, 0.2, 0.02], dry: [2, 1.6, 0.9, 0.5, 0.05], moderate: [0.8, 1, 1.2, 1, 0.4],
          moist: [0.4, 0.7, 1, 1.6, 1.4], waterlogged: [0.2, 0.4, 0.6, 1.2, 5],
        },
        niche: {
          open: [1, 1.1, 1.2, 0.9, 0.8], understory: [0.4, 0.7, 1, 2, 1.2], rocky: [4, 2, 0.5, 0.3, 0.3],
          wetland: [0.2, 0.4, 0.7, 1.2, 4], perched: [2.5, 1.5, 0.4, 0.5, 1.2],
        },
        temp: {
          frigid: [0.9, 1.2, 0.8, 0.4, 2], cold: [0.9, 1.1, 0.9, 0.6, 1.6], cool: [1, 1, 1, 1, 1.2], mild: [1, 1, 1, 1, 1],
          warm: [1, 1.1, 1, 0.9, 0.7], hot: [1.1, 1.1, 1, 0.8, 0.5], scorching: [1.5, 1.2, 0.8, 0.4, 0.2],
        },
      },
    },
  };
  function habitatProbs(v, h) {
    const t = CHAIN[v];
    return combine(t.base, Object.entries(t.by).map(([src, rows]) => rows[h[src]]), HAB_STRENGTH, HAB_FLOOR);
  }
  // locks: optional { temp: 'hot', … } to fix some variables; the rest roll around them
  function genHabitat(R, locks = {}) {
    const h = {};
    for (const v of ORDER) h[v] = locks[v] || LV[v][pick(habitatProbs(v, h), R('hab:' + v))];
    return h;
  }

  // How picky the plant is about each care slider, from where it lives. Soil is a pick, not a slider: no tolerance
  const TOLERANCE = ['narrow', 'medium', 'wide'], PICKY = [2, 1, 0.6], TOUGH = [0.6, 1, 2];
  const TOL = {
    temp: { season: { none: PICKY, 'dry rest': TOUGH, 'cold rest': TOUGH } },
    water: { water: { waterlogged: PICKY }, season: { 'dry rest': TOUGH } },
    hum: { hum: { saturated: PICKY, 'dry air': TOUGH }, niche: { perched: PICKY } },
    light: { light: { 'deep shade': PICKY }, niche: { understory: PICKY, open: TOUGH } },
  };
  const tolProbs = (k, h) => combine([1, 2, 1], Object.entries(TOL[k]).map(([src, rows]) => rows[h[src]] || [1, 1, 1]), HAB_STRENGTH, HAB_FLOOR);
  const genTolerance = (R, h) => Object.fromEntries(Object.keys(TOL).map(k => [k, TOLERANCE[pick(tolProbs(k, h), R('tol:' + k))]]));
  // The same on a planet with a difficulty, 1 to 5 (docs/game_design.md, "Difficulty"): the level says how many sliders the plant is picky and tough about, where it lives says which.
  // Some plants are a level easier or harder than their planet
  const PICKINESS = { 1: [0, 3], 2: [0, 2], 3: [1, 1], 4: [2, 0], 5: [3, 0] }, OTHER = 0.2;
  function levelTolerance(seed, h, hard) {
    const R = rndOf(seed + ':picky'), r = R('level'), [picky, tough] = PICKINESS[Math.max(1, Math.min(5, hard + (r < OTHER ? -1 : r >= 1 - OTHER ? 1 : 0)))];
    const tol = Object.fromEntries(Object.keys(TOL).map(k => [k, 'medium']));
    const give = (name, many) => {      // the likelier ones win more often
      const i = TOLERANCE.indexOf(name), at = k => -Math.log(Math.max(1e-9, R(name + ':' + k))) / tolProbs(k, h)[i];
      Object.keys(tol).filter(k => tol[k] === 'medium').map(k => [at(k), k]).sort((a, b) => a[0] - b[0]).slice(0, many).forEach(([, k]) => { tol[k] = name; });
    };
    give('narrow', picky); give('wide', tough); return tol;
  }

  // ---------------------------------------------------------------------------
  //  2 · Type, sub-form, cross-trait
  // ---------------------------------------------------------------------------
  const TYPES = ['woody', 'herb', 'climber', 'succulent', 'geophyte'];
  const TYPE_NAMES = { woody: 'woody', herb: 'herbaceous', climber: 'climber', succulent: 'succulent', geophyte: 'geophyte' };
  const TB = [2.2, 1.4, 0.9, 0.6, 0.45];
  const TM = {
    temp: { frigid: [.3, 1.5, .2, .4, 1.3], cold: [.7, 1.4, .4, .5, 1.4], cool: [1.2, 1.2, .7, .6, 1.2], mild: [1, 1, 1, 1, 1], warm: [1, 1, 1.3, 1.2, .9], hot: [.9, .8, 1.3, 1.6, 1], scorching: [.5, .5, .6, 2.5, 1.2] },
    water: { arid: [.4, .4, .3, 4, 1.8], dry: [.8, .7, .6, 2.2, 1.5], moderate: [1, 1, 1, 1, 1], moist: [1.1, 1.2, 1.3, .3, .9], waterlogged: [.5, 1.5, .6, .1, 1.6] },
    hum: { 'dry air': [1, .8, .6, 1.5, 1], moderate: [1, 1, 1, 1, 1], humid: [1, 1.1, 1.4, .6, 1], saturated: [.9, 1.2, 1.6, .4, 1] },
    light: { 'deep shade': [.6, 1.3, 1.6, .3, .7], partial: [1.1, 1.2, 1.3, .6, 1], bright: [1, 1, 1, 1.2, 1], blazing: [.7, .8, .6, 2, 1.2] },
    soil: { gritty: [.7, .7, .6, 2, 1.3], lean: [1.1, 1, 1, 1.3, 1.1], loam: [1, 1, 1, 1, 1], rich: [1.1, 1.3, 1.3, .5, 1], peat: [.8, 1.4, .6, .2, 1.1] },
    season: { none: [1.1, 1, 1.2, 1, .4], 'dry rest': [.9, 1, .7, 1.6, 2.2], 'cold rest': [1.2, 1.2, .6, .4, 2] },
    niche: { open: [1, 1.4, .5, 1, 1.2], understory: [.8, 1.3, 2.2, .4, 1], rocky: [.7, 1, .6, 2, 1.2], wetland: [.6, 1.6, .5, .15, 1.6], perched: [.3, 1.4, .8, 1.6, .3] },
  };
  // A type is as likely as its bodies together, so making one body likelier takes from all the others alike
  function typeProbs(h) {
    const p = combine(TB, Object.keys(TM).map(k => TM[k][h[k]]), 0.5, 0.02); if (!TASTE.odds.body) return p;
    const w = p.map((x, i) => { const [names, q] = bodyProbs(TYPES[i], h); return x * q.reduce((a, y, j) => a + y * liked('body', names[j]), 0); }), s = w.reduce((a, b) => a + b, 0);
    return s > 0 ? w.map(x => x / s) : p;
  }

  const SUB_STRENGTH = 0.5, SUB_FLOOR = 0.03;
  const SF = {
    woody: {
      base: { tree: 2.6, shrub: 1.5, 'palm-like': 0.5, creeping: 0.4, arch: 0.35, stilt: 0.3, 'woody spring': 0.25 },
      by: {
        // new body plans: arch spreads over poor open ground without a big trunk; stilt keeps the trunk out of water
        temp: {
          frigid: { tree: .3, shrub: 1.2, 'palm-like': .05, creeping: 4 }, cold: { tree: .7, shrub: 1.2, 'palm-like': .1, creeping: 2.5 },
          cool: { tree: 1.1, 'palm-like': .3 }, warm: { 'palm-like': 1.6, creeping: .6 }, hot: { 'palm-like': 2.2, creeping: .5 },
          scorching: { tree: .6, shrub: 1.2, 'palm-like': 1.8, creeping: .6 },
        },
        water: { arid: { tree: .3, shrub: 1.5, creeping: 1.2 }, dry: { tree: .7, shrub: 1.3 }, moist: { tree: 1.2, creeping: .8 }, waterlogged: { tree: 1.2, 'palm-like': 1.5, creeping: .5 } },
        niche: {
          open: { tree: .8, shrub: 1.2, 'palm-like': 1.2, creeping: 1.3 }, understory: { tree: 1.4, shrub: 1.4, creeping: .4 },
          rocky: { tree: .5, shrub: 1.2, 'palm-like': .5, creeping: 3 }, wetland: { tree: 1.3, shrub: 1.2, 'palm-like': 1.4, creeping: .4 },
          perched: { tree: .2, shrub: 2, 'palm-like': .1, creeping: 2 },
        },
        season: { none: { 'palm-like': 1.5, creeping: .8 }, 'cold rest': { tree: 1.2, 'palm-like': .2, creeping: 1.2 }, 'dry rest': { shrub: 1.2, 'palm-like': .8 } },
        soil: { rich: { tree: 1.2 }, lean: { shrub: 1.2 }, gritty: { tree: .8, shrub: 1.2 } },
      },
    },
    herb: {
      base: { rosette: 1.2, upright: 1.6, tuft: 1.2, cushion: 0.5, mat: 0.8, fountain: 0.4, tentacle: 0.35, 'soft spring': 0.3 },
      by: {
        temp: {
          frigid: { rosette: 1.3, upright: .5, tuft: 1.2, cushion: 4, mat: 1.5 }, cold: { rosette: 1.2, upright: .7, tuft: 1.2, cushion: 2.5, mat: 1.3 },
          warm: { upright: 1.1, cushion: .4 }, hot: { tuft: 1.3, cushion: .3, mat: .8 }, scorching: { rosette: 1.2, upright: .7, tuft: 1.5, cushion: .4, mat: .6 },
        },
        water: {
          arid: { rosette: 1.3, upright: .5, tuft: 1.3, cushion: 1.5, mat: .6 }, dry: { rosette: 1.2, upright: .8, tuft: 1.3, cushion: 1.2, mat: .8 },
          moist: { upright: 1.2, cushion: .7, mat: 1.3 }, waterlogged: { rosette: .7, upright: 1.5, tuft: 2, cushion: .3 },
        },
        light: { 'deep shade': { rosette: 1.3, upright: 1.2, tuft: .5, cushion: .3, mat: 1.5 }, blazing: { upright: .8, tuft: 1.3, cushion: 1.5, mat: .8 } },
        niche: {
          open: { upright: 1.2, tuft: 1.6, cushion: .8 }, understory: { rosette: 1.3, upright: 1.3, tuft: .6, cushion: .2, mat: 1.5 },
          rocky: { rosette: 1.4, upright: .6, cushion: 3, mat: 1.2 }, wetland: { rosette: .7, upright: 1.6, tuft: 2, cushion: .3, mat: 1.2 },
          perched: { rosette: 2.5, upright: .5, tuft: 1.2, cushion: .3 },
        },
        season: { 'cold rest': { rosette: 1.2, cushion: 1.3 }, 'dry rest': { rosette: 1.2, tuft: 1.3, mat: .8 } },
      },
    },
    climber: {
      base: { twiner: 1.4, tendril: 1.2, scrambler: 0.8, 'root climber': 0.8, trailing: 0.5, net: 0.4, ladder: 0.35 },
      by: {
        niche: {
          open: { twiner: .8, scrambler: 2, 'root climber': .3, trailing: .8 }, understory: { twiner: 1.2, tendril: 1.2, 'root climber': 1.6, trailing: .6 },
          rocky: { twiner: .7, tendril: .8, scrambler: 1.5, 'root climber': 1.4, trailing: 2 }, wetland: { twiner: 1.2, 'root climber': .6, trailing: .8 },
          perched: { twiner: .5, tendril: .6, scrambler: .4, 'root climber': 1.2, trailing: 4 },
        },
        hum: { 'dry air': { scrambler: 1.3, 'root climber': .5 }, humid: { 'root climber': 1.5 }, saturated: { 'root climber': 2, trailing: 1.3 } },
        water: { arid: { scrambler: 1.5, 'root climber': .4, trailing: 1.3 }, dry: { scrambler: 1.3, 'root climber': .6, trailing: 1.2 } },
        light: { 'deep shade': { twiner: 1.2, 'root climber': 1.4, scrambler: .7 }, blazing: { scrambler: 1.3, 'root climber': .7 } },
      },
    },
    succulent: {
      base: { column: 1, candelabra: 0.7, globe: 1, pads: 0.8, 'leaf rosette': 1.6, strings: 0.5, caudex: 0.6, 'balloon stack': 0.5, spring: 0.45 },
      by: {
        temp: {
          frigid: { column: .4, candelabra: .2, globe: 1.3, 'leaf rosette': 2, strings: .5, caudex: .5 },
          cold: { column: .5, candelabra: .3, globe: 1.3, 'leaf rosette': 2, strings: .6, caudex: .6 },
          hot: { column: 1.4, candelabra: 1.6, globe: 1.2, pads: 1.3, 'leaf rosette': .9, caudex: 1.3 },
          scorching: { column: 1.5, candelabra: 1.8, globe: 1.2, pads: 1.3, 'leaf rosette': .8, caudex: 1.4 },
        },
        water: { arid: { column: 1.5, candelabra: 1.4, globe: 1.5, pads: 1.1, 'leaf rosette': .8, strings: .5, caudex: 1.3 }, moderate: { globe: .7, 'leaf rosette': 1.3, strings: 1.3 }, moist: { globe: .6, 'leaf rosette': 1.3, strings: 1.6 } },
        hum: { humid: { column: .7, globe: .7, 'leaf rosette': 1.2, strings: 1.6 }, saturated: { column: .6, globe: .6, 'leaf rosette': 1.2, strings: 2 } },
        niche: {
          open: { column: 1.3, candelabra: 1.5, globe: .8, pads: 1.3 }, understory: { pads: 1.2, 'leaf rosette': 1.3, strings: 1.5, candelabra: .5 },
          rocky: { column: .8, candelabra: .6, globe: 2, 'leaf rosette': 1.6, caudex: 1.5 },
          perched: { column: .3, candelabra: .1, globe: .3, pads: .8, 'leaf rosette': 1.5, strings: 4, caudex: .5 },
        },
        light: { 'deep shade': { 'leaf rosette': 1.3, strings: 1.5, column: .7 }, partial: { strings: 1.3, 'leaf rosette': 1.2 }, blazing: { column: 1.3, candelabra: 1.3, globe: 1.3 } },
        season: { 'dry rest': { caudex: 2 } },
      },
    },
    geophyte: {
      base: { bulb: 1.2, corm: 0.8, tuber: 1, rhizome: 1, lantern: 0.35, periscope: 0.35 },
      by: {
        season: { none: { bulb: .4, corm: .4, tuber: 1.2, rhizome: 1.8 }, 'dry rest': { bulb: 1.5, corm: 2.5, tuber: 1.2, rhizome: .6 }, 'cold rest': { bulb: 2.5, tuber: 1, rhizome: 1.2 } },
        water: { arid: { bulb: 1.3, corm: 1.5, rhizome: .3 }, moist: { bulb: .8, corm: .7, tuber: 1.5, rhizome: 1.5 }, waterlogged: { bulb: .4, corm: .3, tuber: 1.2, rhizome: 4 } },
        niche: {
          open: { bulb: 1.3, corm: 1.3 }, understory: { tuber: 1.5, rhizome: 1.3 }, rocky: { bulb: 1.4, corm: 1.2, rhizome: .6 },
          wetland: { rhizome: 3 }, perched: { bulb: .3, corm: .3, tuber: 2, rhizome: 1.5 },
        },
        soil: { gritty: { bulb: 1.3, corm: 1.3, rhizome: .6 }, rich: { tuber: 1.3 }, peat: { rhizome: 1.8 } },
      },
    },
  };
  // Habitat nudges for the new body plans (sub-forms with no Earth match), merged into the tables above.
  const NEW_SF = {
    woody: {
      arch:  { niche: { open: 1.3, rocky: 1.8, understory: .6, perched: .2, wetland: .5 }, soil: { lean: 1.5, gritty: 1.3, rich: .7 }, water: { dry: 1.2 } },
      'woody spring': { niche: { rocky: 1.8, open: 1.4, understory: .6, wetland: .5 }, temp: { cold: 1.3, frigid: 1.3 } },
      stilt: { niche: { wetland: 4, rocky: .4, perched: .1, open: .7 }, water: { waterlogged: 4, moist: 1.3, dry: .4, arid: .2 }, soil: { peat: 1.5 } },
    },
    herb: {
      fountain: { hum: { 'dry air': .5, humid: 1.5, saturated: 2.5 }, water: { moist: 1.3, arid: .4 }, light: { partial: 1.2 } },
      'soft spring': { niche: { rocky: 1.5, open: 1.3, perched: 1.3 }, hum: { 'dry air': 1.2 } },
      tentacle: { niche: { perched: 2.5, understory: 1.3, open: .5 }, hum: { humid: 1.5, saturated: 1.8, 'dry air': .5 }, light: { 'deep shade': 1.5, partial: 1.2, blazing: .5 } },
    },
    climber: {
      net:    { niche: { understory: 1.6, open: .5, perched: .5 }, hum: { humid: 1.3, saturated: 1.8, 'dry air': .6 } },
      ladder: { niche: { understory: 1.5, wetland: 1.2, open: .6, perched: .4 }, light: { 'deep shade': 1.3, partial: 1.2 } },
    },
    succulent: {
      'balloon stack': { water: { arid: 1.6, dry: 1.2, moist: .5 }, season: { 'dry rest': 1.8 }, niche: { open: 1.2 } },
      spring: { niche: { rocky: 2, open: 1.5, understory: .5, perched: .3 }, water: { dry: 1.3, arid: 1.2 } },
    },
    geophyte: {
      lantern:   { water: { waterlogged: 3, moist: 1.3, arid: .3, dry: .6 }, niche: { wetland: 2.5, rocky: .5 } },
      periscope: { light: { 'deep shade': 3, partial: 1.3, blazing: .3 }, niche: { understory: 2, open: .5 }, water: { moist: 1.3, arid: .5 } },
    },
  };
  for (const [t, subs] of Object.entries(NEW_SF)) for (const [s, vars] of Object.entries(subs)) for (const [v, rows] of Object.entries(vars)) for (const [lvl, m] of Object.entries(rows)) {
    const by = SF[t].by; by[v] = by[v] || {}; by[v][lvl] = by[v][lvl] || {}; by[v][lvl][s] = m;
  }
  function bodyProbs(type, h) {      // before the user's say
    const t = SF[type], names = Object.keys(t.base);
    const mults = Object.entries(t.by).filter(([v, rows]) => rows[h[v]]).map(([v, rows]) => names.map(n => rows[h[v]][n] ?? 1));
    return [names, combine(names.map(n => t.base[n]), mults, SUB_STRENGTH, SUB_FLOOR)];
  }
  function subformProbs(type, h) { const [names, p] = bodyProbs(type, h); return [names, tasted('body', names, p)]; }
  const typeOfSub = sub => TYPES.find(t => sub in SF[t].base);

  const CROSS = {
    woody: [
      { trait: 'storage trunk', base: 0.06, on: ['tree', 'shrub', 'palm-like'],
        by: { season: { 'dry rest': 3, 'cold rest': .5 }, water: { arid: 2, dry: 2, moist: .4, waterlogged: .3 } } },
    ],
    herb: [
      { trait: 'woody base', base: 0.08, on: ['upright', 'cushion', 'mat'],
        by: { water: { arid: 2, dry: 2, moist: .6, waterlogged: .3 }, niche: { open: 1.5, rocky: 1.5, wetland: .4 }, season: { 'dry rest': 1.8 } } },
      { trait: 'storage roots', base: 0.05, on: ['rosette', 'upright', 'tuft', 'mat'], by: { season: { 'dry rest': 2.5, 'cold rest': 2, none: .4 } } },
    ],
    climber: [
      { trait: 'woody', base: 0.15, on: ['twiner', 'tendril', 'scrambler', 'root climber'],
        by: { niche: { understory: 2, perched: .5 }, season: { none: 1.5, 'cold rest': .6 }, temp: { frigid: .3, cold: .5 } } },
      { trait: 'tuberous root', base: 0.06, on: ['twiner', 'tendril', 'scrambler', 'trailing'], by: { season: { 'dry rest': 3, 'cold rest': 1.5, none: .4 } } },
      { trait: 'succulent', base: 0.05, on: ['twiner', 'trailing', 'root climber'],
        by: { water: { arid: 3, dry: 3, moist: .3, waterlogged: .1 }, niche: { perched: 2 } } },
    ],
    succulent: [
      { trait: 'woody', base: 0.06, on: ['column', 'candelabra', 'pads', 'leaf rosette'],
        by: { niche: { open: 1.5, rocky: .7, perched: .3 }, temp: { frigid: .3, cold: .5, hot: 1.3, scorching: 1.3 } } },
      { trait: 'climbing', base: 0.05, on: ['column', 'strings'],
        by: { niche: { understory: 3, perched: 2, open: .4 }, hum: { humid: 1.5, saturated: 1.8, 'dry air': .5 } } },
    ],
    geophyte: [
      { trait: 'climbing', base: 0.06, on: ['tuber'], by: { niche: { understory: 2.5, open: .5, wetland: .5 }, hum: { humid: 1.3, saturated: 1.3 } } },
    ],
  };
  const CROSS_CAP = 0.4;
  function crossProbs(type, sub, h) {
    return CROSS[type].filter(c => c.on.includes(sub)).map(c => {
      const m = Object.entries(c.by).reduce((p, [v, rows]) => p * (rows[h[v]] ?? 1), 1);
      return [c.trait, Math.min(CROSS_CAP, c.base * Math.sqrt(m))];
    });
  }

  // ---------------------------------------------------------------------------
  //  3 · Skeleton parameters
  // ---------------------------------------------------------------------------
  // Roll order: each parameter can be pulled by the ones before it. Leaf shape, angle and thickness are
  // placeholders here (leaf details are a later step); the b_ parameters (branches unlike the trunk) start as 'same'.
  const PARAMS = {
    size: ['tiny', 'small', 'medium', 'large', 'huge'],
    stout: ['slender', 'medium', 'stout'],
    kind: ['woody', 'herbaceous', 'fleshy'],
    internodes: ['short', 'normal', 'long'],
    pattern: ['leader', 'relay', 'fork'],
    depth: ['0', '1', '2', '3'],
    angle: ['steep', 'spreading', 'flat', 'drooping', 'curl back'],
    place: ['low', 'even', 'high', 'one side'],
    arms: ['2', '3'],
    curve: ['straight', 'lean', 'arching', 'zig-zag', 'S-wave', 'spiral', 'coil', 'hooked tip', 'kinked'],
    taper: ['thick base', 'even', 'club', 'swollen middle', 'beaded', 'segmented', 'lobed'],
    rhythm: ['even', 'long-short', 'lengthening', 'shortening'],
    dir: ['up', 'sideways then up', 'down then up'],
    lpn: ['1', '2', '3', '6'],
    squash: ['none', 'base', 'tips'],
    arm: ['none', 'prickles', 'thorns', 'spines', 'hooks'],
    leaf: ['none', 'tiny', 'small', 'medium', 'large', 'huge'],
    lshape: ['needle', 'strap', 'lance', 'oval', 'round', 'heart'],
    langle: ['upright', 'spreading', 'drooping'],
    lflesh: ['flat', 'fleshy'],
  };
  const BRANCH = {
    b_kind: ['same', 'woody', 'herbaceous', 'fleshy'],
    b_pattern: ['same', 'leader', 'relay', 'fork'],
    b_curve: ['same', ...PARAMS.curve],
    b_stout: ['same', ...PARAMS.stout],
    b_taper: ['same', ...PARAMS.taper],
  };
  const LABELS = {
    size: 'Size', stout: 'Stoutness', kind: 'Stem kind', internodes: 'Internode length', pattern: 'Branching', depth: 'Depth', angle: 'Branch angle',
    place: 'Placement', arms: 'Fork arms', curve: 'Curve', taper: 'Taper', rhythm: 'Internode rhythm', dir: 'Growth direction', lpn: 'Leaves per node',
    squash: 'Squashed internodes', arm: 'Armature', leaf: 'Leaf size', lshape: 'Leaf shape', langle: 'Leaf angle', lflesh: 'Leaf thickness',
    b_kind: 'Stem kind', b_pattern: 'Branching', b_curve: 'Curve', b_stout: 'Stoutness', b_taper: 'Taper',
  };

  // Base weights. Unusual-looking levels are just levels with lower weights; the habitat nudges them like any other.
  const DEFAULTS = {
    size: { tiny: 0.5, small: 1, medium: 1.5, large: 1, huge: 0.5 }, stout: { slender: 1, medium: 1.5, stout: 0.6 },
    kind: { woody: 1 }, internodes: { short: 0.6, normal: 2, long: 0.6 },
    pattern: { leader: 1, relay: 1.5, fork: 0.3 }, depth: { 0: 1, 1: 1, 2: 1, 3: 0.4 },
    angle: { steep: 1, spreading: 2, flat: 0.7, drooping: 0.6, 'curl back': 0.2 }, place: { low: 0.6, even: 2, high: 1, 'one side': 0.15 },
    arms: { 2: 1, 3: 0.25 },
    curve: { straight: 2, lean: 1.5, arching: 0.6, 'zig-zag': 0.6, 'S-wave': 0.3, spiral: 0.2, coil: 0.15, 'hooked tip': 0.2, kinked: 0.2 },
    taper: { 'thick base': 2, even: 1, club: 0.2, 'swollen middle': 0.25, beaded: 0.2, segmented: 0.2, lobed: 0.15 },
    rhythm: { even: 2, 'long-short': 0.12, lengthening: 0.15, shortening: 0.15 }, dir: { up: 2, 'sideways then up': 0.15, 'down then up': 0.06 },
    lpn: { 1: 2, 2: 1.5, 3: 0.4, 6: 0.06 }, squash: { none: 1 }, arm: { none: 6, prickles: 0.5, thorns: 0.5, spines: 0.3, hooks: 0.08 },
    leaf: { none: 0.05, tiny: 0.6, small: 1.5, medium: 1.5, large: 0.8, huge: 0.3 },
    lshape: { needle: 0.3, strap: 0.4, lance: 1.5, oval: 1.5, round: 0.6, heart: 0.8 }, langle: { upright: 1, spreading: 2, drooping: 0.6 }, lflesh: { flat: 1 },
  };
  // A sub-form's preferences are nudges, not limits: levels it doesn't list keep RARE × their default weight.
  // Only HARD parameters (the ones that define the type or the sub-form) are limited to the listed levels.
  const RARE = 0.15;
  const CLIMB = { kind: { herbaceous: 1 }, size: { large: 1, huge: 2 }, depth: { 0: 0.5, 1: 1 }, stout: { slender: 2, medium: 1 }, lpn: { 1: 3, 2: 1 },
    curve: { straight: 1, lean: 1, 'zig-zag': 1.5 }, lshape: { heart: 3, oval: 1, lance: 0.6 } };
  const GEO = { kind: { herbaceous: 1 }, squash: { base: 1 }, depth: { 0: 1 }, size: { small: 2, medium: 1 }, lpn: { 1: 1, 2: 1 }, langle: { upright: 2, spreading: 1 }, hard: ['squash'] };
  const ROSETTE = ['squash'];
  const FORMS = {
    tree: { build: 'tree', kind: { woody: 1 }, pattern: { leader: 1, relay: 1.6, fork: 0.3 }, depth: { 2: 1, 3: 1.2 }, size: { medium: 1, large: 2, huge: 1.5 },
      place: { even: 1, high: 2 }, squash: { none: 4, tips: 1 }, lpn: { 1: 3, 2: 1.5, 3: 0.3 }, curve: { straight: 3, lean: 1, arching: 0.5, 'zig-zag': 0.5 } },
    shrub: { build: 'shrub', kind: { woody: 1 }, pattern: { leader: 0.3, relay: 2, fork: 0.3 }, depth: { 1: 1, 2: 1.5 }, size: { small: 1, medium: 2, large: 0.7 },
      place: { low: 0.5, even: 2, high: 1 }, curve: { straight: 1, lean: 1, arching: 1.5, 'zig-zag': 0.7 } },
    'palm-like': { build: 'palm-like', kind: { woody: 1 }, stout: { stout: 4, medium: 0.5 }, pattern: { leader: 3, fork: 0.6 }, depth: { 0: 4, 1: 0.6 }, size: { medium: 1, large: 2, huge: 1 },
      squash: { tips: 1 }, leaf: { large: 1, huge: 2 }, lshape: { strap: 1, lance: 1.5 }, langle: { spreading: 1, drooping: 1.5 }, curve: { straight: 2, lean: 1.5, arching: 0.5 }, hard: ROSETTE },
    creeping: { build: 'creeping', kind: { woody: 1 }, pattern: { relay: 2, leader: 0.5 }, depth: { 1: 1, 2: 1 }, size: { tiny: 1, small: 2 }, stout: { slender: 2, medium: 1 },
      leaf: { tiny: 2, small: 2 }, angle: { steep: 2, spreading: 1 } },
    upright: { build: 'upright', kind: { herbaceous: 1 }, pattern: { leader: 1, relay: 2 }, depth: { 0: 1, 1: 1.5, 2: 0.4 }, size: { small: 2, medium: 2, large: 0.6 }, lpn: { 1: 2, 2: 2, 3: 0.5 } },
    rosette: { build: 'rosette', kind: { herbaceous: 1 }, squash: { base: 1 }, depth: { 0: 1 }, leaf: { small: 1, medium: 2, large: 1 }, size: { tiny: 1, small: 2, medium: 1 }, lpn: { 1: 2, 2: 1 },
      lshape: { lance: 1, oval: 2, round: 0.7, heart: 0.5 }, langle: { spreading: 2, upright: 0.5 }, hard: ROSETTE },
    tuft: { build: 'tuft', kind: { herbaceous: 1 }, squash: { base: 1 }, depth: { 0: 1 }, size: { small: 2, medium: 1 }, lpn: { 2: 1, 3: 2 },
      lshape: { strap: 3, needle: 1 }, langle: { upright: 2, spreading: 1 }, leaf: { medium: 1, large: 2 }, hard: ROSETTE },
    cushion: { build: 'shrub', kind: { herbaceous: 1 }, depth: { 1: 1, 2: 1 }, size: { tiny: 2, small: 1 }, stout: { medium: 1, stout: 1 }, internodes: { short: 1 }, leaf: { tiny: 2, small: 1 } },
    mat: { build: 'mat', kind: { herbaceous: 1 }, size: { tiny: 2, small: 1 }, depth: { 1: 1 }, leaf: { tiny: 1, small: 2, medium: 0.5 }, lshape: { oval: 2, round: 2, heart: 1 }, hard: ['depth'] },
    twiner: { build: 'climber', ...CLIMB }, tendril: { build: 'climber', ...CLIMB }, 'root climber': { build: 'climber', ...CLIMB },
    scrambler: { build: 'climber', ...CLIMB, arm: { none: 0.3, prickles: 3, thorns: 1, hooks: 0.5 } },
    trailing: { build: 'climber', ...CLIMB, size: { medium: 1, large: 1 }, angle: { drooping: 2, 'curl back': 0.3 } },
    column: { build: 'column', kind: { fleshy: 1 }, depth: { 0: 1 }, size: { small: 1, medium: 2, large: 1 }, arm: { spines: 4, none: 0.5 }, leaf: { none: 1 },
      curve: { straight: 3, lean: 1, arching: 0.4, 'zig-zag': 0.3 }, taper: { even: 2, 'thick base': 0.5 }, lflesh: { fleshy: 1 } },
    globe: { build: 'globe', kind: { fleshy: 1 }, depth: { 0: 1 }, size: { tiny: 1, small: 2 }, arm: { spines: 4, none: 0.5 }, leaf: { none: 1 }, curve: { straight: 2, lean: 1, arching: 0.3 },
      taper: { even: 2, 'thick base': 1 }, lflesh: { fleshy: 1 } },
    candelabra: { build: 'candelabra', kind: { fleshy: 1 }, pattern: { leader: 1 }, depth: { 1: 1 }, size: { medium: 1, large: 2, huge: 1 }, arm: { spines: 4, none: 0.3 }, leaf: { none: 1 },
      curve: { straight: 3, lean: 1, arching: 0.4 }, taper: { even: 2, 'thick base': 0.6 }, place: { high: 2, even: 1, low: 0.4 }, lflesh: { fleshy: 1 } },
    pads: { build: 'pads', kind: { fleshy: 1 }, depth: { 1: 0.5, 2: 1, 3: 1.5 }, size: { small: 1, medium: 2 }, arm: { spines: 3, none: 1, prickles: 0.3 }, leaf: { none: 1 },
      pattern: { leader: 2, relay: 1, fork: 0.6 }, place: { high: 2, even: 1.5, low: 0.5 }, angle: { steep: 1, spreading: 2, flat: 0.6, drooping: 0.4 },
      lpn: { 1: 1.5, 2: 2, 3: 0.6 }, curve: { straight: 2, lean: 1.5, arching: 1, 'zig-zag': 0.6 }, taper: { even: 2, 'thick base': 1.5 }, lflesh: { fleshy: 1 } },
    caudex: { build: 'caudex', kind: { woody: 1 }, depth: { 0: 1, 1: 1 }, size: { tiny: 1, small: 2 }, stout: { slender: 2 }, leaf: { small: 1, medium: 1 }, pattern: { relay: 1 } },
    'leaf rosette': { build: 'leaf rosette', kind: { fleshy: 1 }, squash: { base: 1 }, depth: { 0: 1 }, size: { tiny: 1, small: 2 }, lflesh: { fleshy: 1 }, leaf: { small: 1, medium: 2 },
      lshape: { lance: 1, oval: 2, round: 1 }, langle: { upright: 1, spreading: 2 }, lpn: { 1: 1 }, hard: ['squash', 'lflesh'] },
    strings: { build: 'creeping', kind: { herbaceous: 1 }, depth: { 0: 1, 1: 1 }, size: { small: 1, medium: 1 }, stout: { slender: 1 }, angle: { drooping: 1 }, leaf: { tiny: 1, small: 2 },
      arm: { none: 1 }, lshape: { round: 3, oval: 1 }, lflesh: { fleshy: 1 }, hard: ['lflesh'] },
    bulb: { build: 'bulb', ...GEO, leaf: { medium: 1, large: 2 }, lshape: { strap: 4, lance: 1 } },
    corm: { build: 'bulb', ...GEO, leaf: { medium: 2, large: 1 }, lshape: { strap: 2, lance: 2 } },
    tuber: { build: 'bulb', ...GEO, leaf: { medium: 1, large: 2, huge: 0.5 }, lshape: { heart: 3, round: 1, oval: 1 } },
    rhizome: { build: 'bulb', ...GEO, lpn: { 2: 1 }, leaf: { medium: 1, large: 2 }, lshape: { strap: 2, lance: 2 } },
    // new body plans
    arch: { build: 'arch', kind: { woody: 1 }, size: { small: 1, medium: 2, large: 0.5 }, stout: { slender: 2, medium: 1 }, depth: { 1: 1, 2: 0.6 }, pattern: { leader: 1, relay: 1.5 },
      curve: { straight: 2, 'zig-zag': 1, kinked: 1 }, arm: { none: 1, prickles: 1.5, thorns: 0.5 } },
    stilt: { build: 'stilt', kind: { woody: 1 }, size: { medium: 1, large: 2, huge: 1 }, depth: { 1: 0.5, 2: 1, 3: 0.6 }, pattern: { leader: 1, relay: 1.5, fork: 0.4 }, place: { even: 1, high: 2 },
      curve: { straight: 3, lean: 1 }, leaf: { medium: 1, large: 1 } },
    fountain: { build: 'fountain', kind: { herbaceous: 1 }, size: { small: 1, medium: 2, large: 0.6 }, stout: { slender: 2, medium: 1 }, leaf: { tiny: 1, small: 2, medium: 0.5 },
      lpn: { 1: 1, 2: 1 }, lshape: { needle: 1, strap: 1, lance: 1.5 } },
    tentacle: { build: 'tentacle', kind: { herbaceous: 1 }, size: { small: 1, medium: 2, large: 0.5 }, stout: { stout: 2, medium: 1 }, leaf: { small: 1, medium: 1.5 }, lshape: { oval: 1, round: 1, heart: 1 } },
    net: { build: 'net', ...CLIMB, leaf: { tiny: 1, small: 2, medium: 0.5 }, lpn: { 1: 1 } },
    ladder: { build: 'ladder', ...CLIMB, curve: { straight: 2, lean: 1, 'zig-zag': 1 }, leaf: { tiny: 1, small: 2, medium: 0.5 }, lpn: { 1: 1 } },
    'balloon stack': { build: 'balloon stack', kind: { fleshy: 1 }, depth: { 0: 1 }, size: { small: 1, medium: 2 }, arm: { none: 2, spines: 1, prickles: 0.3 }, leaf: { none: 1, tiny: 0.3 },
      curve: { straight: 2, lean: 1, 'zig-zag': 0.6 }, stout: { medium: 1, stout: 2 }, lflesh: { fleshy: 1 } },
    // springs: growth direction sets the coil's axis (up = standing, sideways then up = lying on the soil, down then up = leaning)
    spring: { build: 'spring', kind: { fleshy: 1 }, depth: { 0: 1 }, size: { small: 2, medium: 1 }, arm: { none: 1, spines: 2 }, leaf: { none: 1, tiny: 0.4 }, stout: { slender: 1, medium: 2 }, lflesh: { fleshy: 1 },
      dir: { 'sideways then up': 2, up: 1, 'down then up': 0.6 } },
    'woody spring': { build: 'spring', kind: { woody: 1 }, depth: { 0: 1, 1: 1 }, size: { small: 1, medium: 2, large: 0.5 }, stout: { slender: 1, medium: 1.5 }, dir: { up: 2, 'down then up': 1, 'sideways then up': 0.5 },
      leaf: { tiny: 1, small: 2, medium: 1 } },
    'soft spring': { build: 'spring', kind: { herbaceous: 1 }, depth: { 0: 1, 1: 0.5 }, size: { small: 2, medium: 1 }, stout: { slender: 2, medium: 1 }, dir: { up: 2, 'down then up': 1, 'sideways then up': 0.7 },
      leaf: { tiny: 1, small: 2, medium: 1 } },
    lantern: { build: 'lantern', ...GEO, size: { small: 1, medium: 2 }, leaf: { medium: 2, large: 1 }, lshape: { strap: 2, lance: 2, oval: 0.5 } },
    periscope: { build: 'periscope', ...GEO, squash: { none: 1 }, leaf: { large: 2, huge: 1 }, lshape: { heart: 2, round: 1.5, oval: 1, lance: 0.5 } },
  };

  // Habitat nudges per parameter (sparse: a level missing from a row has no opinion).
  const HM = {
    size: {
      light: { 'deep shade': { tiny: .7, large: 1.5, huge: 1.5 }, blazing: { tiny: 1.3, small: 1.3, large: .8, huge: .6 } },
      niche: {
        open: { tiny: 1.3, small: 1.3, large: .7, huge: .5 }, rocky: { tiny: 1.8, small: 1.5, large: .5, huge: .3 },
        understory: { tiny: .7, large: 1.4, huge: 1.4 }, perched: { tiny: 1.5, small: 1.6, large: .5, huge: .3 },
        wetland: { tiny: .6, medium: 1.3, large: 1.5 },
      },
      soil: { gritty: { tiny: 1.4, small: 1.2, large: .8, huge: .6 }, lean: { tiny: 1.3, small: 1.2, huge: .7 }, rich: { tiny: .7, large: 1.4, huge: 1.4 }, peat: { small: 1.2, huge: .7 } },
      temp: { frigid: { tiny: 2.5, small: 1.5, large: .4, huge: .2 }, cold: { tiny: 1.6, small: 1.3, large: .7, huge: .4 }, warm: { large: 1.2 } },
      water: { arid: { tiny: 1.4, small: 1.3, large: .7, huge: .5 }, dry: { tiny: 1.2, huge: .8 }, moist: { large: 1.3, huge: 1.3 } },
    },
    stout: {
      light: { 'deep shade': { slender: 2, stout: .6 }, partial: { slender: 1.3 }, blazing: { stout: 1.3 } },
      water: { arid: { slender: .5, stout: 2.5 }, dry: { slender: .7, stout: 1.6 }, moist: { slender: 1.2 } },
      niche: { open: { stout: 1.3 }, rocky: { slender: .8, stout: 1.6 }, understory: { slender: 1.5, stout: .8 }, wetland: { slender: 1.5 } },
      soil: { lean: { slender: 1.4 }, gritty: { slender: 1.2 }, rich: { stout: 1.2 } },
      temp: { frigid: { stout: 1.8 }, cold: { stout: 1.3 } },
      season: { 'dry rest': { slender: .7, stout: 1.8 } },
    },
    internodes: {
      light: { 'deep shade': { short: .5, long: 3 }, partial: { long: 1.4 }, bright: { short: 1.3 }, blazing: { short: 1.8, long: .5 } },
      hum: { humid: { long: 1.3 }, saturated: { long: 1.6 } },
      niche: { open: { short: 1.4 }, rocky: { short: 1.8, long: .6 }, understory: { long: 1.6 }, wetland: { long: 1.3 } },
      temp: { frigid: { short: 2 }, cold: { short: 1.5 } },
      water: { arid: { short: 1.6 }, moist: { long: 1.3 } },
      soil: { lean: { short: 1.2 }, rich: { long: 1.3 } },
    },
    pattern: {
      light: { 'deep shade': { leader: 2 }, bright: { relay: 1.3 }, blazing: { relay: 1.3, fork: 1.3 } },
      temp: { frigid: { leader: 3.5 }, cold: { leader: 3 }, cool: { leader: 1.6 }, warm: { leader: .8 }, hot: { leader: .6, fork: 1.5 }, scorching: { leader: .5, fork: 2 } },
      water: { arid: { leader: .7, fork: 2 }, dry: { fork: 1.5 } },
      niche: { understory: { leader: 1.5 } },
    },
    depth: {
      light: { 'deep shade': { 0: 1.8, 1: 1.3, 2: .7, 3: .4 }, bright: { 2: 1.2, 3: 1.3 }, blazing: { 2: 1.2, 3: 1.2 } },
      water: { arid: { 0: 1.3, 3: .6 }, moist: { 2: 1.2, 3: 1.3 } },
      soil: { lean: { 3: .7 }, rich: { 2: 1.3, 3: 1.4 } },
      niche: { wetland: { 0: 4, 2: .4, 3: .2 } },
    },
    angle: {
      temp: { frigid: { drooping: 2.5 }, cold: { drooping: 2 }, cool: { drooping: 1.3 }, warm: { flat: 1.2 }, hot: { flat: 1.8 }, scorching: { flat: 2.2 } },
      water: { arid: { flat: 2.5, drooping: .6 }, dry: { flat: 1.8, drooping: .8 } },
      light: { 'deep shade': { steep: .6 }, blazing: { steep: 1.3 } },
      hum: { humid: { drooping: 1.6, 'curl back': 1.6 }, saturated: { drooping: 2.2, 'curl back': 2.2 } },       // heavy, wet growth
      niche: { open: { steep: 1.2 }, perched: { drooping: 2.5, 'curl back': 2 } },
    },
    place: {
      light: { 'deep shade': { high: 1.8 }, partial: { high: 1.2 } },
      water: { arid: { high: 1.5 }, dry: { high: 1.3 } },
      temp: { hot: { high: 1.3 }, scorching: { high: 1.5 } },
      niche: { open: { low: 1.3, 'one side': 3 }, rocky: { 'one side': 4 }, understory: { high: 1.5, 'one side': .5 }, wetland: { 'one side': .6 } },     // wind-shaped "flag" crowns
    },
    arms: {
      water: { arid: { 3: 1.6 } }, temp: { scorching: { 3: 1.4 } },
    },
    curve: {
      niche: {
        open: { lean: 1.5, spiral: 2.5, coil: .5 }, rocky: { lean: 1.6, arching: 1.3, 'zig-zag': 1.2, kinked: 4, spiral: 2.5, coil: .5 },
        wetland: { straight: 3, lean: .6, 'S-wave': 2, coil: .5, kinked: .5 }, understory: { 'S-wave': 2.5, kinked: .6 }, perched: { coil: 5, 'hooked tip': 2, kinked: .6 },
      },
      light: { 'deep shade': { lean: 1.4, arching: 1.6, 'hooked tip': 4, 'S-wave': 1.6 }, partial: { 'hooked tip': 1.5 }, bright: { 'hooked tip': .5 }, blazing: { 'hooked tip': .3 } },   // reaching, searching
      hum: { 'dry air': { coil: .5 }, humid: { coil: 1.8 }, saturated: { arching: 1.4, coil: 2.5 } },
      temp: { frigid: { lean: 1.4, spiral: 2.5, kinked: 1.5 }, cold: { spiral: 1.6, kinked: 1.4 }, hot: { spiral: .7 }, scorching: { spiral: .7 } },
    },
    taper: {
      water: { arid: { 'thick base': 1.6, club: 3, 'swollen middle': 3, lobed: 2.5, beaded: 2, segmented: .3 }, dry: { club: 2, 'swollen middle': 2, beaded: 2, segmented: .5 }, moist: { club: .5, 'swollen middle': .5, lobed: .5 }, waterlogged: { segmented: 3, club: .3, 'swollen middle': .3, lobed: .3, beaded: .5 } },
      season: { 'dry rest': { 'thick base': 1.6, 'swollen middle': 2.2, club: 1.8, beaded: 1.5 } },
      niche: { wetland: { even: 1.5, segmented: 5 }, perched: { beaded: 5, 'swollen middle': 1.5 }, rocky: { lobed: 2 }, understory: { club: .6, lobed: .6 } },     // jointed reeds; pseudobulbs
      temp: { scorching: { lobed: 1.5 } },
    },
    rhythm: {
      season: { 'dry rest': { 'long-short': 1.8 }, 'cold rest': { 'long-short': 1.8 } },      // growth flushes
      light: { 'deep shade': { lengthening: 2 }, blazing: { shortening: 1.5 } },
      temp: { frigid: { shortening: 1.8 }, cold: { shortening: 1.4 } },
    },
    dir: {
      niche: { open: { 'sideways then up': 1.8 }, rocky: { 'sideways then up': 1.8, 'down then up': 1.5 }, perched: { 'down then up': 3 } },
      temp: { frigid: { 'sideways then up': 1.6 } },
    },
    lpn: {
      niche: { wetland: { 3: 2, 6: 2.5 } },
      light: { 'deep shade': { 6: 1.5 } },
    },
    arm: {
      water: { arid: { none: .4, prickles: 1.5, thorns: 3, spines: 4 }, dry: { none: .7, prickles: 1.4, thorns: 2.2, spines: 2 }, moist: { none: 1.3 }, waterlogged: { none: 1.5 } },
      temp: { frigid: { none: 1.3 }, cold: { none: 1.3 }, hot: { thorns: 1.5, spines: 1.5 }, scorching: { thorns: 1.8, spines: 2 } },
      niche: { open: { prickles: 1.3, thorns: 1.6, spines: 1.3 }, rocky: { thorns: 1.3, spines: 1.6 }, understory: { none: 1.4, hooks: 2 }, perched: { none: 1.5 } },
      light: { blazing: { thorns: 1.3, spines: 1.3 } },
      hum: { humid: { hooks: 1.4 } },
    },
    leaf: {
      light: { 'deep shade': { tiny: .3, small: .5, large: 3, huge: 3 }, partial: { tiny: .7, medium: 1.2, large: 1.6, huge: 1.4 }, bright: { tiny: 1.2, small: 1.3, large: .8 }, blazing: { tiny: 2, small: 1.6, large: .5, huge: .3 } },
      water: { arid: { none: 5, tiny: 2, small: 1.4, large: .5, huge: .3 }, dry: { none: 2, tiny: 1.5, small: 1.3, large: .7, huge: .5 }, moist: { large: 1.4, huge: 1.4 }, waterlogged: { large: 1.2 } },
      hum: { 'dry air': { tiny: 1.4, small: 1.3, huge: .6 }, humid: { large: 1.3 }, saturated: { large: 1.5, huge: 1.6 } },
      temp: { frigid: { tiny: 2.5, small: 1.5, large: .4, huge: .2 }, cold: { tiny: 1.6, small: 1.3, large: .6, huge: .4 }, hot: { tiny: 1.2, small: 1.2 }, scorching: { tiny: 1.6, small: 1.3, huge: .5 } },
      soil: { gritty: { tiny: 1.3, small: 1.3 }, lean: { small: 1.3 }, rich: { large: 1.3, huge: 1.3 }, peat: { small: 1.4, large: .8 } },
    },
  };

  // Earlier skeleton traits pulling later ones (Corner's rules and plant size).
  function earlier(k, P) {
    if (k === 'leaf') {
      const m = {};
      if (P.stout === 'stout') Object.assign(m, { tiny: .2, small: .4, large: 3, huge: 3 });
      if (P.stout === 'slender') Object.assign(m, { tiny: 1.8, small: 1.8, large: .6, huge: .4 });
      if (P.size === 'tiny') { m.large = (m.large ?? 1) * .4; m.huge = (m.huge ?? 1) * .2; }
      return m;
    }
    if (k === 'depth' && P.stout === 'stout') return { 2: .3, 3: .2 };
    return {};
  }

  const SHARPEN = 1.2, HM_STRENGTH = 0.8, PARAM_FLOOR = 0.003;
  // weight = (sub-form weight × earlier traits)^1.2 × (habitat nudges)^0.8
  function paramProbs(k, sub, h, P) {
    const F = FORMS[sub], levels = PARAMS[k], tpl = F[k], def = DEFAULTS[k], e = earlier(k, P);
    const hard = k === 'kind' || (F.hard || []).includes(k);
    const sw = l => tpl ? (tpl[l] ?? (hard ? 0 : RARE * (def[l] ?? 0))) : (def[l] ?? 0);
    const allowed = levels.filter(l => sw(l) > 0);
    const hab = Object.entries(HM[k] || {}).map(([v, rows]) => rows[h[v]] || {});
    const w = allowed.map(l => Math.pow(sw(l) * (e[l] ?? 1), SHARPEN) * Math.pow(hab.reduce((p, row) => p * (row[l] ?? 1), 1), HM_STRENGTH));
    return [allowed, tasted(k, allowed, combine(w, [], 1, allowed.length > 1 ? PARAM_FLOOR : 0))];
  }

  // Parameters a builder doesn't use (dimmed in the lab, never signatures).
  const IGNORED = {
    tree: [], shrub: ['dir'], upright: ['dir'], 'palm-like': ['angle', 'place'], creeping: ['dir'], climber: [],
    rosette: ['angle', 'place', 'squash'], tuft: ['angle', 'place', 'squash'], bulb: ['angle', 'place', 'squash'], 'leaf rosette': ['kind', 'angle', 'place', 'squash'],
    mat: ['dir', 'pattern', 'depth', 'angle', 'place', 'squash'],
    column: ['dir'], candelabra: ['dir'],
    globe: ['kind', 'pattern', 'depth', 'angle', 'place', 'rhythm', 'dir', 'lpn', 'squash', 'internodes'],
    pads: ['kind', 'squash', 'internodes'],
    caudex: ['kind', 'dir'],
    arch: ['dir', 'angle'], stilt: ['dir'],
    fountain: ['pattern', 'depth', 'angle', 'place', 'dir', 'squash', 'arms'],
    tentacle: ['pattern', 'depth', 'angle', 'place', 'dir', 'squash', 'curve', 'rhythm', 'lpn', 'arms'],
    net: ['dir', 'pattern', 'depth', 'angle', 'place', 'squash'], ladder: ['dir', 'pattern', 'depth', 'angle', 'place', 'squash'],
    'balloon stack': ['kind', 'pattern', 'depth', 'angle', 'place', 'rhythm', 'dir', 'lpn', 'squash', 'internodes'],
    spring: ['kind', 'pattern', 'angle', 'place', 'rhythm', 'squash', 'internodes', 'curve'],
    lantern: ['pattern', 'depth', 'angle', 'place', 'dir', 'squash', 'curve'],
    periscope: ['pattern', 'depth', 'angle', 'place', 'dir', 'squash', 'lpn', 'rhythm', 'internodes'],
  };
  function ignoredParams(P) {
    const f = P.form, off = new Set(IGNORED[f] || []);
    if (P.pattern !== 'fork') off.add('arms');
    if (['palm-like', 'rosette', 'tuft', 'bulb', 'leaf rosette'].includes(f) && P.pattern !== 'fork') off.add('depth');
    off.add('lshape');      // the leaf generator decides the shape (leaf-lean.js), so it can't be a signature either
    if ((P.leaf === 'none' && P.b_kind !== 'herbaceous') || off.has('leaf')) for (const k of ['lshape', 'langle', 'lflesh']) off.add(k);
    if (P.depth === '0' || ['globe', 'pads', 'mat', 'rosette', 'tuft', 'bulb', 'leaf rosette', 'fountain', 'tentacle', 'net', 'ladder', 'balloon stack', 'lantern', 'periscope'].includes(f) || (f === 'spring' && (P.kind === 'fleshy' || P.depth === '0')) || (f === 'palm-like' && P.pattern !== 'fork'))
      for (const k of Object.keys(BRANCH)) off.add(k);
    return off;
  }

  // Cross-traits that change the skeleton (the rest only change roots).
  function applyCross(P, type, sub, cross, R) {
    if (!cross) return;
    if (type === 'woody' && cross === 'storage trunk') { P.kind = 'fleshy'; P.b_kind = 'woody'; P.taper = R('x:taper') < .5 ? 'thick base' : 'swollen middle'; if (P.stout === 'slender') P.stout = 'medium'; }
    if (type === 'herb' && cross === 'woody base') { P.kind = 'woody'; P.b_kind = 'herbaceous'; }
    if (type === 'climber' && cross === 'woody') P.kind = 'woody';
    if (type === 'climber' && cross === 'succulent') { P.kind = 'fleshy'; P.lflesh = 'fleshy'; }
    if (type === 'succulent' && cross === 'woody') { P.kind = 'woody'; P.b_kind = 'fleshy'; if (sub === 'leaf rosette') { P.squash = 'tips'; P.form = 'palm-like'; } }
    if (type === 'succulent' && cross === 'climbing') P.form = 'climber';
    if (type === 'geophyte' && cross === 'climbing') { P.form = 'climber'; P.squash = 'none'; }
  }

  // Signatures: a few parameters pushed to a level that was unlikely for this plant. There is no list of "extreme"
  // or "alien" levels: the pushed level is drawn from the plant's own odds, flattened, so rarer levels get a real chance
  // and levels the habitat favours stay a little likelier.
  const SIGW = { size: 0.5, stout: 1, kind: 0.4, pattern: 1, depth: 0.7, angle: 1, place: 0.6, arms: 0.3, curve: 1.3, taper: 1, rhythm: 0.6, dir: 0.6,
    lpn: 0.5, squash: 0.4, arm: 0.6, leaf: 0.8, lshape: 0.6, langle: 0.5, lflesh: 0.4, internodes: 0.6, b_kind: 1.3, b_pattern: 0.8, b_curve: 1.2, b_stout: 1, b_taper: 0.6 };
  const FLATTEN = 0.5;
  function signatures(P, odds, sub, R) {
    const weird = P.weird, F = FORMS[sub];
    const nSig = 1 + (R('nsig2') < 0.3 + weird ? 1 : 0) + (R('nsig3') < weird - 0.25 ? 1 : 0);
    P.sig = [];
    for (let q = 0; q < nSig; q++) {
      const off = ignoredParams(P);
      const pool = Object.keys(SIGW).filter(k => !off.has(k) && !P.sig.includes(k) && !(k === 'kind' || (F.hard || []).includes(k))
        && !(k === 'depth' && P.sig.some(x => x.startsWith('b_'))));
      if (!pool.length) break;
      const k = pool[pick(combine(pool.map(x => SIGW[x]), [], 1, 0), R('sig' + q))];
      let levels, w;
      if (k.startsWith('b_')) {          // branches unlike the trunk
        const base = k.slice(2), trunk = P[base], [lv, p] = odds[base] || [PARAMS[base], PARAMS[base].map(() => 1)];
        levels = BRANCH[k].filter(l => l !== 'same' && l !== trunk && liked(base, l) > 0);
        w = levels.map(l => { const i = lv.indexOf(l); return Math.pow(i < 0 ? 0.02 : Math.max(p[i], 0.005), FLATTEN); });
      } else {
        const [lv, p] = odds[k];
        levels = lv.filter(l => l !== P[k] && liked(k, l) > 0);
        w = levels.map(l => Math.pow(Math.max(p[lv.indexOf(l)], 0.005), FLATTEN) * (1 - p[lv.indexOf(l)]));
      }
      if (!levels.length) continue;
      P[k] = levels[pick(combine(w, [], 1, 0), R('sigL' + q))];
      P.sig.push(k);
    }
  }

  // ---------------------------------------------------------------------------
  //  The whole chain
  // ---------------------------------------------------------------------------
  // opts: { weird (0–0.6, default TASTE.strange), habitat: { var: level } locks, type, sub }
  function generate(seed, opts = {}) {
    const R = rndOf(seed), weird = opts.weird ?? TASTE.strange;
    const habitat = genHabitat(R, opts.habitat || {});
    let type = opts.sub ? typeOfSub(opts.sub) : opts.type;
    if (!type) type = TYPES[pick(typeProbs(habitat), R('type'))];
    let sub = opts.sub;
    if (!sub) { const [names, p] = subformProbs(type, habitat); sub = names[pick(p, R('sub'))]; }
    let cross = null;
    if (opts.cross !== false) {
      let r = R('cross'), acc = 0;
      for (const [trait, c] of crossProbs(type, sub, habitat)) { acc += c; if (r < acc) { cross = trait; break; } }
    }
    const P = { form: FORMS[sub].build, weird, gseed: seed }, odds = {};
    for (const k of Object.keys(PARAMS)) { const [lv, p] = paramProbs(k, sub, habitat, P); odds[k] = [lv, p]; P[k] = lv[pick(p, R('roll:' + k))]; }
    for (const k of Object.keys(BRANCH)) P[k] = 'same';
    applyCross(P, type, sub, cross, R);
    if (weird > 0) signatures(P, odds, sub, R); else P.sig = [];
    return { seed, habitat, tol: genTolerance(R, habitat), type, sub, cross, P, odds };
  }

  const api = {
    h32, rndOf, combine, pick, TASTE, tune, told, tasted, liked, say, chance, aside,
    LV, ORDER, CHAIN, HAB_STRENGTH, HAB_FLOOR, habitatProbs, genHabitat, TOLERANCE, TOL, tolProbs, genTolerance, levelTolerance,
    TYPES, TYPE_NAMES, TB, TM, typeProbs, SF, subformProbs, typeOfSub, CROSS, crossProbs,
    PARAMS, BRANCH, LABELS, DEFAULTS, FORMS, HM, RARE, SHARPEN, HM_STRENGTH, paramProbs, ignoredParams, applyCross, signatures, SIGW,
    generate,
  };
  root.PlantGen = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
