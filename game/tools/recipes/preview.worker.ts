// Draws planets away from the page (previews.ts), so its sliders never wait for them.
import { Planet, Star, type Moving } from 'virtual:heavens';

/** First the canvases, then the planets every time they change, as text. { star: its look } is a star */
const view = (spec: Record<string, unknown>, width: number) => ('star' in spec ? Star.view(spec.star as Record<string, unknown>, width, width, width / 2, width / 2, width * 0.3) : Planet.view(spec, width, 512));
export type PreviewMessage = { canvases: OffscreenCanvas[]; still: boolean } | { specs: string[] } | { hidden: boolean };
const EVERY = 80; // milliseconds between two pictures

const scope = self as unknown as { onmessage: (event: MessageEvent<PreviewMessage>) => void };
let canvases: OffscreenCanvas[] = [];
let specs: string[] = [];
let still = false;
let hidden = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const made: { spec: string; view: Moving }[] = [];

function show(i: number) {
  const { view } = made[i];
  view.draw(still ? 20 : performance.now() / 1000);
  const context = canvases[i].getContext('2d')!;
  context.clearRect(0, 0, canvases[i].width, canvases[i].height);
  context.drawImage(view.canvas, 0, 0);
}
function work() {
  timer = undefined;
  const from = performance.now();
  const next = specs.findIndex((spec, i) => made[i]?.spec !== spec);
  // One at a time, so that newer ones can come in between
  if (next >= 0) {
    made[next] = { spec: specs[next], view: view(JSON.parse(specs[next]) as Record<string, unknown>, canvases[next].width) };
    show(next);
  } else if (still || hidden) return;
  else made.forEach((_, i) => show(i));
  timer = setTimeout(work, next >= 0 ? 0 : Math.max(5, EVERY - (performance.now() - from)));
}
scope.onmessage = ({ data }) => {
  if ('canvases' in data) ({ canvases, still } = data);
  else if ('specs' in data) specs = data.specs;
  else hidden = data.hidden;
  if (canvases.length) timer ??= setTimeout(work, 0);
};
