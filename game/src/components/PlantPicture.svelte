<!-- A real plant, still, with its soil. Drawn dot for dot at the width it gets, always in the shape of a case.
     The sky is see-through, so it takes the colour of what is behind. Drawn only once it is about to be seen. -->
<script lang="ts">
  import { CASE_WIDTH, dots, picture, type PlanetKind, type PlantLife } from '../engine/pictures.ts';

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
  }
  let { species, planet, sibling = 0, life, label }: Props = $props();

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

  $effect(() => {
    const eye = new IntersectionObserver(([entry]) => (near ||= entry.isIntersecting), { rootMargin: '300px' });
    eye.observe(canvas);
    return () => eye.disconnect();
  });

  $effect(() => {
    if (!near || !width) return;
    const { across } = dots(width);
    let current = true;
    failed = false;
    picture({ key, art, v, rec, px: across / CASE_WIDTH }).then(
      (image) => {
        if (!current) return;
        canvas.width = image.width;
        canvas.height = image.height;
        canvas.getContext('2d')!.drawImage(image, 0, 0);
        drawn = true;
      },
      (error) => {
        if (current) failed = true;
        console.error(`The picture of ${species} failed:`, error);
      },
    );
    return () => (current = false);
  });
</script>

<div bind:clientWidth={width} class={{ waiting: !drawn, failed }}>
  <canvas bind:this={canvas} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}></canvas>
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
  /* Until the plant is there, only the soil */
  .waiting {
    background: linear-gradient(var(--black), var(--black)) 0 100% / 100% 33.3% no-repeat;
  }
</style>
