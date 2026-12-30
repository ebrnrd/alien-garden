<!-- One try on a plant's page: the plant at a moment of its life, the line to move through it, its rings, and the settings of that day. -->
<script lang="ts">
  import { untrack, type Snippet } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import Pencil from '../../components/Pencil.svelte';
  import Rings from '../../components/Rings.svelte';
  import Slider from '../../components/Slider.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { size } from '../../design/measure.ts';
  import { dissolve, grow, push, time, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { describe, type Entry, type Try } from '../../game/diary.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import LivePlant from '../LivePlant.svelte';
  import DaySettings from './DaySettings.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    entry: Entry;
    /** Which try, and its number, counted from the oldest */
    one: Try;
    number: number;
    width: number;
    /** Plant and words side by side */
    wide: boolean;
    height: number;
    /** The plant is never lower than that. If there is no room for it, the page scrolls */
    least?: number;
    /** How high the page will be once its life has been played for the first time. The plant is larger until then, and shrinks into its place */
    end?: number;
    /** The moment that is shown, in days. Infinity: the end */
    day: number;
    playing: boolean;
    active: boolean;
    /** On a wide page: how much stays free below the words, for buttons */
    foot?: number;
    /** On a wide page: what stands in that room. It belongs to the try, so it moves along when swiping */
    footer?: Snippet;
    /** The plant can be looked at from closer */
    zoomable?: boolean;
    /** The small picture of a plant in the list */
    from: (plant: number) => Small | undefined;
    onday: (day: number) => void;
    onplay: () => void;
    onplanet?: () => void;
    /** Its life is being played for the first time, and so many days have passed. */
    played?: number;
    onready?: () => void;
    /** Opens the vote on its name */
    onname?: () => void;
  }
  let { entry, one, number, width, wide, height, least = 200, end, day, playing, active, foot = 0, footer, zoomable = false, from, onday, onplay, onplanet, played, onready, onname }: Props = $props();

  const id = untrack(() => one.plant.id);
  const { planet, code } = $derived(speciesOf(entry.species));
  /** On a low window the rings get smaller, down to the height of the settings */
  const rings = $derived(Math.max(5 * (size('touch') + size('space-4')), Math.min(size('rings-large'), height - foot - size('plant-head') - 2 * size('space-24'))));
  const about = $derived(describe(one));
  const at = $derived(Math.min(day, one.length));
  const index = $derived(Math.min(one.plant.days.length, Math.max(1, Math.ceil(at - 1e-6))) - 1);
  const large = $derived(wide && desktop.current);

  // ---- the picture is as large as fits above the rest. On a wide page the words stand beside it
  const column = $derived(wide ? width / 2 : width);
  // What the rest needs: the black part, and below it the settings or the rings, whichever is higher
  const below = $derived(Math.max(5 * (size('icon-large') + size('space-4')), (Math.min(column, size('tray')) - 2 * size('space-16') - size('space-12')) / 2));
  const words = $derived(Math.ceil(141 + below));
  const pictureIn = (height: number) => Math.floor(Math.min(column, (Math.max(least, wide ? height : height - words) * CASE_WIDTH) / CASE_HEIGHT));
  const heightOf = (picture: number) => (picture * CASE_HEIGHT) / CASE_WIDTH;
  const picture = $derived(pictureIn(end ?? height));
  const tall = $derived(heightOf(picture));

  // ---- while its life is played for the first time, a larger one stands in front of the plant, which waits in its final size.
  // Two of them, because dots of the dither can't be made smaller without blurring: so each has its own
  const bigger = $derived(played !== undefined && end !== undefined && end < height ? pictureIn(height) : 0);
  const isLarge = $derived(bigger > picture);
  let place: HTMLElement | undefined = $state();
  let before = 0;
  $effect(() => {
    const now = bigger;
    if (before && !now && time('move')) place?.animate([{ transform: `scale(${before / untrack(() => picture)})` }, { transform: 'none' }], push());
    before = isLarge ? now : 0;
  });
</script>

