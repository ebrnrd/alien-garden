// The garden: every plant the player has completed and wanted there. It needs nothing any more, and no letter is shown.
import { own, type Look } from './catalogue.svelte.ts';
import { game, nameOf } from './game.svelte.ts';
import { speciesOf, starOf } from './planets.ts';
import { finder } from './search.ts';
import { say } from '../texts.ts';

export interface Standing {
  /** The plant's own number */
  id: number;
  species: string;
  name: string;
  star: number;
  look: Look;
}

/** In the order in which they were placed there: the newest one last */
export const standing = (): Standing[] =>
  game.past
    .filter((x) => x.how === 'grown' && !x.out)
    .map((x) => ({ id: x.id, species: x.key, name: nameOf({ key: x.key, unknown: false }), star: speciesOf(x.key).n, look: own(x) }))
    .reverse();

export interface Found {
  /** The newest plant of that species */
  first: Standing;
  count: number;
}
/** By name or star, the newest plant first. A species that was grown several times comes once */
export function find(all: Standing[], words: string): Found[] {
  const fits = finder(words);
  const species = new Map<string, Found>();
  for (const x of [...all].reverse()) {
    if (!fits(x.name, starOf(x.star).name)) continue;
    const found = species.get(x.species);
    if (found) found.count++;
    else species.set(x.species, { first: x, count: 1 });
  }
  return [...species.values()];
}
/** The stars they come from, the newest star first, each with its plants, the newest plant first */
export const starsOf = (all: Standing[]) => [...new Set(all.map((x) => x.star))].sort((a, b) => b - a).map((star) => ({ star, plants: all.filter((x) => x.star === star).reverse() }));
export const plants = (n: number) => say('garden.plants', { count: n });
