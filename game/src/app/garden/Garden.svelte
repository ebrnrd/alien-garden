<!-- The garden: all completed plants side by side on one long path, in the order in which they were placed: the newest at the right end. The player walks past them; the plants stand still.
     They are pictures. Only the one in the middle comes alive, once the player stays with it, and can then be touched.
     A double tap or two fingers look closer (closer.svelte.ts): then the path gets larger around that plant, and its neighbours dissolve until the player looks at the whole again.
     They are smaller than in their cases, so several are seen at once. The name of the one in the middle stands large in the sky, like a title.
     to: where to go. Another object walks there, without a plant to the newest. -->
<script lang="ts">
  import { GROUND, type View } from 'virtual:engine';
  import { tick, untrack } from 'svelte';
  import { on } from 'svelte/events';
  import { SvelteSet } from 'svelte/reactivity';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import Pencil from '../../components/Pencil.svelte';
  import PlantPicture from '../../components/PlantPicture.svelte';
  import SearchField from '../../components/SearchField.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { hold } from '../../design/hold.ts';
  import { dissolve, isCalm, thin } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, reach as reachOf, ROOM } from '../../engine/pictures.ts';
  import { game } from '../../game/game.svelte.ts';
  import { standing } from '../../game/garden.svelte.ts';
  import { brush, letGo, nudge } from '../../game/life.svelte.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import { desktop } from '../../design/desktop.ts';
  import { Closer } from '../closer.svelte.ts';
  import CloserButtons from '../CloserButtons.svelte';
  import HomeOf from '../HomeOf.svelte';
  import LivePlant from '../LivePlant.svelte';
  import PlantMenu from '../PlantMenu.svelte';
  import Finder from './Finder.svelte';
  import { CLOSER, plan, type Land } from './plan.ts';
  import Soil from './Soil.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    to: { plant?: number };
    onseeds: () => void;
    onplayer: () => void;
    /** Shows the cases, from an empty garden */
    onplants: () => void;
    /** Opens the plant's page in the diary */
    ondiary: (plant: number) => void;
    /** Shows a species' own page in the catalogue */
    oncatalogue: (species: string) => void;
    /** Shows a star in the catalogue, or one of its planets */
    onplace: (star: number, planet?: number) => void;
    /** Opens the vote on a name */
    onname: (species: string) => void;
  }
  let { to, onseeds, onplayer, onplants, ondiary, oncatalogue, onplace, onname }: Props = $props();

  const all = $derived(standing());
  // Pages look twice a second whether something changed. The path only changes with its plants
  const order = $derived(all.map((x) => x.id).join());
  let width = $state(0);
  let height = $state(0);
  const path = $derived.by(() => plan(order ? order.split(',').length : 0, width, height));

  /** The plant in the middle */
  let at = $state(0);
  const one = $derived(all[Math.min(at, all.length - 1)]); // another game may have fewer plants
  const id = $derived(one?.id);
  const reach = $derived(Math.ceil(width / path.size / path.step / 2) + 1);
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
    levels: CLOSER,
  });
  $effect(() => {
    void [id, path];
    untrack(() => zoom.reset());
  });
  /** The part of the path that can be seen meanwhile */
  const seen = $derived.by(() => {
    const middle = path.middles[at] ?? 0;
    const far = 2 * Math.ceil(0.5 * Math.max(((CASE_WIDTH / 2 + ROOM) * path.across) / CASE_WIDTH, width / path.size / CLOSER[0] / 2));
    return { from: Math.max(0, middle - far), to: Math.min(path.length, middle + far) };
  });
  // The soil and the plant are drawn again with finer dots for each level. Each picture takes the place of the one before when it is ready
  const sharp = new SvelteSet<string>();
  $effect(() => {
    if (zoom.fine === 1) sharp.clear();
  });
  /** The level whose picture of this is seen: the one the view is at, or until that is ready another finer one. 1: the usual one */
  const levelOf = (what: string) => [zoom.fine, ...[...zoom.reached].reverse()].find((times) => sharp.has(`${what} ${times}`)) ?? 1;
  const loading = $derived(['plant', ...path.lands.filter((land) => land.from < seen.to && land.to > seen.from).map((land) => `soil ${land.from}`)].some((what) => levelOf(what) < zoom.times));
  const whole = $derived(reachOf(picture));
  /** The part of a land that is seen. It begins a whole number of plant pixels later, so the ground rises and falls at the same places */
  function part(land: Land) {
    const step = path.across / 4;
    const from = land.from + Math.max(0, Math.floor((seen.from - land.from) / step)) * step;
    return { from, length: Math.min(seen.to, land.to) - from };
  }
  /** The plants of a land, and the next one on each side, so the ground goes on without a step where two lands meet */
  function standingOn(land: Land, from: number, times = 1) {
    const first = Math.max(0, land.first - 1);
    return all.slice(first, land.last + 1).map(({ look }, i) => ({ look, from: times * (path.middles[first + i] - path.across / 2 - from) }));
  }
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
    // While the page gets another size the browser moves the path by itself. That is no walking
    if (walk?.clientWidth === width && path.middles.length) at = nearest(walk.scrollLeft + width / 2);
  }
  /** The newest one if it isn't there */
  const indexOf = (plant?: number) => {
    const i = all.findIndex((x) => x.id === plant);
    return i < 0 ? all.length - 1 : i;
  };
  // It opens where it was asked to, and stays with its plant when the page gets another size or the path other plants
  let stood: number | undefined;
  $effect(() => {
    void path;
    if (!walk || !width) return;
    untrack(() => {
      go(indexOf(stood ?? to.plant), true);
      at = goal;
      stood = all[at]?.id;
    });
  });
  let asked = untrack(() => to);
  $effect(() => {
    if (to === asked) return;
    asked = to;
    untrack(() => {
      if (searching) void found();
      go(indexOf(to.plant));
    });
  });
  $effect(() => {
    const now = id;
    if (stood !== undefined) stood = now; // not before it has opened at its first plant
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
    return Math.abs(walk.scrollLeft - placeOf(at)) < 4 && Math.abs(clientX - box.left - middle) < (path.across * path.size) / 3 && y > 0 && y < (tall * GROUND) / CASE_HEIGHT;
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
  /** On a computer the other plants step back while the mouse is over the words. Those lie behind the path, so it is found out here */
  let over = $state(false);
  const FAINT = 5; // of 16 dots
  function isOverWords({ clientX: x, clientY: y }: MouseEvent) {
    const box = title?.getBoundingClientRect();
    return !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  }
  function move(event: PointerEvent) {
    zoom.move(event);
    if (zoom.away || event.pointerType !== 'mouse') return;
    if (!drag) {
      over = isOverWords(event);
      walk!.style.cursor = buttonAt(event) ? 'pointer' : '';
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

  /** The words in the sky lie behind the plants, so their buttons get their taps from here */
  const buttonAt = ({ clientX, clientY }: MouseEvent) => document.elementsFromPoint(clientX, clientY).find((x): x is HTMLElement => x instanceof HTMLElement && !!title?.contains(x))?.closest('button');
  let title: HTMLElement | undefined = $state();
  /** A tap on another plant walks there */
  function tap(event: MouseEvent) {
    if (closer || zoom.away) return;
    if (moved) return void (moved = false);
    const button = buttonAt(event);
    if (button) return button.click();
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

  // ---- the plant's menu. It closes when another plant is chosen
  let menu = $state(false);
  $effect(() => {
    void id;
    menu = false;
  });

  // ---- finding
  let searching = $state(false);
  let words = $state('');
  /** The other plants step back */
  const alone = $derived(over && desktop.current && !zoom.away && !menu && !searching);
  async function found(plant?: number) {
    searching = false;
    words = '';
    if (plant !== undefined) go(indexOf(plant));
    await tick(); // until then the path can't take the focus from the field
    walk?.focus({ preventScroll: true });
  }
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && !document.querySelector('dialog') && !menu && (searching ? found() : zoom.zoomed && zoom.back())} />

<div class="page">
  <!-- On a computer the seeds and the player are in the bar above; the search keeps its row -->
  <TopBar seeds={desktop.current ? undefined : game.seeds.length} {onseeds} {onplayer}>
    <div class="middle">
      {#if one}<div class="search" onfocusin={() => (searching = true)}><SearchField label={say('garden.search')} bind:value={words} /></div>{/if}
    </div>
  </TopBar>
  <div class="body">
    <div class="view" inert={searching || menu} bind:clientWidth={width} bind:clientHeight={height}>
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
          onpointerleave={(event) => ((over = false), drag || letGo(), zoom.leave(event))}
          onclick={tap}
          onwheel={wheel}
          onkeydown={key}
          oncontextmenu={(event) => event.preventDefault()}
        >
          <div class="path" {@attach zoom.place} style:width="{path.length * path.size}px" style:transform-origin="{((path.middles[at] ?? 0) - path.across / 2) * path.size}px {height - (picture * CASE_HEIGHT) / CASE_WIDTH}px">
            {#each path.middles as middle (middle)}<div class="stop" style:left="{middle * path.size}px"></div>{/each}
            {#each path.lands as land (land.from)}
              {#if isNear(land.from, land.to)}
                <div class={{ hidden: levelOf(`soil ${land.from}`) > 1 }}>
                  <Soil plants={standingOn(land, land.from)} length={land.to - land.from} before={land.from} rows={path.rows} across={path.across} size={path.size} />
                </div>
                {#if land.from < seen.to && land.to > seen.from}
                  {const { from, length } = $derived(part(land))}
                  {#each zoom.reached as times (times)}
                    <div class={{ hidden: levelOf(`soil ${land.from}`) !== times }}>
                      <Soil
                        plants={standingOn(land, from, times)}
                        length={times * length}
                        before={times * from}
                        rows={times * path.rows}
                        across={times * path.across}
                        size={path.size / times}
                        keep={false}
                        onready={() => sharp.add(`soil ${land.from} ${times}`)}
                      />
                    </div>
                  {/each}
                {/if}
              {/if}
            {/each}
            {#each all as { id, look }, i (id)}
              {#if Math.abs(i - at) <= reach && path.middles[i] !== undefined}
                <div class="plant" style:left="{(path.middles[i] - path.across / 2) * path.size}px" style:width="{picture}px" style:height="{path.rows * path.size}px">
                  {#if i === at || !zoom.zoomed}
                    <!-- As wide as its branches can reach: what lies outside of it would be cut off while it dissolves -->
                    <div class={['whole', { hidden: (i === at && levelOf('plant') > 1) || (view && id === awake) }]} transition:dissolve style:left="{whole.left}px" style:width="{whole.width}px">
                      <div class="all" {@attach thin(alone && i !== at ? FAINT : 16)}><div class="picture" style:left="{-whole.left}px" style:width="{picture}px"><PlantPicture {...look} bare /></div></div>
                    </div>
                  {/if}
                  {#if id === awake}<div class={['picture', { hidden: levelOf('plant') > 1 }]}><LivePlant {look} width={picture} bare resting={levelOf('plant') > 1} onready={(made) => (view = made)} /></div>{/if}
                  {#if i === at}
                    {#each zoom.reached as times (times)}
                      <div class={['picture', { hidden: levelOf('plant') !== times }]}><PlantPicture {...look} bare {times} onready={() => sharp.add(`plant ${times}`)} /></div>
                    {/each}
                  {/if}
                </div>
              {/if}
            {/each}
          </div>
        </div>
        <CloserButtons {zoom} {loading} />
      {:else if width}
        <div class="empty" style:bottom="{(path.rows * path.size) / 3}px">
          <p>{say('garden.empty')}</p>
          <Button size="large" onclick={onplants}>{say('garden.toPlants')}</Button>
        </div>
        <Soil plants={[]} length={path.length} before={0} rows={path.rows} across={path.across} size={path.size} />
      {/if}
    </div>
    {#if one}
      {const { code } = $derived(speciesOf(one.species))}
      {#if !zoom.zoomed}
        <section bind:this={title} inert={searching || menu} transition:dissolve={{ time: 'quick' }}>
          <div class="words" aria-live="polite">
            <h1>{one.name}{#if isOpen(one.species)}<span class="pencil"><Pencil onclick={() => onname(one.species)} /></span>{/if}</h1>
            <div class="home"><HomeOf species={one.species} {onplace} /><span>{code}</span></div>
          </div>
          <button type="button" class="more" aria-label={say('case.more')} aria-haspopup="dialog" onclick={() => (menu = true)}><Icon name="more" /></button>
        </section>
      {/if}
      {#if menu}
        <PlantMenu name={one.name} top onclose={() => (menu = false)}>
          <Button size="large" wide onclick={() => ondiary(one.id)}>{say('case.toDiary')}</Button>
          <Button size="large" wide onclick={() => oncatalogue(one.species)}>{say('case.toCatalogue')}</Button>
        </PlantMenu>
      {/if}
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
  .search {
    width: 100%;
  }
  .view {
    position: relative;
    z-index: 1; /* before the words */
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
  .plant {
    position: absolute;
    bottom: 0;
    pointer-events: none;
  }
  .all {
    height: 100%;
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
  /* In the middle of the sky */
  .empty {
    position: absolute;
    inset: 0 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--space-24);
    padding: var(--space-16);
  }
  .empty p {
    max-width: var(--side);
    font: var(--text-16);
    text-align: center;
    text-wrap: balance;
  }
  /* Lies in the sky, behind the plants: a tall one covers a part of the words, as on the title screen (user) */
  section {
    position: absolute;
    inset: var(--space-16) 0 auto;
    display: flex;
    align-items: flex-start;
    max-width: var(--tray); /* on a wide page a column in the middle, right above the plant */
    margin: 0 auto;
    padding: 0 var(--space-4) 0 var(--space-16);
    pointer-events: none;
  }
  section :global(button) {
    pointer-events: auto;
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    align-items: flex-start;
    gap: var(--space-8);
  }
  h1 {
    font: var(--text-32);
    text-wrap: balance;
  }
  .pencil {
    display: inline-block;
    margin-left: var(--space-12);
  }
  .home {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4) var(--space-12);
    font: var(--text-12);
  }
  .more {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--touch);
    height: var(--touch);
  }
</style>
