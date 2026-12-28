<!-- What is known about the planet of a species: its labels and its numbers. -->
<script lang="ts">
  import Fact from '../components/Fact.svelte';
  import Tag from '../components/Tag.svelte';
  import { speciesOf } from '../game/planets.ts';

  let { species }: { species: string } = $props();
  const { planet, star } = $derived(speciesOf(species));
</script>

<p>{planet.name}, {star.name}</p>
<div class="labels">{#each planet.labels as label}<Tag size="normal">{label}</Tag>{/each}</div>
<Fact name="Temperature" value="{planet.range[0]} to {planet.range[1]} °C" />
<Fact name="Star" value="{star.brightness.toFixed(2)} L☉, {planet.distance.toFixed(2)} AU" />

<style>
  .labels {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    margin: var(--space-8) 0 var(--space-12);
  }
</style>
