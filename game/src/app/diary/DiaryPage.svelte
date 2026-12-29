<!-- The diary of one plant: its whole life, to look at at any moment. Swiping sideways brings its other tries, at the same day, so they can be compared.
     Lies over the list. from: the small picture of the open try in the list, which the plant grows out of. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { size } from '../../design/measure.ts';
  import { dissolve } from '../../design/motion.ts';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { isKnown, type Entry } from '../../game/diary.svelte.ts';
  import { Playback } from './playback.svelte.ts';
  import TryPage from './TryPage.svelte';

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
    onplanet: () => void;
    oncatalogue: () => void;
    /** Opens the vote on its name, as long as there is one */
    onname?: () => void;
  }
  let { entry, plant, width, height, from, onback, ontry, onplanet, oncatalogue, onname }: Props = $props();

  const at = $derived(Math.max(0, entry.tries.findIndex((x) => x.plant.id === plant)));
  const one = $derived(entry.tries[at]);

  const WIDE = 720;
  const wide = $derived(width >= WIDE);
  const FOOTER = size('button-large') + size('space-12') + size('space-16') + size('line');
  const known = $derived(isKnown(entry.species));
  /** On a computer the button stands below the words, and the plant is as high as the page */
  const large = $derived(wide && desktop.current);
  const foot = $derived(known && large ? size('button-large') + 3 * size('space-16') : 0);
  const room = $derived(height - (known && !large ? FOOTER : 0));

  // ---- its life. All tries show the same day
  const life = new Playback(() => one.length);
  $effect(() => life.stop);

  // ---- the other tries
  let gliding = $state(false);
  const swipe = new Swipe({
    step: () => width,
    has: (by) => !!entry.tries[at + by],
    ongo: go,
    isOff: () => entry.tries.length < 2,
  });
  function go(by: -1 | 0 | 1) {
    gliding = true;
    const next = entry.tries[at + by];
    if (!by || !next) return;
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
  const small = (id: number) => (id === open ? from() : undefined);
</script>

<div class="page">
  <div class="back on-grey" transition:dissolve></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div
    class="scroll"
    tabindex="0"
    role="region"
    aria-label={entry.tries.length > 1 ? `${entry.name}, try ${entry.tries.length - at} of ${entry.tries.length}` : entry.name}
    onkeydown={key}
    onpointerdown={swipe.press}
    onpointermove={swipe.move}
    onpointerup={swipe.release}
    onpointercancel={swipe.release}
    onclickcapture={swipe.click}
  >
    <div class={['track', { gliding: gliding && !swipe.dragging }]} style:transform="translateX({Math.round(swipe.drag - at * width)}px)" ontransitionend={(event) => event.target === event.currentTarget && (gliding = false)}>
      {#each entry.tries as x, i (x.plant.id)}
        {#if Math.abs(i - at) < 2}
          <TryPage {entry} one={x} number={entry.tries.length - i} {width} {wide} height={room} day={life.day} playing={life.playing} active={i === at} {foot} zoomable from={small} onday={life.set} onplay={life.toggle} {onplanet} onname={x.here ? undefined : onname} />
        {:else}<div style:flex="none" style:width="{width}px"></div>{/if}
      {/each}
    </div>
  </div>
  <footer class={['on-grey', { large }]} hidden={!known} transition:dissolve>
    <div><Button size="large" wide onclick={oncatalogue}>Open in the catalogue</Button></div>
  </footer>
  <div class={['return', { wide }]} transition:dissolve>
    <Button look="outline" icon="back" onclick={onback}>Diary</Button>
    {#if entry.tries.length > 1}<div class="tries" aria-hidden="true">{#each entry.tries as x, i (x.plant.id)}<span class={{ now: i === at }}></span>{/each}</div>{/if}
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
  footer.large {
    position: absolute;
    inset: auto 0 0 50%;
    padding: var(--space-16) var(--space-24) calc(2 * var(--space-16));
    border: solid var(--ink);
    border-width: 0 0 0 var(--line);
  }
  footer.large div {
    max-width: none;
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
  .tries {
    display: flex;
    gap: var(--space-4);
    padding: var(--space-4);
    background: var(--paper);
  }
  .tries span {
    width: var(--space-8);
    height: var(--space-8);
    border: var(--line-thin) solid var(--ink);
  }
  .tries .now {
    background: var(--ink);
  }
</style>
