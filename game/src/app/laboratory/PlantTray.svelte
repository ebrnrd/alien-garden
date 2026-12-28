<!-- More about a growing plant: where it comes from, and removing it. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Tray from '../../components/Tray.svelte';
  import { clear, nameOf, type PlantCase } from '../../game/game.svelte.ts';
  import PlanetFacts from '../PlanetFacts.svelte';

  let { box, onclose }: { box: PlantCase; onclose: () => void } = $props();
  let sure = $state(false);
  // It may end while the tray is open
  $effect(() => {
    if (box.stage !== 'growing') onclose();
  });
</script>

{#if box.plant}
  <Tray title={nameOf(box.plant)} {onclose}>
    <PlanetFacts species={box.plant.key} />
    {#snippet footer()}
      {#if sure}
        <Button size="large" wide onclick={() => (sure = false)}>Keep growing</Button>
        <Button size="large" look="text" wide onclick={() => clear(box)}>Remove it for good</Button>
      {:else}
        <Button size="large" look="text" wide onclick={() => (sure = true)}>Remove this plant</Button>
      {/if}
    {/snippet}
  </Tray>
{/if}
