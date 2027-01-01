// Where everything stands along the garden's path. All in dots of the dither, so the soil and the plants on it share one grid.
import { CASE_HEIGHT, CASE_WIDTH, dots } from '../../engine/pictures.ts';

// From the middle of one plant to the next, in widths of a picture. Wide roots of neighbours can cross
const NEXT = 0.64;
const EDGE = 0.8; // the same, from the middle of the last plant to where a short path ends
const LIFT = 0.3; // how much of the room that the smaller plants leave lies below them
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
  /** How many times larger looking closer shows a plant: always twice as large as one that fills the page */
  times: number;
  /** So much black lies below the soil's picture */
  lift: number;
  /** A plant's picture */
  across: number;
  rows: number;
  /** From the middle of one plant to the next */
  step: number;
  /** The middle of each plant */
  middles: number[];
  lands: Land[];
  length: number;
}

/** count: how many plants. width, height: the room there is, in pixels.
    short: the path ends soon after the first and last plant, which then can't stand in the middle. Otherwise every plant can */
export function plan(count: number, width: number, height: number, short: boolean): Plan {
  const full = Math.min(width, (height * CASE_WIDTH) / CASE_HEIGHT);
  const { size, across: most } = dots(full);
  // Smaller than the page allows, so several are seen at once: half as large on a phone, two thirds where the page is wide
  const times = width < 1.5 * full ? 4 : 3;
  const across = 4 * Math.floor((2 * most) / times / 4); // so the room beside it is whole dots too
  const rows = Math.round((CASE_HEIGHT * across) / CASE_WIDTH);
  const lift = Math.max(0, Math.round(LIFT * (height / size - rows)));
  const half = Math.ceil(width / 2 / size);
  const middles: number[] = [];
  const lands: Land[] = [];
  let from = 0;
  let first = 0;
  const step = Math.round(NEXT * across);
  // Beside the last plant there is always enough path for looking closer at it
  const edge = short ? Math.min(half, Math.max(Math.round(EDGE * across), Math.ceil(half / times))) : half;
  // A few plants that don't fill the page stand in its middle
  const before = Math.max(edge, Math.ceil(half - (Math.max(0, count - 1) * step) / 2));
  let x = before;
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
  const length = x + before;
  lands.push({ from, to: length, first, last: count });
  return { size, times, lift, step, across, rows, middles, lands, length };
}
