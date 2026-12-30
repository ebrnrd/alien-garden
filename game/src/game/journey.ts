// The way of the ship from star to star: how long it stays and travels is in content/numbers.json. Everything follows the clock, so it stays right on the page as time passes.
import { World } from 'virtual:engine';
import { clock, game } from './game.svelte.ts';
import { speciesOf } from './planets.ts';

/** The star the ship is at. While it travels: the one it left */
export const starHere = () => World.starAt(clock.now);
export const leavesAt = () => World.leaveAt(starHere());
export const arrivesAt = () => World.arriveAt(starHere() + 1);
export const isTravelling = () => clock.now >= leavesAt();

/** Where the ship is, as one word. The player has seen it when game.seen is the same */
export const stage = () => `${starHere()}${isTravelling() ? '-travelling' : ''}`;

export const discovered = (star: number, planet: number) => (void clock.now, { found: World.known(star, planet).length, all: World.count(star, planet) });
export function discoveredAll(star: number) {
  const parts = World.planets(star).map((p) => discovered(star, p));
  return { found: parts.reduce((sum, x) => sum + x.found, 0), all: parts.reduce((sum, x) => sum + x.all, 0) };
}
export const playersAboard = () => (void clock.now, World.aboard());
/** What the player did at a star */
export function yours(star: number) {
  const grown = game.past.filter((x) => x.how === 'grown' && speciesOf(x.key).n === star);
  return { grown: grown.length, first: grown.filter((x) => x.first).length };
}
