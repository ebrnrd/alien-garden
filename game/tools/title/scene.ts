// One picture of plants and ground over the whole page, in dots of the dither. The title stands behind it.
//   day:   the game's own colours, on dark soil
//   white: as in the Figma drawing: black sky, plants and ground drawn in light dots only
//   night: black sky, light ground, plants in their colours
import { CW, GROUND } from 'virtual:engine';
import { picture } from '../../src/engine/pictures.ts';
import { ORDER } from '../../src/design/motion.ts';
import { jobOf, madeBy } from './plants.ts';

export type Paint = 'day' | 'white' | 'night';
export interface Scene {
  W: number;
  H: number;
  day: ImageData;
  white: ImageData;
  night: ImageData;
}
/** x: where it stands, as a part of the width */
export interface Standing {
  key: string;
  x: number;
}
const LIGHT = 0xffcfcfdb; // the warm grey, as the canvas keeps it
const BLACK = 0xff000000;
const AROUND = 2;

const brightness = (c: number) => 0.3 * (c & 255) + 0.59 * ((c >> 8) & 255) + 0.11 * ((c >> 16) & 255);
function dataOf(image: ImageBitmap) {
  const canvas = new OffscreenCanvas(image.width, image.height);
  const context = canvas.getContext('2d')!;
  context.drawImage(image, 0, 0);
  return new Uint32Array(context.getImageData(0, 0, image.width, image.height).data.buffer);
}
/** A plant in light dots only: whatever is darker than the dots around it becomes black. So every pattern stays, and every even part becomes light */
function inWhite(from: Uint32Array, w: number, h: number) {
  const to = new Uint32Array(from.length);
  for (let y = 0, o = 0; y < h; y++)
    for (let x = 0; x < w; x++, o++) {
      if (!from[o]) continue;
      let sum = 0;
      let count = 0;
      for (let v = Math.max(0, y - AROUND); v <= Math.min(h - 1, y + AROUND); v++)
        for (let u = Math.max(0, x - AROUND); u <= Math.min(w - 1, x + AROUND); u++) {
          const c = from[v * w + u];
          if (c) [sum, count] = [sum + brightness(c), count + 1];
        }
      to[o] = brightness(from[o]) >= sum / count - 4 ? LIGHT : BLACK;
    }
  return to;
}

/** ground: in which row. px: dots per plant pixel. end: in which row the soil has become black */
export async function paint(plants: Standing[], W: number, H: number, ground: number, px: number, end: number): Promise<Scene> {
  const above = Math.round(GROUND * px);
  const top = ground - above;
  const places = plants.map(({ key, x }) => ({ key, left: Math.round(x * W - (CW * px) / 2) }));
  const soilImage = await picture({ soil: places.map(({ key, left }) => ({ key, art: madeBy(key), v: 0, from: left })), W, H: end - top, px, at: 0 }, undefined, false);
  const images = await Promise.all(places.map(({ key }) => picture(jobOf(key, px), undefined, false)));
  const soil = dataOf(soilImage);
  const make = () => new ImageData(W, H);
  const scene: Scene = { W, H, day: make(), white: make(), night: make() };
  const [day, white, night] = [scene.day, scene.white, scene.night].map((d) => new Uint32Array(d.data.buffer));
  const buried = new Uint8Array(W * H);
  for (let y = Math.max(0, top); y < H; y++)
    for (let x = 0, o = y * W; x < W; x++, o++) {
      let c = y < end ? soil[(y - top) * W + x] : BLACK;
      if (!c) continue;
      if (((y - ground) / (end - ground)) * 1.4 - 0.4 > (ORDER[(y & 3) * 4 + (x & 3)] + 0.5) / 16) c = BLACK;
      buried[o] = 1;
      day[o] = c;
      white[o] = night[o] = brightness(c) > 12 ? LIGHT : BLACK;
    }
  images.forEach((image, i) => {
    const [w, h] = [image.width, image.height];
    const own = dataOf(image);
    const pale = inWhite(own, w, h);
    const each = (see: (o: number, from: number, x: number, y: number) => void) => {
      for (let y = Math.max(0, -top); y < h && y + top < H; y++)
        for (let x = Math.max(0, -places[i].left); x < w && x + places[i].left < W; x++) if (own[y * w + x]) see((y + top) * W + x + places[i].left, y * w + x, x + places[i].left, y + top);
    };
    // Light roots would be lost in light soil: they get a black edge
    each((o, _, x, y) => {
      if (!buried[o]) return;
      for (let v = -2; v <= 2; v++) for (let u = -2; u <= 2; u++) if (x + u >= 0 && x + u < W && y + v < H && buried[o + v * W + u]) white[o + v * W + u] = night[o + v * W + u] = BLACK;
    });
    each((o, from) => {
      day[o] = own[from];
      white[o] = pale[from];
      night[o] = own[from];
    });
  });
  return scene;
}
