<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import { Planet, PlanetRules } from 'virtual:heavens';
  import Plant from './Plant.svelte';
  import { fits, nameOf, roll, shareOut } from './planets.ts';
  import { queue } from './plants.svelte.ts';
  import { store } from './store.svelte.ts';

  let { number = $bindable(), edit, open }: { number: number; edit: (id: string) => void; open: (shape: GrownShape, title: string) => void } = $props();

  const COUNT = 12;
  const SIZE = 260;
  let round = $state(1);
  let hidden = $state(false);
  let every = $state(false); // also labels that have no recipes yet
  let first = $state('');
  const { LABELS, CLIMATE } = PlanetRules;

  const used = $derived(new Set(store.content.recipes.filter((r) => r.on).flatMap((r) => r.labels)));
  const pool = $derived(every ? Object.keys(LABELS) : Object.keys(LABELS).filter((l) => used.has(l)));
  const place = $derived(roll(number, pool, pool.includes(first) ? first : ''));
  // Text, so that a change elsewhere in the recipes doesn't draw the same planet again
  const about = $derived(JSON.stringify({ ...place, number }));
  const look = $derived.by(() => {
    const { labels, climate, number } = JSON.parse(about) as typeof place & { number: number };
    return PlanetRules.propose({ climate, labels, colour: 'hint' }, number, 1)[0];
  });
  const fitting = $derived(store.content.recipes.filter((r) => fits(r, place)));
  const plants = $derived(shareOut(store.content, place, `plants-${number}-${round}`, COUNT));

  const turning = (box: HTMLElement) => {
    const { canvas, draw } = Planet.view(look.spec, SIZE);
    box.replaceChildren(canvas);
    draw(20);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let time = 20;
    // Growing plants comes first
    const timer = setInterval(() => queue.left || document.hidden || draw((time += 0.08)), 80);
    return () => clearInterval(timer);
  };
</script>

<div class="view">
  <aside>
    <div class="bar">
      <button disabled={number <= 1} onclick={() => number--}>Previous</button>
      <strong>Planet {number}</strong>
      <button onclick={() => number++}>Next</button>
    </div>
    <div class="picture" role="img" aria-label="Planet {number}" {@attach turning}></div>
    <h2>Labels</h2>
    <ul>{#each place.labels as label (label)}<li>{nameOf(label)}{used.has(label) ? '' : ' (no recipes yet)'}</li>{:else}<li>None: no recipe has a label</li>{/each}</ul>
    <h2>Climate</h2>
    <dl>{#each Object.entries(place.climate) as [what, level] (what)}<dt>{CLIMATE[what].name}</dt><dd>{level}</dd>{/each}</dl>
    {#if !hidden}
      <h2>Recipes that fit</h2>
      <ul>{#each fitting as r (r.id)}<li><button class="link" onclick={() => edit(r.id)}>{r.name}</button></li>{:else}<li>None: only the climate decides</li>{/each}</ul>
    {/if}
    <h2>Which planets</h2>
    <label class="column">Always with
      <select bind:value={first}><option value="">any label</option>{#each pool as label (label)}<option value={label}>{nameOf(label)}</option>{/each}</select>
    </label>
    <label><input type="checkbox" bind:checked={every} /> Also labels without recipes</label>
    <label class="column">Plants that follow a recipe: {Math.round(store.content.share * 100)}%
      <input type="range" min="0" max="1" step="0.01" value={store.content.share} oninput={(e) => { const share = +e.currentTarget.value; store.change('share', (content) => (content.share = share)); }} />
    </label>
  </aside>
  <section aria-label="Plants of this planet">
    <div class="bar">
      <button onclick={() => round++}>Other plants</button>
      <label><input type="checkbox" bind:checked={hidden} /> Hide which recipe they follow</label>
    </div>
    <div class="plants">
      {#each plants as recipe, n (n)}
        {const title = $derived(hidden ? `Plant ${n + 1}` : (recipe?.name ?? 'Climate only'))}
        <Plant job={{ climate: place.climate, rules: recipe?.rules ?? null, seed: `planet-${number}-${round}-${n}` }} name="plant {n + 1}" caption={title} open={(shape) => open(shape, title)} />
      {/each}
    </div>
  </section>
</div>

<style>
  .view { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 24px; align-items: start; }
  aside { display: flex; flex-direction: column; gap: 6px; }
  aside h2 { margin: 10px 0 0; }
  .bar { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }
  aside .bar { justify-content: space-between; margin: 0; }
  .picture { background: #15121a; display: flex; justify-content: center; padding: 10px; min-height: 260px; }
  .picture :global(canvas) { image-rendering: pixelated; }
  ul { margin: 0; padding-left: 18px; }
  dl { margin: 0; display: grid; grid-template-columns: auto 1fr; gap: 2px 12px; }
  dd { margin: 0; }
  .column { flex-direction: column; align-items: stretch; }
  .plants { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px 10px; }
</style>
