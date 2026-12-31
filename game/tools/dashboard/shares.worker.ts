// Measures how often everything really comes on plants without a recipe, away from the page (GeneratorView.svelte), so its sliders never wait.
// A slider can't say that by itself: climate, body and the traits before it have their say too.
// Several of these share the work: each takes every so-manieth plant, and the page adds up what they found.
import { build, Chance, FlowerGen, FlowerPlan, FruitPlan, LeafColor, LeafLean, LeafPlan, LeafShape, PlantGen, Rhythm, RootPlan, StemRender, type Taste } from 'virtual:engine';
import { PlanetRules, type Label } from 'virtual:heavens';
import { planetsOf, type Source } from '../../src/game/stars.ts';

export type Part = 'Bodies' | 'Stems' | 'Leaves' | 'Colours' | 'Flowers' | 'Fruit' | 'Roots';
/** By trait and value: how many plants have it. all: how many could have the trait at all */
export interface Counts {
  sums: Record<string, Record<string, number>>;
  all: Record<string, number>;
}
export type Ask = { id: number; part: Part; taste: Taste; first: boolean };
export type SharesMessage = { source: Source; labels: Record<string, Label>; mine: number; of: number } | Ask;
export type Answer = { ask: Ask; counts: Counts };

// The last three need the whole body of each plant, which takes longer
const PLANTS: Record<Part, number> = { Bodies: 4000, Stems: 4000, Leaves: 4000, Colours: 4000, Flowers: 1600, Fruit: 1600, Roots: 1600 };
const STARS = 100;
const PARAMS = ['size', 'stout', 'pattern', 'depth', 'angle', 'place', 'internodes', 'curve', 'taper', 'arm'];
const LEAF_PARAMS = ['lpn', 'langle'];
const KINDS: Record<string, string[]> = { coat: ['wool', 'hairs', 'crystals', 'crust'], shut: ['together', 'curled'], turned: ['side', 'up', 'down', 'light'] };

const scope = self as unknown as { onmessage: (event: MessageEvent<SharesMessage>) => void; postMessage(message: Answer): void };
let climates: Record<string, string>[] = [];
let slice = { mine: 0, of: 1 };
type Genes = ReturnType<typeof PlantGen.generate>;

