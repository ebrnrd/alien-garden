<!-- The five places of the game. The open one is filled. news: places with a mark, because something happened there. -->
<script lang="ts" module>
  import { say } from '../texts.ts';
  export const PLACES = [
    { id: 'system', name: say('menu.system') },
    { id: 'catalogue', name: say('menu.catalogue') },
    { id: 'plants', name: say('menu.plants') },
    { id: 'diary', name: say('menu.diary') },
    { id: 'garden', name: say('menu.garden') },
  ] as const;
  export type Place = (typeof PLACES)[number]['id'];
</script>

<script lang="ts">
  import Icon from './Icon.svelte';

  interface Props {
    current: Place;
    news?: Place[];
    ongo?: (place: Place) => void;
  }
  let { current, news = [], ongo }: Props = $props();
</script>

<nav aria-label={say('menu.places')}>
  {#each PLACES as { id, name } (id)}
    <button type="button" class={{ current: id === current }} aria-current={id === current ? 'page' : undefined} onclick={() => ongo?.(id)}>
      <span class="icon"><Icon name={id} />{#if news.includes(id)}<span class="news"><span class="unseen">{say('menu.new')}</span></span>{/if}</span>
      {name}
    </button>
  {/each}
</nav>

<style>
  nav {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    gap: var(--line);
    height: var(--bottom-bar);
    padding: var(--line);
    border-top: var(--line) solid var(--ink); /* on a dark page it merges with it */
    background: var(--paper);
  }
  button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    font: var(--text-12);
    white-space: nowrap;
  }
  button:focus-visible {
    outline-color: currentColor;
    outline-offset: calc(-3 * var(--line));
  }
  .current {
    background: var(--ink);
    color: var(--paper);
  }
  .icon {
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
</style>
