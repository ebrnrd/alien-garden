// How the stars of the game are made: their planets and names, by rule, and what the author chose for single stars (content/coming.json).
// The game asks when the ship arrives and saves the answer. The dashboard (tools/dashboard) shows the same stars before that.
//   planetsOf(source, 5): its planets, from the nearest to its star to the furthest
//   nameStars(source, 5, done): the names of all stars up to this one
//   sunOf(source, 5): the star itself: its kind, its brightness and what it looks like
//   hardOf(climate, by), madeOf(planet, 3, by) (by: numbers.difficulty.far): how hard a planet's plants are, and what the plant with this number follows from
import type { Made, Rule } from 'virtual:engine';
import { PlanetRules, Star } from 'virtual:heavens';
import type { StarLook } from '../engine/heavens.ts';
import { climateFor, countOf, hueOf, kindsOf, labelsOn, ordinaryOf, recipeOf, roll, sharedOf, shuffled, together, type Climate, type Content, type Shared, type StarKind, type StarRules } from './making.ts';
import { nextSet, wordsOf, type Names, type NameSet } from './naming.ts';

/** A planet as it is saved, with everything its plants follow from */
export interface SavedPlanet {
  /** Which of the star's planets it is, whatever its distance. The author's choices go by it */
  slot: number;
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
/** The star itself, as it is saved */
export interface Sun {
  kind: string;
  /** In Suns */
  brightness: number;
  look: StarLook;
}
/** set: the names it had before the author changed some, so the list knows that it was given out */
export type StarNames = NameSet & { set?: NameSet };

/** The code of a plant: star, planet, plant, as in 1-B-2. planet and plant count from 0. The planets have letters, the nearest to its star first */
export const codeOf = (star: number, planet: number, plant: number) => `${star}-${String.fromCharCode(65 + planet)}-${plant + 1}`;

/** What the author chose for one planet. All that is missing is left to the rules */
export interface PlanetChoice {
  /** How often it was made again */
  again?: number;
  name?: string;
  labels?: string[];
  /** Only the levels that were chosen. One that the labels don't allow is left out */
  climate?: Climate;
}
/** kind: its id. The others: keys of Star.SURFACES, BORDERS and REACH */
export type SunChoice = Partial<Record<'kind' | 'surface' | 'border' | 'reach', string>>;
export interface StarChoice {
  again?: number;
  name?: string;
  /** How many planets */
  count?: number;
  sun?: SunChoice;
  /** By slot */
  planets?: Record<string, PlanetChoice>;
  /** Exactly like this, whatever becomes of labels, recipes, names and rules */
  kept?: { names: StarNames; planets: SavedPlanet[]; sun: Sun };
}
/** content/coming.json: by the number of the star */
export type Coming = Record<string, StarChoice>;

export interface Source {
  content: Content;
  names: Names;
  rules: StarRules;
  coming: Coming;
}

const LIGHT: Record<string, number> = { 'deep shade': 13, partial: 36, bright: 62, blazing: 84 };

/** Always the same number from 0 to 1 for the same words */
function hash(words: string) {
  let h = 2166136261;
  for (const c of words) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ (h >>> 15), 2246822507);
  return ((h ^ (h >>> 13)) >>> 0) / 2 ** 32;
}
const again = (times?: number) => (times ? `:again${times}` : '');
const copy = <T>(what: T): T => JSON.parse(JSON.stringify(what)) as T;

/** A star of this kind. from: what its chances follow from */
export function sunLike(kind: StarKind, from: string, own: SunChoice = {}): Sun {
  const pick = (what: 'surface' | 'border' | 'reach', all: Record<string, string>, may?: string[]) => {
    const chosen = own[what];
    if (chosen && chosen in all) return chosen;
    const list = may?.filter((key) => key in all) ?? [];
    const keys = list.length ? list : Object.keys(all);
    return keys[Math.floor(hash(`${from}:${what}`) * keys.length)];
  };
  const [low, high] = kind.brightness;
  return {
    kind: kind.name,
    brightness: +(low + (high - low) * hash(`${from}:brightness`)).toFixed(2),
    look: { seed: Math.floor(1e6 * hash(`${from}:look`)), hue: kind.hue, surface: pick('surface', Star.SURFACES, kind.surfaces), border: pick('border', Star.BORDERS, kind.borders), reach: pick('reach', Star.REACH, kind.reaches) },
  };
}
export function sunOf({ rules, coming }: Source, n: number): Sun {
  const { kept, sun: own = {}, again: times } = coming[n] ?? {};
  if (kept) return copy(kept.sun);
  const from = `${rules.seed}:${n}${again(times)}:sun`;
  const all = kindsOf(rules).filter(({ chance }) => chance > 0);
  let luck = hash(`${from}:kind`);
  const kind = rules.kinds.find(({ id }) => id === own.kind) ?? (all.find(({ chance }) => (luck -= chance) < 0) ?? all.at(-1)!).kind;
  return sunLike(kind, from, own);
}

