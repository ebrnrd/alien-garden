<!-- A few parts of one page side by side, one of them open. The open one is filled. -->
<script lang="ts">
  let { label, names, at, onchoose }: { label: string; names: string[]; at: number; onchoose?: (i: number) => void } = $props();
</script>

<div role="group" aria-label={label}>
  {#each names as name, i (name)}
    <button type="button" aria-pressed={i === at} onclick={() => onchoose?.(i)}>{name}</button>
  {/each}
</div>

<style>
  div {
    display: flex;
    border: solid var(--ink);
    border-width: var(--line) 0;
  }
  button {
    position: relative;
    flex: auto;
    padding: var(--space-8) var(--space-4);
    font: var(--text-14);
    text-align: center;
    white-space: nowrap;
  }
  button::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-4)) 0;
  }
  button + button {
    border-left: var(--line) solid var(--ink);
  }
  [aria-pressed='true'] {
    background: var(--ink);
    color: var(--paper);
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
    outline-color: currentColor;
  }
</style>
