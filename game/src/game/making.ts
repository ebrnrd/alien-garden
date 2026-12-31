// Planets made by rule, and which plants grow there. The game and the dashboard (tools/dashboard) share these rules.
//   roll(seed, pool): a climate and labels;  fits(recipe, place);  recipeOf(planet, i): what the plant with this number follows
//   sharedOf(content, place, seed): what all plants of a planet have in common;  together(shared, own): the rules a plant follows in the end
import { PlantGen, Recipes, type Rule } from 'virtual:engine';
import { PlanetRules } from 'virtual:heavens';
import type { StarHue } from '../engine/heavens.ts';
import { PLANETS } from './naming.ts';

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
  rules: Rules;
  /** A shared recipe: it is for all plants of a planet at once. How likely a planet picks it, 0 to 1. Missing: an ordinary recipe */
  shared?: number;
}
export type Rules = Record<string, Rule>;
/** The shared recipe a planet picked, with the values it drew */
export type Shared = Pick<Recipe, 'id' | 'name' | 'rules'>;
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
const { CLIMATE, limits, clash } = PlanetRules;

/** In which order numbers put a list, without changing the order of the others when one is added */
export const shuffled = <T>(list: T[], key: (item: T) => number) => list.map((item) => ({ item, at: key(item) })).sort((a, b) => a.at - b.at).map(({ item }) => item);

/** The labels planets can get: all that aren't switched off. They don't need recipes: some are only background */
export const labelsOn = () => Object.entries(PlanetRules.LABELS).filter(([, { on = true }]) => on).map(([l]) => l);

/** pool: the labels it can get. sure: those it gets for certain, which have to go together */
export function roll(seed: number, pool: string[], sure: string[] = []): Place {
  const R = PlantGen.rndOf(`planet-${seed}`);
  const labels = [...sure];
  const most = 1 + Math.floor(R('labels') * 3);
  for (const label of shuffled(pool, (l) => R(`label:${l}`))) if (labels.length < most && !labels.includes(label) && !clash(labels, label)) labels.push(label);
  return { labels, climate: climateFor(seed, labels) };
}
/** A climate that these labels allow */
export function climateFor(seed: number, labels: string[]): Climate {
  const R = PlantGen.rndOf(`planet-${seed}`);
  // The climate hangs together as it does for plants: hot places are drier. But extremes are likelier here, for planets that differ
  const all: Climate = {};
  for (const what of PlantGen.ORDER) {
    const may = what in CLIMATE ? limits(labels, what) : PlantGen.LV[what];
    const odds = PlantGen.habitatProbs(what, all).map((p, i) => (may.includes(PlantGen.LV[what][i]) ? Math.sqrt(p) : 0));
    let r = R(`climate:${what}`) * odds.reduce((a, b) => a + b, 0);
    all[what] = may.find((level) => (r -= odds[PlantGen.LV[what].indexOf(level)]) < 0) ?? may.at(-1)!;
  }
  return Object.fromEntries(Object.keys(CLIMATE).map((what) => [what, all[what]]));
}

/** The planet's main colour, as in its picture. In degrees */
export const hueOf = (seed: number, { labels, climate }: Place) => PlanetRules.mainHue(PlanetRules.propose({ climate, labels, colour: 'hint' }, seed, 1)[0].spec);

export const fits = (recipe: Recipe, { labels, climate }: Place) =>
  recipe.on &&
  recipe.labels.some((l) => labels.includes(l)) &&
  recipe.with.every((l) => labels.includes(l)) &&
  !recipe.without.some((l) => labels.includes(l)) &&
  Object.entries(recipe.when).every(([what, levels]) => levels.includes(climate[what]));