function look(part: Part, seed: string, g: Genes, count: (what: string, value: string, part?: number) => void, able: (what: string, part?: number) => void) {
  const spread = (what: string, odds: Record<string, number>, much = 1) => {
    const sum = Object.values(odds).reduce((a, b) => a + b, 0);
    if (!(sum > 0) || !(much > 0)) return;
    able(what, much);
    for (const value in odds) count(what, value, (much * odds[value]) / sum);
  };
  const is = (what: string, value: string | undefined, much = 1) => {
    if (value === undefined || !(much > 0)) return;
    able(what, much);
    count(what, value, much);
  };
  // Where a chance is known it is added up instead of drawn, so that rare things are exact
  if (part === 'Bodies') {
    const odds: Record<string, number> = {};
    PlantGen.typeProbs(g.habitat).forEach((p, t) => {
      const [names, q] = PlantGen.subformProbs(PlantGen.TYPES[t], g.habitat);
      names.forEach((name, n) => (odds[name] = p * q[n]));
    });
    return spread('body', odds);
  }
  const likely = Chance.likely(g);
  const chances = (what: string) => {
    if (!Chance.able(what, g)) return;
    const odds = Chance.odds(what, g);
    spread(what, { none: 1 - likely[what], ...(likely[what] > 0 && Object.fromEntries(KINDS[what].map((kind) => [kind, odds(kind)]))) });
  };
  LeafPlan.prepare(g);
  const off = PlantGen.ignoredParams(g.P);
  const number = PlantGen.h32(`${seed}:look`) % 1e6;
  const leaf = LeafShape.roll(number, { ...LeafLean.of(g), size: g.P.leaf === 'none' ? 'small' : g.P.leaf });
  const stems = () => StemRender.roll(LeafShape.keyed(number + 7), g.P.kind, leaf.c, leaf.s.ground);

  if (part === 'Stems') {
    for (const what of PARAMS) if (!off.has(what)) is(what, g.P[what]);
    chances('coat');
    chances('shut');
    const all = stems();
    const main = all[all.main as 'woody'];
    is('surface', main.skin);
    is('sedge', main.edge);
    is('sform', main.form);
    is('beat', Rhythm.roll({ gen: g, seed }).twist);
    return;
  }
  const own = 1 - likely.floats; // floats are smooth, see-through and always upright
  if (part === 'Leaves') {
    for (const what of LEAF_PARAMS) if (!off.has(what)) is(what, g.P[what]);
    chances('turned');
    // Some leaves become a size larger once the plant is finished
    const [up, often] = LeafPlan.UP_ONE[g.P.leaf] ?? ['', 0];
    const rises = up && PlantGen.liked('leaf', up) > 0 ? often : 0;
    spread('leaf', { [g.P.leaf]: 1 - rises, ...(rises && { [up]: rises }) });
    if (g.P.leaf === 'none') return;
    spread('str', { [leaf.str]: own, float: likely.floats });
    is('stalk', LeafShape.stalkOf(leaf), own);
    is('lflesh', leaf.flesh ? 'fleshy' : 'flat', own);
    is('leafpattern', leaf.d.pat, own);
    const { b } = leaf;
    if (leaf.flesh) is('fat', b.fat, own);
    else {
      is('outline', b.out ?? b.style, own);
      is('bend', leaf.s.form, own);
      if (b.out && b.out !== 'needle') is('tip', b.tip, own);
      if (b.out !== 'needle') is('edge', b.edge, own);
      if (leaf.str === 'single' && b.out !== 'needle' && b.out !== 'ribbon') is('holes', b.holes, own);
    }
    if (leaf.flesh || b.out !== 'needle') is('veins', leaf.v.lay, own);
    if (leaf.v.lay !== 'none') is('vstyle', leaf.v.style, own);
    return;
  }
  if (part === 'Colours') {
    if (g.P.leaf !== 'none') {
      is('chue', LeafColor.rolled(LeafShape.keyed(number)));
      is('cstrength', leaf.c.strength);
      is('cpair', leaf.c.kind);
    }
    // These depend on nothing else
    const rules = Object.fromEntries(Object.entries(FlowerGen.TURNS).map(([rule, { w }]) => [rule, w]));
    spread('frule', PlantGen.say('frule', rules));
    spread('urule', PlantGen.say('urule', rules));
    const none = FlowerPlan.noneOdds(g);
    const flower = FlowerGen.roll(PlantGen.h32(`${seed}:flower:0`) % 1e6, { stemHue: 0 });
    is('fstrength', flower.c.strength, 1 - none);
    is('fharmony', harmony(g, seed), 1 - none);
    const fruit = (1 - none) * (1 - FruitPlan.noneOdds(g));
    spread('utone', PlantGen.say('utone', { bright: 4.5, rich: 3, deep: 1.7, pale: 1 }), fruit);
    return;
  }
  const p = Object.assign(build({ ...g.P }, seed), { gen: g, numb: number, lg: leaf, look: stems() }) as unknown as Parameters<typeof RootPlan.glance>[0];
  if (part === 'Roots') {
    const { w, spec, hanging } = RootPlan.glance(p);
    if ('tap' in w) spread('roots', w); // the others have roots that belong to their body
    is('rrelief', spec.relief);
    is('rmarks', spec.marks);
    is('rtrim', spec.trim);
    is('rtip', spec.tip);
    if (hanging !== null) spread('hanging', { yes: hanging, none: 1 - hanging });
    return;
  }
  p.plan = LeafPlan.plan(p, g, leaf, {});
  const flower = FlowerPlan.flower(p, 0);
  const none = FlowerPlan.noneOdds(g);
  const blooms = 1 - none;
  if (part === 'Flowers') {
    spread('flowers', { yes: blooms, none });
    spread('budget', FlowerPlan.budgets(g), blooms);
    spread('glow', Chance.glow(g), blooms);
    const [group] = FlowerPlan.roll(p, { flowers: 'yes', hold: flower.view === 'side' ? flower.hold : 'front' }).groups;
    is('fspot', group?.sp, blooms);
    is('fgroup', group?.group, blooms);
    is('flook', flower.look, blooms);
    is('fpetal', flower.petal ?? flower.side?.petal, blooms);
    is('fstar', flower.star, blooms);
    if (flower.pattern !== 'plain') is('fpattern', flower.pattern, blooms);
    return;
  }
  const bare = FruitPlan.noneOdds(g);
  const bears = blooms * (1 - bare);
  spread('fruits', { yes: 1 - bare, none: bare }, blooms);
  const budgets = FlowerPlan.budgets(g);
  const every = Object.values(budgets).reduce((a, b) => a + b, 0);
  for (const budget in budgets) spread('usize', FruitPlan.sizes(g, budget), (bears * budgets[budget]) / every);
  const fruit = FruitPlan.fruit(p, 0, flower);
  is('ulook', fruit.form, bears);
  if (fruit.star !== 'form') is('ustar', fruit.star, bears);
  is('uskin', fruit.skin, bears);
  if (fruit.openKind !== 'none') is('uopen', fruit.openKind, bears);
  is('ucap', fruit.cap, bears);
  is('uend', fruit.end, bears);
}
const harmony = (g: Genes, seed: string) => FlowerPlan.flower({ seed, gen: g, segs: [], look: { main: 'any', any: { c: { L: [0, 0, 0] } } } }, 0).c.harmony;

const rest = () => new Promise((done) => setTimeout(done, 0));
/** Nothing if something newer was asked for meanwhile */
async function measure({ part, taste }: Ask, current: () => boolean): Promise<Counts | undefined> {
  const { sums, all }: Counts = { sums: {}, all: {} };
  const count = (what: string, value: string, much = 1) => ((sums[what] ??= {})[value] = (sums[what][value] ?? 0) + much);
  const able = (what: string, much = 1) => (all[what] = (all[what] ?? 0) + much);
  for (let i = slice.mine, n = 0; i < PLANTS[part]; i += slice.of, n++) {
    if (n % 25 === 0) {
      await rest();
      if (!current()) return;
      PlantGen.tune(taste);
    }
    const seed = `share${i}`;
    look(part, seed, PlantGen.generate(seed, { habitat: climates[i % climates.length] }), count, able);
  }
  return { sums, all };
}

// How it was at first is always finished; of the others only the latest counts
let asks: Ask[] = [];
let busy = false;
async function work() {
  if (busy || !climates.length) return;
  busy = true;
  while (asks.length) {
    const ask = asks[0];
    const counts = await measure(ask, () => asks.includes(ask));
    if (counts) scope.postMessage({ ask, counts });
    asks = asks.filter((a) => a !== ask);
  }
  busy = false;
}
scope.onmessage = ({ data }) => {
  if ('part' in data) {
    asks = data.first ? [data, ...asks] : [...asks.filter((a) => a.first), data];
  } else {
    slice = data;
    PlanetRules.use(() => data.labels);
    for (let star = 1; star <= STARS; star++) climates.push(...planetsOf(data.source, star).map(({ climate }) => climate));
  }
  void work();
};
