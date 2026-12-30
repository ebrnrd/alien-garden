<!-- Finding a plant in the catalogue on a phone, as in the garden: the stars to go to, or while something is typed, the plants that fit (children). Lies over the list.
     On a computer the stars and the search are in the column at the left (PlanetColumn). -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from '../../components/Button.svelte';
  import SectionLabel from '../../components/SectionLabel.svelte';
  import { dissolve } from '../../design/motion.ts';
  import StarList from './StarList.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    star: number;
    inert: boolean;
    onchoose: (star: number) => void;
    onback: () => void;
    /** What was found */
    children?: Snippet;
  }
  let { star, inert, onchoose, onback, children }: Props = $props();
</script>

<div class="finder on-grey" {inert} transition:dissolve={{ time: 'quick' }}>
  <div class="back"><Button look="outline" icon="back" onclick={onback}>{say('catalogue.back')}</Button></div>
  <SectionLabel>{children ? say('catalogue.plants') : say('catalogue.stars')}</SectionLabel>
  {#if children}{@render children()}
  {:else}<div class="stars"><StarList {star} {onchoose} /></div>{/if}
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
  .stars :global(button) {
    padding-inline: var(--space-16);
    border-bottom: var(--line) solid var(--ink);
  }
</style>
