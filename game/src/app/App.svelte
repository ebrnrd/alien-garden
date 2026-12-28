<!-- The game: the page of the chosen place, the bar below it, and the trays that can open anywhere. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import Message from '../components/Message.svelte';
  import TopBar from '../components/TopBar.svelte';
  import { clear, game, isHollow, lay, start, type PlantCase } from '../game/game.svelte.ts';
  import { stage, starHere } from '../game/journey.ts';
  import { speciesOf } from '../game/planets.ts';
  import Catalogue, { type Where } from './catalogue/Catalogue.svelte';
  import Diary, { START, type Where as Page } from './diary/Diary.svelte';
  import Finish from './finish/Finish.svelte';
  import NamingScreen from './finish/NamingScreen.svelte';
  import Laboratory from './laboratory/Laboratory.svelte';
  import SeedTray from './SeedTray.svelte';
  import System from './system/System.svelte';
  import TestTray from './TestTray.svelte';

  let place: Place = $state('plants');
  let tray: 'seeds' | 'test' | undefined = $state();
  let message: string | undefined = $state();
  /** The planet that is seen up close on the system page */
  let planet: number | undefined = $state();
  /** What is open in the catalogue. Nothing until the first visit */
  let where: Where | undefined = $state();
  /** What is open in the diary */
  let page: Page = $state({ ...START });
  // Another game has other plants
  $effect(() => {
    void game.world.seed;
    page = { ...START };
    where = undefined;
    if (untrack(() => place) === 'catalogue') untrack(() => go('catalogue'));
  });
  /** On the way from an empty case to a seed for it */
  let wanted = $state(false);
  const close = () => (tray = undefined);
  const missing = () => (message = 'Not built yet');
  const seeds = () => (tray = 'seeds');
  const player = () => (tray = 'test');

  function go(next: Place) {
    // A second tap on the system leads from a planet back to all of them
    if (next === 'system' && place === 'system') planet = undefined;
    // ... and in the catalogue from a plant to the list, then to its top
    if (next === 'catalogue') {
      if (!where || where.star > starHere()) where = { star: starHere(), top: 0 };
      else if (place === 'catalogue') where = { ...where, plant: undefined, top: where.plant ? where.top : 0 };
    }
    // ... and the same in the diary
    if (next === 'diary' && place === 'diary') page = { ...page, plant: undefined, top: page.plant === undefined ? 0 : page.top };
    if (next !== 'system' && next !== 'catalogue') wanted = false;
    place = next;
  }
  function browse(star: number, planet: number) {
    where = { star, planet, top: 0 };
    place = 'catalogue';
  }
  function read(plant: number) {
    page = { ...START, plant };
    place = 'diary';
  }
  function find(species: string, whole: boolean) {
    const { n, p } = speciesOf(species);
    browse(n, p);
    if (whole) where!.plant = species;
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

  /** The plant that is just being completed, and the species whose name is voted on */
  let finished: { plant: number; from: DOMRect; image: HTMLCanvasElement } | undefined = $state.raw();
  let named: string | undefined = $state();
  function complete(box: PlantCase, from: DOMRect, image: HTMLCanvasElement) {
    // It leaves its case at once, so it is in the diary whatever happens next
    const plant = clear(box);
    if (plant !== undefined) finished = { plant, from, image };
  }

  onMount(start);
</script>

<div class="app">
  <main>
    {#if place === 'plants'}
      {#if game.cases.length}<Laboratory onseeds={seeds} onplayer={player} onguide={missing} onplanet={(species) => find(species, false)} ondiary={read} oncomplete={complete} />{/if}
    {:else if place === 'system'}
      {#if game.cases.length}<System bind:focus={planet} onseeds={seeds} onplayer={player} onplants={(p) => browse(starHere(), p)} ontaken={taken} />{/if}
    {:else if place === 'catalogue' && where}
      <Catalogue bind:where onseeds={seeds} onplayer={player} ontaken={taken} ondiary={read} onname={(species) => (named = species)} />
    {:else if place === 'diary'}
      <Diary bind:where={page} onseeds={seeds} onplayer={player} oncatalogue={find} onname={(species) => (named = species)} />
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
{#if finished}<Finish plant={finished.plant} from={{ getBoundingClientRect: () => finished!.from }} image={finished.image} onend={(words) => ((finished = undefined), (message = words))} />{/if}
{#if named}<NamingScreen species={named} onend={() => (named = undefined)} />{/if}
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
