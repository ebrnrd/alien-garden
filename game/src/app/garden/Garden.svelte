<!-- The garden: all completed plants side by side on one long path, the newest star first. The player walks past them; the plants stand still.
     They are pictures. Only the one in the middle comes alive, once the player stays with it, and can then be touched.
     A double tap or two fingers look closer (closer.svelte.ts): then the path gets larger around that plant, and its neighbours dissolve until the player looks at the whole again.
     to: where to go. Another object walks there, without a plant to the beginning. -->
<script lang="ts">
  import { GROUND, type View } from 'virtual:engine';
  import { untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { SvelteSet } from 'svelte/reactivity';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import Pencil from '../../components/Pencil.svelte';
  import PlantPicture from '../../components/PlantPicture.svelte';
  import SquareButton from '../../components/SquareButton.svelte';
  import SearchField from '../../components/SearchField.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { hold } from '../../design/hold.ts';
  import { dissolve, isCalm } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, reach as reachOf, ROOM } from '../../engine/pictures.ts';
  import { game } from '../../game/game.svelte.ts';
  import { plants, standing } from '../../game/garden.svelte.ts';
  import { brush, letGo, nudge } from '../../game/life.svelte.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { speciesOf, starOf } from '../../game/planets.ts';
  import { desktop } from '../../design/desktop.ts';
  import { Closer, TIMES } from '../closer.svelte.ts';
  import LivePlant from '../LivePlant.svelte';
  import Finder from './Finder.svelte';
  import { plan, type Land } from './plan.ts';
  import Soil from './Soil.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    to: { plant?: number };
    onseeds: () => void;
    onplayer: () => void;
    /** Shows its planet in the catalogue, or with whole the species' own page */
    oncatalogue: (species: string, whole: boolean) => void;
    /** Opens the vote on a name */
    onname: (species: string) => void;
  }
  let { to, onseeds, onplayer, oncatalogue, onname }: Props = $props();

  const all = $derived(standing());
  // Pages look twice a second whether something changed. The path only changes with its plants
  const order = $derived(all.map((x) => `${x.id}/${x.star}`).join());
  let width = $state(0);
  let height = $state(0);
  const path = $derived.by(() => plan(order ? order.split(',').map((x) => +x.split('/')[1]) : [], width, height));

  /** The plant in the middle */
  let at = $state(0);
  const one = $derived(all[at]);
  const id = $derived(one?.id);
  const reach = $derived(Math.ceil(width / path.size / path.across) + 1);
  const isNear = (from: number, to: number) => {
    const middle = path.middles[at] ?? 0;
    return to * path.size > middle * path.size - 1.5 * width && from * path.size < middle * path.size + 1.5 * width;
  };

  // ---- looking closer at the plant in the middle. The view moves as far as its branches can reach, or to where the path ends
  const picture = $derived(path.across * path.size);
  const beside = (): [number, number] => {
    const unit = path.across / CASE_WIDTH; // dots
    const middle = path.middles[at] ?? 0;
    return [Math.min(ROOM, middle / unit - CASE_WIDTH / 2), Math.min(ROOM, (path.length - middle) / unit - CASE_WIDTH / 2)];
  };
  const zoom = new Closer({
    size: () => ({ width, height, picture }),
    isOff: () => !walk || !one || Math.abs(walk.scrollLeft - placeOf(at)) > 4,
    beside,
  });
  $effect(() => {
    void [id, path];
    untrack(() => zoom.reset());
  });
  /** The part of the path that can be seen meanwhile */
  const seen = $derived.by(() => {
    const middle = path.middles[at] ?? 0;
    const far = Math.ceil(Math.max(((CASE_WIDTH / 2 + ROOM) * path.across) / CASE_WIDTH, width / path.size / TIMES / 2));
    return { from: Math.max(0, middle - far), to: Math.min(path.length, middle + far) };
  });
  // The soil and the plant are drawn again with finer dots. Each takes the place of the usual one when it is ready
  const sharp = new SvelteSet<string>();
  $effect(() => {
    if (!zoom.fine) sharp.clear();
  });
  const whole = $derived(reachOf(picture));
  /** The part of a land that is seen. It begins a whole number of plant pixels later, so the ground rises and falls at the same places */
  function part(land: Land) {
    const step = path.across / 4;
    const from = land.from + Math.max(0, Math.floor((seen.from - land.from) / step)) * step;
    return { from, length: Math.min(seen.to, land.to) - from };
  }
  const standingOn = (land: Land, from: number, times = 1) => all.slice(land.first, land.last).map(({ look }, i) => ({ look, from: times * (path.middles[land.first + i] - path.across / 2 - from) }));
  // The browser would scroll with two fingers
  const pinch = (node: HTMLElement) => on(node, 'touchmove', (event) => void (event.touches.length > 1 && event.cancelable && event.preventDefault()), { passive: false });

  // ---- walking. The browser scrolls the path, so it feels like any other page
  let walk: HTMLElement | undefined = $state();
  let goal = 0;
  const placeOf = (i: number) => (path.middles[i] ?? 0) * path.size - width / 2;
  const nearest = (x: number) => path.middles.reduce((best, middle, i) => (Math.abs(middle * path.size - x) < Math.abs(path.middles[best] * path.size - x) ? i : best), 0);
  function go(i: number, atOnce = false) {
    if (zoom.away) zoom.reset();
    goal = Math.max(0, Math.min(all.length - 1, i));
    walk?.scrollTo({ left: placeOf(goal), behavior: atOnce || isCalm() ? 'instant' : 'smooth' });
  }
  function look() {
    if (walk && path.middles.length) at = nearest(walk.scrollLeft + width / 2);
  }
  // It opens where it was asked to, and stays with its plant when the page gets another size or the path other plants
  let stood: number | undefined;
  $effect(() => {
    void path;
    if (!walk || !width) return;
    untrack(() => {
      const i = all.findIndex((x) => x.id === (stood ?? to.plant));
      go(Math.max(0, i), true);
      look();
      stood = all[at]?.id;
    });
  });
  let asked = untrack(() => to);
  $effect(() => {
    if (to === asked) return;
    asked = to;
    untrack(() => {
      searching = false;
      go(Math.max(0, all.findIndex((x) => x.id === to.plant)));
    });
  });
  $effect(() => {
    stood = id;
  });

  // ---- the plant in the middle comes alive when nobody walks any more
  let awake: number | undefined = $state();
  let view: View | undefined = $state.raw();
  $effect(() => {
    void [id, path];
    awake = view = undefined;
    const soon = setTimeout(() => (awake = id), 200);
    return () => clearTimeout(soon);
  });
  /** Is this place of the screen on the middle plant, above the ground? */
  function isOnPlant({ clientX, clientY }: { clientX: number; clientY: number }) {
    if (!walk || !one || zoom.away) return false;
    const box = walk.getBoundingClientRect();
    const middle = path.middles[at] * path.size - walk.scrollLeft;
    const tall = path.rows * path.size;
    const y = clientY - (box.bottom - tall);
    return Math.abs(middle - width / 2) < 4 && Math.abs(clientX - box.left - middle) < (path.across * path.size) / 3 && y > 0 && y < (tall * GROUND) / CASE_HEIGHT;
  }

  // ---- mouse: passing over the plant brushes it, dragging walks
  const MOVED = 6; // pixels, before a press counts as a drag
  const FASTEST = 3; // pixels per millisecond: about four plants further on a phone
  let drag: { x: number; left: number; last: number; at: number; speed: number } | undefined;
  let dragging = $state(false);
  let moved = false;
  let closer = false;
  function press(event: PointerEvent) {
    moved = false;
    closer = zoom.away;
    zoom.press(event);
    if (zoom.away || event.pointerType !== 'mouse' || event.button || !walk) return;
    drag = { x: event.clientX, left: walk.scrollLeft, last: event.clientX, at: performance.now(), speed: 0 };
  }
  function move(event: PointerEvent) {
    zoom.move(event);
    if (zoom.away || event.pointerType !== 'mouse') return;
    if (!drag) {
      if (view && isOnPlant(event)) brush(view, event);
      else letGo();
      return;
    }
    if (!dragging && Math.abs(event.clientX - drag.x) < MOVED) return;
    if (!dragging) walk!.setPointerCapture(event.pointerId);
    dragging = moved = true;
    letGo();
    const now = performance.now();
    drag.speed = 0.6 * drag.speed + (0.4 * (event.clientX - drag.last)) / Math.max(4, now - drag.at);
    [drag.last, drag.at] = [event.clientX, now];
    walk!.scrollLeft = drag.left - (event.clientX - drag.x);
  }
  let settled: ReturnType<typeof setTimeout>;
  function release(event: PointerEvent) {
    zoom.lift(event);
    if (!drag) return;
    const speed = Math.max(-FASTEST, Math.min(FASTEST, drag.speed));
    const last = drag.at;
    drag = undefined;
    if (!dragging) return;
    go(nearest(walk!.scrollLeft + width / 2 - (performance.now() - last < 80 ? speed * 260 : 0)));
    clearTimeout(settled);
    settled = setTimeout(() => (dragging = false), 800); // until then the browser must not snap to a plant by itself
  }
  $effect(() => () => clearTimeout(settled));

  /** A tap on another plant walks there */
  function tap(event: MouseEvent) {
    if (closer || zoom.away) return;
    if (moved) return void (moved = false);
    const i = nearest(walk!.scrollLeft + event.clientX - walk!.getBoundingClientRect().left);
    if (i !== at) go(i);
  }
  let turned = 0;
  function wheel(event: WheelEvent) {
    if (zoom.away || Math.abs(event.deltaY) <= Math.abs(event.deltaX) || event.timeStamp - turned < 180) return;
    turned = event.timeStamp;
    go((Math.abs(goal - at) > 3 ? at : goal) + Math.sign(event.deltaY));
  }
  function key(event: KeyboardEvent) {
    const next = { ArrowLeft: at - 1, ArrowRight: at + 1, Home: 0, End: all.length - 1 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    if (!zoom.away) go(next);
  }

  // ---- finger: a swipe always walks. Holding the plant touches it
  const finger = hold({
    isOn: (point) => !!view && !isCalm() && isOnPlant(point),
    start: (point) => view && nudge(view, point),
    move: (point) => view && brush(view, point),
    end: letGo,
  });

  // ---- finding
  let searching = $state(false);
  let words = $state('');
  function search() {
    words = '';
    searching = true;
  }
  function found(plant?: number) {
    searching = false;
    if (plant !== undefined) go(all.findIndex((x) => x.id === plant));
    walk?.focus({ preventScroll: true });
  }
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && !document.querySelector('dialog') && (searching ? found() : zoom.zoomed && zoom.back())} />

