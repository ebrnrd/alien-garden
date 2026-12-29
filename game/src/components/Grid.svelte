<!-- Plants side by side with a line between them, never at the outer edge. On a phone two columns, small: three, large: one (for rows).
     On a wider page as many as fit. half, whole: for the rows of a computer, half: with their picture as wide as the words.
     outlined: a line around every cell, also at the outer edge, for cells as light as the page. The cells need position: relative. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { size = 'normal', outlined = false, children }: { size?: 'small' | 'normal' | 'large' | 'half' | 'whole'; outlined?: boolean; children: Snippet } = $props();
</script>

<div class={['frame', { outlined }]}><div class={['grid', size]}>{@render children()}</div></div>

<style>
  .frame {
    overflow: hidden;
  }
  /* Every cell draws its line to the right and below. The ones at the edge hang over it and are cut off */
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(var(--width), var(--share)), 1fr));
    margin: 0 calc(-1 * var(--line)) calc(-1 * var(--line)) 0;
  }
  .outlined {
    padding: 0 var(--line) var(--line);
  }
  .outlined > .grid > :global(*)::after {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--line));
    border: var(--line) solid var(--ink);
    pointer-events: none;
  }
  .small {
    --width: calc(var(--column) * 2 / 3);
    --share: 33.3%;
  }
  .normal {
    --width: var(--column);
    --share: 50%;
  }
  .large {
    --width: calc(2 * var(--column));
    --share: 100%;
  }
  /* A little less than they get at 1440, so the browser's scroll bar has room */
  .half {
    --width: calc(1.8 * var(--column));
    --share: 100%;
  }
  .whole {
    --width: calc(2.5 * var(--column));
    --share: 100%;
  }
  .grid > :global(*) {
    border: solid var(--ink);
    border-width: 0 var(--line) var(--line) 0;
  }
</style>
