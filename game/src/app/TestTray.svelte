<!-- For testing, not part of the game: skips time and hands out seeds. Opened from the player's menu. -->
<script lang="ts">
  import Button from '../components/Button.svelte';
  import Tray from '../components/Tray.svelte';
  import { clock, game, HOUR, MOST_SEEDS, skip, startAgain, takeSeed } from '../game/game.svelte.ts';
  import { canDiscover, discover } from '../game/testing.ts';
  import { arrivesAt, isTravelling, leavesAt } from '../game/journey.ts';

  let { onclose }: { onclose: () => void } = $props();
  /** Five seconds before the ship leaves or arrives */
  function next() {
    const at = isTravelling() ? arrivesAt() : leavesAt();
    skip(Math.max(0, at - clock.now - 5000) / HOUR);
    onclose();
  }
</script>

<Tray title="For testing" side="right" {onclose}>
  <div>
    <Button onclick={() => skip(6)}>6 hours later</Button>
    <Button onclick={() => skip(24)}>A day later</Button>
    <Button onclick={next}>{isTravelling() ? 'To the arrival' : 'To the departure'}</Button>
    <Button disabled={game.seeds.length >= MOST_SEEDS} onclick={() => takeSeed()}>Get an unknown seed</Button>
    <Button disabled={!canDiscover()} onclick={() => (discover(), onclose())}>Grow a plant with proposed names</Button>
    <Button onclick={() => (startAgain(), onclose())}>Start again</Button>
    <Button onclick={() => (startAgain({ others: true }), onclose())}>Start again with other stars</Button>
  </div>
</Tray>

<style>
  div {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-16);
  }
</style>
