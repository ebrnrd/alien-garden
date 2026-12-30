<!-- Finding a plant in the garden: the stars its plants come from, each opens and shows them below it. While something is typed, the plants with that name instead. Lies over the garden. -->
<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import PlantRow from '../../components/PlantRow.svelte';
  import SectionLabel from '../../components/SectionLabel.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { find, plants, starsOf, type Standing } from '../../game/garden.svelte.ts';
  import { speciesOf, starOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  let { all, words, onfind, onback }: { all: Standing[]; words: string; onfind: (plant: number) => void; onback: () => void } = $props();
  const found = $derived(words.trim() ? find(all, words) : undefined);
  const unfolded = new SvelteSet<number>();
</script>

<div class="finder on-grey" transition:dissolve={{ time: 'quick' }}>
  <div class="back"><Button look="outline" icon="back" onclick={onback}>{say('garden.back')}</Button></div>
  <SectionLabel>{found ? say('catalogue.plants') : say('catalogue.stars')}</SectionLabel>
  {#if found}
    {#each found as { first, count } (first.species)}
      <PlantRow name={first.name} {...first.look} onclick={() => onfind(first.id)}>
        <p>{starOf(first.star).name}</p>
        {#if count > 1}<p>{plants(count)}</p>{/if}
      </PlantRow>
    {:else}
      <p class="nothing">{say('garden.nothing')}</p>
    {/each}
  {:else}
    {#each starsOf(all) as { star, plants: own } (star)}
      {const open = $derived(unfolded.has(star))}
      <button type="button" class="star" aria-expanded={open} onclick={() => (open ? unfolded.delete(star) : unfolded.add(star))}>
        <span class="name">{starOf(star).name}</span><span>{plants(own.length)}</span><span class={['arrow', { open }]}><Icon name="down" /></span>
      </button>
      {#if open}
        <div transition:dissolve={{ time: 'quick' }}>
          {#each own as { id, species, name, look } (id)}
            {const { code, planet } = $derived(speciesOf(species))}
            <PlantRow {name} {...look} inset onclick={() => onfind(id)}>
              <p>{code}</p>
              <p>{planet.name}</p>
            </PlantRow>
          {/each}
        </div>
      {/if}
    {/each}
  {/if}
</div>

<style>
  .finder {
    position: absolute;
    inset: 0;
    z-index: var(--layer-bars);
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .back {
    padding: var(--space-8);
  }
  .star {
    display: flex;
    align-items: center;
    gap: var(--space-12);
    width: 100%;
    padding: var(--space-16);
    border-bottom: var(--line) solid var(--ink);
    font: var(--text-12);
  }
  .star:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .name {
    flex: 1;
    font: var(--text-16);
    text-align: left;
  }
  .arrow.open {
    rotate: 180deg;
  }
  .nothing {
    padding: var(--space-24) var(--space-16);
    color: var(--quiet);
    font: var(--text-14);
  }
</style>
