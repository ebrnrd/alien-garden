// Stars and planets, and which species lives where. All names, numbers and labels are placeholders, the same as in the wireframe.
//   starOf(3), speciesOf('3-0-14'): star, planet, number
import { Kinds, World } from 'virtual:engine';
import type { StarHue } from '../engine/heavens.ts';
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
  kind: string;
  hue: StarHue;
  /** From the star before, in light years */
  away: number;
  planets: Planet[];
}

const KINDS: Pick<Planet, 'hard' | 'range' | 'labels'>[] = [
  { hard: 2, range: [24, 40], labels: ['Constant rain'] },
  { hard: 4, range: [0, 30], labels: ['Boiling days and freezing nights', 'Frequent solar flares', 'Perennial fog'] },
  { hard: 1, range: [4, 26], labels: ['Low gravity', 'Extreme winds'] },
  { hard: 5, range: [-6, 12], labels: ['Eternal twilight', 'Extreme winds', 'Perennial fog'] },
];
const STARS: Pick<Star, 'brightness' | 'kind' | 'hue'>[] = [
  { brightness: 0.6, kind: 'Orange dwarf', hue: 'orange' },
  { brightness: 1.1, kind: 'Yellow star', hue: 'yellow' },
  { brightness: 0.3, kind: 'Red dwarf', hue: 'red' },
  { brightness: 2.4, kind: 'White star', hue: 'white' },
];
const SUN = 50; // our Sun, seen from Earth, on the light setting

const stars = new Map<number, Star>();
export function starOf(n: number): Star {
  let star = stars.get(n);
  if (!star) {
    const { brightness } = STARS[n % 4];
    // The brightest planet is the nearest
    const kinds = [0, 1, 2].map((p) => ((p + n + 5) % 4) as PlanetKind).sort((a, b) => Kinds.LIGHT[b] - Kinds.LIGHT[a]);
    star = { ...STARS[n % 4], name: `Star ${n}`, away: 3 + ((n * 1.7) % 6), planets: kinds.map((kind, p) => ({ name: `Planet ${'ABC'[p]}`, kind, distance: Math.sqrt((SUN * brightness) / Kinds.LIGHT[kind]), ...KINDS[kind] })) };
    stars.set(n, star);
  }
  return star;
}

const degrees = (v: number) => String(v).replace('-', '−');
export const rangeOf = ({ range: [a, b] }: Planet) => `${degrees(a)}–${degrees(b)}°C`;
export const distanceOf = ({ distance }: Planet) => `${distance.toFixed(2)}AU`;

export function speciesOf(key: string) {
  const [n, p, i] = key.split('-').map(Number);
  const star = starOf(n);
  /** days: how many it grows when it is looked after well */
  /** code: stays the same whatever the plant is called */
  return { n, p, star, planet: star.planets[p], code: `${p + 1}-${String(i + 1).padStart(2, '0')}`, days: World.days(key) };
}
