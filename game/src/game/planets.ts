// Stars and planets, and which species lives where. Planets are made by rule (making.ts), plants by the recipes in content/recipes.json. Their names come from content/names.json (naming.ts), and how many a star has from content/stars.json.
//   starOf(3), speciesOf('3-0-14'): star, planet, number
// A star is made once, when the ship gets there, and saved with everything its plants follow from: climate, labels and a copy of the recipes.
// So recipes can change at any time, and only the plants of later stars change with them. When a server stands behind World, this belongs there: it is the same for all players.
import content, { names, stars as rules } from 'virtual:content';
import { Kinds, World, type Made, type OldKind, type Rule } from 'virtual:engine';
import { PlanetRules } from 'virtual:heavens';
import type { PlanetLook, StarHue } from '../engine/heavens.ts';
import { game } from './game.svelte.ts';
import { countOf, hueOf, labelsOn, ordinaryOf, recipeOf, roll, sharedOf, shuffled, together, type Climate, type Shared } from './making.ts';
import { nextSet, type NameSet } from './naming.ts';

export interface Planet {
  name: string;
  /** What its picture follows from */
  kind: PlanetLook;
  /** How hard its plants are to grow, 1 to 5 */
  hard: number;
  /** Coldest and warmest, °C */
  range: [number, number];
  /** How bright it is there, on the scale of the light setting */
  light: number;
  labels: string[];
  /** Distance from its star, in AU */
  distance: number;
  /** What its plant with this number (from 0) follows from. The same object every time */
  plant(number: number): Made;
}
export interface Star {
  name: string;
  /** In Suns */
  brightness: number;
  kind: string;
  hue: StarHue;
  /** From the star before, in light years */
  away: number;
  planets: Planet[];
}

/** A planet as it is saved */
interface SavedPlanet {
  seed: number;
  labels: string[];
  climate: Climate;
  light: number;
  /** Its main colour, which recipes can use. Missing in planets made before 2026-12-30: their recipes don't ask for it */
  hue?: number;
  /** How many of its plants follow a recipe, 0 to 1 */
  share: number;
  recipes: { id: string; name: string; rules: Record<string, Rule> }[];
  /** What all its plants have in common, if anything */
  shared?: Shared | null;
}
export interface SavedStars {
  /** Only for testing: this game has stars of its own, made from this number. Missing: the same stars as every other game */
  seed?: number;
  /** Stars up to this number are from before planets were made by rule */
  old: number;
  made: Record<number, SavedPlanet[]>;
  /** What the stars and their planets are called, so changes to the list never rename a place. Missing in games saved before 2026-12-30 */
  names?: Record<number, NameSet>;
}

const OLD: Pick<Planet, 'range' | 'labels'>[] = [
  { range: [24, 40], labels: ['Constant rain'] },
  { range: [0, 30], labels: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { range: [4, 26], labels: ['Low gravity', 'Extreme winds'] },
  { range: [-6, 12], labels: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] },
];
const STARS: Pick<Star, 'brightness' | 'kind' | 'hue'>[] = [
  { brightness: 0.6, kind: 'Orange dwarf', hue: 'orange' },
  { brightness: 1.1, kind: 'Yellow star', hue: 'yellow' },
  { brightness: 0.3, kind: 'Red dwarf', hue: 'red' },
  { brightness: 2.4, kind: 'White star', hue: 'white' },
];
const SUN = 50; // our Sun, seen from Earth, on the light setting
// The levels of a climate in numbers. What a plant wants lies in the middle part of the range, and near the light
const RANGE: Record<string, [number, number]> = { frigid: [-8, 10], cold: [-1, 16], cool: [4, 23], mild: [9, 29], warm: [15, 33], hot: [21, 37], scorching: [26, 43] };
const LIGHT: Record<string, number> = { 'deep shade': 13, partial: 36, bright: 62, blazing: 84 };

