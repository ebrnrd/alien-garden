// A star coming closer or going away, without ever being a small picture made large. It is drawn in several sizes on the way:
// the one on the page, a few still ones in between (stills), and the small one. Each dissolves into the next, in the dither of everything else.
//   away(plan), towards(plan): the two ways, between the edge of the huge star and the small one
//   prepareFlight(way, look): draws the stills in advance. flight(way, look): the same, and gives them as they get ready
//   paint(...): the star at one moment of its way
import { ORDER } from '../../design/motion.ts';
import { still, type StarLook, type StarPlace } from '../../engine/heavens.ts';
import { LOWER, type Plan } from './plan.ts';

const STEP = 1.8; // from one size to the next
const RAYS = 2.1; // how far a border reaches, in units of the star

/** All in pixels of the page. big: the star's radius as the page shows it, small: between two stars */
export interface Way {
  width: number;
  height: number;
  big: number;
  small: number;
  unit: number;
  /** Lowest point of the big one */
  edge: number;
  /** The middle of the small one */
  end: number;
}
/** A star's picture. x, y: where its middle is in there */
export interface Picture extends StarPlace {
  image: CanvasImageSource;
}

const limit = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
/** Between two stars, a screen has the next one at the top, the old one at the bottom and the words in the middle */
export function between(height: number) {
  const small = Math.round(limit(height * 0.075, 36, 64));
  const old = height - 146 - small;
  // On a low screen the words move up a little, clear of the old star's rays
  return { small, next: Math.round(height * 0.07) + 1.5 * small, old, words: Math.min(height / 2, old - 1.5 * small - 58) };
}
const way = ({ width, height, radius, unit }: Plan, edge: number, end: number): Way => ({ width, height, big: radius, small: between(height).small, unit: Math.min(unit, radius / 4), edge, end });
export const away = (plan: Plan) => way(plan, plan.edge, between(plan.height).old);
export const towards = (plan: Plan) => way(plan, plan.edge + LOWER, plan.height / 2);

/** How far on the way a star of this size is: 0 big, 1 small */
const along = ({ big, small }: Way, r: number) => Math.log(r / big) / Math.log(small / big);
/** The size so far on the way */
export const radiusAt = ({ big, small }: Way, k: number) => big * (small / big) ** k;
/** The middle of the star at that size. edge: if the big one's lowest point is elsewhere than planned */
export function heightAt(way: Way, r: number, edge = way.edge) {
  const k = along(way, r);
  return edge + (way.end + way.small - edge) * k - r;
}

/** The sizes in between, each only as much of the star as the screen shows on the way from the size before to the one after */
function places(way: Way): StarPlace[] {
  const count = Math.max(1, Math.round(Math.log(way.big / way.small) / Math.log(STEP)));
  return Array.from({ length: count - 1 }, (_, i) => {
    const k = (i + 1) / count;
    const radius = radiusAt(way, k);
    const unit = way.unit * (way.small / 4 / way.unit) ** k;
    const most = radius + RAYS * unit + 2;
    let [side, top, bottom] = [0, most, -most];
    for (let j = -4; j <= 4; j++) {
      const r = radiusAt(way, limit(k + j / 4 / count, 0, 1));
      const y = heightAt(way, r);
      side = Math.max(side, ((way.width / 2) * radius) / r);
      top = Math.min(top, (-y * radius) / r);
      bottom = Math.max(bottom, ((way.height - y) * radius) / r);
    }
    [side, top, bottom] = [Math.ceil(Math.min(side, most)), Math.floor(Math.max(top, -most)), Math.ceil(Math.min(bottom, most))];
    return { width: 2 * side, height: bottom - top, x: side, y: -top, radius, unit };
  });
}

export function flight(way: Way, look: StarLook) {
  const pictures: Picture[] = [];
  const all = Promise.all(places(way).map(async (place) => pictures.push({ ...place, image: await still(look, place) })));
  const result = { pictures, ready: false };
  void all.then(() => {
    pictures.sort((a, b) => b.radius - a.radius);
    result.ready = true;
  });
  return result;
}
export const prepareFlight = (way: Way, look: StarLook) => void flight(way, look);

// ---- painting. size: of a dot, in pixels
const canvases: OffscreenCanvas[] = [];
function layer(i: number, { width, height }: HTMLCanvasElement) {
  const canvas = (canvases[i] ??= new OffscreenCanvas(1, 1));
  if (canvas.width !== width || canvas.height !== height) [canvas.width, canvas.height] = [width, height];
  const context = canvas.getContext('2d')!;
  context.globalCompositeOperation = 'source-over';
  context.clearRect(0, 0, width, height);
  return context;
}
const patterns: CanvasPattern[] = [];
/** So many of 16 dots */
function dither(context: OffscreenCanvasRenderingContext2D, level: number) {
  return (patterns[level] ??= (() => {
    const tile = new OffscreenCanvas(4, 4);
    const t = tile.getContext('2d')!;
    ORDER.forEach((order, i) => order < level && t.fillRect(i % 4, Math.floor(i / 4), 1, 1));
    return context.createPattern(tile, 'repeat')!;
  })());
}
/** One picture, with its star's middle at x, y and as large as radius */
export function put(context: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, picture: Picture, x: number, y: number, radius: number, size: number) {
  const k = radius / picture.radius;
  const exact = Math.abs(k - 1) < 0.002;
  const at = (v: number) => (exact ? Math.round(v / size) : v / size);
  context.imageSmoothingEnabled = !exact;
  context.drawImage(picture.image, at(x - picture.x * k), at(y - picture.y * k), exact ? Math.round(picture.width / size) : (picture.width * k) / size, exact ? Math.round(picture.height / size) : (picture.height * k) / size);
}
/** pictures: from the largest to the smallest. Between two of them, the larger one is there for as many dots as the star has come towards its size */
export function paint(canvas: HTMLCanvasElement, pictures: Picture[], x: number, y: number, radius: number, size: number) {
  const main = canvas.getContext('2d')!;
  const i = pictures.findIndex((p) => p.radius <= radius + 0.01);
  const small = pictures[i < 0 ? pictures.length - 1 : i];
  const large = i > 0 ? pictures[i - 1] : undefined;
  const near = large ? Math.log(radius / small.radius) / Math.log(large.radius / small.radius) : 0;
  const level = Math.round(16 * limit((near - 0.1) / 0.8, 0, 1));
  if (!large || !level) return put(main, small, x, y, radius, size);
  if (near > 0.999) return put(main, large, x, y, radius, size);
  const below = layer(0, canvas);
  put(below, small, x, y, radius, size);
  below.globalCompositeOperation = 'destination-out';
  below.fillStyle = dither(below, level);
  // The page's own star ends at the screen's edge. What comes into sight beside it is there in the smaller picture
  const k = radius / large.radius / size;
  const [left, upper] = [Math.ceil(x / size - large.x * k), Math.ceil(y / size - large.y * k)];
  below.fillRect(left, upper, Math.floor(large.width * k) - 1, Math.floor(large.height * k) - 1);
  const above = layer(1, canvas);
  put(above, large, x, y, radius, size);
  above.globalCompositeOperation = 'destination-in';
  above.fillStyle = dither(above, level);
  above.fillRect(0, 0, canvas.width, canvas.height);
  main.drawImage(below.canvas, 0, 0);
  main.drawImage(above.canvas, 0, 0);
}
