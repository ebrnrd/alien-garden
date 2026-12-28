<!-- The soil of a case that has no plant yet, or the soil that goes on to both sides of a plant's picture. Lies exactly where the picture does. -->
<script lang="ts">
  import { CASE_HEIGHT, CASE_WIDTH, dots } from '../../engine/pictures.ts';
  import { Ground, LeafRender, Past } from 'virtual:engine';
  import type { Living } from '../../game/life.svelte.ts';

  interface Props {
    /** Width of the plant's picture, and how much soil there is beside it on each side */
    width: number;
    side: number;
    /** 0 to 1 */
    wet: number;
    /** Which bare soil: every case has its own */
    seed: number;
    living?: Living;
  }
  let { width, side, wet, seed, living }: Props = $props();
  const { size, across } = $derived(dots(width));
  // Whole repeats of the dither, so its dots go on in the plant's picture without a seam
  const repeat = LeafRender.SCREENS.dither.n;
  const beside = $derived(Math.ceil(side / size / repeat) * repeat);
  const px = $derived(across / CASE_WIDTH);
  const rows = $derived(Math.round(CASE_HEIGHT * px));

  const draw = (canvas: HTMLCanvasElement) => {
    if (living) {
      const { surface, W, H, PX } = living.view;
      Past.around(canvas, { surface, W, H, PX, wet_: wet }, beside);
      canvas.getContext('2d')!.clearRect(beside, 0, W, H); // in the middle the plant's picture has its own
    } else {
      const rise = Float32Array.from({ length: CASE_WIDTH + 1 }, (_, i) => Ground.wild(i + beside / px, seed));
      Past.around(canvas, { surface: { rise, seed }, W: across, H: rows, PX: px, wet_: wet }, beside);
    }
  };
</script>

<canvas {@attach draw} aria-hidden="true" style:left="{-beside * size}px" style:width="{(across + 2 * beside) * size}px" style:height="{rows * size}px"></canvas>

<style>
  canvas {
    position: absolute;
    top: 0;
    image-rendering: pixelated;
  }
</style>
