<!-- The game: the page of the chosen place, the bar below it (on a computer above it), and the trays that can open anywhere. -->
<script lang="ts">
  import { onMount, tick, untrack } from 'svelte';
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import Button from '../components/Button.svelte';
  import DesktopBar from '../components/DesktopBar.svelte';
  import Message from '../components/Message.svelte';
  import { desktop } from '../design/desktop.ts';
  import { dither, stay, time, turnPage } from '../design/motion.ts';
  import { account, deleteAccount, signOut } from '../game/account.svelte.ts';
  import { clear, game, isHollow, lay, start, type PlantCase } from '../game/game.svelte.ts';
  import { planetJob, prepare, starJob } from '../engine/heavens.ts';
  import { SLOW } from '../game/mode.ts';
  import { visited } from '../game/slow.svelte.ts';
  import { isTravelling, stage, starHere } from '../game/journey.ts';
  import { speciesOf, starOf } from '../game/planets.ts';
  import PlayerTray from './account/PlayerTray.svelte';
  import SignIn from './account/SignIn.svelte';
  import Catalogue, { type Where } from './catalogue/Catalogue.svelte';
  import Diary, { START, type Where as Page } from './diary/Diary.svelte';
  import Finish from './finish/Finish.svelte';
  import NamingScreen from './finish/NamingScreen.svelte';
  import Garden from './garden/Garden.svelte';
  import Guide from './guide/Guide.svelte';
  import Laboratory from './laboratory/Laboratory.svelte';
  import SeedTray from './SeedTray.svelte';
  import { planOf, starIn } from './system/plan.ts';
  import System from './system/System.svelte';
  import TestTray from './TestTray.svelte';
  import { say } from '../texts.ts';

  let place: Place = $state('plants');
  /** On a phone one tray at a time. On a computer the seeds are at the left and the rest at the right, so both can be open */
  let hand = $state(false);
  let tray: 'player' | 'test' | undefined = $state();
  let message: string | undefined = $state();
  /** The planet that is seen up close on the system page */
  let planet: number | undefined = $state();
  /** What is open in the catalogue */
  let where: Where | undefined = $state();
  /** What is open in the diary */
  let page: Page = $state({ ...START });
  /** Where to go in the garden. Without a plant: to the newest one */
  let spot: { plant?: number } = $state({});
  // Another game has other plants
  $effect(() => {
    void game.world.seed;
    page = { ...START };
    spot = {};
    where = untrack(() => (game.cases.length ? { star: starHere(), top: 0 } : undefined));
  });
  /** On the way from an empty case to a seed for it */
  let wanted = $state(false);
  function close() {
    hand = false;
    tray = undefined;
  }
  let guide = $state(false);
  const seeds = () => (hand = true);
  const player = () => (tray = 'player');

  /** Every change of the page goes through here. The one before dissolves into it */
  function open(next: Place) {
    if (next === place) return;
    close();
    turnPage(() => (place = next));
  }
  /** From the bar every page opens as if for the first time, so nobody has to remember where they were */
  function go(next: Place) {
    if (next !== 'system' && next !== 'catalogue') wanted = false;
    if (next === place) return again();
    if (next === 'plants') game.at = 0;
    if (next === 'system') planet = undefined;
    if (next === 'catalogue') where = { star: starHere(), top: 0 };
    if (next === 'diary') page = { ...START };
    if (next === 'garden') spot = {};
    open(next);
  }
  /** A second tap leads one step back: from a planet to all of them, from a plant to the list, then to its top, and in the garden to the newest plant */
  function again() {
    if (place === 'system') planet = undefined;
    if (place === 'catalogue' && where) where = where.star > starHere() ? { star: starHere(), top: 0 } : where.plant ? { ...where, plant: undefined } : { star: where.star, planet: where.planet, top: 0 };
    if (place === 'diary') page = { ...page, plant: undefined, top: page.plant === undefined ? 0 : page.top };
    if (place === 'garden') spot = {};
  }
  function browse(star: number, planet?: number) {
    where = { star, planet, top: 0 };
    open('catalogue');
  }
  function read(plant: number) {
    page = { ...START, plant };
    open('diary');
  }
  function find(species: string) {
    const { n, p } = speciesOf(species);
    browse(n, p);
    where!.plant = species;
  }
  function get() {
    wanted = place === 'plants' && isHollow(game.cases[game.at]);
    close();
    if (place !== 'system') planet = undefined;
    open('system');
  }
  /** Whoever came for an empty case goes back to it, with the new seed lying ready */
  function taken() {
    if (!wanted || !isHollow(game.cases[game.at])) return;
    wanted = false;
    lay(game.seeds.at(-1)!);
    open('plants');
  }

  const news = $derived.by((): Place[] => (game.cases.length && place !== 'system' && game.seen !== stage() ? ['system'] : []));

  // ---- without an account there is only the catalogue to look at. Whoever signs in from there stays at the plant they were looking at
  const outside = $derived(!account.signedIn && !account.visiting);
  /** Somebody who looked around wants to sign in: the form at once, without the title screen's two buttons */
  let asked = $state(false);
  function signIn() {
    asked = true;
    account.visiting = false;
  }
  $effect(() => {
    if (account.signedIn) asked = false;
  });
  function visit() {
    place = 'catalogue';
    where = { star: starHere(), top: 0 };
    account.visiting = true;
  }
  /** Has the title screen come back? Then it dissolves in. At the start it is simply there */
  let left = $state(false);
  function leave(forGood = false) {
    left = true;
    close();
    if (forGood) {
      deleteAccount();
      message = say('player.deleted');
    } else signOut();
    // Once the title screen covers everything
    setTimeout(() => {
      if (outside) [place, game.at] = ['plants', 0];
    }, time('move'));
  }

  /** The plant that is just being completed, and the species whose name is voted on */
  let finished: number | undefined = $state();
  let named: string | undefined = $state();
  function complete(box: PlantCase) {
    // It leaves its case at once, so it is in the diary whatever happens next
    finished = clear(box);
  }
  /** In the garden the player finds it at its place. The page changes at once, still covered, and only then comes into view */
  async function completed(garden: boolean) {
    if (garden) {
      spot = { plant: finished };
      open('garden');
      await tick();
    } else message = say('finish.kept');
    finished = undefined;
  }

  // The star and its planets take a while to draw. They are made in the background once the first page stands, for the size they will have
  let width = $state(0);
  let height = $state(0);
  const nextStar = $derived(game.cases.length ? starHere() + (isTravelling() ? 1 : 0) : undefined);
  $effect(() => {
    if (!width || !height || nextStar === undefined) return;
    const { look, planets } = starOf(nextStar);
    const plan = planOf(width, height, planets.length, []);
    const jobs = [starJob(look, starIn(plan)), ...planets.map(({ kind }, i) => planetJob(nextStar, i, kind, plan.planets[i].size))];
    const soon = setTimeout(() => prepare(jobs), 4 * time('move'));
    return () => clearTimeout(soon);
  });

  onMount(() => {
    const stop = start();
    game.at = 0;
    if (!SLOW) return stop;
    // A moment later, once the plants have lived through the time that passed
    let soon: ReturnType<typeof setTimeout>;
    const visit = () => {
      clearTimeout(soon);
      soon = setTimeout(visited, 5000);
    };
    visit();
    const beat = setInterval(visited, 6e4);
    document.addEventListener('visibilitychange', visit);
    return () => {
      clearInterval(beat);
      clearTimeout(soon);
      document.removeEventListener('visibilitychange', visit);
      stop();
    };
  });
