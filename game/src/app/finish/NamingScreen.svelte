<!-- Voting again, or for the first time, whenever the player likes: opened by the pencil beside a name. -->
<script lang="ts">
  import Screen from '../../components/Screen.svelte';
  import { best, own, yoursOf } from '../../game/catalogue.svelte.ts';
  import { nameOf } from '../../game/game.svelte.ts';
  import Naming from './Naming.svelte';
  import { say } from '../../texts.ts';

  let { species, onend }: { species: string; onend: () => void } = $props();
  const plant = $derived(yoursOf(species)[0]);
  let width = $state(0);
  let height = $state(0);
</script>

<Screen label={say('naming.title', { name: nameOf({ key: species, unknown: false }) })} oncancel={onend}>
  <div bind:clientWidth={width} bind:clientHeight={height}>
    {#if width}<Naming {species} look={plant ? own(plant) : best(species).look} {width} {height} {onend} />{/if}
  </div>
</Screen>

<style>
  div {
    position: absolute;
    inset: 0;
  }
</style>
