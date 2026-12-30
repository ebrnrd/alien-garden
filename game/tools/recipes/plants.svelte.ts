// Plants are grown and drawn one at a time, so the page stays usable meanwhile.
import { CH, FlowerPlan, Kinds, PlantView, Recipes, type GrownShape, type Rule, type View } from 'virtual:engine';
import type { Climate } from './planets.ts';

export interface PlantJob {
  climate: Climate;
  /** The planet's main colour, in degrees */
  hue: number;
  /** null: only the climate decides */
  rules: Record<string, Rule> | null;
  seed: string;
}
const KEPT = 80;
const grown = new Map<string, GrownShape>();
const waiting = new Map<object, () => void>();
let running = false;
export const queue = $state({ left: 0 });
/** What the pictures show: grown plants in flower, or later with ripe fruit */
export const stage = $state<{ now: 'flower' | 'fruit' }>({ now: 'flower' });

export function grow({ climate, hue, rules, seed }: PlantJob): GrownShape {
  const key = JSON.stringify([climate, hue, rules, seed]);
  let shape = grown.get(key);
  if (!shape) {
    const planet = { weigh: true as const, climate, hue };
    const recipe = rules && { rules };
    const first = Recipes.grow(planet, recipe, seed);
    shape = Kinds.freed(first, () => Recipes.once(planet, recipe, first.seed));
  }
  grown.delete(key);
  grown.set(key, shape);
  if (grown.size > KEPT) grown.delete(grown.keys().next().value!);
  return shape;
}
export function draw(canvas: HTMLCanvasElement, shape: GrownShape, px: number, at = stage.now): View {
  const view = PlantView.create(canvas as unknown as OffscreenCanvas, shape, shape.plan, { px, rows: CH });
  view.fruit = at === 'fruit' ? 1 : 0;
  FlowerPlan.attach(view, shape.fplan, shape.flower, { fruit: shape.uplan });
  PlantView.paint(view);
  return view;
}

function next() {
  const [who, work] = waiting.entries().next().value ?? [];
  if (!who || !work) {
    running = false;
    return;
  }
  waiting.delete(who);
  try {
    work();
  } catch (problem) {
    console.error(problem);
  }
  queue.left = waiting.size;
  setTimeout(next, 4);
}
/** A newer wish of the same one replaces the older. Gives back how to call it off */
export function later(who: object, work: () => void) {
  waiting.set(who, work);
  queue.left = waiting.size;
  if (!running) {
    running = true;
    setTimeout(next, 4);
  }
  return () => {
    if (waiting.get(who) === work) waiting.delete(who);
    queue.left = waiting.size;
  };
}