</script>

<div class={['app', { desktop: desktop.current }]} inert={outside}>
  {#if desktop.current}
    {#if account.signedIn || outside}<DesktopBar current={place} {news} seeds={game.seeds.length} open={{ seeds: hand, player: !!tray }} ongo={go} onseeds={() => (hand = !hand)} onplayer={() => (tray = tray ? undefined : 'player')} />
    {:else}<DesktopBar current={place}><Button size="medium" onclick={signIn}>{say('signIn.toGrow')}</Button></DesktopBar>{/if}
  {/if}
  <main bind:clientWidth={width} bind:clientHeight={height}>
    {#each [place] as here (here)}
      <div class="place on-grey" in:dither={{ time: finished === undefined ? 'move' : 'press' }} out:stay={{ time: finished === undefined ? 'move' : 'press' }}>
        {#if here === 'plants'}
          {#if game.cases.length}<Laboratory onseeds={seeds} onplayer={player} onguide={() => (guide = true)} ondiary={read} oncatalogue={find} onsecret={() => (message = say('case.secret'))} oncomplete={complete} />{/if}
        {:else if here === 'system'}
          {#if game.cases.length}<System bind:focus={planet} onseeds={seeds} onplayer={player} onplants={(p) => browse(starHere(), p)} ontaken={taken} />{/if}
        {:else if here === 'catalogue' && where}
          <Catalogue bind:where visitor={!account.signedIn} onseeds={seeds} onplayer={player} ontaken={taken} ondiary={read} onname={(species) => (named = species)} />
        {:else if here === 'diary'}
          <Diary bind:where={page} onseeds={seeds} onplayer={player} oncatalogue={find} onplace={browse} onname={(species) => (named = species)} />
        {:else if here === 'garden'}
          <Garden to={spot} onseeds={seeds} onplayer={player} onplants={() => go('plants')} ondiary={read} oncatalogue={find} onplace={browse} onname={(species) => (named = species)} />
        {/if}
      </div>
    {/each}
  </main>
  {#if desktop.current}<!-- its bar is at the top -->
  {:else if account.signedIn || outside}<BottomBar current={place} {news} ongo={go} />
  {:else}<footer class="on-grey"><Button size="large" wide onclick={signIn}>{say('signIn.toGrow')}</Button></footer>{/if}
</div>

{#if outside && game.cases.length}
  <div class="door" in:dither={{ time: left ? 'move' : 'press' }} out:dither={{ time: 'moment' }}><SignIn {asked} onvisit={visit} onsent={() => (message = say('signIn.sentAgain'))} /></div>
{/if}

{#if hand}<SeedTray onclose={() => (hand = false)} onlaid={() => (close(), open('plants'))} onget={get} />{/if}
{#if tray === 'player'}
  <PlayerTray onclose={() => (tray = undefined)} onleave={() => leave()} ondelete={() => leave(true)} ontest={() => (tray = 'test')} />
{:else if tray === 'test' && !SLOW}
  <TestTray onclose={() => (tray = undefined)} />
{/if}
{#if guide}<Guide onclose={() => (guide = false)} />{/if}
{#if finished !== undefined}<Finish plant={finished} onend={completed} />{/if}
{#if named}<NamingScreen species={named} onend={() => (named = undefined)} />{/if}
<Message text={message} low={outside || desktop.current} onend={() => (message = undefined)} />

<style>
  .app {
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    height: 100dvh;
  }
  .desktop {
    grid-template-rows: auto minmax(0, 1fr);
  }
  .door {
    position: fixed;
    inset: 0;
    z-index: var(--layer-panel);
  }
  footer {
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  main {
    position: relative;
    min-width: 0;
  }
  /* Both pages lie in the same place, the new one on top */
  .place {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  /* Svelte marks what is leaving */
  .place:global([inert]) {
    z-index: 0;
  }
</style>
