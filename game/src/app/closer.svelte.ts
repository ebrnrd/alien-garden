// Looking closer at a plant: a double tap, or two fingers moving apart, show it twice as large around that place. Then a drag moves the view.
// The same again, or two fingers coming together, lead back. While zoomed the plant can't be touched, and nothing can be swiped.
//   const zoom = new Closer({ ... });  zoom.window on the element the plant is seen through, zoom.place on the one that holds its picture (at the bottom, in the middle).
//   Put press, move, lift (also for cancel) and leave on the window or around it.
//   zoom.zoomed: whether it is;  zoom.away: also on the way back, until everything stands as usual;  zoom.fine: it has arrived, now a picture with more dots is worth it;  zoom.back(): the whole plant
import { isHeld } from '../design/hold.ts';
import { isCalm } from '../design/motion.ts';
import { CASE_HEIGHT, CASE_WIDTH } from '../engine/pictures.ts';
import { letGo } from '../game/life.svelte.ts';

export const TIMES = 2;
const MOVED = 8; // pixels, before a touch counts as a drag
const PINCH = 40; // pixels
const ARRIVED = 450; // milliseconds

interface Options {
  /** Size of the window, and width of the plant's picture in it */
  size: () => { width: number; height: number; picture: number };
  isOff?: () => boolean;
  /** How many times larger it gets. Usually TIMES */
  times?: () => number;
  /** How far the plant's picture stands right of the window's middle, and above its bottom, in pixels. Usually 0 */
  off?: () => [right: number, up: number];
  /** How far the view may go to the left and right of the plant's case, in plant pixels. Usually as far as the window reaches */
  beside?: () => [left: number, right: number];
}
interface Place {
  x: number;
  y: number;
}

export class Closer {
  zoomed = $state(false);
  away = $state(false);
  fine = $state(false);
  #options: Options;
  #window: HTMLElement | undefined;
  #place: HTMLElement | undefined;
  /** Which point of the picture (in plant pixels) stands in the middle of the window, and how many times larger. The goal is where it glides to */
  #view: [number, number, number];
  #goal: [number, number, number];
  #frame = 0;
  #later: ReturnType<typeof setTimeout> | undefined;
  #fingers = new Map<number, Place>();
  #down: (Place & { fromX: number; fromY: number; far: number }) | undefined;
  #lastTap: (Place & { at: number }) | undefined;
  #gap = 0;

  constructor(options: Options) {
    this.#options = options;
    this.#view = this.#home();
    this.#goal = this.#home();
  }

