// Recipes: a planet is a sentence, a climate and a few recipes; a recipe is one way of living there (docs/game_design.md, "The generator").
//   SETTINGS:              what a recipe can fix, with every value it can have
//   PLANETS:               the planets so far, by a short key
//   grow(planet, recipe, seed): a whole plant, ready for PlantView.create. Without a recipe: today's rules in the same climate
// A rule is { mode, values }: always = only these; mostly = these, except about one plant in seven; never = anything but these. No rule: chance, as today.
// The generator rolls the plant first, exactly as it does today. A roll that breaks a rule is replaced by one of the allowed values, everything else stays.
// So a change to one rule changes only that part of the plants on the page. Nothing in ../shared is changed by this.
// Some things can't be replaced in a finished roll (a borrowed trait, how closely a net is woven, enough hanging roots or leaves): there, other seeds are tried until one fits.
'use strict';
const Recipes = (() => {
  const G = PlantGen, OFTEN = 0.85, TRIES = 40, LEAF_TRIES = 80, HANGING = 4, HIGH = 50, LEAFY = 4, WOVEN = 14, SWEPT = 0.2, SPAN = 50;      // SWEPT: how far the leaves must sit to one side, as a part of the plant's size, to look blown over. SPAN: how far away an arch must come down to count as long. Fewer hanging roots, leaves or crossings than this don't read as a curtain, a leafy plant or a net. HIGH: only hanging roots that start this far above the soil count
  const same = list => Object.fromEntries(list.map(k => [k, k])), stem = (name, k) => ({ name, param: k, values: same(G.PARAMS[k]) });
  const SETTINGS = {
    body: { name: 'Body', values: Object.fromEntries(G.TYPES.flatMap(t => Object.keys(G.SF[t].base).map(s => [s, s]))) },
    size: stem('Plant size', 'size'), stout: stem('Stems', 'stout'), depth: stem('Branching levels', 'depth'), angle: stem('Branch angle', 'angle'), place: stem('Branches sit', 'place'),
    curve: stem('Stem line', 'curve'), taper: stem('Stem shape', 'taper'), arm: stem('Spines', 'arm'),
    span: { name: 'Arch lands', values: { none: 'not at all', near: 'close by', far: 'far away' } }, mesh: { name: 'Net woven', values: { loose: 'loosely', close: 'closely' } }, cross: { name: 'Borrowed trait', values: { none: 'none', ...same([...new Set(Object.values(G.CROSS).flat().map(c => c.trait))]) } },
    leaf: stem('Leaf size', 'leaf'), str: { name: 'Leaf kind', values: LeafShape.STRUCTURES }, outline: { name: 'Leaf outline', values: same(['needle', 'ribbon', 'lance', 'oval', 'wide', 'disc', 'fan', 'star']) },
    tip: { name: 'Leaf tip', values: { plain: 'plain', tail: 'long drip tip', notch: 'notched', fork: 'forked' } }, holes: { name: 'Holes in leaves', values: { none: 'none', slots: 'long slots', scatter: 'scattered', lace: 'lace', window: 'one big hole' } },
    edge: { name: 'Leaf edge', values: { smooth: 'smooth', wavy: 'wavy', round: 'scalloped', saw: 'saw', spiky: 'spiky', ragged: 'ragged', fringe: 'fringed' } }, deco: { name: 'Leaf pattern', values: { none: 'plain', some: 'patterned' } },
    sway: { name: 'Leans', values: { left: 'to the left', none: 'hardly', right: 'to the right' } }, lflesh: stem('Leaf thickness', 'lflesh'), langle: stem('Leaf angle', 'langle'), amount: { name: 'How many leaves', values: same(['few', 'normal', 'many']) }, habit: { name: 'Leaves sit', values: LeafPlan.HABITS },
    roots: { name: 'Roots', values: { ...RootGen.LAYOUTS, breathing: RootGen.AIR.breathing, buttress: RootGen.AIR.buttress } }, rdeep: { name: 'Root depth', values: same(['shallow', 'medium', 'deep']) }, rwide: { name: 'Root width', values: same(['narrow', 'medium', 'wide']) }, rdense: { name: 'Root density', values: same(['sparse', 'normal', 'dense']) },
    hanging: { name: 'Hanging roots', values: { yes: 'yes', none: 'none' } }, flowers: { name: 'Flowers', values: { yes: 'yes', none: 'none' } },
  };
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

  // what the rule makes of a value rolled by the generator
  function hold(rule, rolled, all, R, key) {
    if (!rule || !rule.values.length || (rule.mode === 'mostly' && R(key + ':odd') >= OFTEN)) return rolled;
    const inside = rule.values.includes(rolled); if (rule.mode === 'never' ? !inside : inside) return rolled;
    const from = rule.mode === 'never' ? all.filter(v => !rule.values.includes(v)) : rule.values.filter(v => all.includes(v)); return from.length ? from[Math.floor(R(key) * from.length)] : rolled;
  }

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
    if (P.on && !c.free) { FlowerGen.roll = (s, o = {}) => was[1](s, { ...o, hue: P.other('flower'), harmony: 'near' }); FruitGen.roll = (s, o = {}) => was[2](s, { ...o, hue: P.other('fruit') }); }
    try { return make(P); } finally { [LeafColor.roll, FlowerGen.roll, FruitGen.roll] = was; }
  }

  const once = (planet, recipe, seed) => recipe ? painted(planet, seed, P => plant(planet, recipe, seed, P)) : plant(planet, null, seed, null);
  function plant(planet, recipe, seed, paint) {
    const rules = (recipe && recipe.rules) || {}, R = G.rndOf(seed + ':recipe'), keep = (k, rolled, all = Object.keys(SETTINGS[k].values)) => hold(rules[k], rolled, all, R, k), o = { weird: 0.3, habitat: planet.climate };
    let g = G.generate(seed, o); const sub = keep('body', g.sub); if (sub !== g.sub) g = G.generate(seed, { ...o, sub });
    const hard = G.FORMS[g.sub].hard || [];      // what makes the body what it is can't be changed
    for (const [k, s] of Object.entries(SETTINGS)) if (s.param && !hard.includes(s.param)) g.P[s.param] = keep(k, g.P[s.param]);
    LeafPlan.prepare(g);

    // the leaf: rolled as always, then its kind, outline and thickness are held to the rules
    let numb = h32(seed + ':look') % 1e6; const q = LeafLean.of(g), size = g.P.leaf === 'none' ? 'small' : g.P.leaf, lean = { ...q.lean }, flesh = rules.lflesh && !hard.includes('lflesh') ? keep('lflesh', q.flesh ? 'fleshy' : 'flat') === 'fleshy' : q.flesh;
    if (rules.outline && rules.outline.values.length && !(rules.outline.mode === 'mostly' && R('outline:odd') >= OFTEN)) for (const k in SETTINGS.outline.values) if (rules.outline.values.includes(k) === (rules.outline.mode === 'never')) lean[k] = 0;
    if (rules.tip) for (const k in SETTINGS.tip.values) if (rules.tip.values.includes(k) === (rules.tip.mode !== 'never')) lean[k === 'fork' ? 'forktip' : k] = (lean[k] ?? 1) * 20;
    if (rules.holes) lean.hole = rules.holes.values.includes('none') === (rules.holes.mode === 'never') ? 40 : 0.02;
    const leaf = n => { const l = LeafShape.roll(n, { flesh, lean, size }), str = keep('str', l.str); return str === l.str ? l : LeafShape.roll(n, { flesh, lean, size, str }); };
    let lg = leaf(numb); const seen = (l, k) => k === 'deco' ? (l.d.pat === 'none' ? 'none' : 'some') : l.b[k], right = l => ['tip', 'holes', 'edge', 'deco'].every(k => !rules[k] || keep(k, seen(l, k)) === seen(l, k));
    for (let i = 1, n = numb; i < LEAF_TRIES && !right(lg); i++) { n = h32(seed + ':look' + i) % 1e6; const l = leaf(n); if (right(l)) { lg = l; numb = n; } }

    const p = PlantView.make({ ...g, seed, P: { ...g.P } }, seed, { like: { numb, lg } }); p.recipe = recipe;
    if (paint) { for (const k in p.look) if (p.look[k] && p.look[k].c && p.look[k].c.wood) p.look[k].c = paint.hues(p.look[k].c, 'wood'); p.roots.c = RootGen.colors(LeafShape.keyed(numb + 31), p.look[p.roots.kind].c); }      // wood has its own way of choosing
    roots(p, keep, rules);
    const full = { few: 0.45, normal: 1, many: 2 }[keep('amount', 'normal')], free = LeafPlan.plan(p, p.gen, p.lg, { full, size: rules.leaf ? size : undefined }), habit = free.habit && keep('habit', free.habit);
    p.plan = habit === free.habit ? free : LeafPlan.plan(p, p.gen, p.lg, { full, habit, size: rules.leaf ? size : undefined });

    const f = p.flower = FlowerPlan.flower(p, 0), way = { hold: f.view === 'side' ? f.hold : 'front' }; p.fplan = FlowerPlan.roll(p, way); const has = p.fplan.none ? 'none' : 'yes', wish = keep('flowers', has); if (wish !== has) p.fplan = FlowerPlan.roll(p, { ...way, flowers: wish });
    p.uplan = FruitPlan.roll(p, p.fplan, FruitPlan.fruit(p, 0), {}); return p;
  }

  // RootPlan can fix the form and the hanging roots, not depth, width and density. Those are set on the way into RootGen.grow, for this one plant only.
  function roots(p, keep, rules) {
    const was = p.roots, fixed = {}, to = {}; if (!['roots', 'hanging', ...Object.keys(NUM)].some(k => rules[k])) return;
    if (was.form in RootGen.LAYOUTS || rules.roots && !['stilt', 'lantern'].includes(was.form)) { const f = keep('roots', was.form); fixed.form = f; }
    fixed.hanging = keep('hanging', was.hang ? 'yes' : 'none');
    for (const k in NUM) if (rules[k]) { const now = was.spec[SPEC[k]], level = near(NUM[k], now), want = keep(k, level); if (want !== level) to[SPEC[k]] = NUM[k][want]; }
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
    if (rules.sway) has.sway = sway(p);
    for (const k in has) if (hold(rules[k], has[k], Object.keys(SETTINGS[k].values), R, k) !== has[k]) return false;
    if (asks('hanging', 'yes') && !(p.roots.hang && p.roots.hang.sys.axes.filter(A => A.rest0 && A.rest0[1] < GROUND - HIGH).length >= HANGING)) return false;
    return !(asks('amount', 'many') || asks('amount', 'normal')) || p.plan.leaves.length >= LEAFY;
  }
  function grow(planet, recipe, seed) {      // if nothing fits, the first try
    let first = null; for (let i = 0; i < TRIES; i++) { const p = once(planet, recipe, i ? seed + '.' + i : seed); if (!recipe || fits(p, recipe.rules, seed)) return p; first = first || p; } return first;
  }
  return { SETTINGS, PLANETS, SHIFT, MODES: ['always', 'mostly', 'never'], grow, once };
})();
