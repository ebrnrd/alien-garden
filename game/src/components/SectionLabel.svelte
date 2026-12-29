<!-- The heading of a part of a list, such as a star's name: from side to side, with a line below. filled: black, for what is happening now. large: at the left of its part, on a computer.
     While its part is scrolled, it stays at the top of the list, until the next one pushes it away. For that, each part needs an element of its own around label and content. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { filled = false, large = false, children }: { filled?: boolean; large?: boolean; children: Snippet } = $props();
</script>

<h2 class={{ filled, large }}>{@render children()}</h2>

<style>
  h2 {
    position: sticky;
    top: 0;
    z-index: 1;
    padding: var(--space-2) var(--space-8);
    border-bottom: var(--line) solid var(--ink);
    background: var(--paper);
    color: var(--ink);
    font: var(--text-14);
  }
  .large {
    padding: var(--space-4) var(--space-8);
    font: var(--text-20);
  }
  .filled {
    background: var(--ink);
    color: var(--paper);
  }
</style>
