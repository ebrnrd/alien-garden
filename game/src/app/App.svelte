<!-- The game: the page of the chosen place, the bar below it, and the trays that can open anywhere. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import Message from '../components/Message.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { game, start } from '../game/game.svelte.ts';
  import Laboratory from './laboratory/Laboratory.svelte';
  import SeedTray from './SeedTray.svelte';
  import TestTray from './TestTray.svelte';

  let place: Place = $state('plants');
  let tray: 'seeds' | 'test' | undefined = $state();
  let message: string | undefined = $state();
  const close = () => (tray = undefined);
  const missing = () => (message = 'Not built yet');
  const seeds = () => (tray = 'seeds');
  const player = () => (tray = 'test');

  onMount(start);
</script>

<div class="app">
  <main>
    {#if place === 'plants'}
      {#if game.cases.length}<Laboratory onseeds={seeds} onplayer={player} onguide={missing} onplanet={() => (place = 'catalogue')} />{/if}
    {:else}
      <TopBar seeds={game.seeds.length} onseeds={seeds} onplayer={player} />
      <p>Not built yet</p>
    {/if}
  </main>
  <BottomBar current={place} ongo={(next) => (place = next)} />
</div>

{#if tray === 'seeds'}
  <SeedTray onclose={close} onlaid={() => (close(), (place = 'plants'))} onget={() => (close(), (place = 'system'))} />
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