/** The ordinary recipes of a planet, which its plants share out among themselves */
export const ordinaryOf = ({ recipes }: Content, place: Place) => recipes.filter((r) => r.shared === undefined && fits(r, place));
/** The shared recipes a planet can pick from, each with its chance. What is left over is the chance of none; if they ask for more than there is, all get less */
export function sharedFor({ recipes }: Content, place: Place) {
  const able = recipes.filter((r) => r.shared && fits(r, place));
  const all = Math.max(1, able.reduce((sum, r) => sum + r.shared!, 0));
  return able.map((recipe) => ({ recipe, chance: recipe.shared! / all }));
}
/** A shared recipe as one planet has it: where a rule allows several values, the planet draws one for all its plants */
export function drawn({ id, name, rules }: Shared, seed: string): Shared {
  const R = PlantGen.rndOf(seed);
  const one = ([key, { mode, values }]: [string, Rule]): [string, Rule] => [key, { mode, values: mode === 'never' || mode === 'less' ? [...values] : [values[Math.floor(R(`value:${key}`) * values.length)]] }];
  return { id, name, rules: Object.fromEntries(Object.entries(Recipes.settle(rules, seed)).filter(([, r]) => r.values.length).map(one)) };
}
/** What all plants of a planet have in common: at most one shared recipe, or null */
export function sharedOf(content: Content, place: Place, seed: string): Shared | null {
  let r = PlantGen.rndOf(seed)('which');
  const picked = sharedFor(content, place).find(({ chance }) => (r -= chance) < 0);
  return picked ? drawn(picked.recipe, seed) : null;
}
/** The rules of one plant. Its own recipe wins where it settles the same thing; a mere nudge doesn't, nor a "never" that leaves room for the shared value */
export function together(shared: Shared | null, own: Rules | null): Rules | null {
  if (!shared) return own;
  const rules: Rules = { ...own };
  for (const [key, rule] of Object.entries(shared.rules)) {
    const mine = Recipes.all(own?.[key]);
    const nudges = mine.filter(({ mode }) => mode === 'more' || mode === 'less');
    const never = mine.filter(({ mode }) => mode === 'never').flatMap(({ values }) => values);
    if (nudges.length === mine.length) rules[key] = rule;
    else if (mine.some(({ mode }) => mode === 'always' || mode === 'mostly')) continue;
    else if (rule.mode === 'never') rules[key] = { mode: 'never', values: [...new Set([...never, ...rule.values])], ...(nudges.length && { also: nudges }) };
    else if (!rule.values.some((v) => never.includes(v))) rules[key] = rule;
  }
  return rules;
}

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

// ---- stars
/** content/stars.json */
export interface StarRules {
  /** All stars follow from it, so they are the same in every game. Another number gives a whole new list of stars */
  seed: number;
  /** How often a star has this many planets, compared with the other numbers */
  planets: Record<string, number>;
  kinds: StarKind[];
}
export interface StarKind {
  id: string;
  /** Players see it */
  name: string;
  /** #rrggbb */
  hue: StarHue;
  /** From and to, in Suns. How far away its planets are follows from it, not how bright it is on them */
  brightness: [number, number];
  /** How often, compared with the other kinds */
  often: number;
  /** What it can look like (Star in virtual:heavens). Missing: anything */
  surfaces?: string[];
  borders?: string[];
  reaches?: string[];
}
export const FEWEST = 2;
/** The chance of each number of planets, 0 to 1. With all at nothing every star has three */
export function chancesOf({ planets }: Pick<StarRules, 'planets'>): { count: number; chance: number }[] {
  const all = Array.from({ length: PLANETS - FEWEST + 1 }, (_, i) => ({ count: FEWEST + i, weight: Math.max(0, planets[FEWEST + i] ?? 0) }));
  const sum = all.reduce((a, { weight }) => a + weight, 0);
  return all.map(({ count, weight }) => ({ count, chance: sum ? weight / sum : +(count === 3) }));
}
/** luck: from 0 to 1 */
export function countOf(rules: Pick<StarRules, 'planets'>, luck: number): number {
  const all = chancesOf(rules).filter(({ chance }) => chance > 0);
  return (all.find(({ chance }) => (luck -= chance) < 0) ?? all.at(-1)!).count;
}
/** The chance of each kind of star, 0 to 1. With all at nothing they are equally likely */
export function kindsOf({ kinds }: Pick<StarRules, 'kinds'>): { kind: StarKind; chance: number }[] {
  const sum = kinds.reduce((a, { often }) => a + often, 0);
  return kinds.map((kind) => ({ kind, chance: sum ? kind.often / sum : 1 / kinds.length }));
}
