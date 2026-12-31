<script lang="ts">
  import { PlantGen, PlantView, RootPlan, type GrownShape } from 'virtual:engine';
  import { draw } from './plants.svelte.ts';

  let { shape, title, close }: { shape: GrownShape; title: string; close: () => void } = $props();

  const show = (dialog: HTMLDialogElement) => dialog.showModal();
  const alive = (canvas: HTMLCanvasElement) => {
    const view = draw(canvas, shape, 3);
    PlantView.feel(view);
    return () => PlantView.unfeel(view);
  };
</script>

<dialog {@attach show} onclose={close}>
  <div class="head">
    <span><strong>{title}</strong><br />{shape.gen.sub}, {PlantGen.TYPE_NAMES[shape.gen.type]}. Roots: {RootPlan.describe(shape)}</span>
    <button onclick={close}>Close</button>
  </div>
  <canvas {@attach alive}></canvas>
</dialog>

<style>
  dialog { max-width: calc(100vw - 20px); max-height: calc(100vh - 20px); padding: 12px; border: 1px solid #111; }
  dialog::backdrop { background: #0006; }
  .head { display: flex; justify-content: space-between; align-items: start; gap: 20px; margin-bottom: 8px; }
  canvas { display: block; image-rendering: pixelated; cursor: crosshair; }
</style>
