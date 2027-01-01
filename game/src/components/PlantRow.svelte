<!-- A plant in a list: picture at the left, words beside it, and room for something at the right (the rings in the diary).
     size: how wide the picture is; large: as normal, with larger words, for a computer. inset: a try that belongs to the plant above. dark: words on black, for plants that are still growing.
     expanded: if the row opens something below itself, whether it is open. Rows draw the line below themselves. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { Made, PlantLife } from '../engine/pictures.ts';
  import Pencil from './Pencil.svelte';
  import PlantPicture from './PlantPicture.svelte';

  interface Props {
    name: string;
    species: string;
    planet: Made;
    sibling?: number | string;
    life?: PlantLife;
    size?: 'normal' | 'half' | 'large';
    inset?: boolean;
    dark?: boolean;
    expanded?: boolean;
    onclick?: (event: MouseEvent) => void;
    /** Its name can still be voted on: a pencil beside it */
    onname?: () => void;
    children?: Snippet;
    side?: Snippet;
  }
  let { name, species, planet, sibling, life, size = 'normal', inset = false, dark = false, expanded, onclick, onname, children, side }: Props = $props();
</script>

<article class={[size, { inset, dark }]}>
  <div class="picture"><PlantPicture {species} {planet} {sibling} {life} /></div>
  <div class={['words', { 'on-black': dark }]}>
    <h3><button type="button" aria-expanded={expanded} {onclick}>{name}</button>{#if onname}<span class="pencil"><Pencil onclick={onname} /></span>{/if}</h3>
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
  .dark,
  .dark .picture {
    border-color: var(--paper);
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
  .large .words {
    padding: var(--space-16);
    font: var(--text-14);
  }
  .large h3 {
    font: var(--text-20);
  }
  .large .side {
    padding: 0 var(--space-16) 0 0;
  }
  /* Its name is only a number: the opposite of the one on the plant's page */
  .inset h3 > button {
    padding: 0 var(--space-4);
    background: var(--ink);
    color: var(--paper);
  }
  h3 > button::before {
    content: '';
    position: absolute;
    inset: 0;
  }
  h3 > button:focus-visible {
    outline: 0;
  }
  h3 > button:focus-visible::before {
    outline: var(--line) solid var(--ink);
    outline-offset: calc(-3 * var(--line));
  }
  /* whatever can be pressed in the row lies above the row's own button */
  .words :global(> button),
  .words :global(> :not(h3) button),
  .side :global(button) {
    position: relative;
  }
  .pencil {
    position: relative;
    display: inline-block;
    margin-left: var(--space-8);
    vertical-align: middle;
  }
  .side {
    display: grid;
    place-items: center;
    padding: 0 var(--space-8);
  }
  .side:empty {
    display: none;
  }
</style>
