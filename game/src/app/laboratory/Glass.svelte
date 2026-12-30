<!-- The glass of a case: sky, soil, the living plant, and the climate the player has set (engine/climate.ts).
     A finger that holds the plant touches it (design/hold.ts), the mouse by passing over it. A double tap or two fingers moving apart look closer (closer.svelte.ts).
     Any other drag is left to the laboratory, which changes the case with it. -->
<script lang="ts">
  import { GROUND, PlantView, type View } from 'virtual:engine';
  import { untrack } from 'svelte';
  import { Tween } from 'svelte/motion';
  import SquareButton from '../../components/SquareButton.svelte';
  import { hold } from '../../design/hold.ts';
  import { dissolve, isCalm, stay, time } from '../../design/motion.ts';
  import { Climate } from '../../engine/climate.ts';
  import { CASE_HEIGHT, CASE_WIDTH, reach } from '../../engine/pictures.ts';
  import { paintSky } from '../../engine/sky.ts';
  import { isHollow, type PlantCase } from '../../game/game.svelte.ts';
  import { brush, closer, letGo, living, nudge, show } from '../../game/life.svelte.ts';
  import { Closer, TIMES } from '../closer.svelte.ts';
  import Soil from './Soil.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    box: PlantCase;
    index: number;
    /** Size of the glass, and width of the plant's picture in it */
    width: number;
    height: number;
    picture: number;
    /** False while another case is in front, or this one is being swiped away */
    active: boolean;
    /** So much of it is covered from below, by what is open in the label */
    over?: number;
  }
  let { box, index, width, height, picture, active, over = 0 }: Props = $props();

  const id = $derived(box.plant?.id);
  const alive = $derived(id === undefined ? undefined : living.get(id));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
  const whole = $derived(reach(picture)); // the plant's canvas is wider than its picture
  const side = $derived(Math.max(0, (width - picture) / 2));

  // ---- the sky follows the light at once, and runs after it when it jumps
  const light = Tween.of(() => box.settings.light, { duration: () => time('quick') });
  const sky = (canvas: HTMLCanvasElement) => {
    $effect(() => paintSky(canvas, width, height, light.current));
  };

  // ---- so does the soil, which is part of the plant's picture
  $effect(() => {
    void box.settings.water;
    untrack(() => show([box]));
  });

  // ---- the plant's own canvas is kept by the game; here it only finds its place
  const hang = (view: View, fine = false) => (node: HTMLElement) => {
    view.canvas.className = fine ? 'fine' : 'plant';
    node.append(view.canvas);
    if (!fine) PlantView.wake(view);
    return () => view.canvas.remove();
  };

  // ---- looking closer
  const zoom = new Closer({ size: () => ({ width, height, picture }), isOff: () => !active || isHollow(box) });
  // Another size, another plant or another case in front: back to the whole view
  $effect(() => {
    void [width, height, picture, id, active];
    untrack(() => zoom.reset());
  });
  // What changes while looking closer shows there too
  let fine: View | undefined = $state.raw();
  $effect(() => {
    void alive?.changes;
    const wanted = zoom.fine;
    fine = wanted ? untrack(() => closer(box)) : undefined;
  });

  // ---- the climate lies in the plant's picture, so it gets larger with it
  const climate = new Climate(untrack(() => index));
  $effect(() => climate.fit({ width, height, picture, times: zoom.fine ? TIMES : 1 }));
  $effect(() => climate.to({ ...box.settings }));
  $effect(() => climate.show(fine ?? alive?.view));
  $effect(() => climate.run(active));

  // ---- touch
  const isFree = () => active && !zoom.zoomed && !!alive && !isCalm();
  const touch = hold({
    // The roots don't react
    isOn: ({ clientX: x, clientY: y }) => isFree() && zoom.spot({ x, y })[1] < GROUND,
    start: (point) => alive && nudge(alive.view, point),
    move: (point) => alive && brush(alive.view, point),
    end: letGo,
  });
  function move(event: PointerEvent) {
    // The mouse brushes by just passing over it
    if (event.pointerType === 'mouse' && !event.buttons && isFree()) brush(alive!.view, event);
    else zoom.move(event);
  }
</script>

<div class="glass" {@attach zoom.window} style:height="{height}px" role="presentation" onpointerdown={zoom.press} onpointermove={move} onpointerup={zoom.lift} onpointercancel={zoom.lift} onpointerleave={zoom.leave} {@attach touch}>
  <canvas class="sky" {@attach sky} aria-hidden="true"></canvas>
  <div class="picture" {@attach zoom.place} style:width="{picture}px" style:height="{tall}px" style:left="{side}px" style:top="{Math.round(height - tall)}px">
    <canvas class="climate" {@attach climate.behind} style:left="{-side}px" aria-hidden="true"></canvas>
    {#if !alive}
      <div out:stay><Soil width={picture} {side} wet={Math.round(box.settings.water / 2.5) / 40} seed={77 + index} /></div>
    {/if}
    <!-- a list of one or none, so a plant that leaves can still be seen while it dissolves -->
    {#each alive ? [alive] : [] as shown (id)}
      <!-- as wide as the glass, because what dissolves is cut off at its own edges -->
      <div class="alive" style:margin="0 {-side}px" in:dissolve out:dissolve={{ time: 'moment' }}>
        <div class="inside" style:left="{side}px" style:right="{side}px" style:--from="{whole.left}px" style:--wide="{whole.width}px">
          {#if side}<Soil width={picture} {side} wet={shown.wet} seed={0} living={shown} />{/if}
          <div class="canvas" {@attach hang(shown.view)}></div>
          {#if fine}<div class="canvas" {@attach hang(fine, true)}></div>{/if}
          <canvas class="lens" width="1" height="1" {@attach climate.lens} aria-hidden="true"></canvas>
        </div>
      </div>
    {/each}
    <canvas class="climate" {@attach climate.glass} style:left="{-side}px" aria-hidden="true"></canvas>
    <canvas class="climate" {@attach climate.air} style:left="{-side}px" aria-hidden="true"></canvas>
  </div>
  {#if zoom.zoomed}
    <div class="out on-grey" style:--over="{over}px" transition:dissolve={{ time: 'quick' }}><SquareButton icon="out" label={say('other.whole')} onclick={() => zoom.back()} /></div>
  {/if}
</div>

<style>
  .glass {
    position: relative;
    overflow: hidden;
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .sky {
    position: absolute;
    left: 0;
    top: 0;
    image-rendering: pixelated;
  }
  .picture {
    position: absolute;
    transform-origin: 0 0;
  }
  .alive {
    position: absolute;
    inset: 0;
  }
  .inside {
    position: absolute;
    top: 0;
    bottom: 0;
  }
  .canvas,
  .lens {
    position: absolute;
    left: var(--from);
    top: 0;
    width: var(--wide);
    height: 100%;
  }
  .canvas {
    clip-path: inset(var(--covered, 0%) 0 0);
  }
  /* From the top of the glass down, which may be higher than the picture */
  .climate {
    position: absolute;
    bottom: 0;
    pointer-events: none;
    image-rendering: pixelated;
  }
  .lens {
    pointer-events: none;
    image-rendering: pixelated;
  }
  .canvas > :global(canvas) {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  .out {
    position: absolute;
    right: var(--space-12);
    bottom: calc(var(--space-12) + var(--over)); /* above what is open in the label */
  }
</style>
