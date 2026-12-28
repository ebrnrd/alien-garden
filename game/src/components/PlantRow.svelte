<!-- A plant in a list: picture at the left, words beside it, and room for something at the right (the rings in the diary).
     size: how wide the picture is. inset: a try that belongs to the plant above. Rows draw the line below themselves. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { PlanetKind, PlantLife } from '../engine/pictures.ts';
  import PlantPicture from './PlantPicture.svelte';

  interface Props {
    name: string;
    species: string;
    planet: PlanetKind;
    sibling?: number | string;
    life?: PlantLife;
    size?: 'normal' | 'half';
    inset?: boolean;
    onclick?: (event: MouseEvent) => void;
    children?: Snippet;
    side?: Snippet;
  }
  let { name, species, planet, sibling, life, size = 'normal', inset = false, onclick, children, side }: Props = $props();
</script>

<article class={[size, { inset }]}>
  <div class="picture"><PlantPicture {species} {planet} {sibling} {life} /></div>
  <div class="words">
    <h3><button type="button" {onclick}>{name}</button></h3>
    {@render children?.()}
  </div>
  {#if side}<div class="side">{@render side()}</div>{/if}
</article>

<style>
  article {
    position: relative;
    display: flex;
    border-bottom: var(--line) solid var(--ink);
    --picture: 28%;
  }
  .half {
    --picture: 50%;
  }
  .picture {
    flex: none;
    width: var(--picture);
    max-width: var(--column);
    border-right: var(--line) solid var(--ink);
  }
  /* The black edge takes its room from the picture, so all names stay in one line */
  .inset .picture {
    border-left: var(--space-16) solid var(--ink);
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
    padding: var(--space-12);
    font: var(--text-12);
  }
  h3 {
    font: var(--text-16);
  }
  h3 button::before {
    content: '';
    position: absolute;
    inset: 0;
  }
  h3 button:focus-visible {
    outline: 0;
  }
  h3 button:focus-visible::before {
    outline: var(--line) solid var(--ink);
    outline-offset: calc(-3 * var(--line));
  }
  /* whatever can be pressed in the row lies above the row's own button */
  .words :global(> :not(h3) button),
  .side :global(button) {
    position: relative;
  }
  .side {
    display: grid;
    place-items: center;
    padding: 0 var(--space-8);
  }
</style>
