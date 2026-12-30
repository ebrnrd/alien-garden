<!-- The planets of a star side by side, and all of them together. The chosen one is filled. -->
<script lang="ts">
  import PlanetPicture from '../../components/PlanetPicture.svelte';
  import { discovered, discoveredAll } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  interface Props {
    star: number;
    /** undefined: all */
    planet: number | undefined;
    onchoose: (planet: number | undefined) => void;
  }
  let { star, planet, onchoose }: Props = $props();
  const { planets } = $derived(starOf(star));
  const PICTURE = 68; // with the room for clouds and moons around the planet
</script>

{#snippet choice(i: number | undefined, name: string, { found, all }: { found: number; all: number })}
  <button type="button" class={{ chosen: i === planet }} aria-pressed={i === planet} onclick={() => onchoose(i)}>
    <span class="picture">
      {#if i === undefined}<span class="all">{planets.length}</span>
      {:else}<span class="planet" style:width="{PICTURE}px" style:height="{PICTURE}px"><PlanetPicture {star} planet={i} kind={planets[i].kind} size={PICTURE} /></span>{/if}
    </span>
    <span>{name}</span>
    <span>{found}/{all}</span>
  </button>
{/snippet}

<div role="group" aria-label={say('catalogue.planets')}>
  {@render choice(undefined, say('catalogue.all'), discoveredAll(star))}
  {#each planets as { name }, i (name)}{@render choice(i, name, discovered(star, i))}{/each}
</div>

<style>
  div {
    display: flex;
    overflow-x: auto;
  }
  button {
    flex: 1 0 25%;
    max-width: calc(var(--column) / 2);
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-8) 0;
    font: var(--text-12);
    text-align: center;
  }
  button:focus-visible {
    outline-color: currentColor;
    outline-offset: calc(-3 * var(--line));
  }
  .chosen {
    background: var(--ink);
    color: var(--paper);
  }
  .picture {
    display: grid;
    place-items: center;
    height: calc(var(--touch) + var(--space-16));
    margin-bottom: var(--space-4);
  }
  .planet {
    pointer-events: none;
  }
  .all {
    display: grid;
    place-items: center;
    width: calc(var(--touch) + var(--space-12));
    aspect-ratio: 1;
    border-radius: 50%;
    background: var(--ink);
    color: var(--paper);
    font: var(--text-20);
  }
  .chosen .all {
    background: var(--paper);
    color: var(--ink);
  }
</style>
