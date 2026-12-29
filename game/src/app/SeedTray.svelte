<!-- The seeds in hand, three at most: choose one, plant it or throw it away. -->
<script lang="ts">
  import Button from '../components/Button.svelte';
  import Icon from '../components/Icon.svelte';
  import PlantPicture from '../components/PlantPicture.svelte';
  import Tray from '../components/Tray.svelte';
  import { game, isHere, isHollow, isSecret, lay, MOST_SEEDS, nameOf, throwAway } from '../game/game.svelte.ts';
  import { speciesOf } from '../game/planets.ts';
  import PlanetFacts from './PlanetFacts.svelte';

  /** onlaid: a seed lies in a case. onget: the player wants another one */
  let { onclose, onlaid, onget }: { onclose: () => void; onlaid: () => void; onget: () => void } = $props();
  let chosen = $state(0);
  let sure = $state(false);
  const seed = $derived(game.seeds[Math.min(chosen, game.seeds.length - 1)]);
  const free = $derived(game.cases.some(isHollow));
</script>

<Tray title="Seeds" side="left" {onclose}>
  <div class="seeds">
    {#each { length: MOST_SEEDS }, i}
      {const s = $derived(game.seeds[i])}
      {#if s}
        {const { planet, star } = $derived(speciesOf(s.key))}
        <button type="button" class={['seed', { chosen: s === seed }]} aria-pressed={s === seed} onclick={() => ((chosen = i), (sure = false))}>
          <span class="star">{isHere(s.key) ? 'Current star' : star.name}</span>
          <span class="picture">{#if isSecret(s)}<span class="unknown" aria-hidden="true">?</span>{:else}<PlantPicture species={s.key} planet={planet.kind} />{/if}</span>
          <span>{nameOf(s)}</span>
          <span>{planet.name}</span>
        </button>
      {:else}
        <button type="button" class="seed none" onclick={onget}><Icon name="planet" /><span>Get a seed</span></button>
      {/if}
    {/each}
  </div>
  {#if seed}<PlanetFacts species={seed.key} />{/if}
  {#snippet footer()}
    {#if seed && sure}
      <Button size="large" wide onclick={() => (sure = false)}>Keep</Button>
      <Button size="large" look="text" wide onclick={() => (throwAway(seed), (sure = false))}>Throw it away</Button>
    {:else if seed}
      <Button size="large" wide disabled={!free} onclick={() => lay(seed) && onlaid()}>{free ? 'Plant this seed' : 'All cases are full'}</Button>
      <Button size="large" look="text" wide onclick={() => (sure = true)}>Throw away</Button>
    {/if}
  {/snippet}
</Tray>

<style>
  .seeds {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-8);
    margin-bottom: var(--space-16);
  }
  .seed {
    display: flex;
    flex-direction: column;
    align-items: center;
    min-width: 0;
    padding-bottom: var(--space-8);
    border: var(--line-thin) solid var(--ink);
    font: var(--text-12);
    text-align: center;
  }
  .chosen {
    outline: var(--line) solid var(--ink);
  }
  .star {
    width: 100%;
    padding: var(--space-2) 0;
    background: var(--ink);
    color: var(--paper);
    font: var(--text-10);
  }
  .picture {
    display: grid;
    align-items: center;
    width: 60%;
    aspect-ratio: var(--case-shape);
    margin: var(--space-4) 0;
  }
  .unknown {
    font: var(--text-24);
  }
  .none {
    justify-content: center;
    gap: var(--space-8);
    border-style: dashed;
  }
</style>
