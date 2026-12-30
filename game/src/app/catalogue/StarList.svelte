<!-- The stars to choose from: the one the ship is at, and all it has left. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import { discoveredAll, isTravelling, starHere } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  let { star, onchoose }: { star: number; onchoose: (star: number) => void } = $props();
  const stars = $derived(Array.from({ length: starHere() }, (_, i) => starHere() - i));
</script>

{#each stars as n (n)}
    {const { found, all } = $derived(discoveredAll(n))}
    <button type="button" aria-pressed={n === star} onclick={() => onchoose(n)}>
      <span class="line">
        <span class="name">{starOf(n).name}</span>
        {#if n === star}<Icon name="check" />{/if}
      </span>
      <span class="line small"><span>{n === starHere() && !isTravelling() ? say('catalogue.current') : say('catalogue.departed')}</span><span>{found}/{all}</span></span>
      <ProgressBar value={found} max={all} label={say('other.discoveredAt', { name: starOf(n).name })} />
    </button>
  {/each}

<style>
  button {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    width: 100%;
    padding: var(--space-12) 0;
  }
  .line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
  }
  .name {
    min-height: var(--icon);
  }
  .small {
    font: var(--text-12);
  }
  button > :global([role='progressbar']) {
    width: 100%;
  }
</style>
