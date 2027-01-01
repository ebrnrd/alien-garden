<!-- The star system: the star with the time until departure, its planets below. A tap flies to a planet, a swipe on to the next one.
     Between two stars this page shows the journey (Journey.svelte), and at a new star first the welcome.
     focus: the planet up close, if any. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import PlanetPicture from '../../components/PlanetPicture.svelte';
  import StarPicture from '../../components/StarPicture.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { dissolve, isCalm, time } from '../../design/motion.ts';
  import { steps } from '../../design/wheel.ts';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { planetJob, prepare } from '../../engine/heavens.ts';
  import { clock, game, save, takeSeed } from '../../game/game.svelte.ts';
  import { discovered, leavesAt, isTravelling, stage, starHere } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import FlyingSeed from '../FlyingSeed.svelte';
  import Countdown from './Countdown.svelte';
  import { away, prepareFlight } from './flight.ts';
  import Journey from './Journey.svelte';
  import { closeUp, DISC, LOWER, planOf, starIn } from './plan.ts';
  import PlanetPanel from './PlanetPanel.svelte';
  import PlanetSummary from './PlanetSummary.svelte';
  import Welcome from './Welcome.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    focus: number | undefined;
    onseeds: () => void;
    onplayer: () => void;
    /** The plants of a planet in the catalogue */
    onplants: (planet: number) => void;
    /** A seed was taken, and has arrived in the player's hand */
    ontaken: () => void;
  }
  let { focus = $bindable(), onseeds, onplayer, onplants, ontaken }: Props = $props();

  // ---- what there is to see. The journey's two short moments only happen while somebody watches
  type Scene = 'map' | 'welcome' | 'leave' | 'travel' | 'arrive';
  const JUST = 4000; // milliseconds in which it still counts as watching
  const due = $derived<Scene>(isTravelling() ? 'travel' : game.seen === stage() ? 'map' : 'welcome');
  let scene: Scene = $state(untrack(() => due));
  let shown = $state(untrack(starHere));
  $effect(() => {
    const next = due;
    untrack(() => {
      if (scene === next || (scene === 'leave' && next === 'travel') || (scene === 'arrive' && next === 'welcome')) return;
      const justLeft = scene === 'map' && next === 'travel' && clock.now - leavesAt() < JUST;
      const justArrived = scene === 'travel' && next === 'welcome' && starHere() === shown + 1 && game.seen === `${shown}-travelling`;
      if (justLeft) scene = 'leave';
      else if (justArrived) scene = 'arrive';
      else [scene, shown] = [next, starHere()];
      if (next !== 'map') focus = undefined;
    });
  });
  function ended() {
    [scene, shown] = [due, starHere()];
  }
  // On the way there is nothing to press: looking is enough
  $effect(() => {
    if (scene === 'travel' && isTravelling()) see();
  });
  function see() {
    const now = stage();
    if (untrack(() => game.seen) === now) return;
    game.seen = now;
    save();
  }
  let bright = $state(true);
  $effect(() => {
    if (!journey) bright = true;
  });
  /** The flight to or from a star draws it itself */
  let flying = $state(false);
  const journey = $derived(scene === 'leave' || scene === 'travel' || scene === 'arrive');

  // ---- where everything stands
  let width = $state(0);
  let height = $state(0);
  const star = $derived(starOf(shown));
  const facts: number[] = $state([]); // how high each planet's facts are on the map
  const plan = $derived(planOf(width, height, star.planets.length, facts));
  const panels: number[] = $state([]); // how high each planet's panel is
  const close = $derived(star.planets.map((_, i) => closeUp(plan, height - (panels[i] ?? 0))));
  // On a low screen the planets can be scrolled, and pass behind the star
  let gone = $state(0);
  const scrolls = $derived(focus === undefined && plan.length > height);
  // At first the planets only find their places. From then on they glide
  let settled = $state(false);
  $effect(() => {
    if (settled || (focus === undefined && star.planets.some((_, i) => !facts[i]))) return;
    const soon = setTimeout(() => (settled = true), 100);
    return () => clearTimeout(soon);
  });
  // The panels jump to their places when a planet is chosen, and only glide from then on. Otherwise the others are seen on their way to the sides
  let sliding = $state(false);
  $effect(() => {
    if (focus === undefined) return void (sliding = false);
    const soon = setTimeout(() => (sliding = true), 50);
    return () => clearTimeout(soon);
  });
  const mix = (a: number, b: number, t: number) => a + (b - a) * t;

  const swipe = new Swipe({
    step: () => plan.apart,
    has: (by) => focus !== undefined && !!star.planets[focus + by],
    ongo: (by) => focus !== undefined && (focus += by),
    isOff: () => focus === undefined,
    enough: 70,
  });
  /** The place in the row of planets up close: between two while a finger moves them */
  const at = $derived(focus === undefined ? 0 : focus - swipe.drag / plan.apart);

  function placeOf(i: number) {
    const planet = plan.planets[i];
    if (focus === undefined) return { x: planet.x, y: planet.y, scale: 1 };
    const away = i - at;
    const n = Math.abs(away);
    const [a, b] = [Math.max(0, Math.floor(at)), Math.min(close.length - 1, Math.ceil(at))];
    return {
      x: width / 2 + Math.sign(away) * (Math.min(n, 1) * plan.apart + Math.max(0, n - 1) * 200),
      y: gone + mix(close[a].y, close[b].y, Math.max(0, at - a)),
      scale: mix(close[i].size / planet.size, 1, Math.min(1, n)),
    };
  }
  // The planet up close is in front of the others, also while it glides back
  let foremost: number | undefined = $state();
  $effect(() => {
    if (focus !== undefined) foremost = focus;
  });
  // Up close a planet gets a finer picture, once it has come near
  let fine: number | undefined = $state();
  $effect(() => {
    const next = focus;
    const wait = setTimeout(() => (fine = next), untrack(() => fine) === undefined || next === undefined ? time('move') : 0);
    return () => clearTimeout(wait);
  });

  // The finer pictures are made in advance, once all planets are there
  let ready = $state(0);
  const finer = $derived(scene === 'map' && ready >= star.planets.length ? JSON.stringify(star.planets.map(({ kind }, i) => planetJob(shown, i, kind, close[i].size))) : '');
  $effect(() => {
    if (finer) prepare(JSON.parse(finer));
  });

  const starPicture = $derived(starIn(plan));
  const edgeOf = $derived(scene === 'arrive' ? shown + 1 : shown);
  const starPlace = $derived(scene === 'welcome' || scene === 'arrive' ? 0 : -LOWER - (focus === undefined ? 0 : plan.edge - plan.near));

  // With a keyboard: arrows to the next planet, Escape back to all of them. What was pressed is often gone after that, so the page itself takes over
  let page: HTMLElement;
  function key(event: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (focus === undefined || (!by && (event.key !== 'Escape' || document.querySelector('dialog')))) return;
    if (!by) focus = undefined;
    else if (star.planets[focus + by]) focus += by;
  }
  $effect(() => {
    void focus;
    if (document.activeElement === document.body) page.focus({ preventScroll: true });
  });

  // With a mouse wheel too
  const wheel = steps((by) => focus !== undefined && star.planets[focus + by] && (focus += by));

  // The pictures for the departure are made a little before it
  const SOON = 90_000;
  const leaving = $derived(scene === 'map' && width > 0 && leavesAt() - clock.now < SOON);
  $effect(() => {
    if (leaving) prepareFlight(away(plan), star.look);
  });
  let sky: HTMLElement | undefined = $state();

  // ---- a seed flies from the planet into the player's hand
  let seed: { x: number; y: number } | undefined = $state();
  function take() {
    if (focus === undefined || seed || !takeSeed(focus)) return;
    if (isCalm()) return ontaken();
    seed = { x: width / 2, y: close[focus].y };
  }
