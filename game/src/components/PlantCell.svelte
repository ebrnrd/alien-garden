<!-- A plant in a grid: its name and planet stand in the dark soil of the picture. Goes into Grid. -->
<script lang="ts">
  import type { Made, PlantLife } from '../engine/pictures.ts';
  import Icon from './Icon.svelte';
  import Pencil from './Pencil.svelte';
  import PlantPicture from './PlantPicture.svelte';
  import { say } from '../texts.ts';

  interface Props {
    name: string;
    species: string;
    planet: Made;
    planetName: string;
    sibling?: number | string;
    life?: PlantLife;
    /** The player has grown it: a sprout in the corner */
    mine?: boolean;
    onclick?: (event: MouseEvent) => void;
    onplanet?: () => void;
    /** Its name can still be voted on: a pencil beside it */
    onname?: () => void;
  }
  let { name, species, planet, planetName, sibling, life, mine = false, onclick, onplanet, onname }: Props = $props();
</script>

<article>
  <PlantPicture {species} {planet} {sibling} {life} />
  {#if mine}<span class="mine on-black"><Icon name="seeds" size="small" label={say('people.yours')} /></span>{/if}
  <div class="words on-black">
    <h3><button type="button" class="open" {onclick}>{name}</button>{#if onname}<span class="pencil"><Pencil onclick={onname} /></span>{/if}</h3>
    <button type="button" class="planet" onclick={onplanet}><Icon name="planet" size="small" /><span>{planetName}</span></button>
  </div>
</article>

<style>
  article {
    position: relative;
  }
  .mine {
    position: absolute;
    right: var(--space-8);
    top: var(--space-8);
    padding: var(--space-2);
  }
  .words {
    position: absolute;
    inset: auto 0 0;
    padding: var(--space-4) var(--space-8) var(--space-8);
    background: none;
    /* a thin dark edge around the letters, so light roots behind them don't make them hard to read */
    --edge: var(--line-thin);
    --back: calc(-1 * var(--line-thin));
    text-shadow:
      var(--edge) 0 var(--paper),
      var(--back) 0 var(--paper),
      0 var(--edge) var(--paper),
      0 var(--back) var(--paper),
      var(--edge) var(--edge) var(--paper),
      var(--back) var(--back) var(--paper),
      var(--edge) var(--back) var(--paper),
      var(--back) var(--edge) var(--paper),
      0 0 var(--space-4) var(--paper);
  }
  h3 {
    margin-bottom: var(--space-4);
    text-wrap: balance;
  }
  .pencil {
    position: relative;
    display: inline-block;
    margin-left: var(--space-8);
    vertical-align: middle;
  }
  /* The whole picture opens the plant. Only the planet's name lies above it */
  .open::before {
    content: '';
    position: absolute;
    inset: auto 0 0;
    aspect-ratio: var(--case-shape);
  }
  .open:focus-visible {
    outline: 0;
  }
  .open:focus-visible::before {
    outline: var(--line) solid var(--ink);
    outline-offset: calc(-2 * var(--line));
    box-shadow: inset 0 0 0 calc(3 * var(--line)) var(--paper);
  }
  .planet {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    font: var(--text-12);
    text-decoration: underline;
    text-underline-offset: var(--space-2);
  }
  .planet::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-4)) 0 calc(-1 * var(--space-8));
  }
</style>
