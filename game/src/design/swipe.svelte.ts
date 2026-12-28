// Going from one thing to the next with a finger: it follows the finger, and glides on or back when let go.
//   const swipe = new Swipe({ ... });  put press, move, release (also for cancel) and click (capture) on the element that is swiped
//   swipe.drag: how far it is dragged right now, in pixels;  swipe.dragging: whether it is
import { isHeld } from './hold.ts';

const MOVED = 8; // pixels, before a touch counts as a swipe
const FLICK = 0.35; // pixels per millisecond

interface Options {
  /** How far apart the things are */
  step: () => number;
  /** Is there one before (-1) or after (1)? */
  has: (by: -1 | 1) => boolean;
  /** by: where to. 0: back to where it was */
  ongo: (by: -1 | 0 | 1) => void;
  isOff?: () => boolean;
  /** How far is far enough without a flick */
  enough?: number;
}

export class Swipe {
  drag = $state(0);
  dragging = $state(false);
  #touch: { id: number; from: number; last: number; at: number; speed: number } | undefined;
  #slid = false;
  #options: Options;
  constructor(options: Options) {
    this.#options = options;
  }

  press = (event: PointerEvent) => {
    this.#slid = false;
    // Two fingers are no swipe
    if (!event.isPrimary && !this.dragging) this.#touch = undefined;
    if (!event.isPrimary || this.#options.isOff?.()) return;
    this.#touch = { id: event.pointerId, from: event.clientX, last: event.clientX, at: performance.now(), speed: 0 };
  };
  move = (event: PointerEvent) => {
    const touch = this.#touch;
    if (!touch || event.pointerId !== touch.id) return;
    const x = event.clientX;
    if (!this.dragging) {
      if (isHeld()) return void (this.#touch = undefined);
      if (Math.abs(x - touch.from) < MOVED) return;
      touch.from += Math.sign(x - touch.from) * MOVED;
      this.#slid = this.dragging = true;
      (event.currentTarget as Element).setPointerCapture(event.pointerId);
    }
    const time = performance.now();
    touch.speed = 0.6 * touch.speed + (0.4 * (x - touch.last)) / Math.max(4, time - touch.at);
    touch.last = x;
    touch.at = time;
    const far = x - touch.from;
    const step = this.#options.step();
    this.drag = this.#options.has(far > 0 ? -1 : 1) ? Math.max(-step, Math.min(step, far)) : far / 4;
  };
  release = (event: PointerEvent) => {
    const touch = this.#touch;
    if (!touch || event.pointerId !== touch.id) return;
    this.#touch = undefined;
    if (!this.dragging) return;
    const far = event.clientX - touch.from;
    const speed = performance.now() - touch.at < 80 ? touch.speed : 0;
    const enough = event.type === 'pointerup' && (Math.abs(far) > (this.#options.enough ?? 110) || (Math.abs(speed) > FLICK && speed * far > 0));
    const by = far < 0 ? 1 : -1;
    this.dragging = false;
    this.drag = 0;
    this.#options.ongo(enough && this.#options.has(by) ? by : 0);
  };
  /** The end of a swipe is not a tap on what lies under the finger */
  click = (event: Event) => {
    if (this.#slid) event.stopPropagation();
    this.#slid = false;
  };
}
