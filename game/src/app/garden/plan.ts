// Where everything stands along the garden's path. All in dots of the dither, so the soil and the plants on it share one grid.
import { CASE_HEIGHT, CASE_WIDTH, dots } from '../../engine/pictures.ts';

// From the middle of one plant to the next, and to the first one of the next star, in widths of a picture. Wide roots of neighbours can cross
const NEXT = 0.64;
const STAR = 0.88;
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
  /** Where one star ends and the next begins */
  borders: number[];
  lands: Land[];
  length: number;
}

/** stars: the star of each plant, in order. width, height: the room there is, in pixels */
export function plan(stars: number[], width: number, height: number): Plan {
  const { size, across: most } = dots(Math.min(width, (height * CASE_WIDTH) / CASE_HEIGHT));
  const across = 4 * Math.floor(most / 4); // so the room beside it is whole dots too
  const rows = Math.round((CASE_HEIGHT * across) / CASE_WIDTH);
  const half = Math.ceil(width / 2 / size);
  const middles: number[] = [];
  const borders: number[] = [];
  const lands: Land[] = [];
  let x = half;
  let from = 0;
  let first = 0;
  stars.forEach((star, i) => {
    const other = i > 0 && star !== stars[i - 1];
    if (i) {
      const step = Math.round((other ? STAR : NEXT) * across);
      const middle = x + Math.round(step / 2);
      if (other) borders.push(middle);
      if (other || i - first === MOST) {
        lands.push({ from, to: middle, first, last: i });
        [from, first] = [middle, i];
      }
      x += step;
    }
    middles.push(x);
  });
  const length = x + half;
  lands.push({ from, to: length, first, last: stars.length });
  return { size, across, rows, middles, borders, lands, length };
}