<div class={['try', { wide, large }]} style:width="{width}px" inert={!active}>
  <div class="cover" style:height="{wide ? height : isLarge ? heightOf(bigger) : tall}px">
    <div class={['picture', { waits: isLarge }]} bind:this={place} style:width="{picture}px" style:height="{tall}px" transition:grow|global={{ from: () => from(id) }}>
      <LivePlant look={one.look} width={picture} side={(column - picture) / 2} day={isLarge ? Infinity : day} resting={isLarge} zoomable={zoomable && active} high={wide ? height : tall} wait={active ? 0 : 400} onready={isLarge ? undefined : onready} />
    </div>
    {#if isLarge}
      <div class="picture first" style:width="{bigger}px" style:height="{heightOf(bigger)}px" in:dissolve|global><LivePlant look={one.look} width={bigger} side={(column - bigger) / 2} {day} wait={80} {onready} /></div>
    {/if}
  </div>
  <div class="words" style:height={wide ? `${height - foot}px` : undefined} transition:dissolve|global>
    <section class="on-black">
      <div class="line">
        <div class="name"><h1>{entry.name}</h1>{#if entry.tries.length > 1}<span class="number on-grey"><span class="unseen">{say('diary.tryWord')} </span><span aria-hidden="true">#</span>{number}</span>{/if}{#if onname}<Pencil onclick={onname} />{/if}</div>
        <span>{code}</span>
      </div>
      <div class="line">
        {#if onplanet}<button type="button" class="planet" onclick={onplanet}><Icon name="planet" size="small" /><span>{planet.name}</span></button>
        {:else}<span class="planet"><Icon name="planet" size="small" /><span>{planet.name}</span></span>{/if}
        {#if !large}<span>{about}</span>{/if}
      </div>
      <div class="time">
        <Slider label={say('diary.day', { day: index + 1 })} min={0.03} max={one.length} step={0.01} text={say('diary.day', { day: index + 1 })} note={large ? about : undefined} bind:value={() => at, (value) => onday(value >= one.length - 0.02 ? Infinity : value)} />
        <button type="button" class="play" aria-label={playing ? say('diary.pause') : say('diary.play')} onclick={onplay}><Icon name={playing ? 'pause' : 'play'} size={large ? 'large' : 'normal'} /></button>
      </div>
    </section>
    {#if large}<div class="room"></div>{/if}
    <div class="day" style:--rings-here={large ? `${rings}px` : undefined}>
      <Rings large huge={large} {played} days={one.plant.days.map((d) => d.care)} seed={one.plant.id} at={day >= one.length ? undefined : at} letter={one.here ? undefined : one.plant.result?.letter} growing={one.here ? one.length : undefined} />
      {#key index}<DaySettings day={one.plant.days[index]} {large} />{/key}
    </div>
  </div>
  {#if wide && footer}<div class="foot" transition:dissolve|global>{@render footer()}</div>{/if}
</div>

<style>
  .try {
    flex: none;
  }
  .cover {
    display: flex;
    align-items: flex-end;
    justify-content: center;
    position: relative;
  }
  .picture {
    position: relative;
    transform-origin: bottom;
    z-index: 1;
    flex: none;
    background: var(--paper);
  }
  .waits {
    visibility: hidden;
  }
  .first {
    position: absolute;
    bottom: 0;
  }
  .wide {
    position: relative;
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .wide .cover {
    overflow: hidden;
  }
  /* The words scroll by themselves, above the buttons */
  .wide .words {
    border-left: var(--line) solid var(--ink);
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .foot {
    position: absolute;
    inset: auto 0 0 50%;
    padding: var(--space-16) var(--space-24) calc(2 * var(--space-16));
  }
  /* The line between the halves goes on where there are no buttons yet */
  .wide::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 0;
    bottom: 0;
    width: var(--line);
    background: var(--ink);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-8) var(--space-16);
  }
  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-16);
    font: var(--text-12);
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
  }
  button.planet {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .planet::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
  .time {
    position: relative;
    z-index: 2; /* can be used while a tap anywhere else skips the first playback */
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: end;
    gap: var(--space-8);
    margin-top: var(--space-8);
    font: var(--text-14);
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-12);
  }
  /* Which try, as large as the name */
  .number {
    flex: none;
    padding: 0 var(--space-4);
    font: var(--text-20);
  }
  .play {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
    margin: 0 calc(-1 * var(--space-8)) calc(-1 * var(--space-8)) 0;
  }
  .day {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: center;
    gap: var(--space-16);
    max-width: var(--tray);
    padding: var(--space-8) var(--space-16) var(--space-8) var(--space-12);
  }
  /* ---- on a computer, as drawn */
  .large .words {
    display: flex;
    flex-direction: column;
  }
  .large section {
    gap: var(--space-8);
    min-height: var(--plant-head);
    padding: var(--space-20) var(--space-20) var(--space-24);
  }
  .large h1,
  .large .number {
    font: var(--text-24);
  }
  .large .planet {
    gap: var(--space-8);
    font: var(--text-16);
  }
  .large .time {
    align-items: center;
    gap: var(--space-12);
    margin-top: var(--space-20);
    font: var(--text-16);
  }
  .large .play {
    margin: 0 calc(-1 * var(--space-4)) 0 0;
  }
  .large .day {
    grid-template-columns: minmax(0, var(--rings-here)) minmax(0, 1fr);
    gap: calc(2 * var(--space-16));
    box-sizing: content-box;
    width: calc(100% - 2 * var(--space-24));
    max-width: var(--plant-body);
    margin: 0 auto;
    padding: var(--space-24);
  }
  /* A third of the free room above, two thirds below */
  .large .words::after {
    content: '';
    flex: 2;
  }
  .large .room {
    flex: 1;
  }

</style>
