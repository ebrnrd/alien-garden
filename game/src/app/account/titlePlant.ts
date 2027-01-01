// The plant on the title screen: another one each time the page is opened, out of everything that was discovered.
// It has to be big and have leaves, but not cover the game's name. Most of them are in flower, as plants are. Never with fruit: it is shown at the moment before that begins.
// Looking at a plant takes a moment, so what was found is remembered in this browser, and the next visit finds one at once.
import { GROUND, type Made } from 'virtual:engine';
import type { PlantLife } from '../../engine/pictures.ts';

/** The fruit only begins on the last of these days */
export const LIFE: PlantLife = { days: Array.from({ length: 5 }, () => ({ c: 1 })) };
export const MOMENT = 4;

/** What there is of it above the ground, in plant pixels */
export interface Size {
  left: number;
  right: number;
  top: number;
  filled: number;
  /** The part of that in its upper third, which stands before the game's name */
  crown: number;
  leaves: number;
  glows: boolean;
  stems: number;
}
export interface Candidate {
  key: string;
  art: Made;
}
export type Chosen = Candidate & { size: Size };

const LOW = 64; // its top has to be above this row: at least 80 plant pixels high, of the 144 there are. On the page all of them are equally high
const THIN = 1100; // plant pixels it has to fill
const FEW = 8; // leaves
const ENOUGH = 5; // so many to choose from, or the best of the others join in
const MANY = 400; // stems: with more it can't follow the hand quickly
const DENSE = 0.15; // how much of the name it may cover, or nobody could read it
/** It is always drawn about as high as the page is wide, so its height says how large the name behind it is */
const covers = ({ top, crown }: Size) => crown / ((GROUND - top) ** 2 / 3);
const suits = (size: Size) => size.top <= LOW && size.filled >= THIN && size.leaves >= FEW && !size.glows && size.stems <= MANY && covers(size) <= DENSE;
const worth = (size: Size) => (size.glows || size.leaves < 3 ? 0 : ((GROUND - size.top) * Math.sqrt(size.filled)) / Math.max(DENSE, covers(size)));

const SAVE = 'cosmic-garden-title-sizes';
/** The same plant as before? Its stars may be others in a new game */
const nameOf = ({ key, art }: Candidate) => `${key}/${typeof art === 'object' ? art.seed : art}`;
function read(): Record<string, Size> {
  try {
    return JSON.parse(localStorage.getItem(SAVE) ?? '{}');
  } catch {
    return {};
  }
}
const shuffled = <T>(list: T[]) => list.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Calls back with a plant as soon as there is one, then goes on looking at the others for the next visits. Ends with the signal */
export function choosePlant(all: Candidate[], signal: AbortSignal, done: (plant: Chosen) => void) {
  const known = read();
  const order = shuffled(all);
  const seen = (): Chosen[] => order.flatMap((x) => (known[nameOf(x)] ? [{ ...x, size: known[nameOf(x)] }] : []));
  const unseen = order.filter((x) => !known[nameOf(x)]);
  let chosen = false;
  const take = (plant?: Chosen) => {
    if (chosen || !plant) return;
    chosen = true;
    done(plant);
  };
  const good = seen().filter(({ size }) => suits(size));
  const best = () => seen().sort((a, b) => worth(b.size) - worth(a.size)).slice(0, ENOUGH);
  if (good.length >= ENOUGH) take(good[0]);
  else if (!unseen.length) take(shuffled(good.length ? [...new Map([...good, ...best()].map((x) => [x.key, x])).values()].slice(0, ENOUGH) : best())[0]);
  if (!unseen.length) return;

  const worker = new Worker(new URL('./sizes.worker.ts', import.meta.url), { type: 'module' });
  signal.addEventListener('abort', () => worker.terminate());
  const next = () => {
    const plant = unseen[0];
    if (plant) return worker.postMessage({ key: plant.key, art: plant.art });
    take(good[0] ?? best()[0]);
    worker.terminate();
  };
  worker.onmessage = ({ data: size }: MessageEvent<Size>) => {
    const plant = unseen.shift()!;
    known[nameOf(plant)] = size;
    if (suits(size)) take({ ...plant, size });
    try {
      localStorage.setItem(SAVE, JSON.stringify(known));
    } catch {
      // Full or forbidden: next time it looks again
    }
    next();
  };
  worker.onerror = (event) => {
    console.error('No plant for the title screen:', event.message);
    take(good[0] ?? best()[0]);
    worker.terminate();
  };
  next();
}
