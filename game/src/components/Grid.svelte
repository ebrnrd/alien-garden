<!-- Plants side by side with a line between them, never at the outer edge. Two columns on a phone; on a wider page as many as fit. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { children }: { children: Snippet } = $props();
</script>

<div class="frame"><div class="grid">{@render children()}</div></div>

<style>
  .frame {
    overflow: hidden;
  }
  /* Every cell draws its line to the right and below. The ones at the edge hang over it and are cut off */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--column), 50%), 1fr));
    margin: 0 calc(-1 * var(--line)) calc(-1 * var(--line)) 0;
  }
  .grid > :global(*) {
    border: solid var(--ink);
    border-width: 0 var(--line) var(--line) 0;
  }
</style>
