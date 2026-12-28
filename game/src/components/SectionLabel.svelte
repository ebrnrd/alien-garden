<!-- The heading of a part of a list, such as "Growing now": a filled label at the left edge. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<h2>{@render children()}</h2>

<style>
  h2 {
    width: fit-content;
    padding: var(--space-2) var(--space-8);
    background: var(--ink);
    color: var(--paper);
    font: var(--text-14);
  }
</style>