// ---- making and keeping
let saved: SavedStars = { old: 0, made: {} };
const stars = new Map<number, Star>();
let unsaved = false;
/** Before the world is opened. Without anything saved: a new game */
export function openStars(from: SavedStars = { old: 0, made: {} }) {
  saved = from;
  unsaved = true;
  stars.clear();
}
export const savedStars = () => saved;
const seedOf = () => saved.seed ?? rules.seed;
/** Makes all stars up to this one that aren't there yet. True if any has to be saved */
export function arrive(star: number): boolean {
  for (let n = saved.old + 1; n <= star; n++) planetsAt(n);
  namesOf(star);
  const any = unsaved;
  unsaved = false;
  return any;
}
/** In the order of the list, so the stars before it get theirs first */
function namesOf(n: number): NameSet {
  const all = (saved.names ??= {});
  for (let k = 1; k <= n; k++)
    if (!all[k]) {
      unsaved = true;
      all[k] = nextSet(names, Object.values(all), `${seedOf()}:${k}`);
    }
  return all[n];
}
function planetsAt(n: number): SavedPlanet[] {
  return (saved.made[n] ??= (() => {
    unsaved = true;
    const pool = labelsOn();
    const count = countOf(rules, hash(`${seedOf()}:${n}:count`));
    const seeds = Array.from({ length: count }, (_, p) => Math.floor(1e9 * hash(`${seedOf()}:${n}:${p}`))); // far apart: seeds that are close give planets that are alike
    // Each planet starts with another label, so they all differ
    const firsts = shuffled(pool, (l) => hash(`${seeds[0]}:${l}`));
    return seeds
      .map((seed, p): SavedPlanet => {
        const place = roll(seed, pool, firsts[p % firsts.length]);
        const light = Math.round(LIGHT[place.climate.light] + 14 * (hash(`${seed}:light`) - 0.5));
        const recipes = ordinaryOf(content, place).map(({ id, name, rules }) => ({ id, name, rules: structuredClone(rules) }));
        return { seed, ...place, light, hue: Math.round(hueOf(seed, place)), share: content.share, recipes, shared: sharedOf(content, place, `shared-${seed}`) };
      })
      .sort((a, b) => b.light - a.light); // the brightest planet is the nearest
  })());
}
/** Always the same number from 0 to 1 for the same words */
function hash(words: string) {
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}

// ---- as the pages see them
type Rest = Omit<Planet, 'name' | 'distance'>;
function byRule({ seed, labels, climate, light, hue, share, recipes, shared = null }: SavedPlanet): Rest {
  const plants = new Map<number, Made>();
  // The further from the middle, the harder. How picky its plants are follows from it (levelTolerance in plant-gen.js)
  const far = Object.entries(climate).reduce((sum, [what, level]) => {
    const { values } = PlanetRules.CLIMATE[what];
    return sum + Math.abs((2 * values.indexOf(level)) / (values.length - 1) - 1);
  }, 0);
  const hard = Math.max(1, Math.min(5, Math.round(far * 1.35)));
  return {
    kind: { seed, climate, labels },
    hard,
    range: RANGE[climate.temp],
    light,
    labels: labels.flatMap((l) => PlanetRules.LABELS[l]?.name ?? []),
    plant(number) {
      let made = plants.get(number);
      if (!made) plants.set(number, (made = { seed: `${seed}-${number}`, climate, rules: together(shared, recipeOf(recipes, share, `plants-${seed}`, number)?.rules ?? null), hard, ...(hue !== undefined && { hue }) }));
      return made;
    },
  };
}
const oldOnes = (n: number): Rest[] =>
  [0, 1, 2]
    .map((p) => ((p + n + 5) % 4) as OldKind)
    .sort((a, b) => Kinds.LIGHT[b] - Kinds.LIGHT[a])
    .map((kind) => ({ kind, light: Kinds.LIGHT[kind], hard: Kinds.HARD[kind], ...OLD[kind], plant: () => kind }));

export function starOf(n: number): Star {
  void game.world.seed; // a new game can have other stars: the pages look again
  let star = stars.get(n);
  if (!star) {
    const { brightness } = STARS[n % 4];
    const { star: name, planets: called } = namesOf(n);
    const planets = n <= saved.old ? oldOnes(n) : planetsAt(n).map(byRule);
    star = { ...STARS[n % 4], name, away: 3 + ((n * 1.7) % 6), planets: planets.map((planet, p) => ({ name: called[p], distance: Math.sqrt((SUN * brightness) / planet.light), ...planet })) };
    stars.set(n, star);
  }
  return star;
}

const degrees = (v: number) => String(v).replace('-', '−');
export const rangeOf = ({ range: [a, b] }: Planet) => `${degrees(a)}–${degrees(b)}°C`;
export const distanceOf = ({ distance }: Planet) => `${distance.toFixed(2)}AU`;

export function speciesOf(key: string) {
  const [n, p, i] = key.split('-').map(Number);
  const star = starOf(n);
  const planet = star.planets[p];
  /** days: how many it grows when it is looked after well */
  /** code: stays the same whatever the plant is called */
  /** made: what it looks like follows from this */
  return { n, p, star, planet, made: planet.plant(i), code: `${p + 1}-${String(i + 1).padStart(2, '0')}`, days: World.days(key) };
}
