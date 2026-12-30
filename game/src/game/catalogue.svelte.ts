// What everybody knows about the plants: who discovered one, who has grown it, and which picture stands for it.
// Read again as time passes, because the others discover and grow plants too.
import { World } from 'virtual:engine';
import type { Made, PlantLife } from '../engine/pictures.ts';
import { account } from './account.svelte.ts';
import { clock, game, nameOf, type Plant } from './game.svelte.ts';
import { starHere } from './journey.ts';
import { speciesOf } from './planets.ts';
import { finder } from './search.ts';
import { say } from '../texts.ts';

/** Which plant a picture shows. The same plant always gives the same object, so nothing is drawn again without need */
export interface Look {
  species: string;
  planet: Made;
  sibling: number | string;
  life?: PlantLife;
}
const looks = new Map<string, Look>();
function look(species: string, sibling: number | string, version: string, life: () => PlantLife | undefined): Look {
  const id = [species, sibling, version].join('/');
  const planet = speciesOf(species).made;
  let result = looks.get(id);
  if (result?.planet !== planet) looks.set(id, (result = { species, planet, sibling, life: life() }));
  return result!;
}
const others = (species: string, { v, q }: { v: number; q: number }) => look(species, `p${v}`, q.toFixed(3), () => ({ days: [{ c: +q.toFixed(3) }] }));
/** A plant of the player. so far: how many days it has lived, if it is still growing; its picture then follows once an hour. early: it isn't fully grown */
export const own = (plant: Plant, soFar?: number, early = false) => {
  // Both are written together, whenever the game is saved
  const whole = !!plant.life && plant.days.every((d) => d.mark);
  return look(plant.key, plant.id, soFar === undefined ? String(plant.last) : `${Math.floor(plant.hours)}/${plant.days.length}/${whole}`, () => {
    const { life, days, key } = $state.snapshot(plant) as Plant;
    return { care: whole ? life!.care : undefined, days: days.map(({ care, mark }) => ({ c: +care.toFixed(3), m: whole ? mark : undefined })), full: speciesOf(key).days, len: soFar, end: early ? 'dead' : undefined };
  });
};

/** Discovered plants of one planet, or of all: then the newest first */
export function plantsOf(star: number, planet?: number): string[] {
  void clock.now;
  if (planet === undefined) return World.planets(star).flatMap((p) => World.known(star, p)).sort((a, b) => World.since(b) - World.since(a));
  return World.known(star, planet).sort((a, b) => numberOf(a) - numberOf(b));
}
export const missingOf = (star: number, planet: number) => (void clock.now, World.undiscovered(star, planet));
const numberOf = (key: string) => +key.split('-')[2];

/** Discovered plants of all stars whose name or code fits, those of the newest star first. Stars themselves are chosen in their list */
export function search(words: string): string[] {
  const fits = finder(words);
  return Array.from({ length: starHere() }, (_, i) => plantsOf(starHere() - i))
    .flat()
    .filter((key) => fits(nameOf({ key, unknown: false }), speciesOf(key).code));
}

/** The player's own fully grown ones, the best first */
export const yoursOf = (key: string): Plant[] =>
  [...game.cases.flatMap((c) => (c.stage === 'grown' && c.plant ? [c.plant] : [])), ...game.past.filter((x) => x.how === 'grown')]
    .filter((x) => x.key === key && x.result)
    .sort((a, b) => b.result!.quality - a.result!.quality);
export const isYours = (key: string) => account.signedIn && yoursOf(key).length > 0;
/** Somebody who isn't signed in reads the username of the player this browser belongs to instead of "You" */
const called = (who: string) => (who === 'You' && !account.signedIn ? account.username || say('people.somebody') : who);
/** The player's own plants as others see them. In a browser nobody has played in there are only invented ones, which nobody sees */
const shownOf = (key: string) => (account.signedIn || account.username ? yoursOf(key) : []);

/** The best one anybody has grown stands for the species */
export function best(key: string): { who: string; look: Look } {
  void clock.now;
  const [first] = World.growers(key);
  const mine = shownOf(key);
  if (first && first.who !== 'You') return { who: first.who, look: others(key, first) };
  return { who: called(first?.who ?? ''), look: mine.length ? own(mine[0]) : look(key, 0, '', () => undefined) };
}
/** Everybody's plants: the player's own ones, then the others from the best down. Never with a result */
export function everyone(key: string): { who: string; look: Look }[] {
  void clock.now;
  return [...shownOf(key).map((x) => ({ who: called('You'), look: own(x) })), ...World.growers(key).flatMap((x) => (x.who === 'You' ? [] : [{ who: x.who, look: others(key, x) }]))];
}

/** A player as the pages write them. inside: in the middle of a sentence */
export const written = (who: string, inside = false) => (who === 'You' ? say(inside ? 'people.youInside' : 'people.you') : who);
const andOthers = (who: string, count: number, inside: boolean) => say('people.andOthers', { name: written(who, inside), count });
export const findersOf = (key: string) => (void clock.now, World.finders(key).map(called));
const luck = Math.random(); // whose name is shown changes from visit to visit
export function discoveredBy(key: string, inside = false): string {
  const all = findersOf(key);
  const name = all[0] === 'You' ? 'You' : (all[Math.floor(luck * all.length)] ?? '');
  return all.length > 1 ? andOthers(name, all.length - 1, inside) : written(name, inside);
}
export function grownBy(key: string, inside = false): string {
  void clock.now;
  const all = World.growers(key);
  const others = all.filter((x) => x.who !== 'You').length;
  const n = account.signedIn ? others : others + (shownOf(key).length || all.length > others ? 1 : 0);
  if (isYours(key)) return n ? andOthers('You', n, inside) : say(inside ? 'people.onlyYouInside' : 'people.onlyYou');
  return say('people.people', { count: n });
}
