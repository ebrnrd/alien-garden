// PlanetRules: from what a planet is to what it looks like (docs/game_design.md, "How planets look").
//   propose(planet, seed, n) → n different looks: [{ spec: for Planet.view, signs: [{ from, text }] }]
//     planet: { climate: { temp, water, hum, light }, labels: [up to 3], colour: 'chance', 'hint' or 'clear', fixed: { ground, clouds, ... } }
//   clash(labels, key)       → the chosen label that can't go together with this one, or null
//   climateOf(planet)        → the climate, moved to where the labels allow it
//   use(() => labels)        → works with other labels than its own from now on. Those it doesn't know are left out
// Climate sets the amounts, labels set the features, chance does the rest; what is fixed by hand beats them all.
'use strict';
const PlanetRules = (() => {
  const P = typeof Planet !== 'undefined' ? Planet : require('./planet.js'), clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const rng = s => () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const CLIMATE = {      // the same words as the plants use
    temp: { name: 'Temperature', values: ['frigid', 'cold', 'cool', 'mild', 'warm', 'hot', 'scorching'] }, water: { name: 'Water', values: ['arid', 'dry', 'moderate', 'moist', 'waterlogged'] },
    hum: { name: 'Air humidity', values: ['dry air', 'moderate', 'humid', 'saturated'] }, light: { name: 'Light', values: ['deep shade', 'partial', 'bright', 'blazing'] },
  };
  const GROUPS = { Light: 'light', Water: 'water', Air: 'air', Ground: 'ground', Gravity: 'gravity', 'Heat and time': 'time', Life: 'life' };
  // climate: the values a label allows. not: labels it can't go together with, written at one of the two. look: what it asks for (lists are choices, [a, b] in cover, ice, plants and sea is a range). hue: what its colour means.
  // on: false switches it off for new planets. Without look and hue it doesn't show, on purpose
  // These are the ones of the prototype's pages. The game and its tool use content/labels.json instead: use(() => labels)
  const HOT = ['hot', 'scorching'], COLD = ['frigid', 'cold'], DRY = ['arid', 'dry'], WET = ['moist', 'waterlogged'], DAMP = ['humid', 'saturated'];
  const OWN = {
    locked: { name: 'Tidally locked', in: 'light', not: ['nights', 'hours', 'suns', 'eclipse', 'swing'], look: { spin: 0, shade: 'night', cold: 'night', ice: [0.3, 0.45] } },
    nights: { name: 'Months-long nights', in: 'light', not: ['hours', 'suns', 'eclipse', 'swing'], look: { spin: 0.2, shade: 'wide' } },
    suns: { name: 'Two suns', in: 'light', not: ['eclipse', 'swing'], climate: { light: ['bright', 'blazing'] }, look: { shade: 'none' } },
    glow: { name: 'Glowing ground', in: 'light', look: { ground: ['ember'], shade: 'wide' } },
    eclipse: { name: 'Permanent eclipse', in: 'light', not: ['swing'], climate: { light: ['deep shade', 'partial'] }, look: { shade: 'night', moons: 1, moon: 2.2 } },
    flares: { name: 'Frequent solar flares', in: 'light' },
    rain: { name: 'Constant rain', in: 'water', climate: { water: WET, hum: DAMP }, look: { clouds: ['veil', 'fronts', 'heaps'], cover: [0.5, 0.72], tint: 'dark', deep: 1 } },
    acid: { name: 'Acid rain', in: 'water', look: { clouds: ['veil', 'puffs', 'whirls'], cover: [0.35, 0.55], tint: 'tinted' }, hue: { of: 'clouds', at: 112, word: 'acid yellow-green' } },
    once: { name: 'One rainfall a year', in: 'water', climate: { water: DRY, hum: ['dry air', 'moderate'] }, look: { clouds: ['heaps', 'puffs'], cover: [0.03, 0.06], ground: ['rust', 'dunes', 'basin', 'craters'] } },
    tides: { name: 'Extreme tides', in: 'water', climate: { water: ['moderate', ...WET] }, look: { ground: ['land', 'rivers'], tide: 0.42, moons: 1, moon: 1.6 } },
    hail: { name: 'Daily hailstorms', in: 'water', climate: { hum: ['moderate', ...DAMP] }, look: { clouds: ['heaps', 'flocks'], cover: [0.2, 0.34], tint: 'dark', deep: 2 } },
    salt: { name: 'Salt flats', in: 'water', climate: { water: DRY }, look: { ground: ['basin'], vivid: 0.05 } },
    snow: { name: 'Permanent snow', in: 'water', climate: { temp: COLD }, look: { ice: [0.36, 0.52] }, hue: { of: 'ground', at: 245, word: 'blue' } },
    fog: { name: 'Perennial fog', in: 'air', climate: { hum: DAMP }, look: { clouds: ['fog'], cover: [0.5, 0.7], air: 0.12 } },
    winds: { name: 'Extreme winds', in: 'air', look: { clouds: ['streaks', 'whirls', 'belts'], cover: [0.25, 0.42], wind: 4 } },
    dense: { name: 'Dense atmosphere', in: 'air', not: ['thin'], look: { air: 0.14 } },
    thin: { name: 'Thin atmosphere', in: 'air', look: { air: 0, clouds: ['none', 'flocks'], cover: [0.06, 0.12] } },
    sand: { name: 'Constant sandstorms', in: 'air', climate: { water: DRY }, look: { ground: ['dunes', 'rust'], clouds: ['belts', 'streaks', 'whirls'], cover: [0.35, 0.5], tint: 'tinted', wind: 3 }, hue: { of: 'clouds', at: 75, word: 'sand' } },
    lightning: { name: 'Constant lightning', in: 'air', look: { clouds: ['heaps', 'whirls', 'veil', 'puffs'], cover: [0.35, 0.5], tint: 'dark', bolts: 1 } },
    dust: { name: 'Permanent dust clouds', in: 'air', look: { clouds: ['veil', 'belts', 'puffs'], cover: [0.45, 0.65], tint: 'tinted' }, hue: { of: 'clouds', at: 65, word: 'dust' } },
    ash: { name: 'Volcanic with frequent ashfall', in: 'ground', look: { ground: ['vents', 'ember'], clouds: ['puffs', 'heaps', 'flocks'], cover: [0.15, 0.28], tint: 'dark', vivid: 0.07 } },
    scorch: { name: 'Scorching ground', in: 'ground', climate: { temp: HOT }, look: { ground: ['ember', 'rust', 'vents'], ice: [0, 0] }, hue: { of: 'ground', at: 48, word: 'burnt orange' } },
    rock: { name: 'Bare rock without soil', in: 'ground', look: { ground: ['stone', 'craters', 'agate'], plants: [0.02, 0.05] } },
    dunes: { name: 'Shifting dunes', in: 'ground', climate: { water: DRY }, look: { ground: ['dunes'] } },
    quakes: { name: 'Constant earthquakes', in: 'ground', look: { ground: ['cracks', 'rust'] } },
    toxic: { name: 'Toxic soil', in: 'ground', look: { vivid: 0.15 }, hue: { of: 'ground', at: 118, word: 'poisonous green' } },
    caves: { name: 'Life only in caves', in: 'ground', not: ['wildfire'], look: { plants: [0, 0] } },
    geysers: { name: 'Geyser fields', in: 'ground', look: { clouds: ['flocks'], cover: [0.1, 0.18], deep: 2, ground: ['basin', 'cracks', 'vents'] } },
    light: { name: 'Low gravity', in: 'gravity', not: ['heavy'], look: { deep: 2 } },
    heavy: { name: 'High gravity', in: 'gravity', look: { deep: 0 } },
    pull: { name: 'Strong lunar pull', in: 'gravity', look: { moons: 1, moon: 2.2 } },
    swing: { name: 'Boiling days and freezing nights', in: 'time', climate: { hum: ['dry air', 'moderate'] }, look: { shade: 'wide', frost: true, ice: [0, 0] } },
    winters: { name: 'Forty-year winters', in: 'time', climate: { temp: [...COLD, 'cool'] }, look: { ice: [0.24, 0.36] }, hue: { of: 'ground', at: 245, word: 'blue' } },
    hours: { name: 'One-hour days', in: 'time', look: { spin: 2 } },
    wildfire: { name: 'Yearly wildfires', in: 'time', climate: { temp: ['mild', 'warm', 'hot'] }, look: { burn: 1, plants: [0.4, 0.55] } },
    beast: { name: 'Unidentified herbivore', in: 'life' }, pollen: { name: 'Single pollinator species', in: 'life' }, fat: { name: 'Succulents only', in: 'life' }, climb: { name: 'Climbing plants only', in: 'life' }, epi: { name: 'Epiphytes only', in: 'life' },
  };
  let source = () => OWN;
  const known = labels => labels.filter(l => source()[l]), blank = l => !Object.keys(source()[l].look || {}).length && !source()[l].hue;
  // where a ground belongs: from and to on the scales of temperature and water, 0..1
  const HOME = { land: [0.1, 0.9, 0.5, 1], rivers: [0.25, 0.85, 0.5, 0.9], craters: [0, 1, 0, 0.3], agate: [0.2, 0.9, 0.2, 0.8], ember: [0.8, 1, 0, 0.7], vents: [0.65, 1, 0, 0.75], rust: [0.25, 0.95, 0, 0.35], stone: [0, 0.6, 0, 0.25], basin: [0, 0.75, 0.05, 0.45], cracks: [0, 0.2, 0.2, 1], dunes: [0.3, 1, 0, 0.25] };
  const SKY = { 'dry air': ['none', 'none', 'flocks', 'streaks'], moderate: ['puffs', 'flocks', 'streaks', 'ripples'], humid: ['puffs', 'heaps', 'belts', 'fronts', 'whirls'], saturated: ['veil', 'fronts', 'heaps', 'fog'] };
  const PLANTS = { green: ['Green', 140], yellow: ['Yellow', 100], red: ['Red', 25], purple: ['Purple', 310], blue: ['Blue', 255] };      // the colour of the planet's plants, if its author chose one

  const limits = (labels, k) => known(labels).map(l => source()[l].climate && source()[l].climate[k]).filter(Boolean).reduce((a, b) => a.filter(v => b.includes(v)), CLIMATE[k].values);
  const clash = (labels, key) => known(labels).filter(l => l !== key).find(l => (source()[l].not || []).includes(key) || ((source()[key] || {}).not || []).includes(l)) || (labels.includes(key) ? null : (Object.keys(CLIMATE).some(k => !limits([...labels, key], k).length) ? labels.find(l => Object.keys(CLIMATE).some(k => !limits([l, key], k).length)) || labels[0] : null)) || null;
  function climateOf(planet) { const out = {}; for (const k in CLIMATE) { const all = CLIMATE[k].values, may = limits(planet.labels, k), at = all.indexOf(planet.climate[k]); out[k] = may.reduce((a, b) => Math.abs(all.indexOf(b) - at) < Math.abs(all.indexOf(a) - at) ? b : a); } return out; }

  function propose(planet, seed, n = 3) {
    const LABELS = source(), labels = known(planet.labels), { colour = 'hint', fixed = {} } = planet, climate = climateOf(planet), at = k => CLIMATE[k].values.indexOf(climate[k]) / (CLIMATE[k].values.length - 1), T = at('temp'), W = at('water'), H = at('hum'), out = [], used = { ground: [], clouds: [] }, turn = rng(seed * 101 + 7)() * 360;
    for (let i = 0; i < n; i++) {
      const R = rng(seed * 977 + i * 131 + 3), pick = a => a[R() * a.length | 0], span = ([a, b]) => a + (b - a) * R(), look = {}, from = {}, signs = [], lost = [];
      const spec = P.random((seed * 31 + i * 7919) % 1e6 | 0);
      // labels: they share a list of choices if they can; if not, the second kind of clouds goes above the first, and a second ground has no room
      for (const l of labels) for (const [k, v] of Object.entries(LABELS[l].look || {})) {
        if (!(k in look)) { look[k] = v; from[k] = l; continue; }
        if (k === 'clouds') { const both = look[k].filter(x => v.includes(x)); if (both.length) look[k] = both; else { const above = v.filter(x => x !== 'none'); if (look[k].includes('none')) { look[k] = above; from[k] = l; if (LABELS[l].look.cover) { look.cover = LABELS[l].look.cover; from.cover = l; } } else if (!look.over && above.length) { look.over = above; from.over = l; } else lost.push([l, 'its clouds']); } }
        else if (k === 'ground') { const both = look[k].filter(x => v.includes(x)); if (both.length) look[k] = both; else lost.push([l, 'its ground']); }
        else if (k === 'tint') { if (v === 'dark' && look[k] !== v && labels.includes('lightning')) look[k] = v; }
        else if (k === 'moon' || k === 'wind' || k === 'moons') look[k] = Math.max(look[k], v);
        else if (k === 'cover' || k === 'plants' || k === 'ice') look[k] = [Math.max(look[k][0], v[0]), Math.max(look[k][1], v[1])];
        else if (k === 'shade') { if (v === 'night') look[k] = v; }
        else if (look[k] !== v) lost.push([l, { deep: 'the height of its clouds', air: 'its air', vivid: 'its colours' }[k] || k]);
      }
      const set = (k, f) => fixed[k] !== undefined ? fixed[k] : k in look ? (Array.isArray(look[k]) ? (typeof look[k][0] === 'number' ? span(look[k]) : fresh(k, look[k])) : look[k]) : f(), fresh = (k, list) => { const rest = list.filter(v => !(used[k] || []).includes(v)); return pick(rest.length ? rest : list); };
      // ground: how well each one fits the climate, those already shown only if nothing else fits
      spec.ground = set('ground', () => { const w = Object.entries(HOME).map(([k, [a, b, c, d]]) => { const x = Math.max(a - T, T - b, 0), y = Math.max(c - W, W - d, 0); return [k, Math.exp(-(x * x + y * y) / 0.012) * (used.ground.includes(k) ? 0.01 : 1)]; }); let r = R() * w.reduce((s, v) => s + v[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return w[0][0]; });
      const land = spec.ground === 'land' || spec.ground === 'rivers', wants = look.clouds;
      spec.sea = clamp(0.12 + 0.62 * W + (R() - 0.5) * 0.14, 0.15, 0.78);
      spec.clouds = set('clouds', () => fresh('clouds', SKY[climate.hum])); if (look.bolts && spec.clouds === 'none' && !fixed.clouds) spec.clouds = 'heaps'; used.ground.push(spec.ground); used.clouds.push(spec.clouds);
      const own = spec.clouds === 'none' ? 0 : P.KIND[spec.clouds].cover || 0.25; spec.cover = fixed.cover !== undefined ? clamp(own * fixed.cover, 0.03, 0.9) : look.cover ? span(look.cover) : clamp(own * (0.45 + 0.9 * H) * (0.8 + 0.4 * R()), 0.04, 0.8);
      spec.over = look.over && spec.clouds !== 'none' ? pick(look.over.filter(k => k !== spec.clouds)) || 'none' : 'none';
      spec.deep = set('deep', () => pick([0, 1, 1, 2])); spec.tint = set('tint', () => 'white'); spec.air = set('air', () => pick(H > 0.6 ? [0.06, 0.06, 0.12] : [0, 0.03, 0.06]));
      spec.cold = look.cold; const chill = clamp((0.62 - T) / 0.62); spec.ice = spec.ground === 'dunes' && T > 0.4 ? 0 : set('ice', () => chill ? (0.03 + 0.3 * chill * (0.35 + 0.65 * W)) * (0.75 + 0.5 * R()) : 0);
      spec.shade = set('shade', () => ({ 'deep shade': 'wide', partial: pick(['thin', 'wide']), bright: 'thin', blazing: 'thin' })[climate.light]);
      spec.spin = set('spin', () => 0.75 + 0.6 * R()); spec.wind = set('wind', () => 1); spec.tide = land ? look.tide || 0 : 0; spec.frost = look.frost; spec.moon = look.moon || 1;
      spec.moons = set('moons', () => R() < 0.2 ? 1 : 0); spec.ring = fixed.ring !== undefined ? (fixed.ring ? { from: 1.4, to: 1.9 } : null) : R() < 0.08 && !spec.moons ? { from: 1.4, to: 1.85 } : null;
      spec.craters = land || spec.ground === 'dunes' ? false : W < 0.3 && R() < 0.3; spec.bolts = fixed.bolts !== undefined ? fixed.bolts : look.bolts || 0; spec.burn = fixed.burn !== undefined ? fixed.burn : look.burn || 0;
      // plants: most where it is mild and wet, never quite none
      const mild = clamp(1.15 - Math.abs(T - 0.52) * 1.9); spec.plants = set('plants', () => clamp((0.04 + 0.62 * mild * clamp(0.12 + W * 1.15)) * (0.8 + 0.4 * R()), 0.03, 0.7)); spec.belt = (T - 0.5) * 0.9;

      // colour: chance, unless something claims a part of the planet. A claim is about the ground or the clouds, never about everything
      const c = spec.colours = { ...spec.colours, hue: (turn + i * 120 + R() * 50) % 360, pale: false }, claims = {}; for (const l of labels) { const h = LABELS[l].hue; if (h && !claims[h.of]) claims[h.of] = { ...h, l }; }
      if (!claims.ground && T <= 0.2) claims.ground = { at: 245, word: 'blue', l: 'temp' }; if (!claims.ground && T >= 0.8) claims.ground = { at: 48, word: 'burnt orange', l: 'temp' };
      const near = h => h + (R() - 0.5) * (colour === 'clear' ? 30 : 75), heard = colour === 'clear' || (colour === 'hint' && i !== (seed % 3));      // a hint: two planets in three, and not quite the colour
      let main = c.hue; if (claims.ground && heard) { main = near(claims.ground.at); c.far = (c.far < 0 ? -1 : 1) * (25 + 20 * R()); c.drift = Math.sign(c.drift) * 15; c.vivid = Math.max(c.vivid, claims.ground.at === 48 ? 0.15 : 0.1); c.hue = land ? main - c.far : main; }
      if (look.vivid) c.vivid = look.vivid; if (claims.ground && heard && spec.ground === 'stone') c.vivid = 0.3;      // grey stone keeps a quarter of it
      if (claims.clouds && colour !== 'chance') c.cloud = near(claims.clouds.at);
      const ground = land ? c.hue + c.far : c.hue, hue = fixed.leaf ? PLANTS[fixed.leaf][1] : ground + 90 + 180 * R(); c.plant = { hue, vivid: 0.1, light: ['vents', 'ember'].includes(spec.ground) ? 0.36 : 0.43 };

      // what can be seen, and why
      const say = (f, text) => signs.push({ from: LABELS[f] ? LABELS[f].name : f, text }), because = (k, word) => k in fixed ? 'By hand' : from[k] ? from[k] : word;
      say(because('ground', 'Temperature, water'), P.GROUNDS[spec.ground]); if (land) say('Water', Math.round((spec.ground === 'rivers' ? Math.min(spec.sea, 0.34) : spec.sea) * 100) + '% sea');
      if (spec.clouds === 'none') say(because('clouds', 'Air humidity'), 'No clouds'); else { say(because('clouds', 'Air humidity'), `${P.CLOUDS[spec.clouds]}, ${Math.round(spec.cover * 100)}% of the sky`); if (spec.over !== 'none') say(from.over, P.CLOUDS[spec.over] + ' above'); if (from.deep || 'deep' in fixed) say(because('deep'), ['Flat', 'Thick', 'Towering'][spec.deep] + ' clouds'); if (spec.tint !== 'white') say(because('tint'), spec.tint === 'dark' ? 'Dark clouds' : 'Tinted clouds'); }
      if (from.wind) say(from.wind, 'Clouds race'); if (spec.bolts) say(because('bolts', 'lightning'), 'Lightning'); if (from.air || 'air' in fixed) say(because('air'), spec.air ? 'Wide air' : 'No visible air');
      if (spec.ice > 0.02) say(because('ice', 'Temperature'), spec.cold ? 'Ice on the dark side' : spec.ice > 0.33 ? 'Ice far beyond the poles' : 'Ice at the poles'); if (spec.frost) say(from.frost, 'Frost at night, gone by day');
      say(because('plants', 'Temperature, water'), spec.plants > 0.005 ? `Plants on ${Math.max(1, Math.round(spec.plants * 100))}% of the land` : 'No plants to be seen'); if (spec.burn) say(because('burn'), 'Fires and burnt land'); if (spec.tide) say(from.tide, 'The coast floods and dries');
      if (from.spin || 'spin' in fixed) say(because('spin'), spec.spin === 0 ? 'Doesn’t turn' : spec.spin < 0.6 ? 'Turns slowly' : spec.spin > 1.5 ? 'Turns fast' : 'Turns'); if (from.shade || 'shade' in fixed) say(because('shade'), { none: 'No shade', thin: 'Thin shade', wide: 'Wide shade', night: 'Half in the dark' }[spec.shade]); if (spec.moons && from.moons) say(from.moons, 'Large moon');
      if (claims.ground && heard) say(claims.ground.l === 'temp' ? 'Temperature' : claims.ground.l, 'Ground leans to ' + claims.ground.word); if (claims.clouds && colour !== 'chance' && spec.tint === 'tinted') say(claims.clouds.l, 'Clouds lean to ' + claims.clouds.word);
      for (const [l, what] of lost) say(l, 'No room for ' + what); for (const l of labels) if (blank(l)) say(l, 'Doesn’t show');
      out.push({ spec: { ...spec, soft: 0.25, flat: 0.6, pace: 1 }, signs });
    }
    return out;
  }
  // the hue of what covers most of the planet: its sea or its land, or its ground where there is no sea. In degrees, on the same colour wheel as the plants (OKLCH)
  // measured 2026-12-30 from pictures: craters and rivers show their land most, land its sea from 42% on, agate its own hue, the other grounds the step in their middle
  const mainHue = ({ colours: c, ground, sea }) => ((c.hue + (ground === 'craters' || ground === 'rivers' || ground === 'land' && sea <= 0.42 ? c.far : ground === 'land' || ground === 'agate' ? 0 : c.drift * 0.6)) % 360 + 360) % 360;
  return { propose, mainHue, clash, climateOf, limits, blank, use: how => { source = how; }, get LABELS() { return source(); }, CLIMATE, GROUPS, PLANTS, GROUNDS: Object.fromEntries(Object.keys(HOME).map(k => [k, P.GROUNDS[k]])), CLOUDS: P.CLOUDS };
})();
if (typeof module !== 'undefined') module.exports = PlanetRules;
