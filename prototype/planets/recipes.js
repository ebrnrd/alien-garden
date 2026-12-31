// Recipes: a planet is a sentence, a climate and a few recipes; a recipe is one way of living there (docs/game_design.md, "The generator").
//   SETTINGS:              what a recipe can fix, with every value it can have
//   PLANETS:               the planets so far, by a short key
//   grow(planet, recipe, seed): a whole plant, ready for PlantView.create. Without a recipe: today's rules in the same climate
// A rule is { mode, values }: always = only these; mostly = these, except about one plant in seven; never = anything but these. No rule: chance, as today.
// A rule can carry more rules for the same setting, in rule.also: they all hold at once. For each plant they become one rule before it grows (settle).
// The generator rolls the plant first, exactly as it does today. A roll that breaks a rule is replaced by one of the allowed values, everything else stays.
// So a change to one rule changes only that part of the plants on the page. Nothing in ../shared is changed by this.
// planet.weigh (the dashboard, game/tools/dashboard): the climate has a say in what a rule leaves open. Among several allowed values the likelier ones win more often,
// and two more modes work: more and less, which make values likelier or rarer than the climate alone would. Without it every plant stays exactly as it was before.
// With planet.weigh, coats, turned plants, shut stems, floats and glowing flowers also come by chance (../shared/chance.js).
// Some things can't be replaced in a finished roll (a borrowed trait, how closely a net is woven, enough hanging roots or leaves): there, other seeds are tried until one fits.
'use strict';
const Recipes = (() => {
  const G = PlantGen, OFTEN = 0.85, TRIES = 40, LEAF_TRIES = 80, HANGING = 4, HIGH = 50, LEAFY = 4, WOVEN = 14, SWEPT = 0.2, SPAN = 50;      // SWEPT: how far the leaves must sit to one side, as a part of the plant's size, to look blown over. SPAN: how far away an arch must come down to count as long. Fewer hanging roots, leaves or crossings than this don't read as a curtain, a leafy plant or a net. HIGH: only hanging roots that start this far above the soil count
  const same = list => Object.fromEntries(list.map(k => [k, k])), named = o => Object.fromEntries(Object.entries(o).map(([k, x]) => [k, x[0]])), stem = (name, k) => ({ name, param: k, values: same(G.PARAMS[k]) });
  const SETTINGS = {
    body: { name: 'Body', values: Object.fromEntries(G.TYPES.flatMap(t => Object.keys(G.SF[t].base).map(s => [s, s]))) },
    size: stem('Plant size', 'size'), stout: stem('Stems', 'stout'), depth: stem('Branching levels', 'depth'), angle: stem('Branch angle', 'angle'), place: stem('Branches sit', 'place'),
    curve: stem('Stem line', 'curve'), taper: stem('Stem shape', 'taper'), arm: stem('Spines', 'arm'),
    span: { name: 'Arch lands', values: { none: 'not at all', near: 'close by', far: 'far away' } }, mesh: { name: 'Net woven', values: { loose: 'loosely', close: 'closely' } }, cross: { name: 'Borrowed trait', values: { none: 'none', ...same([...new Set(Object.values(G.CROSS).flat().map(c => c.trait))]) } },
    shut: { name: 'How the stems stand', values: { none: 'open', together: 'closed together', curled: 'curled up' } }, turned: { name: 'Turned one way', values: { none: 'no', side: 'to one side', up: 'up', down: 'down', light: 'toward the light' } }, turnwhat: { name: 'What turns', values: { both: 'leaves and branches', leaves: 'only the leaves' } }, coat: { name: 'Coat', values: { none: 'none', wool: 'wool', hairs: 'hairs', crystals: 'crystals', crust: 'crust' } }, coatmuch: { name: 'How much coat', values: same(['light', 'heavy']) }, coatcolour: { name: 'Coat colour', values: { pale: 'paler than the stem', own: 'as the stem' } },
    // looks every plant has by chance, asked for (the user's choice, 2026-12-30)
    surface: { name: 'Stem surface', values: StemRender.SKINS }, sedge: { name: 'Stem outline', values: StemRender.EDGES }, rhythm: { name: 'Rhythm of growth', values: { none: 'as its kind grows', ...Rhythm.TWISTS } },
    pattern: { name: 'Kind of leaf pattern', values: named(LeafDeco.PATTERNS) }, bend: { name: 'How leaves bend', values: Object.fromEntries(Object.entries(LeafShade.FORMS).filter(([, x]) => !x[1]).map(([k, x]) => [k, x[0]])) }, fat: { name: 'Fleshy leaf shape', values: same(['bead', 'finger', 'paddle', 'drop', 'claw', 'plank']) },
    fspot: { name: 'Where flowers sit', values: { tip: 'at the stem tips', armpit: 'where leaves meet the stem', stalk: 'on stalks of their own', wood: 'on the old wood', soil: 'at the soil' } }, uskin: { name: 'Fruit skin', values: FruitRender.SKINS }, uopen: { name: 'How the fruit opens', values: FruitGen.OPENS },
    floats: { name: 'Floats instead of leaves', values: { none: 'no', ...same(Object.keys(Floats.SHAPES)) } }, floatskin: { name: 'Skin of the floats', values: { plain: 'plain', ribs: 'ribbed', rings: 'ringed', specks: 'speckled' } },
    leaf: stem('Leaf size', 'leaf'), str: { name: 'Leaf kind', values: LeafShape.STRUCTURES }, outline: { name: 'Leaf outline', values: same(['needle', 'ribbon', 'lance', 'oval', 'wide', 'disc', 'fan', 'star']) },
    tip: { name: 'Leaf tip', values: { plain: 'plain', tail: 'long drip tip', notch: 'notched', fork: 'forked' } }, holes: { name: 'Holes in leaves', values: { none: 'none', slots: 'long slots', scatter: 'scattered', lace: 'lace', window: 'one big hole' } },
    edge: { name: 'Leaf edge', values: { smooth: 'smooth', wavy: 'wavy', round: 'scalloped', saw: 'saw', spiky: 'spiky', ragged: 'ragged', fringe: 'fringed' } }, deco: { name: 'Leaf pattern', values: { none: 'plain', some: 'patterned' } },
    sway: { name: 'Leans', values: { left: 'to the left', none: 'hardly', right: 'to the right' } }, lflesh: stem('Leaf thickness', 'lflesh'), langle: stem('Leaf angle', 'langle'), stalk: { name: 'Leaf stalk', values: LeafShape.STALKS }, amount: { name: 'How many leaves', values: same(['none', 'one', 'few', 'normal', 'many']) }, habit: { name: 'Leaves sit', values: LeafPlan.HABITS },
    roots: { name: 'Roots', values: { ...RootGen.LAYOUTS, breathing: RootGen.AIR.breathing, buttress: RootGen.AIR.buttress } }, rdeep: { name: 'Root depth', values: same(['shallow', 'medium', 'deep']) }, rwide: { name: 'Root width', values: same(['narrow', 'medium', 'wide']) }, rdense: { name: 'Root density', values: same(['sparse', 'normal', 'dense']) },
    hanging: { name: 'Hanging roots', values: { yes: 'yes', none: 'none' } },
    flowers: { name: 'Flowers', values: { yes: 'yes', none: 'none', one: 'one', few: 'two or three', some: 'some', many: 'many' } }, fsize: { name: 'Flower size', values: same(['tiny', 'medium', 'large', 'huge']) }, flook: { name: 'Flower shape', values: { ...FlowerGen.LOOKS, ...FlowerGen.SIDE } }, glow: { name: 'Glowing flowers', values: { none: 'no', faint: 'faint', medium: 'medium', strong: 'strong' } },
    chue: { name: 'Leaf colour', values: same([...Object.keys(LeafColor.FAMILIES), 'grey']) }, lrule: { name: 'Leaf colour rule', values: { any: 'any', same: 'Same hue', near: 'Close', ...FlowerGen.RULES } }, cstrength: { name: 'Leaf colour strength', values: LeafColor.STRENGTH }, cpair: { name: 'Leaf colour pair', values: LeafColor.PAIRS },
    shue: { name: 'Stem colour', values: { leaves: 'as the leaves', ...same([...Object.keys(LeafColor.FAMILIES), 'grey']) } }, frule: { name: 'Flower colour rule', values: { any: 'any', same: 'Same hue', near: 'Close', ...FlowerGen.RULES } }, urule: { name: 'Fruit colour rule', values: { any: 'any', same: 'Same hue', near: 'Close', ...FlowerGen.RULES } }, fhue: { name: 'Flower colour', values: same([...Object.keys(LeafColor.FAMILIES), 'white']) }, fruits: { name: 'Fruit', values: { yes: 'yes', none: 'none', one: 'one', few: 'two or three', some: 'some', many: 'many' } }, usize: { name: 'Fruit size', values: same(['small', 'middle', 'big', 'huge']) }, ulook: { name: 'Fruit shape', values: FruitGen.FORMS }, uhue: { name: 'Fruit colour', values: same(Object.keys(LeafColor.FAMILIES)) },
  };
  // little is left of these without leaves, so they keep them (as in LeafPlan.prepare)
  const LEAF_BODIED = ['rosette', 'tuft', 'leaf rosette', 'bulb', 'corm', 'tuber', 'rhizome', 'periscope', 'lantern', 'palm-like'];
  const always = (...values) => ({ mode: 'always', values }), mostly = (...values) => ({ mode: 'mostly', values }), never = (...values) => ({ mode: 'never', values });
  const PLANETS = { fog: {
    says: 'Never rain, always fog', climate: { temp: 'cool', water: 'dry', hum: 'saturated', light: 'partial' },
    recipes: [
      { name: 'Comb', idea: 'Large, finely divided leaves catch the drops, which fall onto wide roots just below', rules: { body: always('tree', 'fountain', 'arch'), size: always('large', 'huge'), leaf: always('large', 'huge'), str: always('feather'), outline: always('needle', 'ribbon'), amount: always('many'), roots: always('spread'), rdeep: always('shallow'), rwide: always('wide') } },
      { name: 'Curtain', idea: 'Long roots hang in the air and drink there; almost none in the soil', rules: { body: always('tree', 'arch'), size: always('large', 'huge'), angle: mostly('flat', 'spreading'), amount: always('few'), hanging: always('yes'), roots: always('fibrous'), rdeep: always('shallow'), rwide: always('narrow'), rdense: always('sparse') } },
      { name: 'Net', idea: 'Thin stems cross and grow together into a mesh; drops collect on every thread', rules: { body: always('net'), mesh: always('close'), cross: always('none'), size: always('huge'), stout: always('slender'), leaf: always('tiny', 'small'), amount: always('few'), hanging: always('none') } },
    ],
  }, rain: {
    says: 'Scorching hot, and it never stops raining', climate: { temp: 'scorching', water: 'waterlogged', hum: 'saturated', light: 'partial' },
    recipes: [
      { name: 'Gutter', idea: 'Big smooth leaves slope down into a long tip, so the rain runs off at once', rules: { body: always('tree', 'upright', 'arch'), size: always('large', 'huge'), leaf: always('huge'), str: always('single'), outline: always('lance', 'oval'), tip: always('tail'), edge: always('smooth'), deco: always('none'), langle: always('drooping'), lflesh: always('flat'), amount: always('normal') } },
      { name: 'Sieve', idea: 'Leaves full of holes let the downpour through instead of being torn', rules: { body: always('tree', 'root climber', 'arch'), size: always('large', 'huge'), leaf: always('huge'), str: always('single'), outline: always('oval', 'wide', 'disc'), holes: always('slots', 'lace', 'window'), deco: always('none'), lflesh: always('flat'), amount: always('normal') } },
      { name: 'Snorkel', idea: 'The soil is always flooded, so the roots come up out of it for air', rules: { body: always('tree', 'palm-like', 'shrub'), size: always('large', 'huge'), roots: always('breathing'), rwide: always('wide'), rdense: always('dense'), hanging: always('none') } },
      { name: 'Stilts', idea: 'It stands on tall roots, with its trunk clear of the flood', rules: { body: always('stilt'), size: always('large', 'huge'), hanging: always('none') } },
      { name: 'Umbrella', idea: 'Giant leaves on tall stalks are roofs; everything below them stays out of the rain', rules: { body: always('periscope'), size: always('large', 'huge'), leaf: always('huge'), str: always('single'), outline: always('disc'), holes: always('none'), lflesh: always('flat') } },
    ],
  }, wind: {
    says: 'Low gravity, extreme winds', climate: { temp: 'cool', water: 'dry', hum: 'dry air', light: 'bright', niche: 'open' },
    recipes: [
      { name: 'Kite', idea: 'Nothing weighs much, so a thread of a stem flies a few giant leaves downwind', rules: { body: always('upright', 'tree'), size: always('large', 'huge'), stout: always('slender'), depth: always('0'), curve: always('lean', 'arching', 'S-wave', 'hooked tip'), leaf: always('huge'), str: always('single'), outline: always('lance', 'oval', 'wide'), deco: always('none'), lflesh: always('flat'), amount: always('few'), sway: always('right'), rdeep: always('deep') } },
      { name: 'Streamer', idea: 'Long ribbons stream from the top of a trunk so thin that only low gravity lets it stand', rules: { body: always('palm-like'), size: always('large', 'huge'), stout: always('slender'), curve: always('lean', 'arching'), leaf: always('huge'), str: always('single'), outline: always('ribbon', 'needle'), deco: always('none'), lflesh: always('flat'), sway: always('right') } },
      { name: 'Bridge', idea: 'It comes down again and roots at both ends; without weight the span can be very long', rules: { body: always('arch'), span: always('far'), sway: always('right'), size: always('large', 'huge'), stout: always('slender'), depth: always('1'), leaf: always('tiny', 'small'), hanging: always('none'), amount: always('normal') } },
      { name: 'Anchor', idea: 'Almost everything is underground; only a small, tight top dares to come out', rules: { body: always('rosette', 'cushion', 'leaf rosette'), size: always('tiny', 'small'), leaf: always('small'), roots: always('tap', 'heart', 'fork'), rdeep: always('deep'), rwide: always('wide'), rdense: always('dense') } },
      { name: 'Creeper', idea: 'It never rises into the wind, and grows as long as it likes along the ground', rules: { body: always('mat'), size: always('large', 'huge'), leaf: always('large'), sway: always('right'), rdeep: always('shallow'), rwide: always('wide') } },
    ],
  } };

  const NUM = { rdeep: { shallow: 0.3, medium: 0.6, deep: 0.95 }, rwide: { narrow: 0.3, medium: 0.6, wide: 1 }, rdense: { sparse: 0.08, normal: 0.4, dense: 0.85 } }, SPEC = { rdeep: 'depth', rwide: 'width', rdense: 'dense' };
  const near = (table, x) => Object.keys(table).reduce((a, b) => Math.abs(table[a] - x) <= Math.abs(table[b] - x) ? a : b);

  // NUDGE: how many times likelier or rarer a value gets. SWITCH: where the generator's odds aren't known, how many of the other plants change instead
  const NUDGE = 4, SWITCH = 0.3, nudges = rule => !!rule && (rule.mode === 'more' || rule.mode === 'less'), likes = (rule, v) => rule.values.includes(v) === (rule.mode === 'more');
  function weighed(list, odds, r) { const w = list.map(v => odds ? Math.max(odds(v), 0) : 1), s = w.reduce((a, b) => a + b, 0); if (!(s > 0)) return list[Math.floor(r * list.length)]; r *= s; for (let i = 0; i < list.length; i++) if ((r -= w[i]) < 0) return list[i]; return list[list.length - 1]; }

  // what the rule makes of a value rolled by the generator. odds(value): how likely the climate makes it; without it, all allowed ones are equal
  function hold(rule, rolled, all, R, key, odds) {
    if (!rule || !rule.values.length || (rule.mode === 'mostly' && R(key + ':odd') >= OFTEN)) return rolled;
    if (nudges(rule)) {      // keeping most of what fits and drawing the rest again gives exactly the climate's odds with the nudge on top
      const liked = all.filter(v => likes(rule, v)); if (!liked.length || likes(rule, rolled) || R(key + ':odd') >= (odds ? 1 - 1 / NUDGE : SWITCH)) return rolled;
      return odds ? weighed(all, v => odds(v) * (likes(rule, v) ? NUDGE : 1), R(key)) : weighed(liked, null, R(key));
    }
    const inside = rule.values.includes(rolled); if (rule.mode === 'never' ? !inside : inside) return rolled;
    const from = rule.mode === 'never' ? all.filter(v => !rule.values.includes(v)) : rule.values.filter(v => all.includes(v)); if (odds && from.length) return weighed(from, odds, R(key)); return from.length ? from[Math.floor(R(key) * from.length)] : rolled;
  }

  // ---- several rules for one setting. WIDE: values that stand for all the others but none
  const WIDE = { flowers: 'yes', fruits: 'yes', lrule: 'any', frule: 'any', urule: 'any' }, all = rule => rule ? [rule, ...(rule.also || [])].filter(r => r.values.length) : [], against = r => r.mode === 'never' || r.mode === 'less', strict = r => r.mode === 'always' || r.mode === 'never';
  const levels = key => Object.keys(SETTINGS[key].values).filter(v => v !== WIDE[key]), fit = (key, r, from) => { const named = r.values.includes(WIDE[key]) ? [...r.values, ...levels(key).filter(v => v !== 'none')] : r.values; return from.filter(v => named.includes(v) !== against(r)); };
  // one rule that says the same as all of these together. One that would leave nothing is passed over
  function merged(key, rules) {
    if (rules.length < 2) return rules[0] && { mode: against(rules[0]) ? 'never' : 'always', values: rules[0].values };
    let left = levels(key); for (const r of rules) { const now = fit(key, r, left); if (now.length) left = now; }
    return rules.every(against) ? { mode: 'never', values: levels(key).filter(v => !left.includes(v)) } : { mode: 'always', values: left };
  }
  // the strict rules of a setting as one, or nothing
  const join = (key, rule) => merged(key, all(rule).filter(strict));
  // what a plant makes of them: must be and must not be always hold; each of the others holds for a part of the plants, and then as strictly
  function settle(rules, seed) {
    if (!Object.values(rules).some(r => r.also)) return rules; const R = G.rndOf(seed + ':and'), part = { mostly: OFTEN, more: SWITCH, less: 1 - 1 / NUDGE }, out = {};
    for (const [key, rule] of Object.entries(rules)) {
      const list = all(rule); if (!rule.also || list.length < 2) { out[key] = rule.also ? { mode: (list[0] || rule).mode, values: (list[0] || rule).values } : rule; continue; }
      const one = merged(key, [...list.filter(strict), ...list.filter((r, i) => !strict(r) && R(key + i) < part[r.mode])]); if (one) out[key] = one;
    }
    return out;
  }
  const settled = (recipe, seed) => { if (!recipe) return recipe; const rules = settle(recipe.rules, seed); return rules === recipe.rules ? recipe : { ...recipe, rules }; };

  // ---- the planet's colours. planet.colour: { list: [{ hue: 0..359, strength: calm, medium or vivid }], shift: the most a plant may stray from its colour, in degrees, contrast: [lowest, highest], 0..1, every plant gets its own level in between, free: flowers and fruit keep their own colours }.
  // Every plant picks one colour of the list; its flowers and fruit pick again from the same list. An empty list, a missing strength or contrast: random, as today.
  const { hex, most, contrast, GAP, RATIO } = LeafColor, turn = h => (h % 360 + 360) % 360, off = (a, b) => ((b - a + 540) % 360) - 180, clamp = (x, a, b) => Math.max(a, Math.min(b, x)), SHIFT = 12;
  function painter(c, seed) {
    const R = G.rndOf(seed + ':colour'), list = c.list || [], shift = c.shift ?? SHIFT;
    const choose = key => list.reduce((best, x, i) => { const r = R(key + i); return !best || r > best.r ? { ...x, r } : best; }, null), own = choose('pick');      // a colour added to the list takes over some plants and leaves the others alone
    const any = (key, x = own) => x.hue + (R(key) * 2 - 1) * shift, held = h => turn(own.hue + clamp(off(own.hue, h), -shift, shift));
    const pair = (q, D, L) => ({ ...q, D, L, dark: hex(...D), light: hex(...L) }), fit = ([l, s, h]) => [l, Math.min(s, most(l, h) * 0.98), h];
    // the dark colour gets a hue near the planet's; the light one keeps its distance from the dark one, as far as the shift allows
    const hues = (q, key) => { if (!own) return q; const h = any(key); return pair(q, fit([q.D[0], q.D[1], turn(h)]), fit([q.L[0], q.L[1], held(h + off(q.D[2], q.L[2]))])); };
    const [low, high] = [].concat(c.contrast ?? 0, c.contrast ?? 0).slice(0, 2), level = low + (high - low) * R('contrast');      // a single number: the same for every plant
    function tones(q) {      // contrast: the difference in brightness. Never less than the look of the leaves needs
      if (c.contrast == null) return q; let gap = GAP + (0.76 - GAP) * level, p; const mid = (q.D[0] + q.L[0]) / 2;
      for (let i = 0; i < 40; i++, gap += 0.012) { const d = clamp(mid - gap / 2, 0.16, 0.945 - gap); p = pair(q, fit([d, q.D[1], q.D[2]]), fit([d + gap, q.L[1], q.L[2]])); if (contrast(p) >= RATIO || gap > 0.77) break; } return p;
    }
    return { hues, tones, strength: own && own.strength, other: key => turn(any(key, choose(key))), on: !!own };
  }
  function painted(planet, seed, make) {      // the generator picks colours deep inside; for this one plant they pass through the painter
    const c = planet.colour; if (!c || !(c.list && c.list.length) && c.contrast == null) return make(null);
    const P = painter(c, seed), was = [LeafColor.roll, FlowerGen.roll, FruitGen.roll]; LeafColor.roll = (R, o) => P.tones(P.hues(was[0](R, P.strength && !(o && o.strength) ? { ...o, strength: P.strength } : o), 'pair' + (o && o.strength === 'calm' ? 'stem' : 'leaf')));
    if (P.on && !c.free) { FlowerGen.roll = (s, o = {}) => was[1](s, { ...o, hue: o.hue ?? P.other('flower'), harmony: 'near' }); FruitGen.roll = (s, o = {}) => was[2](s, { ...o, hue: o.hue ?? P.other('fruit') }); }
    try { return make(P); } finally { [LeafColor.roll, FlowerGen.roll, FruitGen.roll] = was; }
  }

  // ---- the recipe's colours. They stand above the planet's: a recipe can always overrule what was decided around it
  const RAW = LeafColor.roll, { FAMILIES, WEIGHTS, family } = LeafColor, within = (fam, r) => turn(FAMILIES[fam].at + (r * 2 - 1) * FAMILIES[fam].wide);
  const recolour = (q, D, L) => ({ ...q, D, L, dark: hex(...D), light: hex(...L) }), greyed = q => recolour(q, [q.D[0], 0.004, q.D[2]], [q.L[0], 0.004, q.L[2]]);
  // leaf colours pass through here for this one plant, on their way out of the generator
  // home: the planet's main colour (planet.hue, from PlanetRules.mainHue), which the rule for the leaves counts from. Both colours of the leaf then stay with the hue it gives, unless there is a rule about the pair
  function dyed(rules, keep, make, home, r) {
    const at = home != null && ruled(rules.lrule) ? byRule(home, keep, 'lrule', r) : null;
    if (at == null && !['chue', 'cstrength', 'cpair'].some(k => rules[k])) return make();
    const was = LeafColor.roll; LeafColor.roll = (R, o = {}) => {
      const q = was(R, o), fam = at != null ? family(at) : was === RAW ? LeafColor.rolled(R) : family(q.D[2]), hue = keep('chue', fam, undefined, v => FAMILIES[v] ? FAMILIES[v].w * G.liked('chue', v) : 0.6), strength = keep('cstrength', q.strength, undefined, v => WEIGHTS.strength[v] * G.liked('cstrength', v)), pair = keep('cpair', q.kind, undefined, v => WEIGHTS.pair[v] * G.liked('cpair', v));
      if (at != null && hue === fam) return RAW(R, { ...o, strength, pair: ruled(rules.cpair) || !['drift', 'clash'].includes(pair) ? pair : 'same', at });
      const out = hue === fam && strength === q.strength && pair === q.kind ? q : (rules.chue ? RAW : was)(R, { ...o, strength, pair, ...(hue === 'grey' || hue === fam && !rules.chue ? {} : { hue }) }); return hue === 'grey' ? greyed(out) : out;
    };
    try { return make(); } finally { LeafColor.roll = was; }
  }
  // stems get their colours once the plant stands; its flowers and roots then follow the stem, as always
  function stems(p, keep, R) {
    const main = p.look[p.look.main].c, s = main.D[1] > main.L[1] ? main.D : main.L, now = main === p.lg.c ? 'leaves' : s[1] < 0.02 ? 'grey' : family(s[2]), want = keep('shue', now); if (want === now) return want;
    const h = FAMILIES[want] && within(want, R('shue:at'));
    for (const k in p.look) { const l = p.look[k]; if (!l || !l.c) continue; const c = l.c, dye = ([L, C]) => [L, Math.min(Math.max(C, 0.075), most(L, h) * 0.95), h]; l.c = want === 'leaves' ? p.lg.c : want === 'grey' ? greyed(c) : recolour(c, dye(c.D), dye(c.L)); }
    p.roots.c = RootGen.colors(LeafShape.keyed(p.numb + 31), p.look[p.roots.kind].c); return want;
  }
  // white: the pattern stays, in a pale tint, or a flower that is mostly pattern wouldn't look white. The heart keeps its colour
  const paler = (c, k) => '#' + [1, 3, 5].map(i => Math.round(255 - (255 - parseInt(c.slice(i, i + 2), 16)) * k).toString(16).padStart(2, '0')).join('');
  const whitened = c => { const [second, dark2] = c.harmony === 'pale' ? [c.main, c.dark] : [c.second, c.dark2]; return { ...c, main: hex(0.965, 0.012, c.hue), dark: hex(0.72, 0.035, c.hue), second: paler(second, 0.4), dark2: paler(dark2, 0.6) }; };

  // ---- colours by a colour-wheel rule: leaves counted from the planet, flowers and fruit from the leaves (the generator counts from the stem). Without leaves, or with grey ones, from the stem
  // turns: degrees away; stray: the most a plant is off, to either side
  const TURNS = { same: { w: 0, turns: [0], stray: 0 }, near: { w: 0, turns: [0], stray: 25 }, ...FlowerGen.TURNS };
  const leafHue = p => { const c = p.lg.c; return !p.plan.leaves.length || Math.max(c.D[1], c.L[1]) < 0.02 ? FlowerPlan.stemHue(p) : (c.kind === 'ink' ? c.L : c.D)[2]; };
  function byRule(from, keep, key, R) {
    const own = weighed(Object.keys(FlowerGen.TURNS), v => TURNS[v].w * G.liked(key, v), R(key + ':own')), want = keep(key, own, undefined, v => v === 'any' ? 1 : TURNS[v].w || 1), { turns, stray = 8 } = TURNS[want === 'any' ? own : want];
    return turn(from + turns[Math.floor(R(key + ':turn') * turns.length)] + (R(key + ':jit') * 2 - 1) * stray);
  }
  const ruled = rule => !!rule && rule.values.length > 0;

  // ---- the recipe's flowers. The climate decides between few big and many tiny ones; a recipe can take size and number apart
  const COUNT = { one: [1, 1], few: [2, 3], some: [6, 12], many: [22, 44] }, FSIZE = { tiny: [2, 2.9], medium: [3.1, 4.5], large: [4.8, 7.8], huge: [10, 14] }, SIZE_OF = { few: 'large', middle: 'medium', many: 'tiny' }, BUDGET = { one: 'few', few: 'few', some: 'middle', many: 'many' }, OF_SIZE = { huge: 'few', large: 'few', medium: 'middle', tiny: 'many' };
  function flowers(p, keep, rules, W, R) {
    let f = FlowerPlan.flower(p, 0); const looks = FlowerGen.odds(FlowerHabitat.bias(p.gen.habitat)).look, fixed = {}, look = keep('flook', f.look, undefined, v => looks[v] || 0); if (look !== f.look) fixed.look = look;
    if (ruled(rules.frule)) fixed.hue = byRule(leafHue(p), keep, 'frule', R);
    if (rules.fhue) { const now = family(fixed.hue ?? f.c.hue), want = keep('fhue', now); if (want !== now && FAMILIES[want]) fixed.hue = within(want, R('fhue:at')); fixed.white = want === 'white'; }
    const design = () => { const { white, ...o } = fixed; if (Object.keys(o).length) f = FlowerPlan.flower(p, 0, o); if (white) f = { ...f, c: whitened(f.c) }; p.flower = f; }; design();

    const way = { hold: f.view === 'side' ? f.hold : 'front' }, roll = more => FlowerPlan.roll(p, { ...way, ...more }); let q = p.fplan = roll({});
    // where they sit: of the places this plant has. A rule that is certain also keeps them out of a second place
    if (ruled(rules.fspot)) { const now = q.none ? roll({ flowers: 'yes' }).spot : q.spot, has = Object.keys(SETTINGS.fspot.values).filter(v => roll({ flowers: 'yes', spot: v }).spot === v), want = keep('fspot', now, has); if (want !== now || !nudges(rules.fspot) && has.includes(want) && rules.fspot.values.includes(want) !== (rules.fspot.mode === 'never')) { way.spot = want; q = p.fplan = roll({}); } }
    if (!rules.flowers && !rules.fsize) return;
    const w = FlowerPlan.budgets(p.gen), all = w.few + w.middle + w.many, share = { one: 0.34 * w.few / all, few: 0.66 * w.few / all, some: w.middle / all, many: w.many / all }, big = { huge: 0.03, large: w.few / all, medium: w.middle / all, tiny: w.many / all };
    const level = q => q.none ? 'none' : q.count < 2 ? 'one' : q.count < 4 ? 'few' : q.count < 13 ? 'some' : 'many', now = level(q), plain = !rules.flowers || rules.flowers.values.every(v => v === 'yes' || v === 'none'), said = plain ? (q.none ? 'none' : 'yes') : now;
    let many = keep('flowers', said, plain ? ['yes', 'none'] : ['none', ...Object.keys(COUNT)], v => v === 'none' ? q.pNone : (1 - q.pNone) * (v === 'yes' ? 1 : share[v]));
    if (many !== said) p.fplan = q = roll({ flowers: many === 'none' ? 'none' : 'yes', ...(COUNT[many] ? { budget: BUDGET[many], count: COUNT[many] } : {}) }); if (q.none) return;
    const size = SIZE_OF[q.budget], want = keep('fsize', size, undefined, v => big[v]); let made = COUNT[many] && many !== said ? { budget: BUDGET[many], count: COUNT[many] } : null;
    if (want !== size) made = { size: FSIZE[want], ...(plain ? { budget: OF_SIZE[want], ...(want === 'huge' ? { count: [1, 3] } : {}) } : { budget: q.budget, ...(COUNT[many] ? { count: COUNT[many] } : {}) }) };      // without a rule about the number, big ones are few and tiny ones many, as always
    if (!made) return;
    q = roll({ flowers: 'yes', ...made }); const few = many === 'few' && made.count === COUNT.few;      // two or three: a plant with a single place for flowers gets a small bunch there, one with more keeps to a single kind of place
    if (few && q.count < 2) q = roll({ flowers: 'yes', ...made, ...(made = { ...made, count: [3, 3], group: 'umbrella' }) }); else if (few && q.count > 3) q = roll({ flowers: 'yes', ...made, spot: q.spot });
    p.fplan = q; q.made = made;      // for its siblings
    if (made.size && f.hold === 'down' && Math.max(...FlowerPlan.members(q, 0).map(m => m.y)) + 1.9 * q.R > GROUND) { fixed.look = f.look; fixed.hold = 'side'; design(); }      // too big to hang: it would reach into the soil
  }

  // flowers that give off light (../shared/glow.js), from the recipe or by chance. A rule reaches climates where it never comes by chance: there the odds only say which strength
  function glow(p, keep, W, R) {
    if (p.fplan.none) return; const odds = W ? Chance.glow(p.gen) : { none: 1 }, all = Object.keys(SETTINGS.glow.values), OWN = { faint: 2e-6, medium: 3e-6, strong: 1e-6 };
    const kind = keep('glow', W ? weighed(all, v => odds[v], R('glow:own')) : 'none', all, v => Math.max(odds[v] || 0, OWN[v] || 0)); if (kind !== 'none') p.glow = kind;
  }

  // ---- the recipe's fruit. It grows where flowers were, so a recipe that wants more fruit than there are flowers gets more flowers, unless it has a rule against them
  const UCOUNT = { one: [1, 1], few: [2, 3], some: [5, 11], many: [14, 30] }, UHUGE = [11, 16], NEEDS = { yes: ['yes'], one: ['yes'], few: ['few', 'some', 'many'], some: ['some', 'many'], many: ['many'] };
  // by how many flowers a plant has: how often one, two or three, some or many of them become fruit (500 plants, measured 2026-12-30)
  const USHARE = { few: { one: 35, few: 14, some: 0.2, many: 0.1 }, middle: { one: 5, few: 32, some: 31, many: 0.3 }, many: { one: 1, few: 5, some: 39, many: 5 } };
  const SMOOTH = ['lumpy', 'cluster', 'winged', 'cage'], OPENING = ['round', 'flat', 'egg', 'heart', 'pear', 'long', 'spindle', 'gourd'];      // forms whose skin is always smooth, and the only ones that can open (FruitGen)
  function fruit(p, keep, rules, W, R) {
    let u;
    const design = () => {
      const fixed = {}; u = FruitPlan.fruit(p, 0);
      if (rules.ulook) { const forms = FruitHabitat.odds(p.gen.habitat, p.flower), want = keep('ulook', u.form, undefined, v => forms[v] || 0); if (want !== u.form) { fixed.form = want; u = FruitPlan.fruit(p, 0, p.flower, fixed); } }
      // skin and opening. Some forms can't have them: unless the recipe wants just those forms, the fruit gets one that can
      const skins = ruled(rules.uskin), opens = ruled(rules.uopen);
      if (skins || opens) {
        const sure = (k, plain) => ruled(rules[k]) && (rules[k].mode === 'always' && !rules[k].values.includes(plain) || rules[k].mode === 'never' && rules[k].values.includes(plain)), can = v => !(sure('uskin', 'smooth') && SMOOTH.includes(v)) && !(sure('uopen', 'none') && !OPENING.includes(v));
        if (!can(u.form)) { const forms = FruitHabitat.odds(p.gen.habitat, p.flower), r = rules.ulook, from = Object.keys(SETTINGS.ulook.values).filter(v => can(v) && !(ruled(r) && (r.mode === 'always' && !r.values.includes(v) || r.mode === 'never' && r.values.includes(v)))); if (from.length) { fixed.form = weighed(from, v => forms[v] || 0, R('uform:can')); u = FruitPlan.fruit(p, 0, p.flower, fixed); } }
        if (skins && !SMOOTH.includes(u.form)) { const want = keep('uskin', u.skin); if (want !== u.skin) { fixed.skin = want; u = FruitPlan.fruit(p, 0, p.flower, fixed); } }
        if (opens && OPENING.includes(u.form)) { const want = keep('uopen', u.openKind); if (want !== u.openKind) { fixed.open = want; if (skins) fixed.skin = u.skin; u = FruitPlan.fruit(p, 0, p.flower, fixed); } }
      }
      if (ruled(rules.urule)) { fixed.hue = byRule(leafHue(p), keep, 'urule', R); u = FruitPlan.fruit(p, 0, p.flower, fixed); }
      if (rules.uhue) { const now = family(u.c.hue), want = keep('uhue', now); if (want !== now) u = FruitPlan.fruit(p, 0, p.flower, { ...fixed, hue: within(want, R('uhue:at')) }); }
    }, roll = o => FruitPlan.roll(p, p.fplan, u, o);
    design(); p.uplan = roll({}); if (!rules.fruits && !rules.usize) return;
    const plain = !rules.fruits || rules.fruits.values.every(v => v === 'yes' || v === 'none'), now = p.uplan.none ? 'none' : plain ? 'yes' : p.uplan.count < 2 ? 'one' : p.uplan.count < 4 ? 'few' : p.uplan.count < 13 ? 'some' : 'many';
    const q = p.fplan, no = q.pNone + (1 - q.pNone) * FruitPlan.noneOdds(p.gen), share = USHARE[q.budget] || USHARE.middle, sum = Object.values(share).reduce((a, b) => a + b, 0);
    const many = keep('fruits', now, plain ? ['yes', 'none'] : ['none', ...Object.keys(UCOUNT)], v => v === 'none' ? no : (1 - no) * (v === 'yes' ? 1 : share[v] / sum));
    if (many === 'none') { p.uplan = roll({ fruit: 'none' }); return; }
    const count = many !== now && UCOUNT[many];
    const moreFlowers = () => {      // more flowers: as few more as will do
      const r = rules.flowers, strict = r && r.values.length && (r.mode === 'always' || r.mode === 'never'), may = v => !strict || r.values.includes(v) === (r.mode === 'always') && !(r.mode === 'never' && r.values.includes('yes')) || r.mode === 'always' && r.values.includes('yes');
      const level = p.fplan.none ? -1 : p.fplan.count < 2 ? 0 : p.fplan.count < 4 ? 1 : p.fplan.count < 13 ? 2 : 3, from = NEEDS[many][0] === 'yes' ? strict && r.mode === 'always' && !r.values.includes('yes') ? Object.keys(COUNT) : ['yes'] : NEEDS[many].filter(v => Object.keys(COUNT).indexOf(v) > level), more = from.find(may) || (p.fplan.none ? Object.keys(COUNT).reverse().find(may) : null);
      if (more) { const rule = { mode: 'always', values: [more] }; flowers(p, (k, rolled, all, odds) => k === 'flowers' ? hold(rule, rolled, all, R, k, W ? odds : undefined) : keep(k, rolled, all, odds), { ...rules, flowers: rule }, W, R); design(); }
      return !!more;
    };
    if (many !== now && (p.fplan.none || count && p.fplan.count < count[0])) moreFlowers();
    if (p.fplan.none) { p.uplan = roll({ fruit: 'none' }); return; }
    const bear = () => {
      let made = count ? { count } : null; const as = count ? BUDGET[many] : p.fplan.budget, odds = FruitPlan.sizes(p.gen, as), all = odds.small + odds.middle + odds.big;
      p.uplan = roll({ fruit: 'yes', ...made });
      const size = p.uplan.size || 'small', want = keep('usize', size, undefined, v => v === 'huge' ? 0.03 : odds[v] / all);
      if (want !== size) made = { ...made, ...(want === 'huge' ? { size: 'big', R: UHUGE, ...(count ? {} : { count: [1, 3] }) } : { size: want }) };
      else if (count && !rules.usize && as !== p.fplan.budget) made.size = weighed(Object.keys(odds), v => odds[v], R('usize:as'));      // a single fruit among many flowers can be as big as one from a single flower
      if (made) p.uplan = roll({ fruit: 'yes', ...made });
      // no room for that many of this size: a bit smaller, until they fit
      const least = Math.min(made && made.count ? made.count[0] : 1, p.fplan.count); for (let i = 0, k = 0.85; i < 6 && p.uplan.count < least; i++, k *= 0.85) { const s = made && made.size || p.uplan.size || size, base = made && made.size === 'big' && want === 'huge' ? UHUGE : FruitPlan.R_OF[s], next = { ...made, size: s, R: base.map(x => x * k) }, x = roll({ fruit: 'yes', ...next }); if (x.count > p.uplan.count) { p.uplan = x; p.uplan.made = next; } }
      if (!p.uplan.made && made) p.uplan.made = made;      // for its siblings
    }; bear();
    if (count && p.uplan.count < count[0] && moreFlowers()) bear();      // its flowers sit too close together
  }

  const once = (planet, recipe, seed) => recipe ? painted(planet, seed, P => plant(planet, recipe, seed, P)) : plant(planet, null, seed, null);
  // the leaf with the pattern and the bend a recipe asks for, rolled as LeafShape does it, so what goes with them follows: a busy pattern calms the veins. Shape and colours stay
  const dense = v => !['none', 'midrib'].includes(v.lay) && (v.lay === 'web' || v.lay === 'parallel' || ['soft', 'dotted', 'dashed'].includes(v.style) || v.n > 0.35);
  function worn(lg, numb, rules, keep) {
    const R = LeafShape.keyed(numb), plain = rules.deco && (rules.deco.mode === 'always' && rules.deco.values.join() === 'none' || rules.deco.mode === 'never' && rules.deco.values.join() === 'some'); let g = lg;
    if (ruled(rules.pattern) && !plain) {
      const want = keep('pattern', g.d.pat);
      if (want !== g.d.pat) { g = { ...g, v: { ...g.v } }; g.d = LeafDeco.roll(R, g, { deco: want }); if (!['none', 'painted', 'echo'].includes(want) && dense(g.v)) { g.v.lay = R('star2') < 0.6 ? 'midrib' : 'none'; if (['soft', 'dotted', 'dashed'].includes(g.v.style)) g.v.style = 'tapered'; } g.s = LeafShade.roll(R, g, {}); }
    }
    if (ruled(rules.bend) && !g.flesh) { const want = keep('bend', g.s.form, Object.keys(SETTINGS.bend.values).filter(v => v !== 'quilt' || g.v.lay !== 'none')); if (want !== g.s.form) g = { ...g, s: LeafShade.roll(R, g, { shade: want }) }; }
    return g;
  }
  // what a rule fixes by trying, or by taking odds away, has to be possible even where the user never wants it by chance (PlantGen.tune)
  const TRIED = { str: 'str', outline: 'outline', tip: 'tip', holes: 'holes', edge: 'edge', fat: 'fat', stalk: 'stalk', deco: 'leafpattern', pattern: 'leafpattern' };
  const plant = (planet, recipe, seed, paint) => G.aside(Object.keys(TRIED).filter(k => { const r = recipe && recipe.rules[k]; return ruled(r) && !nudges(r); }).map(k => TRIED[k]), () => raise(planet, recipe, seed, paint));
  function raise(planet, recipe, seed, paint) {
    const rules = (recipe && recipe.rules) || {}, R = G.rndOf(seed + ':recipe'), W = !!planet.weigh, keep = (k, rolled, all = Object.keys(SETTINGS[k].values), odds) => hold(rules[k], rolled, all, R, k, W ? odds : undefined), o = { habitat: planet.climate };
    let g = G.generate(seed, o); const bodies = W && rules.body ? Object.fromEntries(G.typeProbs(g.habitat).flatMap((p, i) => { const [names, q] = G.subformProbs(G.TYPES[i], g.habitat); return names.map((n, j) => [n, p * q[j]]); })) : {}, sub = keep('body', g.sub, undefined, v => bodies[v] || 0); if (sub !== g.sub) g = G.generate(seed, { ...o, sub });
    const hard = G.FORMS[g.sub].hard || [];      // what makes the body what it is can't be changed
    for (const [k, s] of Object.entries(SETTINGS)) if (s.param && !hard.includes(s.param)) { const [levels, p] = g.odds[s.param] || [[], []]; g.P[s.param] = keep(k, g.P[s.param], undefined, v => p[levels.indexOf(v)] || 0); }
    // how many leaves: none takes them all away; asking for one, few or many gives leaves to a plant that would have none
    const many = keep('amount', 'normal'), bare = many === 'none' && !LEAF_BODIED.includes(g.sub);
    // coats, turned plants, shut stems and floats also come by chance (../shared/chance.js), at most one per plant and none if the recipe already gives one.
    const as = bare ? { ...g, P: { ...g.P, leaf: 'none' } } : g, given = k => ruled(rules[k]) && (['always', 'mostly'].includes(rules[k].mode) && !rules[k].values.includes('none') || rules[k].mode === 'never' && rules[k].values.includes('none'));
    const luck = W && !['coat', 'turned', 'shut', 'floats'].some(given) ? Chance.pick(as, seed) : null, special = k => keep(k, luck && luck.what === k ? luck.kind : 'none', undefined, W && ruled(rules[k]) ? Chance.odds(k, as) : undefined);
    const floats = bare ? 'none' : special('floats');      // asking for floats asks for leaves too: they take their places
    if (bare) g.P.leaf = 'none'; else if (W && g.P.leaf === 'none' && (['one', 'few', 'many'].includes(many) || floats !== 'none' && !rules.leaf)) { const [levels, p] = g.odds.leaf, some = levels.filter(l => l !== 'none'); g.P.leaf = some.length ? weighed(some, v => p[levels.indexOf(v)], R('leafed')) : 'small'; }
    LeafPlan.prepare(g);

    // the leaf: rolled as always, then its kind, outline and thickness are held to the rules
    let numb = h32(seed + ':look') % 1e6; const q = LeafLean.of(g), size = g.P.leaf === 'none' ? 'small' : g.P.leaf, lean = { ...q.lean }, shaped = W && !hard.includes('lflesh') && Object.entries({ outline: '', tip: 'plain', holes: 'none', edge: 'smooth' }).some(([k, plain]) => rules[k] && rules[k].mode === 'always' && rules[k].values.some(v => v !== plain)), fatted = ruled(rules.fat) && rules.fat.mode === 'always',      // fleshy leaves have shapes of their own, so a rule about the shape makes them flat
      flesh = rules.lflesh && !hard.includes('lflesh') ? keep('lflesh', q.flesh ? 'fleshy' : 'flat', undefined, v => v === 'fleshy' ? q.p : 1 - q.p) === 'fleshy' : shaped ? false : fatted || q.flesh;
    // nudged leaf traits go through the generator's own odds. plain: the value that stands for having none of the others
    const nudged = (k, plain, name = v => v) => { const r = rules[k]; if (!r || !r.values.length || !nudges(r)) return false; const m = v => r.values.includes(v) ? (r.mode === 'more' ? NUDGE : 1 / NUDGE) : 1, base = plain ? m(plain) : 1; for (const v in SETTINGS[k].values) if (v !== plain) lean[name(v)] = (lean[name(v)] ?? 1) * m(v) / base; return true; };
    const soft = { outline: nudged('outline'), str: nudged('str', null, v => v === 'fan' ? 'fan2' : v), tip: nudged('tip', 'plain', v => v === 'fork' ? 'forktip' : v), edge: nudged('edge', 'smooth'), fat: nudged('fat') };
    if (ruled(rules.fat) && !soft.fat && !(rules.fat.mode === 'mostly' && R('fat:odd') >= OFTEN)) for (const k in SETTINGS.fat.values) if (rules.fat.values.includes(k) === (rules.fat.mode === 'never')) lean[k] = 0;
    if (W && rules.str && rules.str.values.length && !soft.str && !(rules.str.mode === 'mostly' && R('str:odd') >= OFTEN)) for (const k in SETTINGS.str.values) if (rules.str.values.includes(k) === (rules.str.mode === 'never')) lean[k === 'fan' ? 'fan2' : k] = 0;
    if (rules.outline && !soft.outline && rules.outline.values.length && !(rules.outline.mode === 'mostly' && R('outline:odd') >= OFTEN)) for (const k in SETTINGS.outline.values) if (rules.outline.values.includes(k) === (rules.outline.mode === 'never')) lean[k] = 0;
    // disc, fan and star are whole leaves: if nothing else is allowed, the leaf can't be made of several
    if (W && rules.outline && ['needle', 'ribbon', 'lance', 'oval', 'wide'].every(k => lean[k] === 0)) for (const k in SETTINGS.str.values) if (k !== 'single') lean[k === 'fan' ? 'fan2' : k] = 0;
    // only leaves of one blade can do without a stalk
    if (ruled(rules.stalk) && !nudges(rules.stalk) && lean.single !== 0 && !(rules.stalk.mode === 'mostly' && R('stalk:odd') >= OFTEN) && Object.keys(SETTINGS.stalk.values).every(v => rules.stalk.values.includes(v) === (rules.stalk.mode === 'never' ? v !== 'none' : v === 'none'))) for (const k in SETTINGS.str.values) if (k !== 'single') lean[k === 'fan' ? 'fan2' : k] = 0;
    if (rules.tip && !soft.tip) for (const k in SETTINGS.tip.values) if (rules.tip.values.includes(k) === (rules.tip.mode !== 'never')) lean[k === 'fork' ? 'forktip' : k] = (lean[k] ?? 1) * 20;
    if (rules.holes && !nudges(rules.holes)) lean.hole = rules.holes.values.includes('none') === (rules.holes.mode === 'never') ? 40 : 0.02;
    const stalked = (l, n, o) => {      // the leaf with the stalk the recipe asks for; everything else about it stays
      if (!ruled(rules.stalk)) return l; const one = l.str === 'single', odds = LeafShape.stalks(one, lean), now = LeafShape.stalkOf(l), want = keep('stalk', now, one ? undefined : ['short', 'long'], v => odds[v]);
      return want !== now || want === 'short' && !nudges(rules.stalk) ? LeafShape.roll(n, { ...o, str: l.str, stalk: want }) : l;
    };
    const leaf = n => dyed(rules, keep, () => { const o = { flesh, lean, size }, l = LeafShape.roll(n, o), str = soft.str ? l.str : keep('str', l.str); return stalked(str === l.str ? l : LeafShape.roll(n, { ...o, str }), n, o); }, planet.hue, R);
    let lg = leaf(numb); const seen = (l, k) => k === 'deco' ? (l.d.pat === 'none' ? 'none' : 'some') : l.b[k], right = l => ['tip', 'holes', 'edge', 'deco'].every(k => !rules[k] || soft[k] || keep(k, seen(l, k)) === seen(l, k));
    for (let i = 1, n = numb; i < LEAF_TRIES && !right(lg); i++) { n = h32(seed + ':look' + i) % 1e6; const l = leaf(n); if (right(l)) { lg = l; numb = n; } }

    lg = worn(lg, numb, rules, keep);

    const p = PlantView.make({ ...g, seed, P: { ...g.P } }, seed, { like: { numb, lg } }); p.recipe = recipe;
    // the look of the stems: every kind of stem on the plant follows the rule. looked and twist: for its siblings
    if (ruled(rules.surface) || ruled(rules.sedge)) { p.look = { ...p.look }; for (const k of ['woody', 'herbaceous', 'fleshy']) { const l = p.look[k] = { ...p.look[k] }, skin = keep('surface', l.skin); if (skin !== l.skin) { l.skin = skin; if (skin !== 'none' && l.form === 'twist') l.form = 'side'; } l.edge = keep('sedge', l.edge); } p.looked = true; }
    if (ruled(rules.rhythm)) p.beat = Rhythm.roll(p, { twist: p.twist = keep('rhythm', p.beat.twist) });
    if (paint) { for (const k in p.look) if (p.look[k] && p.look[k].c && p.look[k].c.wood) p.look[k].c = paint.hues(p.look[k].c, 'wood'); p.roots.c = RootGen.colors(LeafShape.keyed(numb + 31), p.look[p.roots.kind].c); }      // wood has its own way of choosing
    // a coat on the stems (../shared/coat.js). By chance hairs are always the thick kind: thin ones are too faint for a surprise
    const coat = special('coat'); if (coat !== 'none') p.coat = { kind: coat, heavy: keep('coatmuch', R('coat:much') < 0.5 && !(luck && luck.kind === 'hairs') ? 'light' : 'heavy') === 'heavy', pale: keep('coatcolour', 'pale') === 'pale' };
    const stem = rules.shue && stems(p, keep, R); p.dyed = !!stem;      // dyed: for its siblings
    roots(p, keep, rules, W); if (stem === 'grey') p.roots.c = greyed(p.roots.c);
    const one = many === 'one', full = { none: 1, one: 1, few: 0.45, normal: 1, many: 2 }[many], free = LeafPlan.plan(p, p.gen, p.lg, { one, full, size: rules.leaf ? size : undefined }), habit = free.habit && keep('habit', free.habit);
    p.plan = habit === free.habit ? free : LeafPlan.plan(p, p.gen, p.lg, { one, full, habit, size: rules.leaf ? size : undefined });

    if (bare) p.plan.leaves = [];      // soft branches on a woody stem grow leaves of their own accord
    flowers(p, keep, rules, W, R); glow(p, keep, W, R);
    fruit(p, keep, rules, W, R);
    // stems held in for good (../shared/shut.js), last, since everything on them moves along.
    const shut = special('shut'); if (shut !== 'none') Shut.put(p, shut);
    // leaves and branches turned one way (../shared/turned.js), after that. Stems held in stay so: then only the leaves turn.
    const turned = special('turned'); if (turned !== 'none') Turned.put(p, { kind: turned, side: Turned.sideOf(planet), only: shut !== 'none' || keep('turnwhat', 'both') === 'leaves' });
    // floats in the places of the leaves (../shared/floats.js), once those are settled
    if (floats !== 'none' && p.plan.leaves.length) Floats.put(p, { shape: floats, skin: keep('floatskin', Floats.SKINS[Math.floor(R('floats:skin') * Floats.SKINS.length)]) }); return p;
  }

  // RootPlan can fix the form and the hanging roots, not depth, width and density. Those are set on the way into RootGen.grow, for this one plant only.
  // of the allowed steps, the one nearest to what the climate wanted
  const closest = (k, level, rule) => { const all = Object.keys(NUM[k]), off = v => Math.abs(all.indexOf(v) - all.indexOf(level)), least = Math.min(...all.filter(v => rule.values.includes(v) !== (rule.mode === 'never')).map(off)); return v => off(v) === least ? 1 : 0; };
  function roots(p, keep, rules, weigh) {
    const was = p.roots, fixed = {}, to = {}; if (!['roots', 'hanging', ...Object.keys(NUM)].some(k => rules[k])) return;
    const organ = p.gen.type === 'geophyte' && weigh;      // a bulb stays a bulb
    if (!organ && (was.form in RootGen.LAYOUTS || rules.roots && !['stilt', 'lantern'].includes(was.form))) { const f = keep('roots', was.form, undefined, v => (was.odds || {})[v] || 0); fixed.form = f; }
    fixed.hanging = keep('hanging', was.hang ? 'yes' : 'none');
    for (const k in NUM) if (rules[k]) { const now = was.spec[SPEC[k]], level = near(NUM[k], now), want = keep(k, level, undefined, nudges(rules[k]) ? undefined : closest(k, level, rules[k])); if (want !== level) to[SPEC[k]] = NUM[k][want]; }
    const real = RootGen.grow; let first = true; RootGen.grow = (spec, env) => { if (first) { Object.assign(spec, to); first = false; } return real(spec, env); };
    try { p.roots = RootPlan.roll(p, fixed); } finally { RootGen.grow = real; }
  }

  // where the leaves are, seen from the foot of the plant; the bigger ones count for more
  function sway(p) {
    let n = 0, x = 0, lo = 1e9, hi = -1e9, top = GROUND; for (const l of p.plan.leaves) { const X = l.x + Math.cos(l.a) * l.L / 2; n += l.L; x += X * l.L; lo = Math.min(lo, X); hi = Math.max(hi, X); top = Math.min(top, l.y + Math.sin(l.a) * l.L / 2); }
    const by = n ? (x / n - (p.rootsAt[0]?.x ?? CW / 2)) / Math.max(hi - lo, GROUND - top, 1) : 0; return by > SWEPT ? 'right' : by < -SWEPT ? 'left' : 'none';
  }
  // whether a plant has what can only be found by trying seeds. root: the first seed, so all tries agree on whether a "mostly" counts this time
  function fits(p, rules, root) {
    const R = G.rndOf(root + ':fits'), asks = (k, v) => { const r = rules[k]; return !!r && r.mode === 'always' && r.values.length === 1 && r.values[0] === v; };
    const has = { cross: p.gen.cross || 'none' }; if (p.P.form === 'arch') { const a = p.rootsAt.map(r => r.x); has.span = a.length < 2 ? 'none' : Math.abs(a[1] - a[0]) < SPAN ? 'near' : 'far'; } if (p.P.form === 'net') has.mesh = p.links.length >= WOVEN ? 'close' : 'loose';
    if (rules.sway && !p.turned && !p.floats) has.sway = sway(p);
    for (const k in has) if (hold(rules[k], has[k], Object.keys(SETTINGS[k].values), R, k) !== has[k]) return false;
    if (asks('hanging', 'yes') && !(p.roots.hang && p.roots.hang.sys.axes.filter(A => A.rest0 && A.rest0[1] < GROUND - HIGH).length >= HANGING)) return false;
    if (asks('amount', 'one') && p.plan.leaves.length !== 1) return false;      // no room for it here
    return !(asks('amount', 'many') || asks('amount', 'normal')) || p.plan.leaves.length >= LEAFY;
  }
  function grow(planet, recipe, seed) {      // if nothing fits, the first try. To grow it again, use p.recipe with p.seed: several rules are settled by the first seed
    recipe = settled(recipe, seed);
    let first = null; for (let i = 0; i < TRIES; i++) { const p = once(planet, recipe, i ? seed + '.' + i : seed); if (!recipe || fits(p, recipe.rules, seed)) return p; first = first || p; } return first;
  }
  return { SETTINGS, PLANETS, SHIFT, MODES: ['always', 'mostly', 'never'], NUDGES: ['more', 'less'], all, join, settle, grow, once };
})();
