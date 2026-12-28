<!-- A living planet: it turns and its clouds drift. Drawn at exactly the size it gets, and appears dot by dot once it is ready. -->
<script lang="ts">
  import { appear } from '../design/motion.ts';
  import { heaven } from '../engine/heavens.ts';
  import { dots, type PlanetKind } from '../engine/pictures.ts';

  interface Props {
    /** Its star and its place there. The same ones always give the same planet */
    star: number;
    planet: number;
    kind: PlanetKind;
    /** Width and height in pixels, with the room for its clouds and moons */
    size: number;
    onready?: () => void;
  }
  let { star, planet, kind, size, onready }: Props = $props();
  let canvas: HTMLCanvasElement = $state()!;
  const across = $derived(dots(size).across);
</script>

{#key `${star}/${planet}/${kind}/${across}`}
  <canvas
    bind:this={canvas}
    {@attach heaven(
      () => ({ what: 'planet', star, planet, kind, size: across }),
      () => (appear(canvas), onready?.()),
    )}
    aria-hidden="true"
  ></canvas>
{/key}

<style>
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    visibility: hidden;
    image-rendering: pixelated;
  }
</style>
