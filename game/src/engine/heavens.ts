// The star and the planets, alive: drawn and moved in the background (heavens.worker.ts), so the page never stands still for them.
// Stars have a background worker of their own: a huge one takes long to draw, and the planets don't wait for it.
//   {@attach heaven(() => job, ready)}: on a canvas, fills it for as long as it is on the page. ready is called with the first picture.
//   Another job needs another canvas: put it in a {#key}
//   prepare(jobs): makes them before they are needed, so they are there at once. Whatever is on the page goes first
//   still(look, place): a picture of a star that doesn't move, for the flight from one to the next. It is remembered
//   cover(canvas, rows): so many dots at the top of a star's picture can't be seen, and need not be drawn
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
  | { do: 'still'; id: number; job: HeavenJob }
  | { do: 'add'; id: number; job: HeavenJob; canvas: OffscreenCanvas } | { do: 'remove'; id: number } | { do: 'cover'; id: number; rows: number } | { do: 'mood'; calm: boolean; hidden: boolean };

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

/** What a background worker answers: this picture is there. A still one comes along */
export type HeavenAnswer = { id: number; image?: ImageBitmap };

const waiting = new Map<number, (image?: ImageBitmap) => void>();
// The stills have one too, so that the star on the page keeps moving while they are made
const workers: Partial<Record<HeavenJob['what'] | 'still', Worker>> = {};
const workerFor = (what: HeavenJob['what'] | 'still') => (workers[what] ??= start());
const shown = new WeakMap<HTMLCanvasElement, number>(); // the stars and planets on the page, by their canvas
let count = 0;

function start() {
  const w = new Worker(new URL('./heavens.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data: { id, image } }: MessageEvent<HeavenAnswer>) => {
    waiting.get(id)?.(image);
    waiting.delete(id);
  };
  const mood = () => w.postMessage({ do: 'mood', calm: isCalm(), hidden: document.hidden } satisfies HeavenMessage);
  document.addEventListener('visibilitychange', mood);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', mood);
  mood();
  return w;
}

export function prepare(jobs: HeavenJob[]) {
  for (const what of ['planet', 'star'] as const) {
    const mine = jobs.filter((job) => job.what === what);
    if (mine.length) workerFor(what).postMessage({ do: 'prepare', jobs: mine } satisfies HeavenMessage);
  }
}

const STILLS = 20; // of two flights
const stills = new Map<string, Promise<ImageBitmap>>();
export function still(look: StarLook, place: StarPlace): Promise<ImageBitmap> {
  // All of a flight have dots of the same size, whatever their width
  const job = starJob(look, place);
  const key = JSON.stringify(job);
  let image = stills.get(key);
  if (!image) {
    image = new Promise((done) => {
      const id = ++count;
      waiting.set(id, (image) => done(image!));
      workerFor('still').postMessage({ do: 'still', id, job } satisfies HeavenMessage);
    });
    stills.set(key, image);
    if (stills.size > STILLS) stills.delete(stills.keys().next().value!);
  }
  return image;
}

export function cover(canvas: HTMLCanvasElement, rows: number) {
  const id = shown.get(canvas);
  if (id !== undefined) workers.star?.postMessage({ do: 'cover', id, rows } satisfies HeavenMessage);
}

export const heaven = (what: () => HeavenJob, ready: () => void) => (canvas: HTMLCanvasElement) => {
  const job = untrack(what);
  const worker = workerFor(job.what);
  const id = ++count;
  shown.set(canvas, id);
  [canvas.width, canvas.height] = job.what === 'planet' ? [job.size, job.size] : [job.width, job.height];
  const away = canvas.transferControlToOffscreen();
  waiting.set(id, () => ready());
  worker.postMessage({ do: 'add', id, job, canvas: away } satisfies HeavenMessage, [away]);
  return () => {
    waiting.delete(id);
    worker.postMessage({ do: 'remove', id } satisfies HeavenMessage);
  };
};
