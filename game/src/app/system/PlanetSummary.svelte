<!-- What the player needs to choose a planet: how much is discovered, its numbers and its labels. large: up close, with everything spelled out. -->
<script lang="ts">
  import ProgressBar from '../../components/ProgressBar.svelte';
  import Tag from '../../components/Tag.svelte';
  import type { Planet } from '../../game/planets.ts';

  interface Props {
    planet: Planet;
    found: number;
    all: number;
    large?: boolean;
  }
  let { planet, found, all, large = false }: Props = $props();
  const degrees = (v: number) => String(v).replace('-', '−');
  const range = $derived(`${degrees(planet.range[0])}–${degrees(planet.range[1])}°C`);
  const distance = $derived(`${planet.distance.toFixed(2)}AU`);
</script>

<div class={['summary', { large }]}>
  <div class="head">
    <h2>{planet.name}</h2>
    <span>{large ? `${found} of ${all} discovered` : `${found}/${all}`}</span>
  </div>
  <div class="bar"><ProgressBar value={found} max={all} label="Discovered on {planet.name}" /></div>
  <div class="tags">
    <Tag filled size={large ? 'large' : 'normal'}>{large ? 'Temperature ' : ''}{range}</Tag>
    <Tag filled size={large ? 'large' : 'normal'}>{large ? 'Distance ' : ''}{distance}</Tag>
  </div>
  <div class="tags">
    {#each planet.labels as label}<Tag wrap size={large ? 'large' : 'normal'}>{label}</Tag>{/each}
  </div>
</div>

<style>
  .summary {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
  }
  .large {
    gap: var(--space-8);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-8);
    font: var(--text-12);
  }
  h2 {
    font: var(--text-20);
  }
  .bar {
    padding: var(--space-2) 0;
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
  }
</style>