</script>

{#snippet back()}<Button look="outline" icon="back" onclick={() => (focus = undefined)}>{say('system.back')}</Button>{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="page on-black"
  tabindex="-1"
  bind:this={page}
  onkeydown={key}
  bind:clientWidth={width}
  bind:clientHeight={height}
  onpointerdown={swipe.press}
  onpointermove={swipe.move}
  onpointerup={swipe.release}
  onpointercancel={swipe.release}
  onclickcapture={swipe.click}
  onwheel={wheel}
>
  {#if width}
    <!-- Star over planets when they can be scrolled, planets over star when one comes close -->
    <div class={['map', { front: scene === 'map' && !scrolls, scrolls }]} onscroll={(event) => (gone = event.currentTarget.scrollTop)}>
      {#if scene === 'map'}<div style:height="{plan.length}px"></div>{/if} <!-- keeps its place while a planet is up close -->
      {#if scene === 'map' && focus === undefined}
        <svg class="orbits" {width} height={plan.length} aria-hidden="true" in:dissolve out:dissolve={{ time: 'quick' }}>
          {#each plan.orbits as r, i}<circle style:--slower={1 + i / 2} cx={plan.middle.x} cy={plan.middle.y} {r} />{/each}
        </svg>
      {/if}
      {#if scene === 'map'}
        {#if focus === undefined}
          <div class="facts" style:height="{plan.length}px" in:dissolve out:dissolve={{ time: 'quick' }}>
            {#each star.planets as planet, i (planet.name)}
              {const { info } = $derived(plan.planets[i])}
              {const { found, all } = $derived(discovered(shown, i))}
              <div class={['info', { wide: plan.wide }]} style:left="{info.x}px" bind:clientHeight={facts[i]} style:top="{info.y}px" style:width="{info.width}px">
                <PlanetSummary {planet} {found} {all} />
              </div>
            {/each}
          </div>
        {/if}
        {#each star.planets as planet, i (planet.name)}
          {const { x, y, scale } = $derived(placeOf(i))}
          {const { size } = $derived(plan.planets[i])}
          <div class={['planet', { gliding: !swipe.dragging && settled, foremost: i === foremost }]} style:width="{size}px" style:height="{size}px" style:transform="translate({x - size / 2}px, {y - size / 2}px) scale({scale})" out:dissolve|global>
            <PlanetPicture star={shown} planet={i} kind={planet.kind} {size} onready={() => ready++} />
            {#if fine === i && focus !== undefined}<div class="fine" out:dissolve={{ time: 'quick' }}><PlanetPicture star={shown} planet={i} kind={planet.kind} size={close[i].size} /></div>{/if}
          </div>
        {/each}
        {#if focus === undefined}
          {#each star.planets as planet, i (planet.name)}
            {const spot = $derived(plan.planets[i])}
            {const from = $derived(plan.wide || !i ? plan.edge : (plan.planets[i - 1].y + spot.y) / 2)}
            {const to = $derived(plan.wide || i === star.planets.length - 1 ? plan.length : (spot.y + plan.planets[i + 1].y) / 2)}
            {const broad = $derived(plan.wide ? spot.info.width + 40 : width)}
            <button
              type="button"
              class="hit"
              aria-label={say('system.planet', { name: planet.name, ...discovered(shown, i) })}
              style:left="{plan.wide ? spot.x - broad / 2 : 0}px"
              style:top="{from}px"
              style:width="{broad}px"
              style:height="{to - from}px"
              onclick={() => (focus = i)}
            ></button>
          {/each}
        {/if}
      {/if}
    </div>
    <!-- During the short moments of the journey it already waits underneath -->
    {#if scene !== 'travel'}<div class={['star', { flying: flying || scene === 'arrive' }]} bind:this={sky} style:left="{(width - starPicture.width) / 2}px" style:transform="translateY({starPlace}px)">
      <StarPicture look={starOf(edgeOf).look} {...starPicture} covered={-starPlace} />
    </div>{/if}
    {#if scene === 'map'}
      {#if focus !== undefined}
        {const here = $derived(close[focus])}
        {const disc = $derived(here.size * DISC)}
        <!-- The star leads back to all planets, like the button -->
        <button type="button" class="hit" tabindex="-1" aria-hidden="true" style:left="0" style:top="0" style:width="100%" style:height="{plan.near}px" onclick={() => (focus = undefined)}></button>
        {#each [-1, 1] as by}
          {#if star.planets[focus + by]}
            <button type="button" class="hit" aria-label={star.planets[focus + by].name} style:left="{by < 0 ? 0 : width / 2 + disc}px" style:top="{here.y - disc}px" style:width="{width / 2 - disc}px" style:height="{2 * disc}px" onclick={() => (focus! += by)}></button>
          {/if}
        {/each}
        <button type="button" class="hit round" aria-label={say('system.allPlants', { name: star.planets[focus].name })} style:left="{width / 2 - disc}px" style:top="{here.y - disc}px" style:width="{2 * disc}px" style:height="{2 * disc}px" onclick={() => onplants(focus!)}></button>
      {/if}
      <!-- All three panels are there, so that they can be swiped, and their height is known before one is needed -->
      {#each star.planets as planet, i (planet.name)}
        <div
          class={['panel', { gliding: !swipe.dragging && sliding, away: focus === undefined }]}
          inert={i !== focus}
          bind:clientHeight={panels[i]}
          style:transform="translateX(calc(-50% + {(focus === undefined ? 0 : i - at) * width}px))"
        >
          {#if desktop.current}<div class="beside">{@render back()}</div>{/if}
          <PlanetPanel star={shown} index={i} ontake={take} onchoose={() => onplants(i)} />
        </div>
      {/each}
      {#if focus !== undefined && !desktop.current}
        <div class="back" in:dissolve out:dissolve={{ time: 'quick' }}>{@render back()}</div>
      {/if}
    {:else if scene === 'welcome'}
      <div class="welcome" style:top="{plan.edge + LOWER}px" in:dissolve out:dissolve={{ time: 'quick' }}><Welcome star={shown} onenter={see} /></div>
    {:else}
      <Journey from={shown} moment={scene} {plan} {sky} onend={ended} bind:bright bind:flying />
    {/if}
  {/if}

  <div class={['over', bright || !journey ? 'on-grey' : 'on-black']}>
    {#if !desktop.current}<TopBar seeds={game.seeds.length} {onseeds} {onplayer} />{/if}
    {#if width && !journey}
      <div class={['title', { near: focus !== undefined }]} style:top="{scene === 'welcome' ? plan.edge + LOWER - 150 : focus === undefined ? plan.edge - 110 : plan.near - 65}px">
        {#if scene === 'welcome'}<p out:dissolve={{ time: 'quick' }}>{say('system.welcome')}</p>{/if}
        <h1>{star.name}</h1>
        {#if scene === 'map' && focus === undefined}
          <div in:dissolve out:dissolve={{ time: 'quick' }}><Countdown to={leavesAt()} days label={say('system.untilDeparture')} /></div>
        {/if}
      </div>
    {/if}
  </div>
  {#if seed}
    <FlyingSeed from={seed} onend={() => ((seed = undefined), ontaken())} />
  {/if}
</div>

<style>
  .page {
    position: relative;
    height: 100%;
    overflow: hidden;
    outline: none;
    touch-action: pan-y;
    user-select: none;
    -webkit-user-select: none;
  }
  .map,
  .star,
  .planet,
  .orbits,
  .info,
  .panel,
  .hit,
  .back,
  .welcome,
  .over {
    position: absolute;
  }
  .star,
  .planet,
  .orbits,
  .over {
    left: 0;
    top: 0;
  }
  .map {
    inset: 0;
    isolation: isolate; /* what is in front in here still passes behind the star */
    overflow: hidden;
    scrollbar-width: none;
  }
  .map.scrolls {
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .map.front,
  .page > .hit,
  .panel,
  .back,
  .over {
    z-index: 1;
  }
  .star {
    transition: transform calc(2 * var(--time-move)) var(--pace-glide);
  }
  .orbits {
    fill: none;
    stroke: var(--ink);
    stroke-width: var(--line-thin);
    stroke-dasharray: var(--space-8);
  }
  /* They turn around the star, the outer ones slower. In small steps, so the phone has less to draw */
  .orbits circle {
    animation: turn calc(var(--time-orbit) * var(--slower)) steps(24) infinite;
  }
  @keyframes turn {
    to {
      stroke-dashoffset: calc(-2 * var(--space-8));
    }
  }
  .planet {
    pointer-events: none;
  }
  .planet.foremost {
    z-index: 1;
  }
  .planet.gliding {
    transition: transform calc(2 * var(--time-move)) var(--pace-glide);
  }
  .fine {
    position: absolute;
    inset: 0;
  }
  .facts {
    position: absolute;
    inset: 0 0 auto;
  }
  .info {
    translate: 0 -50%;
  }
  .info.wide {
    translate: none;
  }
  .hit:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .round {
    border-radius: 50%;
  }
  .panel {
    left: 50%;
    bottom: 0;
    width: 100%;
    max-width: var(--tray);
  }
  .panel.gliding {
    transition: transform calc(2 * var(--time-move)) var(--pace-glide);
  }
  .away {
    visibility: hidden;
  }
  .back {
    left: var(--space-8);
    top: calc(var(--top-bar) + var(--space-16));
  }
  /* On a computer each planet's panel has its own, at the left of the name, and takes it along */
  .beside {
    position: absolute;
    right: calc(100% + var(--space-8));
    top: 0;
  }
  .star.flying {
    opacity: 0;
  }
  .welcome {
    left: 50%;
    bottom: 0;
    width: 100%;
    max-width: var(--tray);
    translate: -50% 0;
  }
  .over {
    width: 100%;
    background: none;
    pointer-events: none;
  }
  .over :global(button) {
    pointer-events: auto;
  }
  .title {
    position: absolute;
    left: 0;
    right: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    transition: top calc(2 * var(--time-move)) var(--pace-glide);
  }
  h1 {
    font: var(--text-24);
  }
  .near h1 {
    font: var(--text-20);
  }
</style>
