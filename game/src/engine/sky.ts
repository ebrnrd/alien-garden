// The sky of a case. In the middle of the light setting it is plain. With more light, white spreads from the top left, where the light comes from;
// with less, a darker grey comes in from the other side. The same dither as in the plants.
//   paintSky(canvas, width, height, light): width and height in CSS pixels, light 0 to 100
import { LeafDeco, LeafRender } from 'virtual:engine';
import { colour } from '../design/measure.ts';
import { CASE_WIDTH, dots } from './pictures.ts';

const limit = (x: number) => Math.max(0, Math.min(1, x));

// How early each dot changes. The same for every case of one size
let field: { key: string; order: Float32Array } | undefined;

function orderOf(W: number, H: number) {
  const key = `${W}/${H}`;
  if (field?.key === key) return field.order;
  const unit = (22 * W) / CASE_WIDTH;
  const order = new Float32Array(W * H);
  for (let y = 0, o = 0; y < H; y++)
    for (let x = 0; x < W; x++, o++)
      order[o] = Math.hypot(x / W, y / H) / 1.2 + 0.22 * (LeafDeco.noise(x / unit + 5, y / unit + 5, 23) - 0.5) + (0.05 * (Math.imul(o ^ (o >>> 7), 0x9e3779b1) >>> 16)) / 65536;
  field = { key, order };
  return order;
}

export function paintSky(canvas: HTMLCanvasElement, width: number, height: number, light: number) {
  const { size } = dots(width);
  const W = Math.round(width / size);
  const H = Math.ceil(height / size);
  if (W < 1 || H < 1) return; // a window too low for any glass
  if (canvas.width !== W || canvas.height !== H) {
    canvas.width = W;
    canvas.height = H;
    canvas.style.width = `${W * size}px`;
    canvas.style.height = `${H * size}px`;
  }
  const { SCREENS, LEVELS, ink } = LeafRender;
  const { n, t } = SCREENS.dither;
  const up = limit((light - 50) / 50);
  const down = limit((50 - light) / 50);
  const context = canvas.getContext('2d')!;
  const image = context.createImageData(W, H);
  const pixels = new Uint32Array(image.data.buffer).fill(ink(colour('warm-grey')));
  if (up || down) {
    const other = ink(colour(up ? 'white' : 'dusk'));
    const order = orderOf(W, H);
    for (let y = 0, o = 0; y < H; y++)
      for (let x = 0; x < W; x++, o++) {
        const much = limit(up ? up * 2.2 - order[o] * 1.25 : down * 2 - (1 - order[o]) * 1.15);
        if (much && t[Math.round(much * LEVELS) * n * n + (y % n) * n + (x % n)]) pixels[o] = other;
      }
  }
  context.putImageData(image, 0, 0);
}
