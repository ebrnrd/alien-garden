// Looking closer at a plant: a double tap, or two fingers moving apart, show it twice as large around that place, and the same again four times as large. Then a drag moves the view.
// Two fingers coming together lead one step back, a double tap at the closest leads to the whole plant. While zoomed the plant can't be touched, and nothing can be swiped.
//   const zoom = new Closer({ ... });  zoom.window on the element the plant is seen through, zoom.place on the one that holds its picture (at the bottom, in the middle).
//   Put press, move, lift (also for cancel) and leave on the window or around it.
//   zoom.zoomed: whether it is;  zoom.away: also on the way back, until everything stands as usual;  zoom.level: 0 for the whole plant, then 1 and 2;  zoom.to(level);  zoom.back(): the whole plant
//   zoom.times: how many times larger it is, or will be once it arrives;  zoom.fine: the same once it has arrived (1: the whole plant), now a picture with so many times more dots is worth it;  zoom.reached: all levels above 1 it was at since the whole plant, so their pictures can be kept
import { isHeld } from '../design/hold.ts';
import { isCalm } from '../design/motion.ts';
import { CASE_HEIGHT, CASE_WIDTH } from '../engine/pictures.ts';
import { letGo } from '../game/life.svelte.ts';

/** How many times larger each step shows the plant */
export const LEVELS = [2, 4];
const MOVED = 8; // pixels, before a touch counts as a drag
const PINCH = 40; // pixels
const ARRIVED = 450; // milliseconds
const AT_ONCE = 50; // without the way there. Long enough for the page to say that it is loading, as drawing can hold it up

interface Options {
  /** Size of the window, and width of the plant's picture in it */
  size: () => { width: number; height: number; picture: number };
  isOff?: () => boolean;
  /** How many times larger it gets with each step. Usually LEVELS */
  levels?: number[];
  /** How far the view may go to the left and right of the plant's case, in plant pixels. Usually as far as the window reaches */
  beside?: () => [left: number, right: number];
}
interface Place {
  x: number;
  y: number;
}

export class Closer {
  level = $state(0);
  zoomed = $derived(this.level > 0);
  away = $state(false);
  fine = $state(1);
  reached: number[] = $state([]);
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
  get #levels() {
    return [1, ...(this.#options.levels ?? LEVELS)];
  }
  get times() {
    return this.#levels[this.level];
  }
  /** How many times larger the next level from here is, or the one before */
  #step(way: 1 | -1) {
    return this.#levels[Math.max(0, Math.min(this.#levels.length - 1, this.level + way))];
  }
  #settle = () => {
    this.fine = this.#goal[2];
    if (!this.reached.includes(this.fine)) this.reached.push(this.fine);
  };
  #home(): [number, number, number] {
    return [CASE_WIDTH / 2, CASE_HEIGHT - this.#options.size().height / 2 / this.#unit, 1];
  }
  #show() {
    if (!this.#place) return;
    const [x, y, z] = this.#view;
    const { height, picture } = this.#options.size();
    const u = this.#unit * z;
    const tall = this.#unit * CASE_HEIGHT;
    this.#place.style.transform = z === 1 && !this.#frame ? '' : `translate(${(picture / 2 - x * u).toFixed(2)}px, ${(tall - height / 2 - y * u).toFixed(2)}px) scale(${z.toFixed(3)})`;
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
    const other = z !== this.#goal[2];
    this.#goal = z === 1 ? this.#home() : [between(x, -left, CASE_WIDTH + right, width / 2 / u / z), between(y, 0, CASE_HEIGHT, height / 2 / u / z), z];
    this.level = this.#levels.indexOf(z);
    if (this.zoomed) this.away = true;
    letGo();
    // Between two levels the picture of the one before stays until it has arrived
    if (other) clearTimeout(this.#later);
    if (!this.zoomed) {
      this.fine = 1;
      this.reached = [];
    } else if (other) this.#later = setTimeout(this.#settle, isCalm() ? AT_ONCE : ARRIVED);
    if (atOnce || isCalm()) {
      this.#stop();
      this.#view = [...this.#goal];
      this.#show();
      this.#arrive();
    } else this.#frame ||= requestAnimationFrame(this.#glide);
  }
  /** Around the middle of what is seen */
  to = (level: number) => this.#look(this.#goal[0], this.#goal[1], this.#levels[level]);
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
      // One step each time, however far the fingers go
      if (wider > PINCH && this.#step(1) !== this.#goal[2]) {
        const [a, b] = [...this.#fingers.values()].map((finger) => this.spot(finger));
        this.#look((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, this.#step(1));
        this.#gap = 0;
      } else if (wider < -PINCH && this.zoomed) {
        this.#look(this.#goal[0], this.#goal[1], this.#step(-1));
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
      const next = this.#step(1);
      if (next === this.#goal[2]) this.back();
      else this.#look(...this.spot(tap), next);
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
