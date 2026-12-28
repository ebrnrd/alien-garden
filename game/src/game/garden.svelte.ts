// The garden: every plant the player has completed and wanted there. It needs nothing any more, and no letter is shown.
import { own, type Look } from './catalogue.svelte.ts';
import { game, nameOf } from './game.svelte.ts';
import { speciesOf, starOf } from './planets.ts';

export interface Standing {
  /** The plant's own number */
  id: number;
  species: string;
  name: string;
  star: number;
  look: Look;
}

/** The newest star first, and the newest plant first within a star. A late one stands with its own star */
export const standing = (): Standing[] =>
  game.past
    .filter((x) => x.how === 'grown' && !x.out)
    .map((x) => ({ id: x.id, species: x.key, name: nameOf({ key: x.key, unknown: false }), star: speciesOf(x.key).n, look: own(x) }))
    .sort((a, b) => b.star - a.star);

export interface Found {
  /** The newest plant of that species */
  first: Standing;
  count: number;
}
/** Words fit if they begin a word of the name, or are the star. A species that was grown several times comes once */
export function find(all: Standing[], words: string): Found[] {
  const wanted = ' ' + words.trim().toLowerCase();
  const species = new Map<string, Found>();
  for (const x of all) {
    if (![x.name, starOf(x.star).name].some((text) => ` ${text.toLowerCase()}`.includes(wanted))) continue;
    const found = species.get(x.species);
    if (found) found.count++;
    else species.set(x.species, { first: x, count: 1 });
  }
  return [...species.values()];
}
export const starsOf = (all: Standing[]) => [...new Set(all.map((x) => x.star))].map((star) => ({ star, first: all.find((x) => x.star === star)!, count: all.filter((x) => x.star === star).length }));
export const plants = (n: number) => (n === 1 ? '1 plant' : `${n} plants`);
