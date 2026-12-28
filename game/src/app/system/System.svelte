<!-- The star system: the star with the time until departure, its planets below. A tap flies to a planet, a swipe on to the next one.
     Between two stars this page shows the journey (Journey.svelte), and at a new star first the welcome.
     focus: the planet up close, if any. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import PlanetPicture from '../../components/PlanetPicture.svelte';
  import StarPicture from '../../components/StarPicture.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { dissolve, isCalm, time } from '../../design/motion.ts';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { clock, game, save, takeSeed } from '../../game/game.svelte.ts';
  import { discovered, leavesAt, isTravelling, stage, starHere } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import Countdown from './Countdown.svelte';
  import Journey from './Journey.svelte';
  import { besides, closeUp, DISC, LOWER, planOf } from './plan.ts';
  import PlanetPanel from './PlanetPanel.svelte';
  import PlanetSummary from './PlanetSummary.svelte';
  import Welcome from './Welcome.svelte';

  interface Props {
    focus: number | undefined;
    onseeds: () => void;
    onplayer: () => void;
    /** The plants of a planet in the catalogue */
    onplants: () => void;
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
  const journey = $derived(scene === 'leave' || scene === 'travel' || scene === 'arrive');

  // ---- where everything stands
  let width = $state(0);
  let height = $state(0);
  const star = $derived(starOf(shown));
  const plan = $derived(planOf(width, height, star.planets.length));
  const panels: number[] = $state([]); // how high each planet's panel is
  const close = $derived(star.planets.map((_, i) => closeUp(plan, height - (panels[i] ?? 0))));
  const facts: number[] = $state([]); // and its facts on the map
  const centres = $derived(besides(plan, facts));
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
      y: mix(close[a].y, close[b].y, Math.max(0, at - a)),
      scale: mix(close[i].size / planet.size, 1, Math.min(1, n)),
    };
  }
  // Up close a planet gets a finer picture, once it has come near
  let fine: number | undefined = $state();
  $effect(() => {
    const next = focus;
    const wait = setTimeout(() => (fine = next), untrack(() => fine) === undefined || next === undefined ? time('move') : 0);
    return () => clearTimeout(wait);
  });

  const edgeOf = $derived(scene === 'arrive' ? shown + 1 : shown);
  const starPlace = $derived(scene === 'welcome' || scene === 'arrive' ? 0 : -LOWER - (focus === undefined ? 0 : plan.edge - plan.near));

  // With a keyboard: arrows to the next planet, Escape back to all of them. What was pressed is often gone after that, so the page itself takes over
  let page: HTMLElement;
  function key(event: KeyboardEvent) {
    const by = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (focus === undefined || (!by && event.key !== 'Escape')) return;
    if (!by) focus = undefined;
    else if (star.planets[focus + by]) focus += by;
  }
  $effect(() => {
    void focus;
    if (document.activeElement === document.body) page.focus({ preventScroll: true });
  });

  // ---- a seed flies from the planet into the player's hand
  let flying: { x: number; y: number } | undefined = $state();
  function take() {
    if (focus === undefined || flying || !takeSeed(focus)) return;
    if (isCalm()) return ontaken();
    flying = { x: width / 2, y: close[focus].y };
  }
