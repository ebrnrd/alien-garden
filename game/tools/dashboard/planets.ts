// Which climates a recipe can meet, and what keeps it from growing anywhere. The rules for planets are the game's own (src/game/making.ts).
import { Recipes } from 'virtual:engine';
import { PlanetRules, type Label } from 'virtual:heavens';
import { chancesOf, drawn, fits, kindsOf, hueOf, labelsOn, ordinaryOf, recipeOf, roll, sharedFor, sharedOf, together, type Climate, type Content, type Place, type Recipe } from '../../src/game/making.ts';

export { chancesOf, drawn, fits, kindsOf, hueOf, labelsOn, ordinaryOf, roll, sharedFor, sharedOf, together, type Climate, type Place };
const { limits, clash } = PlanetRules;

export const nameOf = (label: string) => PlanetRules.LABELS[label]?.name || 'Without a name';
/** For each plant its recipe, or null where only the climate decides */
export function shareOut(content: Content, place: Place, seed: string, count: number): (Recipe | null)[] {
  const fitting = ordinaryOf(content, place);
  return Array.from({ length: count }, (_, i) => recipeOf(fitting, content.share, seed, i));
}
/** On how many of the planets where it fits a shared recipe ends up, 0 to 1: others can compete for them. Null if none of those tried has room for it */
export function reach(content: Content, recipe: Recipe): number | null {
  const pool = labelsOn();
  const chances = recipe.labels.filter((l) => pool.includes(l)).flatMap((l) => Array.from({ length: 150 }, (_, n) => sharedFor(content, roll(n + 1, pool, [l])).find((x) => x.recipe.id === recipe.id)?.chance ?? []).flat());
  return chances.length ? chances.reduce((a, b) => a + b) / chances.length : null;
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
/** Labels that were chosen never to be on one planet with this one. It is written at only one of the two, but counts for both */
export const never = (label: string, labels: Record<string, Label> = PlanetRules.LABELS) => Object.keys(labels).filter((l) => l !== label && (labels[label].not?.includes(l) || labels[l].not?.includes(label)));
/** Other labels that can't be with this one, because no climate suits both */
export const unsuited = (label: string) => {
  const chosen = never(label);
  return Object.keys(PlanetRules.LABELS).filter((l) => l !== label && !chosen.includes(l) && clash([l], label));
};
/** Changes the labels so that this one is never together with exactly these */
export function exclude(labels: Record<string, Label>, label: string, now: string[]) {
  const before = never(label, labels);
  const without = (l: Label, gone: (other: string) => boolean) => {
    l.not = l.not?.filter((other) => !gone(other));
    if (!l.not?.length) delete l.not;
  };
  for (const l of before) if (!now.includes(l)) without(labels[l], (other) => other === label);
  without(labels[label], (other) => !now.includes(other));
  const more = now.filter((l) => !before.includes(l));
  if (more.length) labels[label].not = [...(labels[label].not ?? []), ...more];
}
/** Two labels that can't be on one planet */
export function conflict(labels: string[]): [string, string] | null {
  for (let i = 1; i < labels.length; i++) {
    const other = clash(labels.slice(0, i), labels[i]);
    if (other) return [other, labels[i]];
  }
  return null;
}
/** Can grow on planets that have this label and no other */
export const aloneOn = (recipe: Recipe, label: string) => recipe.labels.includes(label) && recipe.with.every((l) => l === label) && !recipe.without.includes(label) && Object.keys(recipe.when).every((what) => levelsOf(recipe, [label], what).length);
/** How many of the first planets have no recipe that fits */
export function bare(content: Content, planets: number) {
  const pool = labelsOn();
  let count = 0;
  for (let n = 1; n <= planets; n++) {
    const place = roll(n, pool);
    if (!ordinaryOf(content, place).length) count++;
  }
  return count;
}
/** It fixes nothing, so its plants are like those without a recipe */
export const empty = (recipe: Recipe) => !Object.values(recipe.rules).some((rule) => Recipes.all(rule).length);
/** Why no planet can have this recipe, or nothing */
export function problem(recipe: Recipe): string {
  if (!recipe.labels.length) return 'No planet uses it yet: give it a label.';
  if (recipe.labels.every((l) => PlanetRules.LABELS[l]?.on === false)) return `"${nameOf(recipe.labels[0])}" is switched off, so no new planet gets it.`;
  const both = recipe.with.find((l) => recipe.without.includes(l));
  if (both) return `It needs "${nameOf(both)}" and can't stand it at the same time.`;
  if (recipe.labels.every((l) => recipe.without.includes(l))) return "It can't stand any of its own labels.";
  const clashes = recipe.labels.map((l) => conflict([...new Set([l, ...recipe.with])]));
  if (clashes.every(Boolean)) return `No planet can be both "${nameOf(clashes[0]![0])}" and "${nameOf(clashes[0]![1])}".`;
  if (!edges(recipe).length) return "No planet with its labels has the climate it needs.";
  const missing = recipe.with.find((l) => PlanetRules.LABELS[l]?.on === false);
  if (missing) return `"${nameOf(missing)}" is switched off, so no new planet gets it.`;
  return '';
}
