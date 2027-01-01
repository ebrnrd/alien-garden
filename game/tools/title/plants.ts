// Which plants suit the title screen: large, with leaves and flowers. Shown in full flower, just before their fruit begins.
import content, { coming, names, numbers, stars as rules } from 'virtual:content';
import { CH, CW, GROUND, Kinds, type Shape } from 'virtual:engine';
import { picture, type PictureJob } from '../../src/engine/pictures.ts';
import { madeOf, planetsOf, type SavedPlanet } from '../../src/game/stars.ts';

/** The fruit only begins on the last of these days */
const LIFE = { days: Array.from({ length: 5 }, () => ({ c: 1 })) };
const FLOWERING = 4;

export interface Found {
  key: string;
  /** What is drawn above the ground, in plant pixels: its sides, its top, and how much of that box is filled */
  left: number;
  right: number;
  top: number;
  filled: number;
  leaves: number;
}
/** The game's own stars, made straight from the rules: planets.ts would open the saved game, which this page never touches */
const stars = new Map<number, SavedPlanet[]>();
export function planetsAt(n: number) {
  if (!stars.has(n)) stars.set(n, planetsOf({ content, names, rules, coming }, n));
  return stars.get(n)!;
}
const made = new Map<string, ReturnType<typeof madeOf>>();
export const madeBy = (key: string) => {
  const [n, p, i] = key.split('-').map(Number);
  if (!made.has(key)) made.set(key, madeOf(planetsAt(n)[p], i, numbers.difficulty.far));
  return made.get(key)!;
};
/** soil false: only the plant with its roots */
export const jobOf = (key: string, px: number): PictureJob => ({ key, art: madeBy(key), v: 0, rec: LIFE, x: FLOWERING, px, side: 'none' });

/** What is there above the ground, or nothing if it has no flowers or hardly any leaves */
export async function measure(key: string): Promise<Found | undefined> {
  const shape = Kinds.sibling(key, madeBy(key), 0) as Shape & { fplan: { none?: boolean }; plan: { leaves: unknown[] } };
  const leaves = shape.plan.leaves.length;
  if (shape.fplan.none || leaves < 5) return;
  const image = await picture(jobOf(key, 1), undefined, false);
  const canvas = new OffscreenCanvas(CW, CH);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  const { data } = context.getImageData(0, 0, CW, GROUND);
  let [left, right, top, count] = [CW, 0, GROUND, 0];
  for (let o = 3, i = 0; o < data.length; o += 4, i++) {
    if (!data[o]) continue;
    const x = i % CW;
    const y = Math.floor(i / CW);
    count++;
    [left, right, top] = [Math.min(left, x), Math.max(right, x + 1), Math.min(top, y)];
  }
  return { key, left, right, top, leaves, filled: count };
}