export function planetsOf({ content, rules, coming }: Source, n: number): SavedPlanet[] {
  const star = coming[n] ?? {};
  if (star.kept) return copy(star.kept.planets);
  const from = `${rules.seed}:${n}${again(star.again)}`;
  const count = star.count ?? countOf(rules, hash(`${from}:count`));
  const seedOf = (slot: number, times?: number) => Math.floor(1e9 * hash(`${from}:${slot}${again(times)}`)); // far apart: seeds that are close give planets that are alike
  // Each planet starts with another label, so they all differ
  const pool = labelsOn();
  const order = shuffled(pool, (l) => hash(`${seedOf(0)}:${l}`));
  const firsts = Array.from({ length: count }, (_, slot) => order[slot % order.length]);
  return firsts
    .map((first, slot): SavedPlanet => {
      const own = star.planets?.[slot] ?? {};
      const seed = seedOf(slot, own.again);
      // One that is made again stays away from the labels that the star's planets started with
      const place = own.again ? roll(seed, pool.filter((l) => !firsts.includes(l))) : roll(seed, pool, [first]);
      if (own.labels) {
        // Labels can change after they were chosen here. Those that don't go together any more are left out
        place.labels = own.labels.reduce<string[]>((all, l) => (PlanetRules.LABELS[l] && !PlanetRules.clash(all, l) ? [...all, l] : all), []);
        place.climate = climateFor(seed, place.labels);
      }
      for (const [what, level] of Object.entries(own.climate ?? {})) if (PlanetRules.limits(place.labels, what).includes(level)) place.climate[what] = level;
      const light = Math.round(LIGHT[place.climate.light] + 14 * (hash(`${seed}:light`) - 0.5));
      const recipes = ordinaryOf(content, place).map(({ id, name, rules }) => ({ id, name, rules: copy(rules) }));
      return { slot, seed, ...place, light, hue: Math.round(hueOf(seed, place)), share: content.share, recipes, shared: sharedOf(content, place, `shared-${seed}`) };
    })
    .sort((a, b) => b.light - a.light); // the brightest planet is the nearest
}

/** Fills in what is missing in done, in the order of the list: the stars before it get theirs first */
export function nameStars(source: Source, upTo: number, done: Record<number, StarNames> = {}): Record<number, StarNames> {
  const kept = Object.values(source.coming).flatMap((star) => star.kept?.names ?? []);
  for (let n = 1; n <= upTo; n++) {
    if (done[n]) continue;
    const star = source.coming[n] ?? {};
    if (star.kept) {
      done[n] = copy(star.kept.names);
      continue;
    }
    const used = [...kept, ...Object.values(done)].flatMap((names) => (names.set ? [names, names.set] : [names]));
    const set = nextSet(source.names, used, `${source.rules.seed}:${n}`);
    const names: NameSet = { star: star.name || set.star, planets: set.planets };
    if (star.planets) {
      // A planet keeps its name when a choice moves it nearer to its star or further away
      const before = planetsOf({ ...source, coming: { [n]: { ...star, planets: undefined } } }, n).map(({ slot }) => slot);
      const now = planetsOf(source, n).map(({ slot }) => star.planets![slot]?.name || set.planets[before.indexOf(slot)]);
      names.planets = [...now, ...set.planets.slice(now.length)];
    }
    done[n] = wordsOf(names).join() === wordsOf(set).join() ? set : { ...names, set };
  }
  return done;
}

/** 1 to 5: the further its climate from the middle, the harder. How picky its plants are follows from it (levelTolerance in plant-gen.js) */
export function hardOf(climate: Climate, by: number): number {
  const far = Object.entries(climate).reduce((sum, [what, level]) => {
    const { values } = PlanetRules.CLIMATE[what];
    return sum + Math.abs((2 * values.indexOf(level)) / (values.length - 1) - 1);
  }, 0);
  return Math.max(1, Math.min(5, Math.round(far * by)));
}
/** The recipe that the plant with this number (from 0) follows, or null where only the climate decides */
export const followedBy = ({ seed, recipes, share }: SavedPlanet, number: number) => recipeOf(recipes, share, `plants-${seed}`, number);
/** What the plant with this number follows from */
export function madeOf(planet: SavedPlanet, number: number, by: number): Exclude<Made, number> {
  const { seed, climate, shared = null, hue } = planet;
  return { seed: `${seed}-${number}`, climate, rules: together(shared, followedBy(planet, number)?.rules ?? null), hard: hardOf(climate, by), ...(hue !== undefined && { hue }) };
}