  window = (node: HTMLElement) => {
    this.#window = node;
  };
  place = (node: HTMLElement) => {
    this.#place = node;
    return () => {
      this.#stop();
      clearTimeout(this.#later);
    };
  };

  // ---- the view
  get #unit() {
    return this.#options.size().picture / CASE_WIDTH;
  }
  get #off() {
    return this.#options.off?.() ?? [0, 0];
  }
  get #times() {
    return this.#options.times?.() ?? TIMES;
  }
  #home(): [number, number, number] {
    const [right, up] = this.#off;
    return [CASE_WIDTH / 2 - right / this.#unit, CASE_HEIGHT + (up - this.#options.size().height / 2) / this.#unit, 1];
  }
  #show() {
    if (!this.#place) return;
    const [x, y, z] = this.#view;
    const { height, picture } = this.#options.size();
    const u = this.#unit * z;
    const [right, up] = this.#off;
    const tall = this.#unit * CASE_HEIGHT;
    this.#place.style.transform = z === 1 && !this.#frame ? '' : `translate(${(picture / 2 - right - x * u).toFixed(2)}px, ${(tall + up - height / 2 - y * u).toFixed(2)}px) scale(${z.toFixed(3)})`;
  }
  #glide = () => {
    let far = 0;
    this.#view = this.#view.map((v, i) => {
      far += Math.abs(this.#goal[i] - v);
      return v + (this.#goal[i] - v) * 0.2;
    }) as [number, number, number];
    this.#frame = far < 0.02 ? 0 : requestAnimationFrame(this.#glide);
    if (!this.#frame) this.#view = [...this.#goal];
    this.#show();
    this.#arrive();
  };
  #arrive() {
    if (!this.#frame && !this.zoomed) this.away = false;
  }
  #stop() {
    cancelAnimationFrame(this.#frame);
    this.#frame = 0;
  }
  #look(x: number, y: number, z: number, atOnce = false) {
    const { width, height } = this.#options.size();
    const u = this.#unit;
    const between = (v: number, from: number, to: number, half: number) => (to - from < 2 * half ? (from + to) / 2 : Math.max(from + half, Math.min(to - half, v)));
    const free = Math.max(0, (width / u - CASE_WIDTH) / 2); // the window may be wider than the picture
    const [left, right] = this.#options.beside?.() ?? [free, free];
    this.#goal = z === 1 ? this.#home() : [between(x, -left, CASE_WIDTH + right, width / 2 / u / z), between(y, 0, CASE_HEIGHT, height / 2 / u / z), z];
    this.zoomed = z > 1;
    if (this.zoomed) this.away = true;
    letGo();
    if (this.zoomed) this.#later ??= setTimeout(() => (this.fine = true), isCalm() ? 0 : ARRIVED);
    else {
      clearTimeout(this.#later);
      this.#later = undefined;
      this.fine = false;
    }
    if (atOnce || isCalm()) {
      this.#stop();
      this.#view = [...this.#goal];
      this.#show();
      this.#arrive();
    } else this.#frame ||= requestAnimationFrame(this.#glide);
  }
  back = (atOnce = false) => this.#look(0, 0, 1, atOnce);
  /** Another plant or another size: the whole view, at once */
  reset() {
    this.#fingers.clear();
    this.#down = this.#lastTap = undefined;
    this.back(true);
  }

  // ---- touch
  /** A place of the page, in plant pixels */
  spot({ x, y }: Place): [number, number] {
    const frame = this.#window!.getBoundingClientRect();
    const { width, height } = this.#options.size();
    const k = 1 / this.#unit / this.#view[2];
    return [this.#view[0] + (x - frame.left - width / 2) * k, this.#view[1] + (y - frame.top - height / 2) * k];
  }
  #apart() {
    const [a, b] = [...this.#fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  press = (event: PointerEvent) => {
    if (event.isPrimary) this.#fingers.clear(); // a swipe may have taken the last one away
    if (this.#options.isOff?.() || (event.target as Element).closest('button')) return;
    const { clientX: x, clientY: y } = event;
    this.#fingers.set(event.pointerId, { x, y });
    // This one moves the view
    if (this.zoomed) {
      event.stopPropagation();
      (event.currentTarget as Element).setPointerCapture(event.pointerId);
    }
    if (this.#fingers.size === 2) {
      this.#gap = this.#apart();
      this.#down = this.#lastTap = undefined;
      letGo();
    } else this.#down = { x, y, fromX: x, fromY: y, far: 0 };
  };
  move = (event: PointerEvent) => {
    const { clientX: x, clientY: y } = event;
    if (this.#fingers.has(event.pointerId)) this.#fingers.set(event.pointerId, { x, y });
    if (this.#fingers.size === 2) {
      const wider = this.#gap ? this.#apart() - this.#gap : 0;
      if (wider > PINCH && !this.zoomed) {
        const [a, b] = [...this.#fingers.values()].map((finger) => this.spot(finger));
        this.#look((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, this.#times);
        this.#gap = 0;
      } else if (wider < -PINCH && this.zoomed) {
        this.back();
        this.#gap = 0;
      }
      return;
    }
    const down = this.#down;
    if (!down) return;
    const [dx, dy] = [x - down.x, y - down.y];
    Object.assign(down, { x, y, far: down.far + Math.abs(dx) + Math.abs(dy) });
    const [goalX, goalY, z] = this.#goal;
    if (down.far >= MOVED && this.zoomed) this.#look(goalX - dx / this.#unit / z, goalY - dy / this.#unit / z, z, true);
  };
  lift = (event: PointerEvent) => {
    letGo();
    this.#fingers.delete(event.pointerId);
    if (!this.#fingers.size) this.#gap = 0;
    const down = this.#down;
    const last = this.#lastTap;
    const tap = event.type === 'pointerup' && !isHeld() && down && down.far < MOVED ? { at: performance.now(), x: down.fromX, y: down.fromY } : undefined;
    this.#down = undefined;
    if (tap && last && tap.at - last.at < 320 && Math.hypot(tap.x - last.x, tap.y - last.y) < 30) {
      this.#lastTap = undefined;
      if (this.zoomed) this.back();
      else this.#look(...this.spot(tap), this.#times);
    } else this.#lastTap = tap;
  };
  /** Without a drag of its own, the mouse can be let go somewhere else */
  leave = (event: PointerEvent) => {
    letGo();
    if (event.pointerType !== 'mouse' || this.zoomed) return;
    this.#fingers.delete(event.pointerId);
    this.#down = undefined;
  };
}
