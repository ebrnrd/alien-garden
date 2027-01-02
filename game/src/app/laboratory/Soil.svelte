<!-- The soil of a case that has no plant yet, or the soil that goes on to both sides of a plant's picture. Lies exactly where the picture does. -->
<script lang="ts">
  import { CASE_HEIGHT, reach } from '../../engine/pictures.ts';
  import { CW, Ground, LeafRender, Past, type View } from 'virtual:engine';

  interface Props {
    /** Width of the plant's picture, and how much soil there is beside it on each side */
    width: number;
    side: number;
    /** 0 to 1 */
    wet: number;
    /** Which bare soil: every case has its own */
    seed: number;
    /** The plant it lies beside. One with more dots, for looking closer, gets soil with as many */
    plant?: View;
  }
  let { width, side, wet, seed, plant }: Props = $props();
  const { size, px, before, all, more } = $derived(reach(width));
  // Whole repeats of the dither, so its dots go on in the plant's picture without a seam
  const repeat = LeafRender.SCREENS.dither.n;
  const beside = $derived(more(side, repeat));
  const rows = $derived(Math.round(CASE_HEIGHT * px));

  const draw = (canvas: HTMLCanvasElement) => {
    if (plant) {
      const { surface, W, H, PX } = plant;
      const dots = beside * Math.round(PX / px);
      Past.around(canvas, { surface, W, H, PX, wet_: wet }, dots);
      canvas.getContext('2d')!.clearRect(dots, 0, W, H); // in the middle the plant's picture has its own
    } else {
      const rise = Float32Array.from({ length: CW + 1 }, (_, i) => Ground.wild(i + beside / px, seed));
      Past.around(canvas, { surface: { rise, seed }, W: all, H: rows, PX: px, wet_: wet }, beside);
    }
  };
</script>

<canvas {@attach draw} aria-hidden="true" style:left="{-(before + beside) * size}px" style:width="{(all + 2 * beside) * size}px" style:height="{rows * size}px"></canvas>

<style>
  canvas {
    position: absolute;
    top: 0;
    image-rendering: pixelated;
  }
</style>
