// Motion. Three kinds, each with its own time in tokens.css:
//   feedback   a button goes down onto its shadow          --time-press, --time-quick, in steps
//   moving     from one case or planet to the next         --time-move, gliding
//   moments    a discovery, the jump to a new star         --time-moment
// Things don't fade: they appear and vanish dot by dot, in the dither the plants are drawn with.
//   dissolve: for Svelte, <div transition:dissolve> or in:dissolve={{ time: 'moment' }}
//     It only plays if the {#if} or {#each} directly around it comes or goes, not one further out
//   dither: the same for a whole page, and turnPage(): opens one
//   appear(node): the same for a picture that is finished later than the page
//   uncover(node): the opposite, for a cover over something new
//   thin: a part of the dots goes and the rest stays, for what steps back a little: {@attach thin(6)}, and thin(16) for all of them again
//   grow: a picture grows out of a smaller one on the page, and back into it
//   lift: appears dot by dot while it moves up a little, for what a moment leads to
//   rise: a tray comes up from the bottom edge
//   slide: a sidebar comes in from its edge
//   push(): how something moves that a rising panel pushes up, for element.animate()
//   stay: what is being replaced waits underneath until the new thing has dissolved in
//   time('move'): a time from tokens.css in milliseconds, for motion that is worked out in code. 0 when less motion is wanted

import { tick } from 'svelte';
import { size } from './measure.ts';

export type Time = 'press' | 'quick' | 'move' | 'moment';

export function time(name: Time): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(`--time-${name}`).trim();
  return parseFloat(value) * (value.endsWith('ms') ? 1 : 1000) || 0;
}

// The order in which the dots of a 4 x 4 field appear (Bayer), the same as in the plants
export const ORDER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const masks: string[] = [];

/** A mask that lets through this many of 16 dots */
function mask(level: number): string {
  return (masks[level] ??= (() => {
    const dots = ORDER.map((order, i) => (order < level ? `<path d='M${i % 4} ${Math.floor(i / 4)}h1v1h-1z'/>` : '')).join('');
    return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='4' height='4' shape-rendering='crispEdges'>${dots}</svg>`)}")`;
  })());
}

// While a whole page dissolves into the next, nothing on either of them moves by itself. Trays and messages lie outside of the pages
let turning = false;
let timer: ReturnType<typeof setTimeout>;
/** change: opens another page */
export async function turnPage(change: () => void) {
  clearTimeout(timer);
  turning = true;
  change();
  await tick();
  timer = setTimeout(() => (turning = false), time('move'));
}
const isHeld = (node: Element) => turning && !!node.closest('main');

export const dissolve = (node: HTMLElement | SVGElement, options: { time?: Time; delay?: number } = {}) => (isHeld(node) ? { duration: 0 } : dither(node, options));

/** The same for a whole page. The one before waits below it with stay */
export function dither(node: HTMLElement | SVGElement, { time: name = 'move', delay = 0 }: { time?: Time; delay?: number } = {}) {
  // The dots of all things stand in one field, so what lies on top of each other opens at the same places
  const { left, top } = node.getBoundingClientRect();
  const place = `${-left % 4}px ${-top % 4}px`;
  return {
    delay,
    duration: time(name),
    tick(t: number) {
      const level = Math.round(t * 16);
      node.style.maskImage = level < 16 ? mask(level) : '';
      node.style.maskSize = level < 16 ? '4px 4px' : '';
      node.style.maskPosition = level < 16 ? place : '';
    },
  };
}

/** The same for something that is already on the page but invisible, such as a picture that has just been finished */
export function appear(node: HTMLElement, { time: name = 'move' }: { time?: Time } = {}) {
  const { duration, tick } = dither(node, { time: name });
  const from = performance.now();
  const step = () => {
    const t = duration ? Math.min(1, (performance.now() - from) / duration) : 1;
    tick(t);
    if (t < 1 && node.isConnected) requestAnimationFrame(step);
  };
  step();
  node.style.visibility = 'visible';
}

/** The opposite: something that covers the page goes away dot by dot. So a long list appears without being masked itself */
export function uncover(node: HTMLElement, { time: name = 'move' }: { time?: Time } = {}) {
  const { duration, tick } = dither(node, { time: name });
  const from = performance.now();
  const step = () => {
    const t = duration ? Math.min(1, (performance.now() - from) / duration) : 1;
    tick(1 - t);
    if (t < 1 && node.isConnected) requestAnimationFrame(step);
    else node.style.visibility = 'hidden';
  };
  node.style.visibility = 'visible';
  step();
}

const levels = new WeakMap<Element, number>();
/** Shows so many of 16 dots from now on, and gets there dot by dot */
export const thin = (goal: number) => (node: HTMLElement) => {
  const start = levels.get(node) ?? 16;
  if (start === goal) return;
  const { duration, tick } = dither(node);
  const from = performance.now();
  let frame = 0;
  const step = () => {
    const t = duration ? Math.min(1, (performance.now() - from) / duration) : 1;
    const level = Math.round(start + (goal - start) * t);
    levels.set(node, level);
    tick(level / 16);
    if (t < 1) frame = requestAnimationFrame(step);
  };
  step();
  return () => cancelAnimationFrame(frame);
};

/** Something opens at its place and pushes what stands above it. Its element may have no padding of its own: that can't shrink, and would jump */
export const unfold = (node: HTMLElement, { time: name = 'move' }: { time?: Time } = {}) => {
  const height = node.offsetHeight;
  return { duration: time(name), easing: glide, css: (t: number) => `height: ${t * height}px; overflow: hidden` };
};

/** Whoever asks their device for less motion */
export const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const glide = (t: number) => 1 - (1 - t) ** 3;

/** A picture on the page, or the place where one was */
export type Small = Pick<Element, 'getBoundingClientRect'>;
/** from: the smaller picture of the same shape, asked again on the way back */
export function grow(node: HTMLElement, { from }: { from: () => Small | undefined }) {
  if (isHeld(node)) return { duration: 0 };
  const small = from()?.getBoundingClientRect();
  if (!small?.width) return dissolve(node);
  const large = node.getBoundingClientRect();
  const k = small.width / large.width;
  return {
    duration: 1.5 * time('move'),
    easing: glide,
    css: (t: number) => `transform-origin: 0 0; transform: translate(${(1 - t) * (small.left - large.left)}px, ${(1 - t) * (small.bottom - large.top - large.height * k)}px) scale(${k + (1 - k) * t}); clip-path: inset(0 ${-100 * t ** 3}%)`, // what hangs out at the sides comes last
  };
}

export const rise = (_: HTMLElement) => ({ duration: time('move'), easing: glide, css: (t: number) => `translate: 0 ${(1 - t) * 100}%` });

/** Dot by dot, and from a little further down */
export const lift = (node: HTMLElement, options: { time?: Time; delay?: number } = {}) => {
  const way = size('space-24');
  return { ...dither(node, options), css: (t: number) => `translate: 0 ${Math.round((1 - glide(t)) * way)}px` };
};

export const slide = (_: HTMLElement, { side }: { side: 'left' | 'right' }) => ({ duration: time('move'), easing: glide, css: (t: number) => `translate: ${(side === 'left' ? -1 : 1) * (1 - t) * 100}% 0` });

/** The same time and pace as rise */
export const push = (): KeyframeAnimationOptions => ({ duration: time('move'), easing: 'cubic-bezier(0.33, 1, 0.68, 1)' });

export const stay = (_: HTMLElement, { time: name = 'move' }: { time?: Time } = {}) => ({ duration: time(name) });
