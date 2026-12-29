<!-- For testing, not part of the game: skips time and hands out seeds. Opens with the player button until the player's menu is built. -->
<script lang="ts">
  import Button from '../components/Button.svelte';
  import Tray from '../components/Tray.svelte';
  import { signOut } from '../game/account.svelte.ts';
  import { clock, game, HOUR, MOST_SEEDS, skip, startAgain, takeSeed } from '../game/game.svelte.ts';
  import { arrivesAt, isTravelling, leavesAt } from '../game/journey.ts';

  /** onleave: the player signs out */
  let { onclose, onleave }: { onclose: () => void; onleave: () => void } = $props();
  /** Five seconds before the ship leaves or arrives */
  function next() {
    const at = isTravelling() ? arrivesAt() : leavesAt();
    skip(Math.max(0, at - clock.now - 5000) / HOUR);
    onclose();
  }
</script>

<Tray title="For testing" {onclose}>
  <div>
    <Button onclick={() => skip(6)}>6 hours later</Button>
    <Button onclick={() => skip(24)}>A day later</Button>
    <Button onclick={next}>{isTravelling() ? 'To the arrival' : 'To the departure'}</Button>
    <Button disabled={game.seeds.length >= MOST_SEEDS} onclick={() => takeSeed()}>Get an unknown seed</Button>
    <Button onclick={() => (startAgain(), onclose())}>Start again</Button>
    <Button onclick={() => (onleave(), signOut())}>Sign out</Button>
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
