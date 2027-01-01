<!-- The diary of one plant: its whole life, to look at at any moment. Swiping sideways brings its other tries, at the same day, so they can be compared.
     Lies over the list. from: the small picture of the open try in the list, which the plant grows out of. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve } from '../../design/motion.ts';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { isKnown, type Entry } from '../../game/diary.svelte.ts';
  import { Playback } from './playback.svelte.ts';
  import Tries from './Tries.svelte';
  import TryPage from './TryPage.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    entry: Entry;
    /** The number of the plant whose try is open */
    plant: number;
    /** The room there is, in pixels */
    width: number;
    height: number;
    from: () => Element | undefined;
    onback: () => void;
    ontry: (plant: number) => void;
    onplace: (star: number, planet?: number) => void;
    oncatalogue: () => void;
    /** Opens the vote on its name, as long as there is one */
    onname?: () => void;
  }
  let { entry, plant, width, height, from, onback, ontry, onplace, oncatalogue, onname }: Props = $props();

  /** From the first to the newest, like their numbers. The list has the newest first */
  const tries = $derived([...entry.tries].reverse());
  const at = $derived(Math.max(0, tries.findIndex((x) => x.plant.id === plant)));
  const one = $derived(tries[at]);

  const WIDE = 720;
  const wide = $derived(width >= WIDE);
  const FOOTER = size('button-large') + size('space-12') + size('space-16') + size('line');
  const known = $derived(isKnown(entry.species));
  /** On a wide page the button stands below the words, and the plant is as high as the page */
  const foot = $derived(known && wide ? size('button-large') + 3 * size('space-16') : 0);
  const room = $derived(height - (known && !wide ? FOOTER : 0));

  // ---- its life. All tries show the same day
  const life = new Playback(() => one.length);
  $effect(() => life.stop);

  // ---- the other tries
  let gliding = $state(false);
  const swipe = new Swipe({
    step: () => width,
    has: (by) => !!tries[at + by],
    ongo: go,
    isOff: () => tries.length < 2,
  });
  /** The one that was left stays until it is out of view, also when others are between the two */
  let left: number | undefined = $state();
  let jumping = false; // to a try that wasn't there yet: it must not grow out of the list
  function go(by: number) {
    gliding = true;
    const next = tries[at + by];
    if (!by || !next) return;
    left = at;
    jumping = Math.abs(by) > 1;
    void tick().then(() => (jumping = false));
    life.stop();
    ontry(next.plant.id);
  }
  function key(event: KeyboardEvent) {
    if ((event.target as Element).closest('input')) return;
    if (event.key === 'ArrowLeft') go(-1);
    if (event.key === 'ArrowRight') go(1);
  }
  // The try that was opened grows out of the list, the ones beside it are only there
  let open = untrack(() => plant); // a plain variable: it is asked again when the page is already closing
  $effect.pre(() => {
    open = plant;
  });
  const small = (id: number) => (id === open && !jumping ? from() : undefined);
</script>

{#snippet button()}<Button size="large" wide onclick={oncatalogue}>{say('catalogue.open')}</Button>{/snippet}

<div class="page">
  <div class="back on-grey" transition:dissolve></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="scroll"
    tabindex="0"
    role="region"
    aria-label={tries.length > 1 ? say('diary.tryOf', { name: entry.name, number: at + 1, all: tries.length }) : entry.name}
    onkeydown={key}
    onpointerdown={swipe.press}
    onpointermove={swipe.move}
    onpointerup={swipe.release}
    onpointercancel={swipe.release}
    onclickcapture={swipe.click}
  >
    <div class={['track', { gliding: gliding && !swipe.dragging }]} style:transform="translateX({Math.round(swipe.drag - at * width)}px)" ontransitionend={(event) => event.target === event.currentTarget && ((gliding = false), (left = undefined))}>
      {#each tries as x, i (x.plant.id)}
        <div class="slot" style:width="{width}px">{#if Math.abs(i - at) < 2 || i === left}
          <TryPage {entry} one={x} number={i + 1} {width} {wide} height={room} day={life.day} playing={life.playing} active={i === at} {foot} footer={known ? button : undefined} zoomable from={small} onday={life.set} onplay={life.toggle} {onplace} onname={x.here ? undefined : onname} />
        {/if}</div>
      {/each}
    </div>
  </div>
  <!-- On a narrow page it stays where it is, below all tries -->
  <footer class="on-grey" hidden={!known || wide} transition:dissolve>
    <div>{@render button()}</div>
  </footer>
  <div class={['return', { wide }]} transition:dissolve>
    <Button look="outline" icon="back" onclick={onback}>{say('diary.back')}</Button>
    {#if tries.length > 1}<Tries count={tries.length} {at} {wide} ongo={(to) => go(to - at)} />{/if}
  </div>
</div>

<style>
  .page,
  .back {
    position: absolute;
    inset: 0;
  }
  .page {
    z-index: var(--layer-bars);
    display: flex;
    flex-direction: column;
    overflow: hidden;
  }
  .scroll {
    position: relative;
    isolation: isolate; /* the plant lies over the words, but under the way back */
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
    touch-action: pan-y;
  }
  .scroll:focus-visible {
    outline: 0;
  }
  .track {
    display: flex;
    width: max-content;
    user-select: none;
    -webkit-user-select: none;
  }
  /* It keeps its width while a try fades out of it */
  .slot {
    flex: none;
  }
  .gliding {
    transition: transform var(--time-move) var(--pace-glide);
  }
  footer {
    position: relative;
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  footer div {
    max-width: var(--tray);
    margin: 0 auto;
  }
  .return {
    position: absolute;
    inset: var(--space-8) var(--space-8) auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    pointer-events: none;
  }
  .return.wide {
    right: calc(50% + var(--space-8));
  }
  .return > :global(button) {
    pointer-events: auto;
  }
</style>
