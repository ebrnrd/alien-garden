<script lang="ts">
  import { Recipes, type GrownShape } from 'virtual:engine';
  import Editor from './Editor.svelte';
  import PlanetColour from './PlanetColour.svelte';
  import Plant from './Plant.svelte';
  import { describe } from './settings.ts';
  import { drawn, edges, hueOf, nameOf, problem } from './planets.ts';
  import { store, type Recipe } from './store.svelte.ts';

  let { chosen = $bindable(), open }: { chosen: string; open: (shape: GrownShape, title: string) => void } = $props();

  const EACH = 4;
  const PLANETS = 4;
  let round = $state(1);
  let search = $state('');
  const recipes = $derived(store.content.recipes);
  const recipe = $derived(recipes.find((r) => r.id === chosen) ?? recipes[0]);
  // Each climate stands for one planet, which has a colour of its own. "Other plants" are on other planets
  // A shared recipe always shows several, since each of them draws its own values
  const climates = $derived.by(() => {
    const all = recipe ? edges(recipe) : [];
    const shared = recipe?.shared !== undefined;
    return Array.from({ length: all.length && shared ? PLANETS : all.length }, (_, i) => {
      const at = all[i % all.length];
      const { rules } = shared ? drawn(recipe, `try-${round}-${i}`) : recipe;
      return { ...at, hue: Math.round(hueOf(round * 10 + i, at)), rules, says: shared ? describe(rules) : '' };
    });
  });
  const planetly = $derived(Recipes.all(recipe?.rules.lrule).length);
  // Under each of its labels. Those without one come first: they still need something
  const groups = $derived.by(() => {
    const out = new Map<string, Recipe[]>();
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    const about = (r: Recipe) => [r.name, r.idea, ...[...r.labels, ...r.with].map(nameOf)].join(' ').toLowerCase();
    for (const r of recipes.filter((r) => words.every((w) => about(r).includes(w)))) {
      for (const label of r.labels.length ? new Set(r.labels) : ['']) out.set(label, [...(out.get(label) ?? []), r]);
    }
    return [...out].sort(([a], [b]) => (a ? nameOf(a) : '').localeCompare(b ? nameOf(b) : ''));
  });

  function add() {
    search = '';
    chosen = store.add() || chosen;
  }
  function copy() {
    search = '';
    const from = $state.snapshot(recipe);
    chosen = store.add({ ...from, name: `${from.name} 2` }, from.id) || chosen;
  }
  function remove() {
    const at = recipes.indexOf(recipe);
    const { id } = recipe;
    chosen = (recipes[at + 1] ?? recipes[at - 1])?.id ?? '';
    store.change('remove', (content) => (content.recipes = content.recipes.filter((r) => r.id !== id)));
  }
</script>

<label class="share" data-tip="The other plants are left to the climate alone. This counts for all recipes and all planets, not only for the recipe chosen here.">
  <strong>Plants that follow a recipe: {Math.round(store.content.share * 100)}%</strong>
  <input type="range" min="0" max="1" step="0.01" value={store.content.share} oninput={(e) => { const share = +e.currentTarget.value; store.change('share', (content) => (content.share = share)); }} />
  <span class="note">On all planets of the game</span>
</label>
<div class="view">
  <nav aria-label="Recipes">
    <button onclick={add} data-tip="Adds an empty recipe. It starts switched off, so the game doesn't get it before it is finished.">New recipe</button>
    <input aria-label="Search the recipes" placeholder="Search" bind:value={search} />
    <div class="list">
      {#each groups as [label, list] (label)}
        <h2>{label ? nameOf(label) : 'Without a label'}</h2>
        {#each list as r (r.id)}
          <button class="item" aria-current={r === recipe} onclick={() => (chosen = r.id)}>{r.name || 'Without a name'}{r.shared !== undefined ? ', shared' : ''}{!r.on ? ' (off)' : problem(r) ? ' (!)' : ''}</button>
        {/each}
      {:else}
        <p class="note">Nothing found</p>
      {/each}
    </div>
  </nav>
  {#if recipe}
    {#key recipe.id}<Editor {recipe} {copy} {remove} />{/key}
    <section aria-label="Plants of this recipe">
      <div class="top">
        <button onclick={() => round++} data-tip="Grows this recipe again on other planets, from other seeds.">Other plants</button>
        <span class="note">{recipe.shared === undefined ? 'Each row is a climate this recipe can meet. Plants below each other come from the same seed, so what differs is the climate.' : 'Each row is a planet that picked this recipe. Its plants follow no other recipe here; the page Planet Preview shows both together.'}</span>
      </div>
      {#each climates as { name, labels, climate, hue, rules, says }, i (i)}
        <h2>{name} <span class="note">{Object.values(climate).join(', ')}{labels.length ? `. ${labels.map(nameOf).join(', ')}` : ''}</span>{#if planetly}<span class="planet">Planet: <PlanetColour {hue} /></span>{/if}</h2>
        {#if says}<p>This planet drew {says}</p>{/if}
        <div class="row">
          {#each { length: EACH }, n (n)}
            <Plant job={{ climate, hue, rules, seed: `try-${round}-${n}` }} name="plant {n + 1}, {name}" open={(shape) => open(shape, `${recipe.name}, ${name.toLowerCase()}`)} />
          {/each}
        </div>
      {:else}
        <p>No planet can have this recipe, so there is nothing to show.</p>
      {/each}
    </section>
  {:else}
    <p>There are no recipes.</p>
  {/if}
</div>

<style>
  .view { display: grid; grid-template-columns: 180px 340px minmax(0, 1fr); gap: 24px; align-items: start; }
  .share { flex-wrap: wrap; gap: 6px 12px; margin-bottom: 12px; padding: 8px 12px; border: 1px solid #ccc; border-radius: 4px; background: #fff; }
  .share strong { min-width: 235px; }
  .share input { width: 240px; }
  /* The list scrolls by itself. Its height leaves room for the header and the share above it, so its end is in sight without scrolling the page */
  nav { position: sticky; top: 68px; display: flex; flex-direction: column; gap: 4px; max-height: calc(100vh - 150px); }
  .list { display: flex; flex-direction: column; gap: 4px; min-height: 0; margin: 0 -4px; padding: 4px; overflow-y: auto; overscroll-behavior: contain; }
  .list h2 { margin: 10px 0 0; }
  .item { text-align: left; border-color: transparent; }
  .item[aria-current='true'] { background: #111; color: #fff; }
  .top { display: flex; gap: 12px; align-items: center; }
  .row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  .planet { margin-left: 10px; font-weight: 400; font-size: 13px; }
  section h2 { margin: 16px 0 6px; }
  @media (max-width: 1100px) { .view { grid-template-columns: 180px minmax(0, 1fr); } section { grid-column: 1 / -1; } }
</style>
