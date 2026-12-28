<!-- One component in the gallery: its name, what it is for, and its states. -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    name: string;
    about: string;
    /** Shows the examples on both surfaces, warm grey and black */
    both?: boolean;
    /** Without space around, for parts that reach the edges of the screen */
    full?: boolean;
    children: Snippet;
  }
  let { name, about, both = false, full = false, children }: Props = $props();
</script>

<section id={name}>
  <h2>{name}</h2>
  <p>{about}</p>
  <div class={['stage', { full }]}>{@render children()}</div>
  {#if both}<div class={['stage', 'on-black', { full }]}>{@render children()}</div>{/if}
</section>

<style>
  section {
    padding: var(--space-24) 0;
    border-top: var(--line) solid var(--ink);
    min-width: 0;
  }
  h2 {
    font: var(--text-20);
  }
  p {
    margin: var(--space-4) 0 var(--space-16);
    font: var(--text-12);
    color: var(--quiet);
  }
  .stage {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-16);
    padding: var(--space-16);
    outline: var(--line-thin) solid var(--faint);
  }
  .full {
    display: block;
    padding: 0;
  }
</style>
