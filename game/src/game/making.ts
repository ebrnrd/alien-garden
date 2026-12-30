// Planets made by rule, and which plants grow there. The game and the recipe tool (tools/recipes) share these rules.
//   roll(seed, pool): a climate and labels;  fits(recipe, place);  recipeOf(planet, i): what the plant with this number follows
import { PlantGen, type Rule } from 'virtual:engine';
import { PlanetRules } from 'virtual:heavens';

export interface Recipe {
  id: string;
  name: string;
  /** How these plants live */
  idea: string;
  /** Switched off: no planet uses it */
  on: boolean;
  /** Planets with any of these labels can have it. None: no planet uses it yet */
  labels: string[];
  /** Only together with all of these labels, and never with one of those */
  with: string[];
  without: string[];
  /** Only in these climates. What isn't named doesn't matter */
  when: Record<string, string[]>;
  rules: Record<string, Rule>;
}
export interface Content {
  /** How many of a planet's plants follow a recipe, 0 to 1 */
  share: number;
  recipes: Recipe[];
}
export type Climate = Record<string, string>;
export interface Place {
  labels: string[];
  climate: Climate;
}
const { CLIMATE, LABELS, limits, clash } = PlanetRules;

/** In which order numbers put a list, without changing the order of the others when one is added */
export const shuffled = <T>(list: T[], key: (item: T) => number) => list.map((item) => ({ item, at: key(item) })).sort((a, b) => a.at - b.at).map(({ item }) => item);

/** Labels that bring plants with them. Planets only get these */
export function labelsWithRecipes({ recipes }: Content) {
  const used = new Set(recipes.filter((r) => r.on).flatMap((r) => r.labels));
  return Object.keys(LABELS).filter((l) => used.has(l));
}

/** pool: the labels it can get. first: one it gets for certain */
export function roll(seed: number, pool: string[], first = ''): Place {
  const R = PlantGen.rndOf(`planet-${seed}`);
  const labels = first ? [first] : [];
  const most = 1 + Math.floor(R('labels') * 3);
  for (const label of shuffled(pool, (l) => R(`label:${l}`))) if (labels.length < most && !labels.includes(label) && !clash(labels, label)) labels.push(label);
  // The climate hangs together as it does for plants: hot places are drier. But extremes are likelier here, for planets that differ
  const all: Climate = {};
  for (const what of PlantGen.ORDER) {
    const may = what in CLIMATE ? limits(labels, what) : PlantGen.LV[what];
    const odds = PlantGen.habitatProbs(what, all).map((p, i) => (may.includes(PlantGen.LV[what][i]) ? Math.sqrt(p) : 0));
    let r = R(`climate:${what}`) * odds.reduce((a, b) => a + b, 0);
    all[what] = may.find((level) => (r -= odds[PlantGen.LV[what].indexOf(level)]) < 0) ?? may.at(-1)!;
  }
  return { labels, climate: Object.fromEntries(Object.keys(CLIMATE).map((what) => [what, all[what]])) };
}

/** The planet's main colour, as in its picture. In degrees */
export const hueOf = (seed: number, { labels, climate }: Place) => PlanetRules.mainHue(PlanetRules.propose({ climate, labels, colour: 'hint' }, seed, 1)[0].spec);

export const fits = (recipe: Recipe, { labels, climate }: Place) =>
  recipe.on &&
  recipe.labels.some((l) => labels.includes(l)) &&
  recipe.with.every((l) => labels.includes(l)) &&
  !recipe.without.some((l) => labels.includes(l)) &&
  Object.entries(recipe.when).every(([what, levels]) => levels.includes(climate[what]));

const TOGETHER = 12; // so many plants share the recipes out among themselves, then the next ones do
/** What the plant with this number (from 0) follows, or null where only the climate decides. Every recipe that fits gets its turn */
export function recipeOf<T extends { id: string }>(fitting: T[], share: number, seed: string, number: number): T | null {
  if (!fitting.length) return null;
  const R = PlantGen.rndOf(seed);
  const block = Math.floor(number / TOGETHER);
  const following = Math.round(share * TOGETHER);
  const places = [...Array(TOGETHER).keys()];
  const turn = shuffled(places, (i) => R(block ? `place:${block}:${i}` : `place:${i}`)).indexOf(number % TOGETHER);
  if (turn >= following) return null;
  return shuffled(fitting, (r) => R(`recipe:${r.id}`))[(block * following + turn) % fitting.length];
}
