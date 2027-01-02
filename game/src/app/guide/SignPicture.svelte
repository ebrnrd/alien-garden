<!-- A close look at a sign on a real plant, or with healthy at the same place without it. Fills its box. Appears dot by dot once it is drawn.
     ahead: it is not shown, only drawn in the background, so that it is there at once when it is needed at this size. -->
<script lang="ts">
  import { appear } from '../../design/motion.ts';
  import type { GuidePicture } from '../../engine/guide.ts';
  import { dots, picture } from '../../engine/pictures.ts';

  let { guide, healthy = false, ahead = false }: { guide: GuidePicture; healthy?: boolean; ahead?: boolean } = $props();
  let width = $state(0);
  let height = $state(0);
  let canvas: HTMLCanvasElement;
  const size = $derived(dots(width).size);
  const W = $derived(Math.ceil(width / size));
  const H = $derived(Math.ceil(height / size));

  $effect(() => {
    if (!width || !height) return;
    const leave = new AbortController();
    picture({ guide, healthy, W, H }, leave.signal, true, ahead).then(
      (image) => {
        if (ahead || leave.signal.aborted) return;
        [canvas.width, canvas.height] = [image.width, image.height];
        canvas.getContext('2d')!.drawImage(image, 0, 0);
        if (canvas.style.visibility !== 'visible') appear(canvas, { time: 'quick' });
      },
      (error) => console.error('A picture of the guide failed:', error),
    );
    return () => leave.abort();
  });
</script>

<div bind:clientWidth={width} bind:clientHeight={height}><canvas bind:this={canvas} aria-hidden="true" style:width="{W * size}px" style:height="{H * size}px"></canvas></div>

<style>
  div {
    position: relative;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    left: 0;
    top: 0;
    visibility: hidden;
    image-rendering: pixelated;
  }
</style>
