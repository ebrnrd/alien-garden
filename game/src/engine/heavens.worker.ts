// Draws stars or planets away from the page, and keeps them moving. It runs once for each, and once more for stills (heavens.ts). All planets share one clock, so one looks the same in every size.
import { Planet, PlanetRules, Star, type Moving } from 'virtual:heavens';
import type { HeavenAnswer, HeavenJob, HeavenMessage } from './heavens.ts';

const EVERY = 1000 / 14; // the small dots of the dither look calmer at a few pictures per second
const STILL = 20; // the moment that is shown when less motion is wanted
const KEPT = 16; // finished ones that are remembered: for coming back to the page, and those prepared for it

const scope = self as unknown as { onmessage: (event: MessageEvent<HeavenMessage>) => void; postMessage(message: HeavenAnswer, moved?: Transferable[]): void };
interface Body {
  id: number;
  job: HeavenJob;
  canvas: OffscreenCanvas;
  view?: Moving;
  /** So many rows at the top can't be seen */
  covered?: number;
}
const bodies = new Map<number, Body>();
const views = new Map<string, Moving>();
let early: HeavenJob[] = []; // to be prepared when nothing else has to be done
let calm = false;
let hidden = false;
let timer: ReturnType<typeof setTimeout> | undefined;

// What the planets of each old kind are like, in the words of the generator. Labels it doesn't know, or that contradict each other there, are left to its climate
const KINDS: { climate: Record<'temp' | 'water' | 'hum' | 'light', string>; labels: string[]; fixed?: Record<string, unknown> }[] = [
  { climate: { temp: 'hot', water: 'waterlogged', hum: 'saturated', light: 'bright' }, labels: ['rain'] },
  { climate: { temp: 'mild', water: 'moderate', hum: 'humid', light: 'partial' }, labels: ['fog', 'flares'], fixed: { shade: 'wide' } },
  { climate: { temp: 'mild', water: 'dry', hum: 'moderate', light: 'bright' }, labels: ['light', 'winds'] },
  { climate: { temp: 'cold', water: 'moderate', hum: 'humid', light: 'deep shade' }, labels: ['locked', 'winds', 'fog'] },
];

function make(job: HeavenJob): Moving {
  const key = JSON.stringify(job);
  let view = views.get(key);
  if (!view) {
    if (job.what === 'planet') {
      const { kind } = job;
      const [about, seed] = typeof kind === 'number' ? [KINDS[kind], job.star * 13 + job.planet * 5] : [kind, kind.seed];
      view = Planet.view(PlanetRules.propose({ ...about, colour: 'hint' }, seed, 1)[0].spec, job.size, 512);
    }
    else view = Star.view({ ...job.look }, job.width, job.height, job.x, job.y, job.radius, job.unit);
  }
  // The latest one goes to the end, the oldest one is forgotten
  views.delete(key);
  views.set(key, view);
  if (views.size > KEPT) views.delete(views.keys().next().value!);
  return view;
}
function draw({ view, canvas, covered }: Body, time: number) {
  view!.draw(time, covered);
  const context = canvas.getContext('2d')!;
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(view!.canvas, 0, 0);
}
function work() {
  timer = undefined;
  const from = performance.now();
  const time = calm ? STILL : from / 1000;
  const next = [...bodies.values()].find((body) => !body.view);
  if (!next && !hidden && !calm) for (const body of bodies.values()) if (body.view) draw(body, time);
  // Preparing one takes a while, so only one at a time, and nothing moves until all are there
  if (next) {
    next.view = make(next.job);
    draw({ ...next, covered: 0 }, time); // the first one whole, so there is something at the top when it comes into sight
    scope.postMessage({ id: next.id });
  }
  else if (early.length) make(early.shift()!).draw(time); // the first drawing takes the longest
  if (next || early.length || (!calm && !hidden && bodies.size)) timer = setTimeout(work, next || early.length ? 0 : Math.max(0, EVERY - (performance.now() - from)));
}

scope.onmessage = ({ data }) => {
  if (data.do === 'add') bodies.set(data.id, { id: data.id, job: data.job, canvas: data.canvas });
  else if (data.do === 'prepare') early = data.jobs;
  else if (data.do === 'still') {
    // Drawn once and given away. The view behind it is large, so it isn't kept
    const { id, job } = data;
    if (job.what !== 'star') return;
    const view = Star.view({ ...job.look }, job.width, job.height, job.x, job.y, job.radius, job.unit);
    view.draw(performance.now() / 1000);
    const image = (view.canvas as unknown as OffscreenCanvas).transferToImageBitmap();
    return scope.postMessage({ id, image }, [image]);
  } else if (data.do === 'cover') {
    const body = bodies.get(data.id);
    if (body) body.covered = data.rows;
  } else if (data.do === 'remove') bodies.delete(data.id);
  else ({ calm, hidden } = data);
  timer ??= setTimeout(work, 0);
};
