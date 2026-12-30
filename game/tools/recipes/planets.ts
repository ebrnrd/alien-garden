// Which climates a recipe can meet, and what keeps it from growing anywhere. The rules for planets are the game's own (src/game/making.ts).
import { PlanetRules } from 'virtual:heavens';
import { fits, labelsWithRecipes, recipeOf, roll, type Climate, type Content, type Place, type Recipe } from '../../src/game/making.ts';

export { fits, labelsWithRecipes, roll, type Climate, type Place };
const { LABELS, limits, clash } = PlanetRules;

export const nameOf = (label: string) => LABELS[label]?.name ?? label;
/** For each plant its recipe, or null where only the climate decides */
export function shareOut({ share, recipes }: Content, place: Place, seed: string, count: number): (Recipe | null)[] {
  const fitting = recipes.filter((r) => fits(r, place));
  return Array.from({ length: count }, (_, i) => recipeOf(fitting, share, seed, i));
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
