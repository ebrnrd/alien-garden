<!-- A list of words to choose one from. isUsed: words that lead to nothing at the moment are struck through, but can still be chosen. Fills the height it gets. -->
<script lang="ts">
  interface Props {
    label: string;
    words: string[];
    chosen?: string;
    isUsed?: (word: string) => boolean;
    onchoose?: (word: string) => void;
  }
  let { label, words, chosen, isUsed, onchoose }: Props = $props();
</script>

<div role="group" aria-label={label}>
  {#each words as word (word)}
    <button type="button" aria-pressed={word === chosen} class={{ chosen: word === chosen, used: isUsed?.(word) }} onclick={() => onchoose?.(word)}>{word}</button>
  {/each}
</div>

<style>
  div {
    height: 100%;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  button {
    display: block;
    width: 100%;
    min-height: var(--touch);
    padding: 0 var(--space-16);
    border-bottom: var(--line-thin) solid var(--faint);
    font: var(--text-14);
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .chosen {
    background: var(--ink);
    color: var(--paper);
  }
  .used {
    text-decoration: line-through;
  }
  .used:not(.chosen) {
    color: var(--quiet);
  }
</style>
