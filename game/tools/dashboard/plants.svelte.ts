// Plants are grown and drawn one at a time, so the page stays usable meanwhile.
import { CH, FlowerPlan, Kinds, PlantGen, PlantView, Recipes, type GrownShape, type Looks, type Rule, type Taste, type View } from 'virtual:engine';
import type { Climate } from './planets.ts';
import { store } from './store.svelte.ts';

export interface PlantJob {
  climate: Climate;
  /** The planet's main colour, in degrees */
  hue: number;
  /** null: only the climate decides */
  rules: Record<string, Rule> | null;
  seed: string;
  /** Grown with these odds instead of those of the Plants Generator page */
  taste?: Taste;
  /** A trait recipes can't ask for, and its value: other seeds are tried until the plant has it */
  wanted?: [what: string, value: string];
}
const KEPT = 80;
const grown = new Map<string, GrownShape>();
const waiting = new Map<object, () => void>();
let running = false;
export const queue = $state({ left: 0 });
/** What the pictures show: grown plants in flower, or later with ripe fruit */
export const stage = $state<{ now: 'flower' | 'fruit' }>({ now: 'flower' });

// Not every body, leaf or flower can have everything
const TRAITS: Record<string, (p: Looks) => string | undefined> = {
  veins: (p) => p.lg.v.lay,
  vstyle: (p) => (p.lg.v.lay === 'none' ? undefined : p.lg.v.style),
  sform: (p) => p.look[p.look.main as 'woody'].form,
  fgroup: (p) => p.fplan.groups?.[0]?.group,
  fpetal: (p) => p.flower.petal ?? p.flower.side?.petal,
  fpattern: (p) => p.flower.pattern,
  ustar: (p) => p.uplan?.f?.star,
  ucap: (p) => p.uplan?.f?.cap,
  uend: (p) => p.uplan?.f?.end,
};
const TRIES = 30;
export function grow({ climate, hue, rules, seed, taste = store.generator, wanted }: PlantJob): GrownShape {
  const key = JSON.stringify([climate, hue, rules, seed, taste, wanted]);
  let shape = grown.get(key);
  if (!shape) {
    PlantGen.tune(taste); // normally as it is on the Plants Generator page now
    const planet = { weigh: true as const, climate, hue };
    const recipe = rules && { rules };
    let first = Recipes.grow(planet, recipe, seed);
    const trait = wanted && TRAITS[wanted[0]];
    for (let i = 1; trait && i < TRIES && trait(first as unknown as Looks) !== wanted[1]; i++) first = Recipes.grow(planet, recipe, `${seed}+${i}`);
    shape = Kinds.freed(first, () => Recipes.once(planet, first.recipe, first.seed));
  }
  grown.delete(key);
  grown.set(key, shape);
  if (grown.size > KEPT) grown.delete(grown.keys().next().value!);
  return shape;
}
export function draw(canvas: HTMLCanvasElement, shape: GrownShape, px: number, at = stage.now): View {
  const view = PlantView.create(canvas as unknown as OffscreenCanvas, shape, shape.plan, { px, rows: CH });
  view.fruit = at === 'fruit' ? 1 : 0;
  // Light needs darkness around it: these stand before the sky of a case without light
  const glows = !!shape.glow && at === 'flower';
  view.clear = glows;
  view.dark = 1;
  canvas.style.background = glows ? '#7f7575' : '';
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
