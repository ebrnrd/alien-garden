<!-- A living star, or only the edge of a huge one: its middle may lie outside the picture. White enough to print black words on it. -->
<script lang="ts">
  import { appear } from '../design/motion.ts';
  import { heaven, type StarHue } from '../engine/heavens.ts';
  import { dots } from '../engine/pictures.ts';

  interface Props {
    star: number;
    hue: StarHue;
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
    onready?: () => void;
  }
  let { star, hue, width, height, x, y, radius, unit = 44, sudden = false, onready }: Props = $props();
  let canvas: HTMLCanvasElement = $state()!;
  const dot = $derived(dots(width).size);
  const job = $derived({ what: 'star' as const, star, hue, width: Math.round(width / dot), height: Math.round(height / dot), x: x / dot, y: y / dot, radius: radius / dot, unit: unit / dot });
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
