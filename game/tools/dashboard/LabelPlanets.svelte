<!-- Planets with one label and no other, to see what it brings. They are drawn in the background (preview.worker.ts). -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { PlanetRules } from 'virtual:heavens';
  import { roll } from './planets.ts';
  import { previews } from './previews.ts';
  import { store } from './store.svelte.ts';

  let { id }: { id: string } = $props();
  const COUNT = 6;
  const SIZE = 220;
  const WAIT = 150; // after the last change, until they are drawn
  let round = $state(0);
  const planets = $derived(
    Array.from({ length: COUNT }, (_, i) => {
      const number = round * COUNT + i + 1;
      const { climate } = roll(number, [], [id]);
      const [{ spec, signs }] = PlanetRules.propose({ climate, labels: [id], colour: 'hint' }, number, 1);
      return { spec: JSON.stringify(spec), climate: Object.values(climate).join(', '), brings: signs.filter((s) => s.from === store.labels[id].name).map((s) => s.text) };
    }),
  );
  const canvases: HTMLCanvasElement[] = $state([]);
  let pictures = $state.raw<ReturnType<typeof previews>>();

  onMount(() => {
    const p = (pictures = previews(canvases));
    return p.stop;
  });
  // As text, so that a new name alone doesn't draw them again
  const specs = $derived(JSON.stringify(planets.map((p) => p.spec)));
  $effect(() => {
    const now = JSON.parse(specs) as string[];
    const p = pictures;
    const timer = setTimeout(() => p?.show(now), WAIT);
    return () => clearTimeout(timer);
  });
</script>

<section aria-label="Planets with this label">
  <div class="top"><button data-tip="Shows six others, with other climates and colours." onclick={() => round++}>Other planets</button><span class="note">Planets with this label only. Under each: what the label brings, then its climate.</span></div>
  <div class="planets">
    {#each planets as { climate, brings }, i (i)}
      <figure>
        <canvas bind:this={canvases[i]} width={SIZE} height={SIZE} aria-label="Planet {i + 1}"></canvas>
        <figcaption>{brings.join(', ') || 'Nothing that shows'}<div class="note">{climate}</div></figcaption>
      </figure>
    {/each}
  </div>
</section>

<style>
  section { position: sticky; top: 64px; }
  .top { display: flex; gap: 12px; align-items: center; }
  .planets { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px 10px; margin-top: 12px; }
  figure { margin: 0; }
  canvas { display: block; box-sizing: content-box; margin: auto; image-rendering: pixelated; }
  figure { background: #fff; border: 1px solid #ddd; }
  canvas { background: #15121a; width: 220px; height: 220px; padding: 10px calc(50% - 110px); }
  figcaption { padding: 6px 8px; }
</style>
