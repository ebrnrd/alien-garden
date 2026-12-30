<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import { Planet, PlanetRules } from 'virtual:heavens';
  import PlanetColour from './PlanetColour.svelte';
  import Plant from './Plant.svelte';
  import { describe } from './settings.ts';
  import { labelsOn, nameOf, ordinaryOf, roll, sharedFor, sharedOf, shareOut, together } from './planets.ts';
  import { queue } from './plants.svelte.ts';
  import { store } from './store.svelte.ts';

  let { number = $bindable(), first = $bindable(), every = $bindable(), edit, open }: { number: number; first: string; every: boolean; edit: (id: string) => void; open: (shape: GrownShape, title: string) => void } = $props();

  const COUNT = 12;
  const SIZE = 260;
  let round = $state(1);
  let hidden = $state(false);
  const { CLIMATE } = PlanetRules;

  const used = $derived(labelsOn());
  const pool = $derived(every ? Object.keys(PlanetRules.LABELS) : used);
  const place = $derived(roll(number, pool, pool.includes(first) ? first : ''));
  // Text, so that a change elsewhere in the recipes doesn't draw the same planet again
  const about = $derived(JSON.stringify({ ...place, number }));
  const look = $derived.by(() => {
    const { labels, climate, number } = JSON.parse(about) as typeof place & { number: number };
    return PlanetRules.propose({ climate, labels, colour: 'hint' }, number, 1)[0];
  });
  const hue = $derived(Math.round(PlanetRules.mainHue(look.spec)));
  const fitting = $derived(ordinaryOf(store.content, place));
  const able = $derived(sharedFor(store.content, place));
  const shared = $derived(sharedOf(store.content, place, `shared-${number}`));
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
    <ul>{#each place.labels as label (label)}<li>{nameOf(label)}{used.includes(label) ? '' : ' (off)'}</li>{:else}<li>None: all labels are switched off</li>{/each}</ul>
    <h2>Climate</h2>
    <dl>{#each Object.entries(place.climate) as [what, level] (what)}<dt>{CLIMATE[what].name}</dt><dd>{level}</dd>{/each}<dt>Main colour</dt><dd><PlanetColour {hue} /></dd></dl>
    {#if !hidden}
      <h2>Shared by all plants</h2>
      <p>{shared ? `${shared.name}: ${describe(shared.rules) || 'nothing yet'}` : 'Nothing'}</p>
      {#if able.length}
        <ul>{#each able as { recipe, chance } (recipe.id)}<li><button class="link" onclick={() => edit(recipe.id)}>{recipe.name}</button> {Math.round(chance * 100)}%{recipe.id === shared?.id ? ', picked' : ''}</li>{/each}</ul>
      {/if}
      <h2>Recipes that fit</h2>
      <ul>{#each fitting as r (r.id)}<li><button class="link" onclick={() => edit(r.id)}>{r.name}</button></li>{:else}<li>None: only the climate decides</li>{/each}</ul>
    {/if}
    <h2>Which planets</h2>
    <label class="column" data-tip="Every planet here gets this label. Its other labels are left to chance.">Always with
      <select bind:value={first}><option value="">any label</option>{#each pool as label (label)}<option value={label}>{nameOf(label)}</option>{/each}</select>
    </label>
    <label data-tip="Also shows planets with labels that are switched off, which the game doesn't give out."><input type="checkbox" bind:checked={every} /> Also labels that are off</label>
  </aside>
  <section aria-label="Plants of this planet">
    <label class="share" data-tip="The other plants are left to the climate alone. This counts for the whole game, not only for this planet.">
      <strong>Plants that follow a recipe: {Math.round(store.content.share * 100)}%</strong>
      <input type="range" min="0" max="1" step="0.01" value={store.content.share} oninput={(e) => { const share = +e.currentTarget.value; store.change('share', (content) => (content.share = share)); }} />
      <span class="note">On all planets of the game</span>
    </label>
    <div class="bar">
      <button onclick={() => round++} data-tip="Shows twelve other plants of the same planet.">Other plants</button>
      <label data-tip="Hides the names under the plants, to see whether they fit together without knowing."><input type="checkbox" bind:checked={hidden} /> Hide which recipe they follow</label>
    </div>
    <div class="plants">
      {#each plants as recipe, n (n)}
        {const title = $derived(hidden ? `Plant ${n + 1}` : (recipe?.name ?? 'Climate only'))}
        <Plant job={{ climate: place.climate, hue, rules: together(shared, recipe?.rules ?? null), seed: `planet-${number}-${round}-${n}` }} name="plant {n + 1}" caption={title} open={(shape) => open(shape, title)} />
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
  .share { flex-wrap: wrap; gap: 6px 12px; margin-bottom: 12px; padding: 8px 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff; }
  .share strong { min-width: 235px; }
  .share input { width: 240px; }
  .column { flex-direction: column; align-items: stretch; }
  .plants { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px 10px; }
</style>
