<!-- A bar that opens a panel below it, such as the choice of a planet in the catalogue.
     summary: stays in the bar, open or closed. children: the panel. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { dissolve } from '../design/motion.ts';
  import Icon from './Icon.svelte';

  interface Props {
    open?: boolean;
    summary: Snippet;
    children: Snippet;
  }
  let { open = $bindable(false), summary, children }: Props = $props();
  const id = $props.id();
</script>

<div class="fold">
  <button type="button" class="on-black" aria-expanded={open} aria-controls={id} onclick={() => (open = !open)}>
    <span class="summary">{@render summary()}</span>
    <span class={["arrow", { open }]}><Icon name="down" /></span>
  </button>
  <div {id}>
    {#if open}
      <div class="panel" transition:dissolve={{ time: 'quick' }}>{@render children()}</div>
    {/if}
  </div>
</div>

<style>
  button {
    display: flex;
    align-items: center;
    gap: var(--space-16);
    width: 100%;
    padding: var(--space-8) var(--space-12) var(--space-12);
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .summary {
    flex: 1;
    min-width: 0;
  }
  .arrow.open {
    rotate: 180deg;
  }
  .panel {
    border-bottom: var(--line) solid var(--ink);
  }
</style>
