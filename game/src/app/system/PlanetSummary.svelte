<!-- What the player needs to choose a planet: how much is discovered, its numbers and its labels. large: up close, with everything spelled out. -->
<script lang="ts">
  import Level from '../../components/Level.svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import Tag from '../../components/Tag.svelte';
  import { distanceOf, rangeOf, type Planet } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  interface Props {
    planet: Planet;
    found: number;
    all: number;
    large?: boolean;
  }
  let { planet, found, all, large = false }: Props = $props();
</script>

<div class={['summary', { large }]}>
  <div class="head">
    <h2>{planet.name}</h2>
    <span>{large ? say('system.found', { found, all }) : `${found}/${all}`}</span>
  </div>
  <div class="bar"><ProgressBar value={found} max={all} label={say('other.discoveredOn', { name: planet.name })} /></div>
  {#if large}<Level name={say('system.difficulty')} value={planet.hard} max={5} label={say('system.difficultyOf', { level: planet.hard })} />{/if}
  <div class="tags">
    <Tag filled size={large ? 'large' : 'normal'}>{large ? say('system.temperature', { range: rangeOf(planet) }) : rangeOf(planet)}</Tag>
    <Tag filled size={large ? 'large' : 'normal'}>{large ? say('system.away', { distance: distanceOf(planet) }) : distanceOf(planet)}</Tag>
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
