// Stars and planets, and which species lives where. Planets are made by rule (making.ts and stars.ts), plants by the recipes in content/recipes.json. Their names come from content/names.json (naming.ts), and how many a star has from content/stars.json. What the author chose for single stars is in content/coming.json.
//   starOf(3), speciesOf('3-0-14'): star, planet, number
// A star is made once, when the ship gets there, and saved with everything its plants follow from: climate, labels and a copy of the recipes.
// So recipes can change at any time, and only the plants of later stars change with them. When a server stands behind World, this belongs there: it is the same for all players.
import content, { coming, names, numbers, stars as rules } from 'virtual:content';
import { Kinds, World, type Made, type OldKind } from 'virtual:engine';
import { PlanetRules } from 'virtual:heavens';
import type { PlanetLook, StarLook } from '../engine/heavens.ts';
import { game } from './game.svelte.ts';
import { degrees } from './settings.ts';
import { codeOf, hardOf, madeOf, nameStars, planetsOf, sunOf, type SavedPlanet, type Source, type StarNames, type Sun } from './stars.ts';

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
  look: StarLook;
  /** From the star before, in light years */
  away: number;
  planets: Planet[];
}

export interface SavedStars {
  /** Only for testing: this game has stars of its own, made from this number. Missing: the same stars as every other game */
  seed?: number;
  /** Stars up to this number are from before planets were made by rule */
  old: number;
  made: Record<number, SavedPlanet[]>;
  /** What the stars and their planets are called, so changes to the list never rename a place. Missing in games saved before 2026-12-30 */
  names?: Record<number, StarNames>;
  suns?: Record<number, Sun>;
}

const OLD: Pick<Planet, 'range' | 'labels'>[] = [
  { range: [24, 40], labels: ['Constant rain'] },
  { range: [0, 30], labels: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { range: [4, 26], labels: ['Low gravity', 'Extreme winds'] },
  { range: [-6, 12], labels: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] },
];
const SUN = 50; // our Sun, seen from Earth, on the light setting
// The levels of a climate in numbers. What a plant wants lies in the middle part of the range, and near the light
const RANGE: Record<string, [number, number]> = { frigid: [-8, 10], cold: [-1, 16], cool: [4, 23], mild: [9, 29], warm: [15, 33], hot: [21, 37], scorching: [26, 43] };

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
/** Stars of its own have nothing to do with what was chosen for the shared ones */
const source = (): Source => (saved.seed === undefined ? { content, names, rules, coming } : { content, names, rules: { ...rules, seed: saved.seed }, coming: {} });
/** Makes all stars up to this one that aren't there yet. True if any has to be saved */
export function arrive(star: number): boolean {
  for (let n = saved.old + 1; n <= star; n++) planetsAt(n);
  namesOf(star);
  for (let n = 1; n <= star; n++) sunAt(n);
  const any = unsaved;
  unsaved = false;
  return any;
}
function namesOf(n: number): StarNames {
  const all = (saved.names ??= {});
  if (!all[n]) {
    unsaved = true;
    nameStars(source(), n, all);
  }
  return all[n];
}
function sunAt(n: number): Sun {
  return ((saved.suns ??= {})[n] ??= ((unsaved = true), sunOf(source(), n)));
}
function planetsAt(n: number): SavedPlanet[] {
  return (saved.made[n] ??= ((unsaved = true), planetsOf(source(), n)));
}

// ---- as the pages see them
type Rest = Omit<Planet, 'name' | 'distance'>;
function byRule(planet: SavedPlanet): Rest {
  const plants = new Map<number, Made>();
  const { seed, climate, labels, light } = planet;
  return {
    kind: { seed, climate, labels },
    hard: hardOf(climate, numbers.difficulty.far),
    range: RANGE[climate.temp],
    light,
    labels: labels.flatMap((l) => PlanetRules.LABELS[l]?.name ?? []),
    plant(number) {
      let made = plants.get(number);
      if (!made) plants.set(number, (made = madeOf(planet, number, numbers.difficulty.far)));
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
    const sun = sunAt(n);
    const { star: name, planets: called } = namesOf(n);
    const planets = n <= saved.old ? oldOnes(n) : planetsAt(n).map(byRule);
    star = { ...sun, name, away: 3 + ((n * 1.7) % 6), planets: planets.map((planet, p) => ({ name: called[p], distance: Math.sqrt((SUN * sun.brightness) / planet.light), ...planet })) };
    stars.set(n, star);
  }
  return star;
}

// The facts of a planet, written the same way on every page. The space before a unit never breaks
export const rangeOf = ({ range: [a, b] }: Planet) => `${degrees(a)}–${degrees(b)}\u00a0°C`;
export const distanceOf = ({ distance }: Planet) => `${distance.toFixed(2)}\u00a0AU`;
export const brightnessOf = ({ brightness }: { brightness: number }) => `${brightness.toFixed(2)}\u00a0L`;

export function speciesOf(key: string) {
  const [n, p, i] = key.split('-').map(Number);
  const star = starOf(n);
  const planet = star.planets[p];
  /** days: how many it grows when it is looked after well */
  /** code: stays the same whatever the plant is called */
  /** made: what it looks like follows from this */
  return { n, p, star, planet, made: planet.plant(i), code: codeOf(n, p, i), days: World.days(key) };
}