</script>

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
>
  {#if width}
    {#if scene === 'map' && focus === undefined}
      <svg class="orbits" {width} {height} aria-hidden="true" in:dissolve out:dissolve={{ time: 'quick' }}>
        {#each plan.orbits as r}<circle cx={plan.middle.x} cy={plan.middle.y} {r} />{/each}
      </svg>
    {/if}
    <!-- During the short moments of the journey it already waits underneath -->
    {#if scene !== 'travel'}<div class="star" style:transform="translateY({starPlace}px)">
      <StarPicture star={edgeOf} hue={starOf(edgeOf).hue} {width} height={Math.round(plan.edge + LOWER + 2.1 * plan.unit)} x={width / 2} y={plan.edge + LOWER - plan.radius} radius={plan.radius} unit={plan.unit} />
    </div>{/if}
    {#if scene === 'map'}
      {#if focus === undefined}
        {#each star.planets as planet, i (planet.name)}
          {const { info } = $derived(plan.planets[i])}
          {const { found, all } = $derived(discovered(shown, i))}
          <div class={['info', { wide: plan.wide }]} style:left="{info.x}px" bind:clientHeight={facts[i]} style:top="{plan.wide ? info.y : centres[i]}px" style:width="{info.width}px" in:dissolve out:dissolve={{ time: 'quick' }}>
            <PlanetSummary {planet} {found} {all} />
          </div>
        {/each}
      {/if}
      {#each star.planets as planet, i (planet.name)}
        {const { x, y, scale } = $derived(placeOf(i))}
        {const { size } = $derived(plan.planets[i])}
        <div class={['planet', { gliding: !swipe.dragging }]} style:width="{size}px" style:height="{size}px" style:transform="translate({x - size / 2}px, {y - size / 2}px) scale({scale})">
          <PlanetPicture star={shown} planet={i} kind={planet.kind} {size} />
          {#if fine === i && focus !== undefined}<div class="fine" out:dissolve={{ time: 'quick' }}><PlanetPicture star={shown} planet={i} kind={planet.kind} size={close[i].size} /></div>{/if}
        </div>
      {/each}
      {#if focus === undefined}
        {#each star.planets as planet, i (planet.name)}
          {const spot = $derived(plan.planets[i])}
          {const high = $derived(plan.wide ? height - plan.edge : (height - plan.edge) / star.planets.length)}
          {const broad = $derived(plan.wide ? spot.info.width + 40 : width)}
          <button
            type="button"
            class="hit"
            aria-label="{planet.name}, {discovered(shown, i).found} of {discovered(shown, i).all} discovered"
            style:left="{plan.wide ? spot.x - broad / 2 : 0}px"
            style:top="{plan.wide ? plan.edge : spot.y - high / 2}px"
            style:width="{broad}px"
            style:height="{high}px"
            onclick={() => (focus = i)}
          ></button>
        {/each}
      {:else}
        {const here = $derived(close[focus])}
        {const disc = $derived(here.size * DISC)}
        {#each [-1, 1] as by}
          {#if star.planets[focus + by]}
            <button type="button" class="hit" aria-label={star.planets[focus + by].name} style:left="{by < 0 ? 0 : width / 2 + disc}px" style:top="{here.y - disc}px" style:width="{width / 2 - disc}px" style:height="{2 * disc}px" onclick={() => (focus! += by)}></button>
          {/if}
        {/each}
        <button type="button" class="hit round" aria-label="All plants of {star.planets[focus].name}" style:left="{width / 2 - disc}px" style:top="{here.y - disc}px" style:width="{2 * disc}px" style:height="{2 * disc}px" onclick={onplants}></button>
      {/if}
      <!-- All three panels are there, so that they can be swiped, and their height is known before one is needed -->
      {#each star.planets as planet, i (planet.name)}
        <div
          class={['panel', { gliding: !swipe.dragging && focus !== undefined, away: focus === undefined }]}
          inert={i !== focus}
          bind:clientHeight={panels[i]}
          style:transform="translateX(calc(-50% + {(focus === undefined ? 0 : i - at) * width}px))"
        >
          <PlanetPanel star={shown} index={i} ontake={take} onchoose={onplants} />
        </div>
      {/each}
      {#if focus !== undefined}
        <div class="back" in:dissolve out:dissolve={{ time: 'quick' }}><Button look="outline" icon="back" onclick={() => (focus = undefined)}>System</Button></div>
      {/if}
    {:else if scene === 'welcome'}
      <div class="welcome" style:top="{plan.edge + LOWER}px" in:dissolve out:dissolve={{ time: 'quick' }}><Welcome star={shown} onenter={see} /></div>
    {:else}
      <Journey from={shown} moment={scene} {plan} onend={ended} bind:bright />
    {/if}
  {/if}

  <div class={['over', bright || !journey ? 'on-grey' : 'on-black']}>
    <TopBar seeds={game.seeds.length} {onseeds} {onplayer} />
    {#if width && !journey}
      <div class={['title', { near: focus !== undefined }]} style:top="{scene === 'welcome' ? plan.edge + LOWER - 150 : focus === undefined ? plan.edge - 110 : plan.near - 65}px">
        {#if scene === 'welcome'}<p out:dissolve={{ time: 'quick' }}>Welcome to</p>{/if}
        <h1>{star.name}</h1>
        {#if scene === 'map' && focus === undefined}
          <div in:dissolve out:dissolve={{ time: 'quick' }}><Countdown to={leavesAt()} days label="until departure" /></div>
        {/if}
      </div>
    {/if}
  </div>
  {#if flying}
    <span class="seed" style:--x="{flying.x}px" style:--y="{flying.y}px" onanimationend={() => ((flying = undefined), ontaken())}></span>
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
  .star {
    transition: transform calc(2 * var(--time-move)) var(--pace-glide);
  }
  .orbits {
    fill: none;
    stroke: var(--ink);
    stroke-width: var(--line-thin);
    stroke-dasharray: var(--space-8);
  }
  .planet {
    pointer-events: none;
  }
  .planet.gliding {
    transition: transform calc(2 * var(--time-move)) var(--pace-glide);
  }
  .fine {
    position: absolute;
    inset: 0;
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
  .seed {
    position: absolute;
    left: calc(var(--space-8) + var(--square-button) / 2 - var(--space-4));
    top: calc(var(--top-bar) / 2 - var(--space-4));
    width: var(--space-8);
    height: var(--space-8);
    background: var(--ink);
    outline: var(--line) solid var(--paper);
    animation: fly calc(2 * var(--time-move)) ease-in;
  }
  @keyframes fly {
    from {
      left: var(--x);
      top: var(--y);
    }
  }
</style>
