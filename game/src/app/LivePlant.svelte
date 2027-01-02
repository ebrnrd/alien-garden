<!-- A plant whose life is over, large and alive: a finger that holds it touches it (design/hold.ts), a mouse by passing over it.
     First its picture is shown, until the plant itself is ready. The soil goes on for side pixels to the left and right. Fills its box, which has the shape of a case.
     day: shows it at that moment of its life instead of at the end.
     handy: comes alive at once, and a finger touches it right away, without holding first. Where nothing has to scroll.
     black: the soil is all black, without grey.
     soil: the surface of its soil, if it is known. Then the soil is there at once, without a picture of the plant, and the plant appears on it dot by dot once it is ready.
     zoomable: a double tap or two fingers look closer (closer.svelte.ts).
     corner: something in the bottom right corner, such as whose plant it is. It goes while the plant is looked at from closer.
     bare: only the plant itself, for the garden, which shows its picture and the soil until then and hears about touches itself. -->
<script lang="ts">
  import { CH, Kinds, LeafRender, Past, PlantView, type Surface, type View } from 'virtual:engine';
  import { untrack, type Snippet } from 'svelte';
  import { hold } from '../design/hold.ts';
  import { appear, dissolve, isCalm, time, uncover } from '../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, picture, reach } from '../engine/pictures.ts';
  import type { Look } from '../game/catalogue.svelte.ts';
  import { brush, letGo, nudge } from '../game/life.svelte.ts';
  import CloserButtons from './CloserButtons.svelte';
  import { Closer } from './closer.svelte.ts';

  interface Props {
    look: Look;
    width: number;
    side?: number;
    /** In days. Infinity: the end, but it can be moved */
    day?: number;
    /** Comes alive later than others, in milliseconds */
    wait?: number;
    /** What was seen of it before, shown until its picture is ready */
    first?: HTMLCanvasElement;
    /** Not seen yet: it is made, but doesn't move */
    resting?: boolean;
    bare?: boolean;
    handy?: boolean;
    black?: boolean;
    soil?: Surface;
    zoomable?: boolean;
    /** How high the plant is seen when it is zoomed. More than its own height: there is sky above it */
    high?: number;
    corner?: Snippet;
    /** It is alive now */
    onready?: (view: View) => void;
  }
  let { look, width, side = 0, day, wait = 0, first, resting = false, bare = false, handy = false, black = false, soil, zoomable = false, high, corner, onready }: Props = $props();
  // Pages look twice a second whether something changed. Only another plant counts here
  const what = $derived(look);
  const PERFECT = { days: [{ c: 1 }] };
  const { size, across, px, before: room, all, more: fill } = $derived(reach(width));
  const repeat = LeafRender.SCREENS.dither.n; // whole repeats of the dither, so it goes on without a seam
  const beside = $derived(fill(side, repeat));
  const rows = $derived(Math.round(CASE_HEIGHT * px));

  let still: HTMLCanvasElement;
  let place: HTMLElement;
  let player: ReturnType<typeof Past.player> | undefined = $state.raw();
  const view = $derived(player?.v);
  let drawn = false;
  /** Another plant is ready: the one before goes dot by dot while it comes */
  function leave() {
    const old = still.cloneNode() as HTMLCanvasElement;
    old.getContext('2d')!.drawImage(still, 0, 0);
    still.before(old);
    uncover(old);
    setTimeout(() => old.remove(), 2 * time('move'));
  }

  $effect(() => {
    const { species, planet, sibling, life = PERFECT } = what;
    const [scale, more] = [px, beside];
    const [moment, playable, later] = untrack(() => [day, day !== undefined, wait]);
    let current = true;
    const before = untrack(() => first);
    if (before) {
      [still.width, still.height] = [all + 2 * more, rows];
      const context = still.getContext('2d')!;
      context.imageSmoothingEnabled = false;
      context.drawImage(before, room + more, 0, across, rows);
      still.style.visibility = 'visible';
    }
    const surface = untrack(() => soil);
    if (surface && !drawn) {
      Past.around(still, { surface, W: all, H: Math.round(CH * scale), PX: scale, wet_: 0.5, black }, more);
      still.style.visibility = 'visible';
    }
    let timer: ReturnType<typeof setTimeout>;
    let frame = 0;
    let own: View | undefined;
    if (!bare && !surface) picture({ key: species, art: planet, v: sibling, rec: life, px: scale, ...(black ? { black } : {}), ...(more ? { side: more } : {}), ...(moment !== undefined && moment < Infinity ? { x: moment } : {}) }).then(
      (image) => {
        if (!current || own) return;
        if (drawn) leave();
        drawn = true;
        [still.width, still.height] = [image.width, image.height];
        still.getContext('2d')!.drawImage(image, 0, 0);
        if (!before) appear(still, { time: 'quick' });
      },
      (error) => console.error(`The picture of ${species} failed:`, error),
    );
    // In two steps, and only after the page has arrived, so it doesn't stumble
    const wake = () => {
      const shape = Kinds.sibling(species, planet, sibling);
      timer = setTimeout(() => {
        const canvas = document.createElement('canvas');
        const made = Past.player(canvas, shape, life, scale, bare || more > 0 || !!surface, black);
        made.show(Math.min(untrack(() => day) ?? made.len, made.len));
        own = made.v;
        own.live = !isCalm();
        own.quick = handy;
        if (more || surface) Past.around(still, { surface: own.surface, W: own.W, H: own.H, PX: own.PX, wet_: 0.5, black }, more);
        else still.getContext('2d')!.clearRect(0, 0, still.width, still.height);
        still.style.visibility = 'visible';
        place.append(canvas);
        if (surface) {
          if (!drawn) appear(canvas, { time: 'moment' });
          drawn = true;
        }
        player = made;
        onready?.(made.v);
      }, 20);
    };
    // The soil has to be seen before the plant is made, which takes a moment
    if (surface) frame = requestAnimationFrame(() => (timer = setTimeout(wake, 20)));
    else if (playable || !isCalm()) timer = setTimeout(wake, handy ? 0 : 2 * time('move') + later);
    return () => {
      current = false;
      cancelAnimationFrame(frame);
      clearTimeout(timer);
      if (own) {
        PlantView.awake.delete(own);
        // It stays as a picture until the next one is ready
        still.getContext('2d')?.drawImage(own.canvas, more, 0);
        own.canvas.remove();
      }
      player = undefined;
      letGo();
    };
  });
  $effect(() => {
    if (player && day !== undefined) player.show(Math.min(day, player.len));
  });

  $effect(() => {
    if (!view) return;
    if (resting) PlantView.awake.delete(view);
    else PlantView.wake(view);
  });

  // ---- looking closer. The same plant with more dots lies over this one, as soon as it stands still. One for each level, kept until the whole plant is seen again
  const tall = $derived((width * CASE_HEIGHT) / CASE_WIDTH);
  const zoom = new Closer({ size: () => ({ width: width + 2 * side, height: high ?? tall, picture: width }), isOff: () => !zoomable });
  $effect(() => {
    void [width, side, high, what, zoomable];
    untrack(() => zoom.reset());
  });
  /** The level whose picture is seen. 1: the usual one */
  let sharp = $state(1);
  const finer = new Map<number, ReturnType<typeof Past.player>>();
  const fine = (times: number) => (node: HTMLElement) => {
    const { species, planet, sibling, life = PERFECT } = untrack(() => what);
    const [scale, more] = untrack(() => [times * px, times * beside]);
    const canvas = document.createElement('canvas');
    const made = Past.player(canvas, Kinds.sibling(species, planet, sibling), life, scale, more > 0, black);
    finer.set(times, made);
    made.v.signs.S.still = true;
    if (more) {
      const soil = document.createElement('canvas');
      Past.around(soil, { surface: made.v.surface, W: made.v.W, H: made.v.H, PX: made.v.PX, wet_: 0.5, black }, more);
      soil.style.cssText = still.style.cssText;
      soil.style.visibility = 'inherit';
      node.append(soil);
    }
    node.append(canvas);
    return () => {
      finer.delete(times);
      sharp = 1;
    };
  };
  // While its life plays, the usual picture is enough
  let playing = $state(false);
  $effect(() => {
    void day;
    sharp = 1;
    playing = true;
    const soon = setTimeout(() => (playing = false), 150);
    return () => clearTimeout(soon);
  });
  $effect(() => {
    void day;
    const times = zoom.fine;
    if (times === 1) return;
    const soon = setTimeout(() => {
      const made = finer.get(times);
      if (!made) return;
      made.show(Math.min(untrack(() => day) ?? made.len, made.len));
      PlantView.awake.delete(made.v);
      sharp = times;
    }, 150);
    return () => clearTimeout(soon);
  });

  // ---- touch
  const isFree = () => !!view && !isCalm() && !bare && !zoom.zoomed;
  const touch = hold({
    isOn: () => isFree() && !handy,
    start: (point) => view && nudge(view, point),
    move: (point) => view && brush(view, point),
    end: letGo,
  });
  const pass = (event: PointerEvent) => {
    if ((event.pointerType === 'mouse' || handy) && isFree()) brush(view!, event);
    zoom.move(event);
  };
  const press = (event: PointerEvent) => {
    if (handy && event.pointerType !== 'mouse' && isFree()) nudge(view!, event);
    zoom.press(event);
  };
  const lift = (event: PointerEvent) => {
    if (handy && event.pointerType !== 'mouse') letGo();
    zoom.lift(event);
  };
