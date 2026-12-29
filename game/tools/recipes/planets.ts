// Planets made by rule, and which plants grow there. The game doesn't use this yet; when it does, this moves to where it can.
import { PlantGen } from 'virtual:engine';
import { PlanetRules } from 'virtual:heavens';
import type { Content, Recipe } from './store.svelte.ts';

export type Climate = Record<string, string>;
export interface Place {
  labels: string[];
  climate: Climate;
}
const { CLIMATE, LABELS, limits, clash } = PlanetRules;

export const nameOf = (label: string) => LABELS[label]?.name ?? label;
/** In which order numbers put a list, without changing the order of the others when one is added */
const shuffled = <T>(list: T[], key: (item: T) => number) => list.map((item) => ({ item, at: key(item) })).sort((a, b) => a.at - b.at).map(({ item }) => item);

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

export const fits = (recipe: Recipe, { labels, climate }: Place) =>
  recipe.on &&
  recipe.labels.some((l) => labels.includes(l)) &&
  recipe.with.every((l) => labels.includes(l)) &&
  !recipe.without.some((l) => labels.includes(l)) &&
  Object.entries(recipe.when).every(([what, levels]) => levels.includes(climate[what]));

/** For each plant its recipe, or null where only the climate decides. Every recipe that fits gets its turn */
export function shareOut({ share, recipes }: Content, place: Place, seed: string, count: number): (Recipe | null)[] {
  const R = PlantGen.rndOf(seed);
  const fitting = shuffled(recipes.filter((r) => fits(r, place)), (r) => R(`recipe:${r.id}`));
  const following = fitting.length ? Math.round(share * count) : 0;
  const order = shuffled([...Array(count).keys()], (i) => R(`place:${i}`));
  const out: (Recipe | null)[] = Array(count).fill(null);
  for (let n = 0; n < following; n++) out[order[n]] = fitting[n % fitting.length];
  return out;
}

const EDGES = [
  { name: 'Cold and wet', warm: false, wet: true },
  { name: 'Cold and dry', warm: false, wet: false },
  { name: 'Hot and wet', warm: true, wet: true },
  { name: 'Hot and dry', warm: true, wet: false },
];
/** The levels a recipe can meet on planets with this label */
export const levelsOf = (recipe: Recipe, labels: string[], what: string) => limits(labels, what).filter((level) => recipe.when[what]?.includes(level) ?? true);

/** The most different climates a recipe can meet. Where its labels leave no choice there are fewer than four */
export function edges(recipe: Recipe): (Place & { name: string })[] {
  const sets = (recipe.labels.length ? recipe.labels : [null]).map((l) => [...new Set([...(l ? [l] : []), ...recipe.with])]).filter((labels) => !conflict(labels));
  if (!sets.length) return [];
  const seen = new Set<string>();
  return EDGES.flatMap(({ name, warm, wet }, i) => {
    const labels = sets[i % sets.length];
    const at = (what: string, end: boolean) => {
      const levels = levelsOf(recipe, labels, what);
      return end ? levels.at(-1) : levels[0];
    };
    const climate = { temp: at('temp', warm), water: at('water', wet), hum: at('hum', wet), light: at('light', !wet) };
    const key = Object.values(climate).join();
    if (Object.values(climate).includes(undefined) || seen.has(key)) return [];
    seen.add(key);
    return [{ name, labels, climate: climate as Climate }];
  });
}
/** Two labels that can't be on one planet */
export function conflict(labels: string[]): [string, string] | null {
  for (let i = 1; i < labels.length; i++) {
    const other = clash(labels.slice(0, i), labels[i]);
    if (other) return [other, labels[i]];
  }
  return null;
}
/** Why no planet can have this recipe, or nothing */
export function problem(recipe: Recipe): string {
  if (!recipe.labels.length) return 'No planet uses it yet: give it a label.';
  const both = recipe.with.find((l) => recipe.without.includes(l));
  if (both) return `It needs "${nameOf(both)}" and can't stand it at the same time.`;
  if (recipe.labels.every((l) => recipe.without.includes(l))) return "It can't stand any of its own labels.";
  const clashes = recipe.labels.map((l) => conflict([...new Set([l, ...recipe.with])]));
  if (clashes.every(Boolean)) return `No planet can be both "${nameOf(clashes[0]![0])}" and "${nameOf(clashes[0]![1])}".`;
  if (!edges(recipe).length) return "No planet with its labels has the climate it needs.";
  return '';
}
