<!-- A plant whose life is over, large and alive: a finger moving sideways or a tap passes through it, moving up and down still scrolls the page.
     First its picture is shown, until the plant itself is ready. The soil goes on for side pixels to the left and right. Fills its box, which has the shape of a case.
     day: shows it at that moment of its life instead of at the end.
     bare: only the plant itself, for the garden, which shows its picture and the soil until then and hears about touches itself. -->
<script lang="ts">
  import { Kinds, LeafRender, Past, PlantView, type View } from 'virtual:engine';
  import { untrack } from 'svelte';
  import { appear, isCalm, time } from '../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, dots, picture } from '../engine/pictures.ts';
  import type { Look } from '../game/catalogue.svelte.ts';
  import { brush, letGo, nudge } from '../game/life.svelte.ts';

  interface Props {
    look: Look;
    width: number;
    side?: number;
    /** In days. Infinity: the end, but it can be moved */
    day?: number;
    /** A finger moving sideways does something else here: only a tap touches the plant */
    swiped?: boolean;
    /** Comes alive later than others, in milliseconds */
    wait?: number;
    /** What was seen of it before, shown until its picture is ready */
    first?: HTMLCanvasElement;
    /** Not seen yet: it is made, but doesn't move */
    resting?: boolean;
    bare?: boolean;
    /** It is alive now */
    onready?: (view: View) => void;
  }
  let { look, width, side = 0, day, swiped = false, wait = 0, first, resting = false, bare = false, onready }: Props = $props();
  // Pages look twice a second whether something changed. Only another plant counts here
  const what = $derived(look);
  const PERFECT = { days: [{ c: 1 }] };
  const { size, across } = $derived(dots(width));
  const repeat = LeafRender.SCREENS.dither.n; // whole repeats of the dither, so it goes on without a seam
  const beside = $derived(Math.ceil(side / size / repeat) * repeat);
  const px = $derived(across / CASE_WIDTH);
  const rows = $derived(Math.round(CASE_HEIGHT * px));

  let still: HTMLCanvasElement;
  let place: HTMLElement;
  let player: ReturnType<typeof Past.player> | undefined = $state.raw();
  const view = $derived(player?.v);

  $effect(() => {
    const { species, planet, sibling, life = PERFECT } = what;
    const [scale, more] = [px, beside];
    const [moment, playable, later] = untrack(() => [day, day !== undefined, wait]);
    let current = true;
    const before = untrack(() => first);
    if (before) {
      [still.width, still.height] = [across + 2 * more, rows];
      const context = still.getContext('2d')!;
      context.imageSmoothingEnabled = false;
      context.drawImage(before, more, 0, across, rows);
      still.style.visibility = 'visible';
    }
    let timer: ReturnType<typeof setTimeout>;
    let own: View | undefined;
    if (!bare) picture({ key: species, art: planet, v: sibling, rec: life, px: scale, ...(more ? { side: more } : {}), ...(moment !== undefined && moment < Infinity ? { x: moment } : {}) }).then(
      (image) => {
        if (!current || own) return;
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
        const made = Past.player(canvas, shape, life, scale, bare || more > 0);
        made.show(Math.min(untrack(() => day) ?? made.len, made.len));
        own = made.v;
        own.live = !isCalm();
        if (more) Past.around(still, { surface: own.surface, W: own.W, H: own.H, PX: own.PX, wet_: 0.5 }, more);
        else still.getContext('2d')!.clearRect(0, 0, still.width, still.height);
        still.style.visibility = 'visible';
        place.append(canvas);
        player = made;
        onready?.(made.v);
      }, 20);
    };
    if (playable || !isCalm()) timer = setTimeout(wake, 2 * time('move') + later);
    return () => {
      current = false;
      clearTimeout(timer);
      if (own) {
        PlantView.awake.delete(own);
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

  const TAP = 8; // pixels
  let from: { x: number; y: number } | undefined;
  const far = (event: PointerEvent) => (from ? Math.hypot(event.clientX - from.x, event.clientY - from.y) : 0);
  const move = (event: PointerEvent) => {
    if (view && !isCalm() && (event.pointerType === 'mouse' || (far(event) > TAP && !swiped))) brush(view, event);
  };
  const lift = (event: PointerEvent) => {
    if (view && !isCalm() && from && far(event) <= TAP) nudge(view, event);
    else letGo();
    from = undefined;
  };
</script>

<div
  class={{ bare }}
  bind:this={place}
  role="presentation"
  onpointerdown={(event) => (from = { x: event.clientX, y: event.clientY })}
  onpointermove={move}
  onpointerup={lift}
  onpointercancel={() => ((from = undefined), letGo())}
  onpointerleave={() => ((from = undefined), letGo())}
>
  <canvas class="still" bind:this={still} aria-hidden="true" style:left="{-beside * size}px" style:width="{(across + 2 * beside) * size}px" style:height="{rows * size}px"></canvas>
</div>

<style>
  div {
    position: relative;
    width: 100%;
    height: 100%;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  div > :global(canvas) {
    position: absolute;
    left: 0;
    top: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  .bare {
    pointer-events: none;
  }
  .still {
    visibility: hidden;
  }
</style>
