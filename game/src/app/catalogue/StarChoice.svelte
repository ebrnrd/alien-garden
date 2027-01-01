<!-- The star whose plants are shown, in a row of its own. A tap opens the list of stars below it. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { isTravelling, starHere } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  let { star, choosing = $bindable() }: { star: number; choosing: boolean } = $props();
</script>

<button type="button" aria-expanded={choosing} onclick={() => (choosing = !choosing)}>
  <span class={{ column: desktop.current }}><Icon name="system" /></span>
  <span class="words"><span class="name">{starOf(star).name}</span><span class="small">{star === starHere() && !isTravelling() ? say('catalogue.current') : say('catalogue.departed')}</span></span>
  <span class={['arrow', { choosing }]}><Icon name="down" /></span>
</button>

<style>
  button {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-8);
    width: 100%;
    padding: var(--space-8) var(--space-12);
    border-bottom: var(--line) solid var(--ink);
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  /* In line with the pictures of the planets below it */
  .column {
    display: grid;
    place-items: center;
    width: var(--planet-small);
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  .name,
  .small {
    display: block;
  }
  .name {
    margin-top: calc(-1 * var(--space-4));
    font: var(--text-20);
  }
  .small {
    margin: calc(-1 * var(--space-2)) 0;
    font: var(--text-12);
  }
  .arrow.choosing {
    rotate: 180deg;
  }
</style>
