// Looks at plants away from the page and tells how large they are and whether they suit the title screen (titlePlant.ts)
import { Case, CH, CW, GROUND, Kinds, Past, type Made, type Shape } from 'virtual:engine';
import { LIFE, MOMENT, type Size } from './titlePlant.ts';

Case.week();
const scope = self as unknown as { onmessage: (event: MessageEvent<{ key: string; art: Made }>) => void; postMessage(message: Size): void };
const canvas = new OffscreenCanvas(1, 1);

scope.onmessage = ({ data: { key, art } }) => {
  const shape = Kinds.sibling(key, art, 0) as Shape & { segs: unknown[]; plan: { leaves: unknown[] } };
  Past.picture(canvas, { key, art, v: 0, rec: LIFE, x: MOMENT, px: 1, side: 'none' });
  const { data } = canvas.getContext('2d')!.getImageData(0, 0, CW, Math.min(CH, GROUND));
  let [left, right, top, filled] = [CW, 0, GROUND, 0];
  for (let o = 3, i = 0; o < data.length; o += 4, i++) {
    if (!data[o]) continue;
    const x = i % CW;
    filled++;
    [left, right, top] = [Math.min(left, x), Math.max(right, x + 1), Math.min(top, Math.floor(i / CW))];
  }
  let crown = 0;
  for (let i = top * CW; i < Math.round(top + (GROUND - top) / 3) * CW; i++) if (data[4 * i + 3]) crown++;
  // The light of a glowing flower would be cut off at the sides of its picture
  scope.postMessage({ left, right, top, filled, crown, leaves: shape.plan.leaves.length, glows: !!shape.glow, stems: shape.segs.length });
};
