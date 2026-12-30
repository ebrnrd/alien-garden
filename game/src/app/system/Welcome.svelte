<!-- The first look at a new star: what there is to know about it, and the way in. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Fact from '../../components/Fact.svelte';
  import { clock, DAY } from '../../game/game.svelte.ts';
  import { discoveredAll, leavesAt, playersAboard } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  let { star, onenter }: { star: number; onenter: () => void } = $props();
  const { away, kind, planets } = $derived(starOf(star));
  const days = $derived(Math.ceil((leavesAt() - clock.now) / DAY));
</script>

<section>
  <div>
    <Fact name={say('system.planets')} value={String(planets.length)} />
    <Fact name={say('system.plants')} value={String(discoveredAll(star).all)} />
    <Fact name={say('system.distance')} value={say('system.lightYears', { distance: away.toFixed(1) })} />
    <Fact name={say('system.star')} value={kind} />
    <Fact name={say('system.players')} value={playersAboard().toLocaleString('en')} />
    <Fact name={say('system.departure')} value={say('system.days', { count: days })} />
  </div>
  <Button size="large" wide onclick={onenter}>{say('system.enter')}</Button>
</section>

<style>
  section {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: var(--space-24);
    height: 100%;
    padding: var(--space-16) var(--space-16) var(--space-24);
  }
</style>
