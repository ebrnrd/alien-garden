<script lang="ts">
  import { CH, CW, type GrownShape } from 'virtual:engine';
  import { untrack } from 'svelte';
  import { draw, grow, later, stage, type PlantJob } from './plants.svelte.ts';
  import { store } from './store.svelte.ts';

  let { job, name, caption = '', px = 1.5, open }: { job: PlantJob; name: string; caption?: string; px?: number; open: (shape: GrownShape) => void } = $props();

  let canvas: HTMLCanvasElement;
  let shape = $state.raw<GrownShape>();
  let old = $state(true); // the picture doesn't show the latest change yet
  let failed = $state(false);
  const key = $derived(JSON.stringify(job));

  $effect(() => {
    const now = JSON.parse(key) as PlantJob;
    const at = stage.now;
    void store.generator; // grows again when the generator changes
    untrack(() => (old = true));
    return later(canvas, () => {
      try {
        const next = grow(now);
        draw(canvas, next, px, at);
        shape = next;
        failed = false;
      } catch (problem) {
        console.error(problem);
        failed = true;
      }
      old = false;
    });
  });
</script>

<figure>
  <button class={["plant", { old }]} data-tip="Shows this plant larger. There it moves when you touch it." aria-label="Enlarge {name}" disabled={!shape} onclick={() => shape && open(shape)}>
    <canvas bind:this={canvas} width={CW * px} height={CH * px}></canvas>
  </button>
  {#if failed}<figcaption>This plant could not be grown</figcaption>{:else if caption}<figcaption>{caption}</figcaption>{/if}
</figure>

<style>
  figure { margin: 0; }
  .plant { display: flex; justify-content: center; width: 100%; padding: 0; border-color: transparent; background: #fafafa; overflow: hidden; }
  .plant:hover:enabled { border-color: #888; }
  .old canvas { opacity: 0.35; }
  canvas { flex: none; display: block; image-rendering: pixelated; }
  figcaption { padding-top: 4px; }
</style>
