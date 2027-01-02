<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import { onMount } from 'svelte';
  import ComingView from './ComingView.svelte';
  import GeneratorView from './GeneratorView.svelte';
  import LabelsView from './LabelsView.svelte';
  import Large from './Large.svelte';
  import { labelsOn } from './planets.ts';
  import NamesView from './NamesView.svelte';
  import NumbersView from './NumbersView.svelte';
  import PlanetsView from './PlanetsView.svelte';
  import { queue, stage } from './plants.svelte.ts';
  import RecipesView from './RecipesView.svelte';
  import SignsView from './SignsView.svelte';
  import StarsView from './StarsView.svelte';
  import TextsView from './TextsView.svelte';
  import Tips from './Tips.svelte';
  import { store } from './store.svelte.ts';

  // The address remembers the view, the recipe, the planet, the label, the star, the texts and the draft for signs, for reloading
  const [view0, recipe0, planet0, label0, star0, group0, draft0] = location.hash.slice(1).split('/');
  let view = $state(view0 === 'planets' || view0 === 'labels' || view0 === 'names' || view0 === 'stars' || view0 === 'coming' || view0 === 'numbers' || view0 === 'generator' || view0 === 'texts' || view0 === 'signs' ? view0 : 'recipes');
  let chosen = $state(recipe0 ?? '');
  let number = $state(Math.max(1, Math.floor(Number(planet0)) || 1));
  /** The label that is open. None: all of them in a table */
  let label = $state(label0 ?? '');
  let star = $state(Math.min(500, Math.max(1, Math.floor(Number(star0)) || 1)));
  /** The part of the game whose texts are open */
  let group = $state(group0 ?? 'title');
  /** The draft for signs that is open. 'game': what the game does now */
  let draft = $state(draft0 ?? '');
  // Which planets to show: always with these labels (or any), and also with labels that are switched off
  let always = $state<string[]>([]);
  let every = $state(false);
  let large = $state.raw<{ shape: GrownShape; title: string }>();
  $effect(() => history.replaceState(null, '', `#${view}/${chosen}/${number}/${label}/${star}/${group}/${draft}`));
  const edit = (id: string) => {
    chosen = id;
    view = 'recipes';
  };
  function planets(label: string) {
    if (!labelsOn().includes(label)) every = true;
    always = [label];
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
  <!-- Stars, what their planets are like, what grows there, both together, what it is all called, the stars that come of it, how it all plays, and all words -->
  <button aria-pressed={view === 'stars'} data-tip="Which kinds of stars there are, and how many planets they have." onclick={() => (view = 'stars')}>Stars</button>
  <button aria-pressed={view === 'labels'} data-tip="What planets are like: their labels, climate and looks." onclick={() => { if (view === 'labels') label = ''; view = 'labels'; }}>Planet Labels</button>
  <button aria-pressed={view === 'generator'} data-tip="How often each body, stem, leaf, colour, flower, fruit and root comes, on plants without a recipe." onclick={() => (view = 'generator')}>Plants Generator</button>
  <button aria-pressed={view === 'recipes'} data-tip="How plants live: what they look like, and on which planets." onclick={() => (view = 'recipes')}>Recipes</button>
  <button aria-pressed={view === 'planets'} data-tip="Planets as the game makes them, with their plants." onclick={() => (view = 'planets')}>Planet Preview</button>
  <button aria-pressed={view === 'names'} data-tip="What stars and planets are called, and the words players name plants with." onclick={() => (view = 'names')}>Names</button>
  <button aria-pressed={view === 'coming'} data-tip="The stars of the game in their order. Here you can change single ones." onclick={() => (view = 'coming')}>Coming up</button>
  <button aria-pressed={view === 'numbers'} data-tip="How the game feels: how long things take, how picky plants are, what the grades ask for." onclick={() => (view = 'numbers')}>Numbers</button>
  <button aria-pressed={view === 'texts'} data-tip="All words players read: buttons, headings, messages and the care guide." onclick={() => (view = 'texts')}>Texts</button>
  <button aria-pressed={view === 'signs'} data-tip="Which problem shows which signs on a plant. Drafts to try out and balance: nothing here changes the game." onclick={() => (view = 'signs')}>Signs</button>
  <span class="gap"></span>
  {#if view === 'recipes' || view === 'planets' || view === 'coming' || view === 'generator'}
    <span class="stage" role="group" aria-label="Show the plants">
      <button aria-pressed={stage.now === 'flower'} data-tip="Shows all plants while they flower." onclick={() => (stage.now = 'flower')}>In flower</button>
      <button aria-pressed={stage.now === 'fruit'} data-tip="Shows all plants while they bear fruit." onclick={() => (stage.now = 'fruit')}>In fruit</button>
    </span>
  {/if}
  <span class="note">{queue.left ? `${queue.left} plants to go` : ''}</span>
  <span data-tip="Takes back the last change on any page (Ctrl+Z)."><button disabled={!store.canUndo} onclick={() => store.undo()}>Undo</button></span>
  <span data-tip="Does again what you took back (Ctrl+Y)."><button disabled={!store.canRedo} onclick={() => store.redo()}>Redo</button></span>
  <span class="state" role="status">{SAYS[store.state]}</span>
  {#if store.state === 'failed'}<button onclick={() => (store.content.recipes.length ? store.save() : store.load())}>Try again</button>{/if}
  {#if store.state === 'elsewhere'}<button onclick={() => store.load()}>Load it, and lose the last change here</button>{/if}
</header>
<main>
  {#if store.state === 'loading'}
    <p>Loading…</p>
  {:else if store.content.recipes.length || store.state !== 'failed'}
    {#if view === 'recipes'}<RecipesView bind:chosen {open} />
    {:else if view === 'labels'}<LabelsView bind:label {edit} {planets} />
    {:else if view === 'names'}<NamesView />
    {:else if view === 'numbers'}<NumbersView />
    {:else if view === 'generator'}<GeneratorView {open} />
    {:else if view === 'texts'}<TextsView bind:group />
    {:else if view === 'signs'}<SignsView bind:draft />
    {:else if view === 'stars'}<StarsView />
    {:else if view === 'coming'}<ComingView bind:star {open} {edit} />
    {:else}<PlanetsView bind:number bind:always bind:every {open} {edit} />{/if}
  {:else}
    <p>The files in content/ could not be loaded. Is the game's server running?</p>
  {/if}
</main>
<Tips />
{#if large}<Large {...large} close={() => (large = undefined)} />{/if}

<style>
  header { position: sticky; top: 0; z-index: 1; display: flex; gap: 8px; align-items: center; padding: 10px 16px; background: #fff; border-bottom: 1px solid #ccc; }
  .gap { flex: 1; }
  .stage { display: flex; gap: 4px; }
  .state { min-width: 70px; }
  main { padding: 16px; }
</style>
