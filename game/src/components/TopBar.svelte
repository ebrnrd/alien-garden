<!-- The bar at the top of every page: seeds at the left, the player at the right, and in the middle whatever the page needs.
     Without seeds there are no buttons at the sides: a visitor has neither seeds nor an account.
     aside: one more square button beside the player. The middle stays in the middle of the screen. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import SquareButton from './SquareButton.svelte';
  import { say } from '../texts.ts';

  interface Props {
    seeds?: number;
    onseeds?: () => void;
    onplayer?: () => void;
    children?: Snippet;
    aside?: Snippet;
  }
  let { seeds, onseeds, onplayer, children, aside }: Props = $props();
</script>

<header>
  {#if seeds !== undefined}<SquareButton icon="seeds" label={say('menu.seeds')} badge={seeds} onclick={onseeds} />{/if}
  <div class={{ balanced: aside }}>{@render children?.()}</div>
  {@render aside?.()}
  {#if seeds !== undefined}<SquareButton icon="player" label={say('menu.player')} onclick={onplayer} />{/if}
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
  /* As much room on the left as the button on the right takes */
  .balanced {
    margin-left: calc(var(--square-button) + var(--space-16));
  }
</style>
