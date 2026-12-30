// The player's own plants for the diary: those in the cases first, then all that left them, by star. Tries of the same species belong together.
// As long as a plant is in its case nothing tells how it is doing: no letter, and its days are not measured.
import { World } from 'virtual:engine';
import { own, type Look } from './catalogue.svelte.ts';
import { clock, dayOf, game, nameOf, type Plant } from './game.svelte.ts';
import { speciesOf, starOf } from './planets.ts';
import { finder } from './search.ts';
import { say } from '../texts.ts';

export interface Try {
  plant: Plant;
  state: 'growing' | 'grown' | 'dead' | 'removed';
  /** Still in its case */
  here: boolean;
  /** How long it has lived, in days */
  length: number;
  look: Look;
}
export interface Entry {
  id: string;
  species: string;
  name: string;
  /** Newest first */
  tries: Try[];
}
export interface Chapter {
  title: string;
  /** The plants that are in their cases */
  now?: boolean;
  entries: Entry[];
}

const NOW = say('diary.now');

export function chapters(): Chapter[] {
  void clock.now;
  const growing = game.cases.flatMap(({ plant, stage }): Entry[] => {
    if (!plant) return [];
    const state = stage as 'growing' | 'grown' | 'dead';
    const length = state === 'growing' ? Math.max(0.03, plant.hours / 24) : plant.days.length;
    return [{ id: `case ${plant.id}`, species: plant.key, name: nameOf(plant), tries: [{ plant, state, here: true, length, look: own(plant, state === 'growing' ? length : undefined, state !== 'grown') }] }];
  });
  const stars = new Map<number, Map<string, Entry>>();
  for (const plant of game.past) {
    const { n } = speciesOf(plant.key);
    if (!stars.has(n)) stars.set(n, new Map());
    const star = stars.get(n)!;
    if (!star.has(plant.key)) star.set(plant.key, { id: plant.key, species: plant.key, name: '', tries: [] });
    star.get(plant.key)!.tries.push({ plant, state: plant.how, here: false, length: plant.days.length, look: own(plant, undefined, plant.how !== 'grown') });
  }
  // Once somebody has grown it, it is no longer unknown, only perhaps without a name
  for (const star of stars.values()) for (const entry of star.values()) entry.name = nameOf({ key: entry.species, unknown: !isKnown(entry.species) });
  return [
    ...(growing.length ? [{ title: NOW, now: true, entries: growing }] : []),
    ...[...stars].sort(([a], [b]) => b - a).map(([n, entries]) => ({ title: starOf(n).name, entries: [...entries.values()] })),
  ];
}

/** Words fit if they begin a word of the plant's name, or are its star */
export function search(all: Chapter[], words: string): Chapter[] {
  if (!words.trim()) return all;
  const fits = finder(words);
  return all.map((c) => (!c.now && fits(c.title) ? c : { ...c, entries: c.entries.filter((x) => fits(x.name)) })).filter((c) => c.entries.length);
}

/** The best try stands for all of them */
export const bestOf = ({ tries }: Entry) => tries.reduce((a, b) => ((b.plant.result?.quality ?? -1) > (a.plant.result?.quality ?? -1) ? b : a));

export function describe({ plant, state, here }: Try): string {
  const day = dayOf(plant);
  if (here) return { growing: say('diary.growing'), grown: say('case.grown'), dead: say('case.dead'), removed: '' }[state];
  return state === 'dead' ? say('diary.died', { day }) : state === 'removed' ? say('diary.discarded', { day }) : say('diary.days', { count: day });
}
export const isKnown = (species: string) => (void clock.now, World.since(species) > 0);
