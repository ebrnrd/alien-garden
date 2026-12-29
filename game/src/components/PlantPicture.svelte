<!-- A real plant, still, with its soil. Drawn dot for dot at the width it gets, always in the shape of a case.
     The sky is see-through, so it takes the colour of what is behind. Drawn only once it is about to be seen.
     bare: without soil, for the garden, where one piece of soil lies under all plants. It then fills its box.
     times: so many times finer than usual, for looking closer. Then it is drawn at once, seen or not. -->
<script lang="ts">
  import { picture, reach, type PlanetKind, type PlantLife } from '../engine/pictures.ts';

  interface Props {
    /** Which species: star, planet, number, such as "3-0-4" */
    species: string;
    planet: PlanetKind;
    /** Which sibling of the species. 0 is the species itself */
    sibling?: number | string;
    /** How it grew up. Without it: a perfect one */
    life?: PlantLife;
    /** What is seen, for screen readers. Leave it out if the name stands beside the picture */
    label?: string;
    bare?: boolean;
    times?: number;
    onready?: () => void;
  }
  let { species, planet, sibling = 0, life, label, bare = false, times = 1, onready }: Props = $props();

  const PERFECT = { days: [{ c: 1 }] };
  // Pages look twice a second whether something changed. Only another plant is drawn again
  const key = $derived(species);
  const art = $derived(planet);
  const v = $derived(sibling);
  const rec = $derived(life ?? PERFECT);
  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let near = $state(false);
  let drawn = $state(false);
  let failed = $state(false);
  const whole = $derived(reach(width));

  $effect(() => {
    const eye = new IntersectionObserver(([entry]) => (near ||= entry.isIntersecting), { rootMargin: '300px', scrollMargin: '300px' } as IntersectionObserverInit); // the second one counts in lists that scroll by themselves
    eye.observe(canvas);
    return () => eye.disconnect();
  });

  $effect(() => {
    if ((!near && times === 1) || !width) return;
    const [across, px] = [times * whole.across, times * whole.px];
    const leave = new AbortController();
    failed = false;
    picture({ key, art, v, rec, px, ...(bare ? { side: 'none' as const } : { cut: across }) }, leave.signal, times === 1).then(
      (image) => {
        if (leave.signal.aborted) return;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d')!.drawImage(image, 0, 0);
        drawn = true;
        onready?.();
      },
      (error) => {
        if (!leave.signal.aborted) failed = true;
        console.error(`The picture of ${species} failed:`, error);
      },
    );
    return () => leave.abort();
  });
</script>

<div bind:clientWidth={width} class={{ waiting: !drawn && !bare, failed, bare }}>
  <canvas bind:this={canvas} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'} style:left={bare ? `${whole.left}px` : undefined} style:width={bare ? `${whole.width}px` : undefined}></canvas>
</div>

<style>
  div {
    aspect-ratio: var(--case-shape);
    overflow: hidden;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
  /* Its branches may reach over the sides */
  .bare {
    height: 100%;
    aspect-ratio: auto;
    overflow: visible;
  }
  .bare canvas {
    position: relative;
  }
  /* Until the plant is there, only the soil */
  .waiting {
    background: linear-gradient(var(--black), var(--black)) 0 100% / 100% 33.3% no-repeat;
  }
</style>
