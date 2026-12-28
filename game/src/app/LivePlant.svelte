<!-- A plant whose life is over, large and alive: a finger moving sideways or a tap passes through it, moving up and down still scrolls the page.
     First its picture is shown, until the plant itself is ready. The soil goes on for side pixels to the left and right. Fills its box, which has the shape of a case. -->
<script lang="ts">
  import { Kinds, LeafRender, Past, PlantView, type View } from 'virtual:engine';
  import { appear, isCalm, time } from '../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, dots, picture } from '../engine/pictures.ts';
  import type { Look } from '../game/catalogue.svelte.ts';
  import { brush, letGo, nudge } from '../game/life.svelte.ts';

  let { look, width, side = 0 }: { look: Look; width: number; side?: number } = $props();
  const PERFECT = { days: [{ c: 1 }] };
  const { size, across } = $derived(dots(width));
  const repeat = LeafRender.SCREENS.dither.n; // whole repeats of the dither, so it goes on without a seam
  const beside = $derived(Math.ceil(side / size / repeat) * repeat);
  const px = $derived(across / CASE_WIDTH);
  const rows = $derived(Math.round(CASE_HEIGHT * px));

  let still: HTMLCanvasElement;
  let place: HTMLElement;
  let view: View | undefined = $state.raw();

  $effect(() => {
    const { species, planet, sibling, life = PERFECT } = look;
    const [scale, more] = [px, beside];
    let current = true;
    let timer: ReturnType<typeof setTimeout>;
    let own: View | undefined;
    picture({ key: species, art: planet, v: sibling, rec: life, px: scale, ...(more ? { side: more } : {}) }).then(
      (image) => {
        if (!current || own) return;
        [still.width, still.height] = [image.width, image.height];
        still.getContext('2d')!.drawImage(image, 0, 0);
        appear(still, { time: 'quick' });
      },
      (error) => console.error(`The picture of ${species} failed:`, error),
    );
    // In two steps, and only after the page has arrived, so it doesn't stumble
    const wake = () => {
      const shape = Kinds.sibling(species, planet, sibling);
      timer = setTimeout(() => {
        const canvas = document.createElement('canvas');
        const player = Past.player(canvas, shape, life, scale, more > 0);
        player.show(player.len);
        own = player.v;
        own.live = true;
        if (more) Past.around(still, { surface: own.surface, W: own.W, H: own.H, PX: own.PX, wet_: 0.5 }, more);
        else still.getContext('2d')!.clearRect(0, 0, still.width, still.height);
        still.style.visibility = 'visible';
        place.append(canvas);
        view = own;
      }, 20);
    };
    if (!isCalm()) timer = setTimeout(wake, 2 * time('move'));
    return () => {
      current = false;
      clearTimeout(timer);
      if (own) {
        PlantView.awake.delete(own);
        own.canvas.remove();
      }
      view = undefined;
      letGo();
    };
  });

  const TAP = 8; // pixels
  let from: { x: number; y: number } | undefined;
  const far = (event: PointerEvent) => (from ? Math.hypot(event.clientX - from.x, event.clientY - from.y) : 0);
  const move = (event: PointerEvent) => {
    if (view && !isCalm() && (event.pointerType === 'mouse' || far(event) > TAP)) brush(view, event);
  };
  const lift = (event: PointerEvent) => {
    if (view && !isCalm() && from && far(event) <= TAP) nudge(view, event);
    else letGo();
    from = undefined;
  };
</script>

<div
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
  .still {
    visibility: hidden;
  }
</style>
