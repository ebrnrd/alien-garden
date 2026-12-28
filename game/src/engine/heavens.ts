// The star and the planets, alive: drawn and moved in the background (heavens.worker.ts), so the page never stands still for them.
//   {@attach heaven(() => job, ready)}: on a canvas, fills it for as long as it is on the page. ready is called with the first picture.
//   Another job needs another canvas: put it in a {#key}
import { untrack } from 'svelte';
import { isCalm } from '../design/motion.ts';
import type { PlanetKind } from './pictures.ts';

export type StarHue = 'white' | 'yellow' | 'orange' | 'red' | 'blue';
/** All sizes in dots */
export type HeavenJob =
  | { what: 'planet'; star: number; planet: number; kind: PlanetKind; size: number }
  /** x, y: where its middle is, also outside the picture. unit: how large its pattern and border are at most */
  | { what: 'star'; star: number; hue: StarHue; width: number; height: number; x: number; y: number; radius: number; unit: number };
export type HeavenMessage = { do: 'add'; id: number; job: HeavenJob; canvas: OffscreenCanvas } | { do: 'remove'; id: number } | { do: 'mood'; calm: boolean; hidden: boolean };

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
