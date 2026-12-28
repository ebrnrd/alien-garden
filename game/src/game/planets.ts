// Stars and planets, and which species lives where. All names, numbers and labels are placeholders, the same as in the wireframe.
//   starOf(3), speciesOf('3-0-14'): star, planet, number
import { Kinds, World } from 'virtual:engine';
import type { PlanetKind } from '../engine/pictures.ts';

export interface Planet {
  name: string;
  kind: PlanetKind;
  /** How hard its plants are to grow, 1 to 5 */
  hard: number;
  /** Coldest and warmest, °C */
  range: [number, number];
  labels: string[];
  /** Distance from its star, in AU */
  distance: number;
}
export interface Star {
  name: string;
  /** In Suns */
  brightness: number;
  planets: Planet[];
}

const KINDS: Pick<Planet, 'hard' | 'range' | 'labels'>[] = [
  { hard: 2, range: [24, 40], labels: ['Constant rain'] },
  { hard: 4, range: [0, 30], labels: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { hard: 1, range: [4, 26], labels: ['Low gravity', 'Extreme winds'] },
  { hard: 5, range: [-6, 12], labels: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] },
];
const SUN = 50; // our Sun, seen from Earth, on the light setting

const stars = new Map<number, Star>();
export function starOf(n: number): Star {
  let star = stars.get(n);
  if (!star) {
    const brightness = [0.6, 1.1, 0.3, 2.4][n % 4];
    // The brightest planet is the nearest
    const kinds = [0, 1, 2].map((p) => ((p + n + 5) % 4) as PlanetKind).sort((a, b) => Kinds.LIGHT[b] - Kinds.LIGHT[a]);
    star = { name: `Star ${n}`, brightness, planets: kinds.map((kind, p) => ({ name: `Planet ${'ABC'[p]}`, kind, distance: Math.sqrt((SUN * brightness) / Kinds.LIGHT[kind]), ...KINDS[kind] })) };
    stars.set(n, star);
  }
  return star;
}

export function speciesOf(key: string) {
  const [n, p] = key.split('-').map(Number);
  const star = starOf(n);
  /** days: how many it grows when it is looked after well */
  return { n, star, planet: star.planets[p], days: World.days(key) };
}
