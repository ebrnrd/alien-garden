<!-- Below a planet up close: everything about it, and the two ways to get a seed from it. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import { canTake, game, MOST_SEEDS } from '../../game/game.svelte.ts';
  import { discovered } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import PlanetSummary from './PlanetSummary.svelte';

  interface Props {
    star: number;
    index: number;
    /** An undiscovered seed */
    ontake: () => void;
    /** A plant somebody has discovered already */
    onchoose: () => void;
  }
  let { star, index, ontake, onchoose }: Props = $props();
  const planet = $derived(starOf(star).planets[index]);
  const { found, all } = $derived(discovered(star, index));
  // If there is nothing to get, the button says why
  const why = $derived(found === all ? 'All discovered' : game.seeds.length >= MOST_SEEDS ? `You hold ${MOST_SEEDS} seeds` : canTake(index) ? '' : 'None left to take');
</script>

<section aria-label={planet.name}>
  <PlanetSummary {planet} {found} {all} large />
  <div class="buttons">
    <Button size="large" wide disabled={!!why} onclick={ontake}>{why || 'Get undiscovered seed'}</Button>
    <Button size="large" look="text" wide onclick={onchoose}>Get already discovered seed</Button>
  </div>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-16);
    padding: 0 var(--space-16) var(--space-12);
  }
  .buttons {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
  }
</style>
