<!-- One try on a plant's page: the plant at a moment of its life, the line to move through it, its rings, and the settings of that day. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Icon from '../../components/Icon.svelte';
  import Pencil from '../../components/Pencil.svelte';
  import Rings from '../../components/Rings.svelte';
  import Slider from '../../components/Slider.svelte';
  import { dissolve, grow, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { describe, type Entry, type Try } from '../../game/diary.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import LivePlant from '../LivePlant.svelte';
  import DaySettings from './DaySettings.svelte';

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
    /** The moment that is shown, in days. Infinity: the end */
    day: number;
    playing: boolean;
    active: boolean;
    /** The small picture of a plant in the list */
    from: (plant: number) => Small | undefined;
    onday: (day: number) => void;
    onplay: () => void;
    onplanet?: () => void;
    /** Its life is being played for the first time, and so many days have passed. Until it is over there is nothing to press */
    played?: number;
    /** See LivePlant */
    first?: HTMLCanvasElement;
    onready?: () => void;
    /** Opens the vote on its name */
    onname?: () => void;
  }
  let { entry, one, number, width, wide, height, least = 200, day, playing, active, from, onday, onplay, onplanet, played, first, onready, onname }: Props = $props();

  const id = untrack(() => one.plant.id);
  const { planet, code } = $derived(speciesOf(entry.species));
  const at = $derived(Math.min(day, one.length));
  const index = $derived(Math.min(one.plant.days.length, Math.max(1, Math.ceil(at - 1e-6))) - 1);
  const several = $derived(entry.tries.length > 1);

  // ---- the picture is as large as fits above the rest. On a wide page the words stand beside it
  const WORDS = 332; // what the rest needs
  const column = $derived(wide ? width / 2 : width);
  const picture = $derived(Math.round(Math.min(column, (Math.max(least, wide ? height : height - WORDS) * CASE_WIDTH) / CASE_HEIGHT)));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
</script>

<div class={['try', { wide }]} style:width="{width}px" inert={!active}>
  <div class="cover" style:height="{wide ? height : tall}px">
    <div class="picture" style:width="{picture}px" style:height="{tall}px" transition:grow|global={{ from: () => from(id) }}>
      <LivePlant look={one.look} width={picture} side={(column - picture) / 2} {day} swiped={several} wait={active ? 0 : 400} {first} {onready} />
    </div>
  </div>
  <div class="words" transition:dissolve|global>
    <section class="on-black">
      <div class="line">
        <div class="name"><h1>{entry.name}</h1>{#if onname}<Pencil onclick={onname} />{/if}</div>
        <span>{code}</span>
      </div>
      <div class="line">
        {#if onplanet}<button type="button" class="planet" onclick={onplanet}><Icon name="planet" size="small" /><span>{planet.name}</span></button>
        {:else}<span class="planet"><Icon name="planet" size="small" /><span>{planet.name}</span></span>{/if}
        <span>{several ? `Try ${number}, ${describe(one).toLowerCase()}` : describe(one)}</span>
      </div>
      <div class={['time', { first: played !== undefined }]}>
        <Slider label="Day {index + 1}" min={0.03} max={one.length} step={0.01} text="Day {index + 1}" bind:value={() => at, (value) => onday(value >= one.length - 0.02 ? Infinity : value)} />
        <button type="button" class="play" aria-label={playing ? 'Pause' : 'Play'} onclick={onplay}><Icon name={playing ? 'pause' : 'play'} /></button>
      </div>
    </section>
    <div class="day">
      <Rings large {played} days={one.plant.days.map((d) => d.care)} seed={one.plant.id} at={day >= one.length ? undefined : at} letter={one.here ? undefined : one.plant.result?.letter} growing={one.here ? one.length : undefined} />
      {#key index}<DaySettings day={one.plant.days[index]} />{/key}
    </div>
  </div>
</div>

<style>
  .try {
    flex: none;
  }
  .cover {
    display: flex;
    align-items: flex-end;
    justify-content: center;
  }
  .picture {
    position: relative;
    z-index: 1;
    flex: none;
    background: var(--paper);
  }
  .wide {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .wide .cover {
    overflow: hidden;
  }
  .wide .words {
    min-height: 100%;
    border-left: var(--line) solid var(--ink);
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
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: end;
    gap: var(--space-8);
    margin-top: var(--space-8);
    font: var(--text-14);
  }
  .first {
    visibility: hidden;
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-12);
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
</style>
