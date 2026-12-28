<!-- The bar at the top of every page: seeds at the left, the player at the right, and in the middle whatever the page needs.
     aside: one more button beside the player. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import SquareButton from './SquareButton.svelte';

  interface Props {
    seeds: number;
    onseeds?: () => void;
    onplayer?: () => void;
    children?: Snippet;
    aside?: Snippet;
  }
  let { seeds, onseeds, onplayer, children, aside }: Props = $props();
</script>

<header>
  <SquareButton icon="seeds" label="Seeds" badge={seeds} flat onclick={onseeds} />
  <div>{@render children?.()}</div>
  {@render aside?.()}
  <SquareButton icon="player" label="Player" flat onclick={onplayer} />
</header>

<style>
  header {
    display: flex;
    align-items: center;
    height: var(--top-bar);
    padding: 0 var(--space-8);
    gap: var(--space-16);
  }
  div {
    flex: 1;
    min-width: 0;
    display: flex;
    justify-content: center;
  }
</style>
