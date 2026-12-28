<!-- The first look at a new star: what there is to know about it, and the way in. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Fact from '../../components/Fact.svelte';
  import { clock, DAY } from '../../game/game.svelte.ts';
  import { discoveredAll, leavesAt, playersAboard } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';

  let { star, onenter }: { star: number; onenter: () => void } = $props();
  const { away, kind, planets } = $derived(starOf(star));
  const days = $derived(Math.ceil((leavesAt() - clock.now) / DAY));
</script>

<section>
  <div>
    <Fact name="Planets" value={String(planets.length)} />
    <Fact name="Plants to discover" value={String(discoveredAll(star).all)} />
    <Fact name="Distance travelled" value="{away.toFixed(1)} light years" />
    <Fact name="Star" value={kind} />
    <Fact name="Players aboard" value={playersAboard().toLocaleString('en')} />
    <Fact name="Departure in" value="{days} {days === 1 ? 'day' : 'days'}" />
  </div>
  <Button size="large" wide onclick={onenter}>See the system</Button>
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
