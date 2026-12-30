<!-- The column at the left of the catalogue on a computer: the star, and below it all its planets with what is known about them. The chosen one is black.
     The star's name opens the list of stars in their place. The search is at the bottom, as in the diary. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import PlanetPicture from '../../components/PlanetPicture.svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import SearchField from '../../components/SearchField.svelte';
  import Tag from '../../components/Tag.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { discovered, discoveredAll, isTravelling, starHere } from '../../game/journey.ts';
  import { distanceOf, rangeOf, starOf } from '../../game/planets.ts';
  import StarList from './StarList.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    star: number;
    /** undefined: all */
    planet: number | undefined;
    /** The list of stars is open */
    choosing: boolean;
    /** What is being searched for. Then no planet is the chosen one */
    words: string;
    onsearch: (words: string) => void;
    onchoose: (star: number, planet?: number) => void;
  }
  let { star, planet, choosing = $bindable(), words, onsearch, onchoose }: Props = $props();
  const { name, planets } = $derived(starOf(star));
  const searching = $derived(!!words.trim());
  const PICTURE = 52; // with the room for clouds and moons around the planet, which reaches over its place
</script>

{#snippet summary(name: string, { found, all }: { found: number; all: number })}
  <span class="words">
    <span>{name}</span>
    <span class="count">{say('catalogue.found', { found, all })}</span>
    <ProgressBar value={found} max={all} label={say('other.discoveredOn', { name })} />
  </span>
{/snippet}

<div class="column">
  <button type="button" class="star" aria-expanded={choosing} onclick={() => (choosing = !choosing)}>
    <span><span class="name">{name}</span><span class="small">{star === starHere() && !isTravelling() ? say('catalogue.current') : say('catalogue.departed')}</span></span>
    <span class={['arrow', { choosing }]}><Icon name="down" /></span>
  </button>
  {#if choosing}
    <div class="stars" in:dissolve={{ time: 'quick' }}><StarList {star} onchoose={(star) => onchoose(star)} /></div>
  {:else}
    <div class="planets" role="group" aria-label={say('catalogue.planets')} in:dissolve={{ time: 'quick' }}>
      <button type="button" class={['all', { 'on-black': !searching && planet === undefined }]} aria-pressed={!searching && planet === undefined} onclick={() => onchoose(star)}>
        <span class="line"><span class="picture"><span class="number">{planets.length}</span></span>{@render summary(say('catalogue.allPlanets'), discoveredAll(star))}</span>
      </button>
      {#each planets as x, i (x.name)}
        <button type="button" class={{ 'on-black': !searching && i === planet }} aria-pressed={!searching && i === planet} onclick={() => onchoose(star, i)}>
          <span class="line">
            <span class="picture"><span class="planet" style:width="{PICTURE}px" style:height="{PICTURE}px"><PlanetPicture {star} planet={i} kind={x.kind} size={PICTURE} /></span></span>
            {@render summary(x.name, discovered(star, i))}
          </span>
          <span class="tags">
            <Tag filled>{rangeOf(x)}</Tag>
            <Tag filled>{distanceOf(x)}</Tag>
            {#each x.labels as label}<Tag>{label}</Tag>{/each}
          </span>
        </button>
      {/each}
    </div>
  {/if}
  <div class="search"><SearchField label={say('catalogue.search')} bind:value={() => words, onsearch} /></div>
</div>

<style>
  .column {
    display: flex;
    flex-direction: column;
    width: var(--side);
    height: 100%;
    border-right: var(--line) solid var(--ink);
  }
  button {
    display: block;
    width: 100%;
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .star {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    padding: var(--space-12) var(--space-16);
    border-bottom: var(--line) solid var(--ink);
  }
  .name,
  .small {
    display: block;
  }
  .name {
    margin-top: calc(-1 * var(--space-4));
    font: var(--text-20);
  }
  .small {
    margin: calc(-1 * var(--space-2)) 0;
    font: var(--text-12);
  }
  .arrow.choosing {
    rotate: 180deg;
  }
  .search {
    padding: var(--space-8) var(--space-12) var(--space-12);
    border-top: var(--line) solid var(--ink);
  }
  .stars,
  .planets {
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .stars :global(button) {
    padding-inline: var(--space-16);
  }
  .planets > button,
  .stars :global(button) {
    border-bottom: var(--line) solid var(--black); /* also below the chosen one, which is black */
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    padding: var(--space-8) var(--space-12);
  }
  .picture {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--planet-small);
    height: var(--planet-small);
  }
  .planet {
    margin: calc(-1 * var(--space-4));
    pointer-events: none;
  }
  .number {
    display: grid;
    place-items: center;
    width: calc(var(--planet-small) - var(--space-4));
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--ink);
    color: var(--paper);
    font: var(--text-14);
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  .words > span {
    display: block;
  }
  .count {
    padding-bottom: var(--space-2);
    font: var(--text-12);
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    padding: 0 var(--space-12) var(--space-12);
  }
</style>