</script>

<div
  class={['plant', { bare, handy, zoomed: zoom.zoomed }]}
  role="presentation"
  {@attach touch}
  onpointerdown={press}
  onpointermove={pass}
  onpointerup={lift}
  onpointercancel={lift}
  onpointerleave={zoom.leave}
>
  <div class="window" {@attach zoom.window} style:left="{-side}px" style:width="{width + 2 * side}px" style:height="{high ?? tall}px">
    <div class="place" {@attach zoom.place} style:left="{side}px" style:width="{width}px" style:height="{tall}px" style:--from="{-room * size}px" style:--wide="{all * size}px">
      <div class={['usual', { hidden: sharp > 1 }]} bind:this={place}>
        <canvas class="still" bind:this={still} aria-hidden="true" style:left="{-(room + beside) * size}px" style:width="{(all + 2 * beside) * size}px" style:height="{rows * size}px"></canvas>
      </div>
      {#each zoom.reached as times (times)}<div class={{ hidden: sharp !== times }} {@attach fine(times)}></div>{/each}
    </div>
    {#if corner && !zoom.zoomed}<div class="corner" transition:dissolve={{ time: 'quick' }}>{@render corner()}</div>{/if}
    <CloserButtons {zoom} loading={!playing && sharp < zoom.times} />
  </div>
</div>

<style>
  .plant {
    position: relative;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .handy,
  .zoomed {
    touch-action: none;
  }
  .window {
    position: absolute;
    bottom: 0;
    overflow: hidden;
  }
  .place {
    position: absolute;
    bottom: 0;
    transform-origin: 0 0;
  }
  .place > div {
    position: absolute;
    inset: 0;
  }
  .place :global(canvas) {
    position: absolute;
    left: var(--from);
    top: 0;
    width: var(--wide);
    height: 100%;
    image-rendering: pixelated;
  }
  .place > .hidden {
    display: none;
  }
  .corner {
    position: absolute;
    right: 0;
    bottom: 0;
  }
  .bare {
    pointer-events: none;
  }
  .bare .window {
    overflow: visible;
  }
  .still {
    visibility: hidden;
  }
</style>
