<!-- For testing, not part of the game: skips time and hands out seeds. Opens with the player button until the player's page is built. -->
<script lang="ts">
  import Button from '../components/Button.svelte';
  import Tray from '../components/Tray.svelte';
  import { game, MOST_SEEDS, skip, startAgain, takeSeed } from '../game/game.svelte.ts';

  let { onclose }: { onclose: () => void } = $props();
</script>

<Tray title="For testing" {onclose}>
  <div>
    <Button onclick={() => skip(6)}>6 hours later</Button>
    <Button onclick={() => skip(24)}>A day later</Button>
    <Button disabled={game.seeds.length >= MOST_SEEDS} onclick={takeSeed}>Get an unknown seed</Button>
    <Button onclick={() => (startAgain(), onclose())}>Start again</Button>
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
