<!-- Below a planet up close: everything about it, and the two ways to get a seed from it. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import { canTake, game, MOST_SEEDS } from '../../game/game.svelte.ts';
  import { discovered } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import PlanetSummary from './PlanetSummary.svelte';
  import { say } from '../../texts.ts';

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
  const why = $derived(found === all ? say('system.allFound') : game.seeds.length >= MOST_SEEDS ? say('seeds.full', { count: MOST_SEEDS }) : canTake(index) ? '' : say('system.noneLeft'));
</script>

<section aria-label={planet.name}>
  <PlanetSummary {planet} {found} {all} large />
  <div class="buttons">
    <Button size="large" wide disabled={!!why} onclick={ontake}>{why || say('system.unknownSeed')}</Button>
    <Button size="large" look="text" wide disabled={!found} onclick={onchoose}>{say(found ? 'system.knownSeed' : 'system.noneFound')}</Button>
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
