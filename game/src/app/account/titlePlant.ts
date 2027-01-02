// The plant on the title screen: another one each time the page is opened, out of a fixed selection (titlePlants.json), chosen by eye.
// They are big and have leaves, but don't cover too much of the game's name, don't glow (their light would be cut off) and are quick to draw.
// Each one is kept with everything it is made from, so it doesn't matter which stars a game has. Most of them are in flower. Never with fruit: their life ends at the moment before that begins.
import type { Made, PlantLife } from '../../engine/pictures.ts';
import plants from './titlePlants.json';

/** How long it grows on the page, in milliseconds */
export const GROWS = 6000;

interface TitlePlant {
  /** What there is of it above the ground once it is grown, in plant pixels */
  size: { left: number; right: number; top: number };
  /** It never has fruit, so it needs all of its days to grow */
  fruitless?: boolean;
  art: Made;
}
export type Chosen = TitlePlant & { key: string };

/** Fruit only begins on the last of the five days */
export const lifeOf = ({ fruitless }: TitlePlant): PlantLife => ({ days: Array.from({ length: 5 }, () => ({ c: 1 })), ...(fruitless ? {} : { len: 4 }) });

const SAVE = 'cosmic-garden-title-plant';
/** Any of them, but never the same one twice in a row */
export function choosePlant(): Chosen {
  const all = plants as unknown as TitlePlant[];
  let last = -1;
  try {
    last = Number(localStorage.getItem(SAVE) ?? -1);
  } catch {
    // Forbidden: then it may be the same one again
  }
  const others = all.map((_, i) => i).filter((i) => i !== last);
  const i = others[Math.floor(Math.random() * others.length)];
  try {
    localStorage.setItem(SAVE, String(i));
    localStorage.removeItem('cosmic-garden-title-sizes'); // from when it searched for plants
  } catch {
    // Full or forbidden
  }
  return { ...all[i], key: `title-${i}` };
}
