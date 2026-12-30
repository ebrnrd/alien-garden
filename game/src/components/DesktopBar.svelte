<!-- The one bar of a computer, at the top: seeds at the left, the five places in the middle, the player at the right. It takes the place of TopBar and BottomBar.
     Without seeds there is only what is given as children, at the right: for a visitor, who has neither places nor an account. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { PLACES, type Place } from './BottomBar.svelte';
  import Icon from './Icon.svelte';
  import SquareButton from './SquareButton.svelte';
  import { say } from '../texts.ts';

  interface Props {
    current: Place;
    news?: Place[];
    seeds?: number;
    /** Which sidebars are open, for screen readers */
    open?: { seeds: boolean; player: boolean };
    ongo?: (place: Place) => void;
    onseeds?: () => void;
    onplayer?: () => void;
    children?: Snippet;
  }
  let { current, news = [], seeds, open, ongo, onseeds, onplayer, children }: Props = $props();
</script>

<header class="on-grey">
  {#if seeds !== undefined}
    <SquareButton icon="seeds" label={say('menu.seeds')} badge={seeds} aria-expanded={open?.seeds} onclick={onseeds} />
    <nav aria-label={say('menu.places')}>
      {#each PLACES as { id, name } (id)}
        <button type="button" class={{ current: id === current }} aria-current={id === current ? 'page' : undefined} onclick={() => ongo?.(id)}>
          <Icon name={id} />
          <span>{name}{#if news.includes(id)}<span class="news"><span class="unseen">{say('menu.new')}</span></span>{/if}</span>
        </button>
      {/each}
    </nav>
    <SquareButton icon="player" label={say('menu.player')} aria-expanded={open?.player} onclick={onplayer} />
  {/if}
  {#if children}<div>{@render children()}</div>{/if}
</header>

<style>
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--top-bar);
    padding: 0 var(--space-20);
    border-bottom: var(--line) solid var(--ink);
  }
  nav {
    display: grid;
    grid-template-columns: repeat(5, var(--place));
    height: 100%;
  }
  nav button {
    place-self: center;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    height: calc(100% - var(--space-12));
    padding: 0 var(--space-8);
    white-space: nowrap;
  }
  nav button:focus-visible {
    outline-color: currentColor;
    outline-offset: calc(-3 * var(--line));
  }
  .current {
    background: var(--ink);
    color: var(--paper);
  }
  nav span {
    position: relative;
  }
  .news {
    position: absolute;
    left: 100%;
    top: 0;
    width: var(--space-8);
    height: var(--space-8);
    background: currentColor;
  }
  div {
    margin-left: auto;
  }
</style>
