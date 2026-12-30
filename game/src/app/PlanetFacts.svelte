<!-- What is known about the planet of a species: its labels and its numbers. -->
<script lang="ts">
  import Fact from '../components/Fact.svelte';
  import Tag from '../components/Tag.svelte';
  import { speciesOf } from '../game/planets.ts';
  import { say } from '../texts.ts';

  let { species }: { species: string } = $props();
  const { planet, star } = $derived(speciesOf(species));
</script>

<p>{planet.name}, {star.name}</p>
<div class="labels">{#each planet.labels as label}<Tag size="normal">{label}</Tag>{/each}</div>
<Fact name={say('seeds.temperature')} value={say('seeds.range', { low: planet.range[0], high: planet.range[1] })} />
<Fact name={say('seeds.star')} value={say('seeds.starFacts', { brightness: star.brightness.toFixed(2), distance: planet.distance.toFixed(2) })} />

<style>
  .labels {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: var(--space-8) 0 var(--space-12);
  }
</style>
