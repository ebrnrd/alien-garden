<!-- The glass of a case: sky, soil and the living plant.
     A finger that holds the plant touches it (design/hold.ts), the mouse by passing over it. A double tap or two fingers moving apart look closer;
     then a drag moves the view, and the plant can't be touched. Any other drag is left to the laboratory, which changes the case with it. -->
<script lang="ts">
  import { GROUND, PlantView, type View } from 'virtual:engine';
  import { untrack } from 'svelte';
  import { Tween } from 'svelte/motion';
  import SquareButton from '../../components/SquareButton.svelte';
  import { hold, isHeld } from '../../design/hold.ts';
  import { dissolve, isCalm, stay, time } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { paintSky } from '../../engine/sky.ts';
  import { isHollow, type PlantCase } from '../../game/game.svelte.ts';
  import { brush, closer, letGo, living, nudge } from '../../game/life.svelte.ts';
  import Drops from './Drops.svelte';
  import Soil from './Soil.svelte';

  interface Props {
    box: PlantCase;
    index: number;
    /** Size of the glass, and width of the plant's picture in it */
    width: number;
    height: number;
    picture: number;
    /** False while another case is in front, or this one is being swiped away */
    active: boolean;
    pouring: boolean;
  }
  let { box, index, width, height, picture, active, pouring }: Props = $props();

  const id = $derived(box.plant?.id);
  const alive = $derived(id === undefined ? undefined : living.get(id));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
  const side = $derived(Math.max(0, (width - picture) / 2));

  // ---- the sky follows the light at once, and runs after it when it jumps
  const light = Tween.of(() => box.settings.light, { duration: () => time('quick') });
  const sky = (canvas: HTMLCanvasElement) => {
    $effect(() => paintSky(canvas, width, height, light.current));
  };

  // ---- the plant's own canvas is kept by the game; here it only finds its place
  const hang = (view: View, fine = false) => (node: HTMLElement) => {
    view.canvas.className = fine ? 'fine' : 'plant';
    node.append(view.canvas);
    if (!fine) PlantView.wake(view);
    return () => view.canvas.remove();
  };

  // ---- the view: which point of the picture (in plant pixels) stands in the middle of the glass, and how many times larger
  const TIMES = 2;
  const unit = $derived(picture / CASE_WIDTH);
  const home = (): [number, number, number] => [CASE_WIDTH / 2, CASE_HEIGHT - height / 2 / unit, 1];
  let place: HTMLElement;
  let view = home();
  let goal = home();
  let zoomed = $state(false);
  let fine: View | undefined = $state.raw();
  let frame = 0;
  let later: ReturnType<typeof setTimeout> | undefined;

  function show() {
    const [x, y, z] = view;
    const u = unit * z;
    place.style.transform = z === 1 && !frame ? '' : `translate(${(picture / 2 - x * u).toFixed(2)}px, ${(tall - height / 2 - y * u).toFixed(2)}px) scale(${z.toFixed(3)})`;
  }
  function glide() {
    let far = 0;
    view = view.map((v, i) => {
      far += Math.abs(goal[i] - v);
      return v + (goal[i] - v) * 0.2;
    }) as typeof view;
    frame = far < 0.02 ? 0 : requestAnimationFrame(glide);
    if (!frame) view = [...goal];
    show();
  }
  function stop() {
    cancelAnimationFrame(frame);
    frame = 0;
  }
  const between = (v: number, all: number, half: number) => Math.max(half, Math.min(all - half, v));
  function look(x: number, y: number, z: number, atOnce = false) {
    goal = z === 1 ? home() : [between(x, CASE_WIDTH, Math.min(CASE_WIDTH / 2, width / 2 / unit / z)), between(y, CASE_HEIGHT, height / 2 / unit / z), z];
    zoomed = z > 1;
    letGo();
    if (zoomed) later ??= setTimeout(() => (fine = closer(box)), isCalm() ? 0 : 450);
    else {
      clearTimeout(later);
      later = undefined;
      fine = undefined;
    }
    if (atOnce || isCalm()) {
      stop();
      view = [...goal];
      show();
    } else frame ||= requestAnimationFrame(glide);
  }
  const back = (atOnce = false) => look(0, 0, 1, atOnce);

  // Another size, another plant or another case in front: back to the whole view
  $effect(() => {
    void [width, height, picture, id];
    if (!active) fingers.clear();
    untrack(() => back(true));
    down = lastTap = undefined;
  });
  // What changes while looking closer shows there too
  $effect(() => {
    void alive?.changes;
    untrack(() => fine && (fine = closer(box)));
  });
  $effect(() => () => {
    stop();
    clearTimeout(later);
  });

  // ---- touch
  const MOVED = 8; // pixels, before a touch counts as a drag
  const fingers = new Map<number, { x: number; y: number }>();
  let glass: HTMLElement;
  let down: { x: number; y: number; fromX: number; fromY: number; far: number } | undefined;
  let lastTap: { at: number; x: number; y: number } | undefined;
  let gap = 0;

  function spot({ x, y }: { x: number; y: number }) {
    const frame = glass.getBoundingClientRect();
    const k = 1 / unit / view[2];
    return [view[0] + (x - frame.left - width / 2) * k, view[1] + (y - frame.top - height / 2) * k];
  }
  const apart = () => {
    const [a, b] = [...fingers.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const at = (event: PointerEvent) => ({ x: event.clientX, y: event.clientY });

  function press(event: PointerEvent) {
    if (!active || isHollow(box) || (event.target as Element).closest('button')) return;
    const { x, y } = at(event);
    fingers.set(event.pointerId, { x, y });
    // This one moves the view
    if (zoomed) {
      event.stopPropagation();
      glass.setPointerCapture(event.pointerId);
    }
    if (fingers.size === 2) {
      gap = apart();
      down = lastTap = undefined;
      letGo();
    } else down = { x, y, fromX: x, fromY: y, far: 0 };
  }
  function move(event: PointerEvent) {
    const { x, y } = at(event);
    if (fingers.has(event.pointerId)) fingers.set(event.pointerId, { x, y });
    if (fingers.size === 2) {
      const wider = gap ? apart() - gap : 0;
      if (wider > 40 && !zoomed) {
        const [a, b] = [...fingers.values()].map(spot);
        look((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, TIMES);
        gap = 0;
      } else if (wider < -40 && zoomed) {
        back();
        gap = 0;
      }
      return;
    }
    if (!down) {
      // The mouse brushes by just passing over it
      if (active && event.pointerType === 'mouse' && !event.buttons && !zoomed && alive && !isCalm()) brush(alive.view, event);
      return;
    }
    const [dx, dy] = [x - down.x, y - down.y];
    Object.assign(down, { x, y, far: down.far + Math.abs(dx) + Math.abs(dy) });
    if (down.far >= MOVED && zoomed) look(goal[0] - dx / unit / goal[2], goal[1] - dy / unit / goal[2], goal[2], true);
  }
  const touch = hold({
    // The roots don't react
    isOn: ({ clientX, clientY }) => active && !zoomed && !!alive && !isCalm() && spot({ x: clientX, y: clientY })[1] < GROUND,
    start: (point) => alive && nudge(alive.view, point),
    move: (point) => alive && brush(alive.view, point),
    end: letGo,
  });
  /** Without a drag of its own, the mouse can be let go somewhere else */
  function leave(event: PointerEvent) {
    letGo();
    if (event.pointerType !== 'mouse' || zoomed) return;
    fingers.delete(event.pointerId);
    down = undefined;
  }
  function lift(event: PointerEvent) {
    letGo();
    fingers.delete(event.pointerId);
    if (!fingers.size) gap = 0;
    const tap = event.type === 'pointerup' && !isHeld() && down && down.far < MOVED ? { at: performance.now(), x: down.fromX, y: down.fromY } : undefined;
    down = undefined;
    if (tap && lastTap && tap.at - lastTap.at < 320 && Math.hypot(tap.x - lastTap.x, tap.y - lastTap.y) < 30) {
      lastTap = undefined;
      if (zoomed) back();
      else look(...(spot(tap) as [number, number]), TIMES);
    } else lastTap = tap;
  }
</script>

<div class="glass" bind:this={glass} style:height="{height}px" role="presentation" onpointerdown={press} onpointermove={move} onpointerup={lift} onpointercancel={lift} onpointerleave={leave} {@attach touch}>
  <canvas class="sky" {@attach sky} aria-hidden="true"></canvas>
  <div class="picture" bind:this={place} style:width="{picture}px" style:height="{tall}px" style:left="{side}px" style:top="{Math.round(height - tall)}px">
    {#if !alive}
      <div out:stay><Soil width={picture} {side} wet={Math.round(box.water / 2.5) / 40} seed={77 + index} /></div>
    {/if}
    <!-- a list of one or none, so a plant that leaves can still be seen while it dissolves -->
    {#each alive ? [alive] : [] as shown (id)}
      <!-- as wide as the glass, because what dissolves is cut off at its own edges -->
      <div class="alive" style:margin="0 {-side}px" in:dissolve out:dissolve={{ time: 'moment' }}>
        <div class="inside" style:left="{side}px" style:right="{side}px">
          {#if side}<Soil width={picture} {side} wet={shown.wet} seed={0} living={shown} />{/if}
          <div class="canvas" {@attach hang(shown.view)}></div>
          {#if fine}<div class="canvas" {@attach hang(fine, true)}></div>{/if}
        </div>
      </div>
    {/each}
  </div>
  <Drops {width} height={height - tall + (tall * GROUND) / CASE_HEIGHT} on={pouring} />
  {#if zoomed}
    <div class="out on-grey" transition:dissolve={{ time: 'quick' }}><SquareButton icon="out" label="See the whole plant" onclick={() => back()} /></div>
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
  .canvas {
    position: absolute;
    inset: 0;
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
    bottom: var(--space-12);
  }
</style>
