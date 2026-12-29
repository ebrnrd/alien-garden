<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import Editor from './Editor.svelte';
  import Plant from './Plant.svelte';
  import { edges, nameOf, problem } from './planets.ts';
  import { store, type Recipe } from './store.svelte.ts';

  let { chosen = $bindable(), open }: { chosen: string; open: (shape: GrownShape, title: string) => void } = $props();

  const EACH = 4;
  let round = $state(1);
  const recipes = $derived(store.content.recipes);
  const recipe = $derived(recipes.find((r) => r.id === chosen) ?? recipes[0]);
  const climates = $derived(recipe ? edges(recipe) : []);
  // Under its first label. Those without one come first: they still need something
  const groups = $derived.by(() => {
    const out = new Map<string, Recipe[]>();
    for (const r of recipes) out.set(r.labels[0] ?? '', [...(out.get(r.labels[0] ?? '') ?? []), r]);
    return [...out].sort(([a], [b]) => (a ? nameOf(a) : '').localeCompare(b ? nameOf(b) : ''));
  });
  const fresh = () => crypto.randomUUID().slice(0, 8);

  function add() {
    const id = fresh();
    store.change('add', ({ recipes }) => recipes.push({ id, name: 'New recipe', idea: '', on: true, labels: [], with: [], without: [], when: {}, rules: {} }));
    chosen = id;
  }
  function copy() {
    const id = fresh();
    const from = $state.snapshot(recipe);
    store.change('copy', ({ recipes }) => recipes.splice(recipes.findIndex((r) => r.id === from.id) + 1, 0, { ...from, id, name: `${from.name} 2` }));
    chosen = id;
  }
  function remove() {
    const at = recipes.indexOf(recipe);
    const { id } = recipe;
    chosen = (recipes[at + 1] ?? recipes[at - 1])?.id ?? '';
    store.change('remove', (content) => (content.recipes = content.recipes.filter((r) => r.id !== id)));
  }
</script>

<div class="view">
  <nav aria-label="Recipes">
    <button onclick={add}>New recipe</button>
    {#each groups as [label, list] (label)}
      <h2>{label ? nameOf(label) : 'Without a label'}</h2>
      {#each list as r (r.id)}
        <button class="item" aria-current={r === recipe} onclick={() => (chosen = r.id)}>{r.name || 'Without a name'}{!r.on ? ' (off)' : problem(r) ? ' (!)' : ''}</button>
      {/each}
    {/each}
  </nav>
  {#if recipe}
    {#key recipe.id}<Editor {recipe} {copy} {remove} />{/key}
    <section aria-label="Plants of this recipe">
      <div class="top">
        <button onclick={() => round++}>Other plants</button>
        <span class="note">Each row is a climate this recipe can meet. Plants below each other come from the same seed, so what differs is the climate.</span>
      </div>
      {#each climates as { name, labels, climate } (name)}
        <h2>{name} <span class="note">{Object.values(climate).join(', ')}{labels.length ? `. ${labels.map(nameOf).join(', ')}` : ''}</span></h2>
        <div class="row">
          {#each { length: EACH }, n (n)}
            <Plant job={{ climate, rules: recipe.rules, seed: `try-${round}-${n}` }} name="plant {n + 1}, {name}" open={(shape) => open(shape, `${recipe.name}, ${name.toLowerCase()}`)} />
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
  nav { display: flex; flex-direction: column; gap: 4px; }
  nav h2 { margin: 10px 0 0; }
  .item { text-align: left; border-color: transparent; }
  .item[aria-current='true'] { background: #111; color: #fff; }
  .top { display: flex; gap: 12px; align-items: center; }
  .row { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; }
  section h2 { margin: 16px 0 6px; }
  @media (max-width: 1100px) { .view { grid-template-columns: 180px minmax(0, 1fr); } section { grid-column: 1 / -1; } }
</style>
