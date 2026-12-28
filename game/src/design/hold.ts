// Touching a plant with a finger: hold it for a moment, the phone buzzes, and from then on the finger touches the plant until it is lifted.
// Everything quicker stays what it is elsewhere: a swipe, scrolling, a tap. Phones that can't buzz (iPhones) still show it: start should make something move.
//   {@attach hold({ isOn, start, move, end })} on the element that holds the plant. isOn: is there something to touch at this place?
// Only for fingers. A mouse touches by passing over the plant, so it needs no such moment.
import { on } from 'svelte/events';

const WAIT = 300; // milliseconds. Shorter than the browser's own long press
const MOVED = 8; // pixels, before it is a swipe instead
const BUZZ = 25; // milliseconds

export interface Point {
  clientX: number;
  clientY: number;
}
interface Options {
  isOn: (point: Point) => boolean;
  start: (point: Point) => void;
  move: (point: Point) => void;
  end: () => void;
}

let held = false;
/** Is a finger touching a plant right now? Then nothing else may follow it (Swipe asks) */
export const isHeld = () => held;

export const hold =
  ({ isOn, start, move, end }: Options) =>
  (node: HTMLElement) => {
    let from: Point | undefined;
    let wait: ReturnType<typeof setTimeout>;
    let mine = false;
    const stop = () => {
      clearTimeout(wait);
      from = undefined;
      if (!mine) return;
      mine = held = false;
      end();
    };
    const off = [
      on(node, 'touchstart', ({ touches }) => {
        stop();
        const { clientX, clientY } = touches[0];
        const point = { clientX, clientY };
        if (touches.length > 1 || !isOn(point)) return;
        from = point;
        wait = setTimeout(() => {
          mine = held = true;
          navigator.vibrate?.(BUZZ);
          start(point);
        }, WAIT);
      }, { passive: true }),
      // These two have to be able to stop the browser: from scrolling, and from making a click of it
      on(node, 'touchmove', (event) => {
        const { clientX, clientY } = event.touches[0];
        if (mine) {
          if (event.cancelable) event.preventDefault();
          move({ clientX, clientY });
        } else if (from && Math.hypot(clientX - from.clientX, clientY - from.clientY) >= MOVED) stop();
      }, { passive: false }),
      on(node, 'touchend', (event) => {
        if (mine && event.cancelable) event.preventDefault();
        stop();
      }, { passive: false }),
      on(node, 'touchcancel', stop),
      // The browser's own long press would open a menu
      on(node, 'contextmenu', (event) => {
        if (from) event.preventDefault();
      }),
    ];
    return () => {
      stop();
      off.forEach((x) => x());
    };
  };
