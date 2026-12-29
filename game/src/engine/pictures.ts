// Pictures of real plants, drawn in the background so the page never stands still for them.
//   picture(job, signal): the finished picture. The same job is only drawn once. If the signal says that nobody waits for it any more, it is left out
//   With keep false it is not remembered, for large ones that are only seen for a moment
//   dots(width): how many dots of the dither fit into that width, and how large one is

import { CW } from 'virtual:engine';
import type { GuideJob } from './guide.ts';

/** A case is 160 x 216 plant pixels */
export const CASE_WIDTH = 160;
export const CASE_HEIGHT = 216;
/** A plant's canvas is wider: so much more on each side, for branches that reach over it */
export const ROOM = (CW - CASE_WIDTH) / 2;

/** The four kinds of planet that have plants so far */
export type PlanetKind = 0 | 1 | 2 | 3;

/** A plant's life, for drawing how it became. c: how well each day went, 0 to 1. m: how it was at the end of it.
    Without care and m, mistakes are made up that would lead to c: of the others only their result is known */
export interface PlantLife {
  days: { c: number; m?: Record<string, unknown> }[];
  care?: unknown;
  /** How many days it takes to grow */
  full?: number;
  /** How long it has lived, if its last day isn't over */
  len?: number;
  /** Why it stopped before it was grown */
  end?: string;
}

export interface PictureJob {
  /** Which species: star, planet, number. The same key always gives the same plant */
  key: string;
  art: PlanetKind;
  /** Which sibling of the species. 0 is the species itself */
  v: number | string;
  rec: PlantLife;
  /** Dots of the dither per plant pixel */
  px: number;
  /** At which moment of its life, in days. Without it: at the end */
  x?: number;
  /** So many dots of soil go on to each side. none: no soil at all, only the plant with its roots */
  side?: number | 'none';
  /** Only the case itself, so many dots wide, without the room beside it */
  cut?: number;
}
/** Only the soil, under many plants. from: where a plant's picture begins, in dots. at: how many dots of the same ground come before it */
export interface SoilJob {
  soil: { key: string; art: PlanetKind; v: number | string; from: number }[];
  W: number;
  H: number;
  px: number;
  at: number;
}

/** One dot has to stay visible: it is about one CSS pixel, but always a whole number of screen pixels */
export function dots(width: number) {
  const perPixel = window.devicePixelRatio || 1;
  const size = Math.max(1, Math.round(perPixel)) / perPixel;
  return { size, across: Math.max(16, Math.round(width / size)) };
}

/** How many dots of a plant's canvas come before its case, which is across dots wide */
export const room = (across: number) => Math.round((ROOM * across) / CASE_WIDTH);

/** The whole canvas of a plant whose case is that wide: how many dots it has, how many of them come before the case, and where that is in pixels.
    more(side): how many dots of soil it still needs on each side to fill side pixels beside the case. Whole repeats of the dither, so it goes on without a seam */
export function reach(width: number) {
  const { size, across } = dots(width);
  const px = across / CASE_WIDTH;
  const before = room(across);
  const all = Math.round(CW * px);
  const more = (side: number, repeat: number) => Math.max(0, Math.ceil((side / size - before) / repeat) * repeat);
  return { size, across, px, before, all, left: -before * size, width: all * size, more };
}

/** What the canvases inside node show at a place of the screen, without the sky: shown again there until the next picture is ready */
export function snapshot(node: Element, place: DOMRect): HTMLCanvasElement {
  const { size, across } = dots(place.width);
  const result = document.createElement('canvas');
  [result.width, result.height] = [across, Math.round(place.height / size)];
  const context = result.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  for (const canvas of node.querySelectorAll('canvas:not(.sky)') as NodeListOf<HTMLCanvasElement>) {
    if (!canvas.width || !canvas.height) continue;
    const { left, top, width, height } = canvas.getBoundingClientRect();
    context.drawImage(canvas, (left - place.left) / size, (top - place.top) / size, width / size, height / size);
  }
  return result;
}

const pictures = new Map<string, Promise<ImageBitmap>>();
interface Order {
  name: string;
  job: PictureJob | SoilJob | GuideJob;
  /** How many wait for it */
  wanted: number;
  done: (picture: ImageBitmap) => void;
  failed: (reason: Error) => void;
}
/** In the order they were asked for. The first one is being drawn, the others can still be left out */
let orders: Order[] = [];
let worker: Worker | undefined;

function start() {
  const w = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<{ picture?: ImageBitmap; error?: string }>) => {
    const order = orders.shift();
    if (orders.length) w.postMessage(orders[0].job);
    if (data.picture) order?.done(data.picture);
    else order?.failed(new Error(data.error));
  };
  // The worker itself could not start: nothing it was asked for will come
  w.onerror = (event) => {
    for (const order of orders) order.failed(new Error(event.message || 'The painter could not start'));
    orders = [];
  };
  return w;
}

export function picture(job: PictureJob | SoilJob | GuideJob, signal?: AbortSignal, keep = true): Promise<ImageBitmap> {
  const name = JSON.stringify(job);
  let result = pictures.get(name);
  if (!result) {
    worker ??= start();
    result = new Promise<ImageBitmap>((done, failed) => {
      orders.push({ name, job, wanted: 0, done, failed });
      if (orders.length === 1) worker!.postMessage(job);
    });
    result.catch(() => pictures.delete(name)); // so it can be tried again
    pictures.set(name, result);
    if (!keep) result.then(() => pictures.delete(name), () => {});
  }
  const order = orders.find((x) => x.name === name);
  if (order) {
    order.wanted++;
    signal?.addEventListener('abort', () => {
      if (--order.wanted || orders.indexOf(order) < 1) return;
      orders.splice(orders.indexOf(order), 1);
      pictures.delete(name);
    });
  }
  return result;
}

/** Which of these plants fills its case the most above the ground. For a place where a tiny one would look lost */
export async function fullest(jobs: PictureJob[]): Promise<number> {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const amounts: number[] = [];
  for (const image of await Promise.all(jobs.map((job) => picture({ ...job, px: 1, side: 'none' })))) {
    [canvas.width, canvas.height] = [image.width, Math.round(image.height * 0.6)];
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let amount = 0;
    for (let i = 3; i < data.length; i += 4) if (data[i]) amount++;
    amounts.push(amount);
  }
  return amounts.indexOf(Math.max(...amounts));
}
