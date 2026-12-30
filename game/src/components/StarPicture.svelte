<!-- A living star, or only the edge of a huge one: its middle may lie outside the picture. White enough to print black words on it. -->
<script lang="ts">
  import { appear, time } from '../design/motion.ts';
  import { cover, heaven, starJob, type StarLook } from '../engine/heavens.ts';
  import { dots } from '../engine/pictures.ts';

  interface Props {
    look: StarLook;
    /** Of the picture, in pixels. The rest is measured from its top left corner */
    width: number;
    height: number;
    x: number;
    y: number;
    radius: number;
    /** How large its pattern and its border are at most */
    unit?: number;
    /** There at once, instead of dot by dot */
    sudden?: boolean;
    /** So many pixels at its top lie outside the screen, once it has glided there */
    covered?: number;
    onready?: () => void;
  }
  let { look, width, height, x, y, radius, unit = 44, sudden = false, covered = 0, onready }: Props = $props();
  let canvas: HTMLCanvasElement = $state()!;
  const dot = $derived(dots(width).size);
  const job = $derived(starJob(look, { width, height, x, y, radius, unit }));
  // What comes into sight is drawn at once, what leaves it only once it is gone
  let last = 0;
  $effect(() => {
    const rows = Math.max(0, Math.floor(covered / dot));
    const it = canvas;
    const wait = setTimeout(() => cover(it, (last = rows)), rows > last ? 2 * time('move') : 0);
    return () => clearTimeout(wait);
  });
</script>

{#key JSON.stringify(job)}
  <canvas
    bind:this={canvas}
    {@attach heaven(
      () => job,
      () => {
        if (sudden) canvas.style.visibility = 'visible';
        else appear(canvas);
        onready?.();
      },
    )}
    style:width="{job.width * dot}px"
    style:height="{job.height * dot}px"
    aria-hidden="true"
  ></canvas>
{/key}

<style>
  canvas {
    display: block;
    visibility: hidden;
    image-rendering: pixelated;
  }
</style>
