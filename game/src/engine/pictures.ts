// Pictures of real plants, drawn in the background so the page never stands still for them.
//   picture(job, signal): the finished picture. The same job is only drawn once. If the signal says that nobody waits for it any more, it is left out
//   With keep false it is not remembered, for large ones that are only seen for a moment. With ahead true nobody is waiting yet: it is drawn once nothing else is left
//   dots(width): how many dots of the dither fit into that width, and how large one is

import { CW, type Made } from 'virtual:engine';
import type { GuideJob } from './guide.ts';

/** A case is 160 x 216 plant pixels */
export const CASE_WIDTH = 160;
export const CASE_HEIGHT = 216;
/** A plant's canvas is wider: so much more on each side, for branches that reach over it */
export const ROOM = (CW - CASE_WIDTH) / 2;

export type { Made };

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
  art: Made;
  /** Which sibling of the species. 0 is the species itself */
  v: number | string;
  rec: PlantLife;
  /** Dots of the dither per plant pixel */
  px: number;
  /** At which moment of its life, in days. Without it: at the end */
  x?: number;
  /** So many dots of soil go on to each side. none: no soil at all, only the plant with its roots */
  side?: number | 'none';
  /** The soil is all black, without grey */
  black?: boolean;
  /** Only the case itself, so many dots wide, without the room beside it */
  cut?: number;
}
/** Only the soil, under many plants. from: where a plant's picture begins, in dots. at: how many dots of the same ground come before it */
export interface SoilJob {
  soil: { key: string; art: Made; v: number | string; from: number }[];
  W: number;
  H: number;
  px: number;
  at: number;
}

/** One dot has to stay visible: it is about one CSS pixel, but always a whole number of screen pixels. */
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
  /** Only in case it is needed soon */
  ahead: boolean;
  done: (picture: ImageBitmap) => void;
  failed: (reason: Error) => void;
}

/** Draws one picture after the other, in the order they were asked for. The first of the orders is being drawn, the others can still be left out */
class Painter {
  orders: Order[] = [];
  worker: Worker | undefined;

  start() {
    const w = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
    w.onmessage = ({ data }: MessageEvent<{ picture?: ImageBitmap; error?: string }>) => {
      const order = this.orders.shift();
      const urgent = this.orders.findIndex((x) => !x.ahead);
      if (urgent > 0) this.orders.unshift(...this.orders.splice(urgent, 1));
      if (this.orders.length) w.postMessage(this.orders[0].job);
      if (data.picture) order?.done(data.picture);
      else order?.failed(new Error(data.error));
    };
    // The worker itself could not start: nothing it was asked for will come
    w.onerror = (event) => {
      for (const order of this.orders) order.failed(new Error(event.message || 'The painter could not start'));
      this.orders = [];
    };
    return w;
  }

  add(order: Order) {
    this.worker ??= this.start();
    this.orders.push(order);
    if (this.orders.length === 1) this.worker.postMessage(order.job);
  }
}
/** The guide has its own, so that its pictures can be drawn ahead without a plant ever waiting for them */
const plants = new Painter();
const guide = new Painter();

export function picture(job: PictureJob | SoilJob | GuideJob, signal?: AbortSignal, keep = true, ahead = false): Promise<ImageBitmap> {
  const painter = 'guide' in job ? guide : plants;
  const name = JSON.stringify(job);
  let result = pictures.get(name);
  if (!result) {
    result = new Promise<ImageBitmap>((done, failed) => painter.add({ name, job, wanted: 0, ahead, done, failed }));
    result.catch(() => pictures.delete(name)); // so it can be tried again
    pictures.set(name, result);
    if (!keep) result.then(() => pictures.delete(name), () => {});
  }
  const order = painter.orders.find((x) => x.name === name);
  if (order) {
    order.wanted++;
    order.ahead &&= ahead;
    signal?.addEventListener('abort', () => {
      if (--order.wanted || painter.orders.indexOf(order) < 1) return;
      painter.orders.splice(painter.orders.indexOf(order), 1);
      pictures.delete(name);
    });
  }
  return result;
}
