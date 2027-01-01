<!-- One piece of soil with all the plants that stand on it: it rises and falls as each of them needs. Until it is drawn, only its darkness is there. -->
<script lang="ts">
  import { CASE_WIDTH, picture, room, type SoilJob } from '../../engine/pictures.ts';
  import type { Look } from '../../game/catalogue.svelte.ts';

  interface Props {
    /** The plants, and where their pictures begin, in dots from the start of this soil */
    plants: { look: Look; from: number }[];
    /** Its size in dots, how many of them come before it on the path, and how large one is in pixels */
    length: number;
    rows: number;
    before: number;
    across: number;
    size: number;
    /** Remember its picture for the next time */
    keep?: boolean;
    onready?: () => void;
  }
  let { plants, length, rows, before, across, size, keep = true, onready }: Props = $props();

  // Pages look twice a second whether something changed. Only another soil is drawn again
  const name = $derived(
    JSON.stringify({
      soil: plants.map(({ look, from }) => ({ key: look.species, art: look.planet, v: look.sibling, from: from - room(across) })),
      W: length,
      H: rows,
      px: across / CASE_WIDTH,
      at: before,
    } satisfies SoilJob),
  );
  let canvas: HTMLCanvasElement;
  let drawn = $state(false);
  $effect(() => {
    const leave = new AbortController();
    picture(JSON.parse(name), leave.signal, keep).then(
      (image) => {
        if (leave.signal.aborted) return;
        [canvas.width, canvas.height] = [image.width, image.height];
        canvas.getContext('2d')!.drawImage(image, 0, 0);
        drawn = true;
        onready?.();
      },
      (error) => console.error('The soil of the garden failed:', error),
    );
    return () => leave.abort();
  });
</script>

<canvas bind:this={canvas} class={{ waiting: !drawn }} aria-hidden="true" style:left="{before * size}px" style:width="{length * size}px" style:height="{rows * size}px"></canvas>

<style>
  canvas {
    position: absolute;
    bottom: var(--lift, 0);
    image-rendering: pixelated;
  }
  .waiting {
    background: linear-gradient(var(--black), var(--black)) 0 100% / 100% 33.3% no-repeat;
  }
</style>
