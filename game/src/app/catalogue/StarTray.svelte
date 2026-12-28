<!-- Choosing a star: the one the ship is at, and all it has left. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import Tray from '../../components/Tray.svelte';
  import { discoveredAll, isTravelling, starHere } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';

  let { star, onchoose, onclose }: { star: number; onchoose: (star: number) => void; onclose: () => void } = $props();
  const stars = $derived(Array.from({ length: starHere() }, (_, i) => starHere() - i));
</script>

<Tray title="Star systems" {onclose}>
  {#each stars as n (n)}
    {const { found, all } = $derived(discoveredAll(n))}
    <button type="button" aria-pressed={n === star} onclick={() => onchoose(n)}>
      <span class="line">
        <span class="name">{starOf(n).name}</span>
        {#if n === star}<Icon name="check" />{/if}
      </span>
      <span class="line small"><span>{n === starHere() && !isTravelling() ? 'Current system' : 'Departed'}</span><span>{found}/{all}</span></span>
      <ProgressBar value={found} max={all} label="Discovered at {starOf(n).name}" />
    </button>
  {/each}
</Tray>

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