<div class="page">
  <!-- On a computer the seeds and the player are in the bar above; the star's name keeps its row -->
  <TopBar seeds={desktop.current ? undefined : game.seeds.length} {onseeds} {onplayer}>
    <div class="middle">
      {#if searching}<SearchField label={say('garden.search')} bind:value={words} />
      {:else if one}
        <button type="button" class="star" aria-label={say('garden.openSearch', { name: starOf(one.star).name })} onclick={search}>
          <Icon name="search" />
          <span class="titles"><span class="title">{starOf(one.star).name}</span><span class="small">{plants(all.filter((x) => x.star === one.star).length)}</span></span>
        </button>
      {/if}
    </div>
  </TopBar>
  <div class="body">
    <div class="view" inert={searching} bind:clientWidth={width} bind:clientHeight={height}>
      {#if one && width}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions, a11y_click_events_have_key_events -->
        <div
          class={['walk', { dragging, closer: zoom.away }]}
          tabindex="0"
          role="region"
          aria-label={say('garden.title')}
          bind:this={walk}
          {@attach finger}
          {@attach pinch}
          {@attach zoom.window}
          onscroll={look}
          onpointerdown={press}
          onpointermove={move}
          onpointerup={release}
          onpointercancel={release}
          onpointerleave={(event) => (drag || letGo(), zoom.leave(event))}
          onclick={tap}
          onwheel={wheel}
          onkeydown={key}
          oncontextmenu={(event) => event.preventDefault()}
        >
          <div class="path" {@attach zoom.place} style:width="{path.length * path.size}px" style:transform-origin="{((path.middles[at] ?? 0) - path.across / 2) * path.size}px {height - (picture * CASE_HEIGHT) / CASE_WIDTH}px">
            {#each path.middles as middle (middle)}<div class="stop" style:left="{middle * path.size}px"></div>{/each}
            {#each path.borders as border (border)}{#if !zoom.zoomed}<div class="border" transition:dissolve style:left="{border * path.size}px"></div>{/if}{/each}
            {#each path.lands as land (land.from)}
              {#if isNear(land.from, land.to)}
                <div class={{ hidden: sharp.has(`soil ${land.from}`) }}>
                  <Soil plants={standingOn(land, land.from)} length={land.to - land.from} before={land.from} rows={path.rows} across={path.across} size={path.size} />
                </div>
                {#if zoom.fine && land.from < seen.to && land.to > seen.from}
                  {const { from, length } = $derived(part(land))}
                  <div class={{ hidden: !sharp.has(`soil ${land.from}`) }}>
                    <Soil
                      plants={standingOn(land, from, TIMES)}
                      length={TIMES * length}
                      before={TIMES * from}
                      rows={TIMES * path.rows}
                      across={TIMES * path.across}
                      size={path.size / TIMES}
                      keep={false}
                      onready={() => sharp.add(`soil ${land.from}`)}
                    />
                  </div>
                {/if}
              {/if}
            {/each}
            {#each all as { id, look }, i (id)}
              {#if Math.abs(i - at) <= reach && path.middles[i] !== undefined}
                <div class="plant" style:left="{(path.middles[i] - path.across / 2) * path.size}px" style:width="{picture}px" style:height="{path.rows * path.size}px">
                  {#if i === at || !zoom.zoomed}
                    <!-- As wide as its branches can reach: what lies outside of it would be cut off while it dissolves -->
                    <div class={['whole', { hidden: (i === at && sharp.has('plant')) || (view && id === awake) }]} transition:dissolve style:left="{whole.left}px" style:width="{whole.width}px">
                      <div class="picture" style:left="{-whole.left}px" style:width="{picture}px"><PlantPicture {...look} bare /></div>
                    </div>
                  {/if}
                  {#if id === awake}<div class={['picture', { hidden: sharp.has('plant') }]}><LivePlant {look} width={picture} bare resting={sharp.has('plant')} onready={(made) => (view = made)} /></div>{/if}
                  {#if zoom.fine && i === at}
                    <div class={['picture', { hidden: !sharp.has('plant') }]}><PlantPicture {...look} bare times={TIMES} onready={() => sharp.add('plant')} /></div>
                  {/if}
                </div>
              {/if}
            {/each}
          </div>
        </div>
        {#if zoom.zoomed}
          <div class="out on-grey" transition:dissolve={{ time: 'quick' }}><SquareButton icon="out" label={say('other.whole')} onclick={() => zoom.back()} /></div>
        {/if}
      {:else if width}
        <p>{say('garden.empty')}</p>
        <Soil plants={[]} length={path.length} before={0} rows={path.rows} across={path.across} size={path.size} />
      {/if}
    </div>
    {#if one}
      {const { planet, code } = $derived(speciesOf(one.species))}
      <section class="on-black" inert={searching}>
        <div class="words">
          <div class="line" aria-live="polite">
            <div class="name"><h1>{one.name}</h1>{#if isOpen(one.species)}<Pencil onclick={() => onname(one.species)} />{/if}</div>
            <span>{code}</span>
          </div>
          <button type="button" class="planet" onclick={() => oncatalogue(one.species, false)}><Icon name="planet" size="small" /><span>{planet.name}</span></button>
        </div>
      </section>
      <footer class="on-black" inert={searching}>
        <div><Button size="large" wide onclick={() => oncatalogue(one.species, true)}>{say('catalogue.open')}</Button></div>
      </footer>
    {/if}
    {#if searching}<Finder {all} {words} onfind={found} onback={() => found()} />{/if}
  </div>
</div>

<style>
  .page,
  .body {
    display: flex;
    flex-direction: column;
  }
  .page {
    height: 100%;
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .middle {
    display: flex;
    justify-content: center;
    width: 100%;
    max-width: calc(1.2 * var(--column));
  }
  .middle > :global(label) {
    width: 100%;
  }
  .star {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: var(--top-bar);
  }
  .titles {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .title {
    font: var(--text-20);
  }
  .small {
    font: var(--text-10);
  }
  .view {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
  }
  .walk {
    height: 100%;
    overflow: auto hidden;
    overscroll-behavior: contain;
    scroll-snap-type: x mandatory;
    scrollbar-width: none;
    touch-action: pan-x;
    cursor: grab;
    user-select: none;
    -webkit-user-select: none;
    -webkit-touch-callout: none;
  }
  .walk:focus-visible {
    outline-offset: calc(-1 * var(--line));
  }
  .dragging {
    scroll-snap-type: none;
    cursor: grabbing;
  }
  /* The view is moved instead of the path */
  .closer {
    overflow: hidden;
    scroll-snap-type: none;
    touch-action: none;
  }
  .out {
    position: absolute;
    right: var(--space-12);
    bottom: var(--space-12);
  }
  .path {
    position: relative;
    height: 100%;
    overflow: clip; /* not hidden: the browser would no longer stop at the plants */
  }
  .stop {
    position: absolute;
    top: 0;
    width: var(--line);
    height: 100%;
    translate: -50% 0;
    scroll-snap-align: center;
  }
  /* The soil lies in front of it */
  .border {
    position: absolute;
    top: 0;
    bottom: 0;
    width: var(--line);
    background: repeating-linear-gradient(var(--ink) 0 var(--dash), transparent 0 calc(2 * var(--dash)));
  }
  .plant {
    position: absolute;
    bottom: 0;
    pointer-events: none;
  }
  .whole,
  .picture {
    position: absolute;
    top: 0;
    bottom: 0;
    width: 100%;
  }
  .hidden {
    visibility: hidden;
  }
  p {
    padding: var(--space-24) var(--space-16);
    color: var(--quiet);
    font: var(--text-14);
    text-align: center;
  }
  section {
    padding: var(--space-8) var(--space-16);
  }
  .words {
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-4);
    max-width: var(--tray);
    margin: 0 auto;
  }
  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-16);
    width: 100%;
    font: var(--text-12);
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-12);
  }
  h1 {
    font: var(--text-20);
  }
  .planet {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    font: var(--text-14);
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .planet::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
  footer {
    padding: var(--space-12) var(--space-16) var(--space-16);
  }
  footer div {
    max-width: var(--tray);
    margin: 0 auto;
  }
</style>
