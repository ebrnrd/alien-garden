<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import { onMount } from 'svelte';
  import LabelsView from './LabelsView.svelte';
  import Large from './Large.svelte';
  import { labelsWithRecipes } from './planets.ts';
  import PlanetsView from './PlanetsView.svelte';
  import { queue, stage } from './plants.svelte.ts';
  import RecipesView from './RecipesView.svelte';
  import { store } from './store.svelte.ts';

  // The address remembers the view, the recipe and the planet, for reloading
  const [view0, recipe0, planet0] = location.hash.slice(1).split('/');
  let view = $state(view0 === 'planets' || view0 === 'labels' ? view0 : 'recipes');
  let chosen = $state(recipe0 ?? '');
  let number = $state(Math.max(1, Math.floor(Number(planet0)) || 1));
  // Which planets to show: always with this label (or any), and also with labels that have no recipes
  let first = $state('');
  let every = $state(false);
  let large = $state.raw<{ shape: GrownShape; title: string }>();
  $effect(() => history.replaceState(null, '', `#${view}/${chosen}/${number}`));
  const edit = (id: string) => {
    chosen = id;
    view = 'recipes';
  };
  function planets(label: string) {
    if (!labelsWithRecipes(store.content).includes(label)) every = true;
    first = label;
    view = 'planets';
  }
  const open = (shape: GrownShape, title: string) => (large = { shape, title });

  onMount(() => void store.load());
  const SAYS = { loading: 'Loading…', saved: 'Saved', saving: 'Saving…', failed: 'Not saved', elsewhere: 'The file was changed somewhere else' };

  function keys(event: KeyboardEvent) {
    if (!(event.ctrlKey || event.metaKey) || (event.target as HTMLElement).matches('input:not([type=checkbox], [type=range]), textarea')) return;
    const key = event.key.toLowerCase();
    if (key !== 'z' && key !== 'y') return;
    event.preventDefault();
    if (key === 'y' || event.shiftKey) store.redo();
    else store.undo();
  }
  const leaving = (event: BeforeUnloadEvent) => {
    if (store.state !== 'saved' && store.state !== 'loading') event.preventDefault();
  };
</script>

<svelte:window onkeydown={keys} onbeforeunload={leaving} />

<header>
  <button aria-pressed={view === 'labels'} onclick={() => (view = 'labels')}>Labels</button>
  <button aria-pressed={view === 'recipes'} onclick={() => (view = 'recipes')}>Recipes</button>
  <button aria-pressed={view === 'planets'} onclick={() => (view = 'planets')}>Planets</button>
  <span class="gap"></span>
  {#if view !== 'labels'}
    <span class="stage" role="group" aria-label="Show the plants">
      <button aria-pressed={stage.now === 'flower'} onclick={() => (stage.now = 'flower')}>In flower</button>
      <button aria-pressed={stage.now === 'fruit'} onclick={() => (stage.now = 'fruit')}>In fruit</button>
    </span>
  {/if}
  <span class="note">{queue.left ? `${queue.left} plants to go` : ''}</span>
  <button disabled={!store.canUndo} onclick={() => store.undo()}>Undo</button>
  <button disabled={!store.canRedo} onclick={() => store.redo()}>Redo</button>
  <span class="state" role="status">{SAYS[store.state]}</span>
  {#if store.state === 'failed'}<button onclick={() => (store.content.recipes.length ? store.save() : store.load())}>Try again</button>{/if}
  {#if store.state === 'elsewhere'}<button onclick={() => store.load()}>Load it, and lose the last change here</button>{/if}
</header>
<main>
  {#if store.state === 'loading'}
    <p>Loading…</p>
  {:else if store.content.recipes.length || store.state !== 'failed'}
    {#if view === 'recipes'}<RecipesView bind:chosen {open} />
    {:else if view === 'labels'}<LabelsView {edit} {planets} />
    {:else}<PlanetsView bind:number bind:first bind:every {open} {edit} />{/if}
  {:else}
    <p>The recipes could not be loaded. Is the game's server running?</p>
  {/if}
</main>
{#if large}<Large {...large} close={() => (large = undefined)} />{/if}

<style>
  header { position: sticky; top: 0; z-index: 1; display: flex; gap: 8px; align-items: center; padding: 10px 16px; background: #fff; border-bottom: 1px solid #ccc; }
  .gap { flex: 1; }
  .stage { display: flex; gap: 4px; }
  .state { min-width: 70px; }
  main { padding: 16px; }
</style>
