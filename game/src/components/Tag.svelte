<!-- A small fact. filled: a measured number (4–26 °C). Without: a property in words (Low gravity). -->
<script lang="ts">
  import type { Snippet } from 'svelte';

  interface Props {
    filled?: boolean;
    size?: 'small' | 'normal' | 'large';
    /** Goes on in a second line where there is no room */
    wrap?: boolean;
    children: Snippet;
  }
  let { filled = false, size = 'small', wrap = false, children }: Props = $props();
</script>

<span class={[size, { filled, wrap }]}>{@render children()}</span>

<style>
  span {
    display: inline-block;
    padding: var(--space-2) var(--space-4);
    border: var(--line-thin) solid var(--ink);
    background: var(--paper);
    white-space: nowrap;
  }
  .wrap {
    white-space: normal;
  }
  .filled {
    background: var(--ink);
    color: var(--paper);
  }
  .small {
    font: var(--text-10);
  }
  .normal {
    font: var(--text-12);
  }
  .large {
    font: var(--text-14);
  }
</style>
