// Where everything stands along the garden's path. All in dots of the dither, so the soil and the plants on it share one grid.
import { CASE_HEIGHT, CASE_WIDTH, dots } from '../../engine/pictures.ts';

// From the middle of one plant to the next, in widths of a picture. Wide roots of neighbours can cross
const NEXT = 0.64;
const MOST = 40; // plants on one piece of soil: a picture can't be wider than about 16,000 dots

export interface Land {
  from: number;
  to: number;
  /** The plants on it: from first up to, but not including, last */
  first: number;
  last: number;
}
export interface Plan {
  /** How large a dot is, in pixels */
  size: number;
  /** A plant's picture */
  across: number;
  rows: number;
  /** The middle of each plant */
  middles: number[];
  lands: Land[];
  length: number;
}

/** count: how many plants. width, height: the room there is, in pixels */
export function plan(count: number, width: number, height: number): Plan {
  const { size, across: most } = dots(Math.min(width, (height * CASE_WIDTH) / CASE_HEIGHT));
  const across = 4 * Math.floor(most / 4); // so the room beside it is whole dots too
  const rows = Math.round((CASE_HEIGHT * across) / CASE_WIDTH);
  const half = Math.ceil(width / 2 / size);
  const middles: number[] = [];
  const lands: Land[] = [];
  let x = half;
  let from = 0;
  let first = 0;
  const step = Math.round(NEXT * across);
  for (let i = 0; i < count; i++) {
    if (i) {
      const middle = x + Math.round(step / 2);
      if (i - first === MOST) {
        lands.push({ from, to: middle, first, last: i });
        [from, first] = [middle, i];
      }
      x += step;
    }
    middles.push(x);
  }
  const length = x + half;
  lands.push({ from, to: length, first, last: count });
  return { size, across, rows, middles, lands, length };
}
