<!-- The game: the page of the chosen place, the bar below it, and the trays that can open anywhere. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import Message from '../components/Message.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { game, isHollow, lay, start } from '../game/game.svelte.ts';
  import { stage } from '../game/journey.ts';
  import Laboratory from './laboratory/Laboratory.svelte';
  import SeedTray from './SeedTray.svelte';
  import System from './system/System.svelte';
  import TestTray from './TestTray.svelte';

  let place: Place = $state('plants');
  let tray: 'seeds' | 'test' | undefined = $state();
  let message: string | undefined = $state();
  /** The planet that is seen up close on the system page */
  let planet: number | undefined = $state();
  /** On the way from an empty case to a seed for it */
  let wanted = $state(false);
  const close = () => (tray = undefined);
  const missing = () => (message = 'Not built yet');
  const seeds = () => (tray = 'seeds');
  const player = () => (tray = 'test');

  function go(next: Place) {
    // A second tap on the system leads from a planet back to all of them
    if (next === 'system' && place === 'system') planet = undefined;
    if (next !== 'system') wanted = false;
    place = next;
  }
  function get() {
    wanted = place === 'plants' && isHollow(game.cases[game.at]);
    close();
    place = 'system';
  }
  /** Whoever came for an empty case goes back to it, with the new seed lying ready */
  function taken() {
    if (!wanted || !isHollow(game.cases[game.at])) return;
    wanted = false;
    lay(game.seeds.at(-1)!);
    place = 'plants';
  }

  onMount(start);
</script>

<div class="app">
  <main>
    {#if place === 'plants'}
      {#if game.cases.length}<Laboratory onseeds={seeds} onplayer={player} onguide={missing} onplanet={() => go('catalogue')} />{/if}
    {:else if place === 'system'}
      {#if game.cases.length}<System bind:focus={planet} onseeds={seeds} onplayer={player} onplants={() => go('catalogue')} ontaken={taken} />{/if}
    {:else}
      <TopBar seeds={game.seeds.length} onseeds={seeds} onplayer={player} />
      <p>Not built yet</p>
    {/if}
  </main>
  <BottomBar current={place} news={game.cases.length && place !== 'system' && game.seen !== stage() ? ['system'] : []} ongo={go} />
</div>

{#if tray === 'seeds'}
  <SeedTray onclose={close} onlaid={() => (close(), (place = 'plants'))} onget={get} />
{:else if tray === 'test'}
  <TestTray onclose={close} />
{/if}
<Message text={message} onend={() => (message = undefined)} />

<style>
  .app {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 100dvh;
  }
  main {
    min-width: 0;
  }
  p {
    padding: var(--space-24);
    text-align: center;
    color: var(--quiet);
  }
</style>
