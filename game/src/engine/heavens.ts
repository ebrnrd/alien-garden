// The star and the planets, alive: drawn and moved in the background (heavens.worker.ts), so the page never stands still for them.
//   {@attach heaven(() => job, ready)}: on a canvas, fills it for as long as it is on the page. ready is called with the first picture.
//   Another job needs another canvas: put it in a {#key}
//   prepare(jobs): makes them before they are needed, so they are there at once. Whatever is on the page goes first
import { untrack } from 'svelte';
import { isCalm } from '../design/motion.ts';
import type { OldKind } from 'virtual:engine';
import { dots } from './pictures.ts';

/** One of Star.HUES, or any colour as #rrggbb */
export type StarHue = 'white' | 'yellow' | 'orange' | 'red' | 'blue' | `#${string}`;
/** What a star's picture follows from: keys of Star.SURFACES, BORDERS and REACH */
export interface StarLook {
  seed: number;
  hue: StarHue;
  surface: string;
  border: string;
  reach: string;
}
/** What a planet's picture follows from. A number: one of the four old kinds */
export type PlanetLook = OldKind | { seed: number; climate: Record<string, string>; labels: string[] };
/** All sizes in dots */
export type HeavenJob =
  | { what: 'planet'; star: number; planet: number; kind: PlanetLook; size: number }
  /** x, y: where its middle is, also outside the picture. unit: how large its pattern and border are at most */
  | { what: 'star'; look: StarLook; width: number; height: number; x: number; y: number; radius: number; unit: number };
export type HeavenMessage =
  | { do: 'prepare'; jobs: HeavenJob[] }
  | { do: 'add'; id: number; job: HeavenJob; canvas: OffscreenCanvas } | { do: 'remove'; id: number } | { do: 'mood'; calm: boolean; hidden: boolean };

/** Sizes in pixels of the page. Pictures and preparing have to ask for exactly the same */
export const planetJob = (star: number, planet: number, kind: PlanetLook, size: number): HeavenJob => ({ what: 'planet', star, planet, kind, size: dots(size).across });
export interface StarPlace {
  width: number;
  height: number;
  x: number;
  y: number;
  radius: number;
  unit: number;
}
export function starJob({ seed, hue, surface, border, reach }: StarLook, { width, height, x, y, radius, unit }: StarPlace) {
  const dot = dots(width).size;
  return { what: 'star' as const, look: { seed, hue, surface, border, reach }, width: Math.round(width / dot), height: Math.round(height / dot), x: x / dot, y: y / dot, radius: radius / dot, unit: unit / dot };
}

const waiting = new Map<number, () => void>();
let worker: Worker | undefined;
let count = 0;

function start() {
  const w = new Worker(new URL('./heavens.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<number>) => {
    waiting.get(data)?.();
    waiting.delete(data);
  };
  const mood = () => w.postMessage({ do: 'mood', calm: isCalm(), hidden: document.hidden } satisfies HeavenMessage);
  document.addEventListener('visibilitychange', mood);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', mood);
  mood();
  return w;
}

export function prepare(jobs: HeavenJob[]) {
  worker ??= start();
  worker.postMessage({ do: 'prepare', jobs } satisfies HeavenMessage);
}

export const heaven = (what: () => HeavenJob, ready: () => void) => (canvas: HTMLCanvasElement) => {
  const job = untrack(what);
  worker ??= start();
  const id = ++count;
  [canvas.width, canvas.height] = job.what === 'planet' ? [job.size, job.size] : [job.width, job.height];
  const away = canvas.transferControlToOffscreen();
  waiting.set(id, ready);
  worker.postMessage({ do: 'add', id, job, canvas: away } satisfies HeavenMessage, [away]);
  return () => {
    waiting.delete(id);
    worker!.postMessage({ do: 'remove', id } satisfies HeavenMessage);
  };
};
