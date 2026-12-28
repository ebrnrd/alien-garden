// Pictures of real plants, drawn in the background so the page never stands still for them.
//   picture(job): the finished picture. The same job is only drawn once
//   dots(width): how many dots of the dither fit into that width, and how large one is

/** A case is 160 x 216 plant pixels */
export const CASE_WIDTH = 160;
export const CASE_HEIGHT = 216;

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
  /** So many dots of soil go on to each side */
  side?: number;
}

/** One dot has to stay visible: it is about one CSS pixel, but always a whole number of screen pixels */
export function dots(width: number) {
  const perPixel = window.devicePixelRatio || 1;
  const size = Math.max(1, Math.round(perPixel)) / perPixel;
  return { size, across: Math.max(16, Math.round(width / size)) };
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
const waiting = new Map<number, { done: (picture: ImageBitmap) => void; failed: (reason: Error) => void }>();
let worker: Worker | undefined;
let count = 0;

function start() {
  const w = new Worker(new URL('./painter.worker.ts', import.meta.url), { type: 'module' });
  w.onmessage = ({ data }: MessageEvent<{ id: number; picture?: ImageBitmap; error?: string }>) => {
    const job = waiting.get(data.id);
    waiting.delete(data.id);
    if (data.picture) job?.done(data.picture);
    else job?.failed(new Error(data.error));
  };
  // The worker itself could not start: nothing it was asked for will come
  w.onerror = (event) => {
    for (const job of waiting.values()) job.failed(new Error(event.message || 'The painter could not start'));
    waiting.clear();
  };
  return w;
}

export function picture(job: PictureJob): Promise<ImageBitmap> {
  const name = JSON.stringify(job);
  let result = pictures.get(name);
  if (!result) {
    worker ??= start();
    const id = ++count;
    result = new Promise<ImageBitmap>((done, failed) => {
      waiting.set(id, { done, failed });
      worker!.postMessage({ id, job });
    });
    result.catch(() => pictures.delete(name)); // so it can be tried again
    pictures.set(name, result);
  }
  return result;
}
