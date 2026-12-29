<!-- One species: the best plant anybody has grown, large and alive, who found it, everybody's own plants of it, and its seed.
     Lies over the list. On a computer it is laid out like a plant's page in the diary (TryPage). from: the small picture it grows out of.
     All its parts stand directly in here, without an {#if} around them: otherwise they would vanish at once on the way back. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Grid from '../../components/Grid.svelte';
  import Icon from '../../components/Icon.svelte';
  import Pencil from '../../components/Pencil.svelte';
  import PlantPicture from '../../components/PlantPicture.svelte';
  import Tray from '../../components/Tray.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { size } from '../../design/measure.ts';
  import { dissolve, grow } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { best, discoveredBy, everyone, findersOf, grownBy } from '../../game/catalogue.svelte.ts';
  import { game, isOffered, MOST_SEEDS, nameOf, takeKnown } from '../../game/game.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import LivePlant from '../LivePlant.svelte';

  interface Props {
    species: string;
    visitor?: boolean;
    /** The room there is, in pixels */
    width: number;
    height: number;
    from: () => Element | undefined;
    onback: () => void;
    onplanet: () => void;
    /** A seed was taken. from: where the plant is on the screen */
    ontake: (from: DOMRect) => void;
    /** Opens one of the player's own plants in the diary */
    ondiary: (plant: number) => void;
    /** Opens the vote on its name, as long as there is one */
    onname?: () => void;
  }
  let { species, visitor = false, width, height, from, onback, onplanet, ontake, ondiary, onname }: Props = $props();

  const { planet, code } = $derived(speciesOf(species));
  const name = $derived(nameOf({ key: species, unknown: false }));
  const { who, look } = $derived(best(species));
  const all = $derived(everyone(species));
  const finders = $derived(findersOf(species));
  const full = $derived(game.seeds.length >= MOST_SEEDS);
  let people = $state(false);

  // ---- the picture is as large as fits, with the name still in view below. On a wide page the words stand beside it
  const WIDE = 720;
  const WORDS = 130;
  const FOOTER = size('button-large') + size('space-12') + size('space-16') + size('line');
  const FOOT = size('button-large') + 3 * size('space-16'); // see the styles of the footer
  const offered = $derived(!visitor && isOffered(species));
  const large = $derived(desktop.current);
  /** On a computer the button stands below the words, and the plant is as high as the page */
  const foot = $derived(offered && large ? FOOT : 0);
  const room = $derived(height - (offered && !large ? FOOTER : 0));
  let words = $state(0);
  const wide = $derived(width >= WIDE);
  const column = $derived(wide ? width / 2 : width);
  const picture = $derived(Math.round(Math.max(120, Math.min(column, ((room - (wide ? 0 : WORDS)) * CASE_WIDTH) / CASE_HEIGHT))));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
  let cover: HTMLElement | undefined = $state();

  function take() {
    if (takeKnown(species)) ontake(cover!.getBoundingClientRect());
  }
</script>

<div class="page">
  <div class="back on-grey" transition:dissolve></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class={['scroll', { wide, large }]} tabindex="0" role="region" aria-label={name}>
    <div class="cover" style:height="{wide ? room : tall}px">
      <div class="picture" bind:this={cover} style:width="{picture}px" style:height="{tall}px" transition:grow={{ from }}>
        <LivePlant {look} width={picture} side={(column - picture) / 2} zoomable high={wide ? room : tall} />
      </div>
    </div>
    <div class="words" style:height={large ? `${height - foot}px` : undefined} transition:dissolve><div bind:clientHeight={words}>
      <section class="on-black">
        <div class="line">
          <div class="name"><h1>{name}</h1>{#if onname}<Pencil onclick={onname} />{/if}</div>
          <span>{code}</span>
        </div>
        <button type="button" class="planet" onclick={onplanet}><Icon name="planet" size="small" /><span>{planet.name}</span></button>
        <div class="credits">
          <div>
            <p class="quiet">Discovered by</p>
            {#if finders.length > 1}<button type="button" class="people" aria-haspopup="dialog" onclick={() => (people = true)}>{discoveredBy(species)}</button>
            {:else}<p>{discoveredBy(species)}</p>{/if}
          </div>
          <div>
            <p class="quiet">This one grown by</p>
            <p>{who}</p>
          </div>
        </div>
      </section>
      <div class="versions">
        <h2>Grown by {grownBy(species).replace('You', 'you').replace('Only', 'only')}</h2>
        <Grid size={large ? 'normal' : 'small'}>
          {#each all as { who, look } (`${who}/${look.sibling}`)}
            <figure>
              <PlantPicture {...look} />
              <figcaption class="on-black">{#if who === 'You'}<button type="button" aria-label="Your plant, open in the diary" onclick={() => ondiary(+look.sibling)}>{who}</button>{:else}{who}{/if}</figcaption>
            </figure>
          {/each}
        </Grid>
      </div>
    </div></div>
  </div>
  <footer class={['on-grey', { large, over: words > height - foot }]} hidden={!offered} transition:dissolve>
    <div><Button size="large" wide disabled={full} onclick={take}>{full ? `You hold ${MOST_SEEDS} seeds` : 'Get a seed'}</Button></div>
  </footer>
  <div class="return" transition:dissolve><Button look="outline" icon="back" onclick={onback}>Plants</Button></div>
</div>

{#if people}
  <Tray title="Discovered by {finders.length} people" onclose={() => (people = false)}>
    <ul>
      {#each finders as finder (finder)}<li>{finder}</li>{/each}
    </ul>
  </Tray>
{/if}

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
  }
  .scroll:focus-visible {
    outline: 0;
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
    position: sticky;
    top: 0;
    overflow: hidden;
  }
  .wide .words {
    min-height: 100%;
    border-left: var(--line) solid var(--ink);
  }
  /* The words scroll by themselves, above the button */
  .large .words {
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .large section {
    gap: var(--space-8);
    min-height: var(--plant-head);
    padding: var(--space-20) var(--space-20) var(--space-24);
  }
  .large h1 {
    font: var(--text-24);
  }
  .large .planet {
    gap: var(--space-8);
    font: var(--text-16);
  }
  .large .credits {
    margin-top: var(--space-20);
    font: var(--text-14);
  }
  .large h2 {
    padding: var(--space-16) var(--space-20);
    font: var(--text-16);
  }
  .words {
    position: relative;
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-8) var(--space-16) var(--space-16);
  }
  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-16);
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
    width: fit-content;
    font: var(--text-14);
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .planet::before,
  .people::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
  .credits {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-16);
    margin-top: var(--space-8);
    font: var(--text-12);
  }
  .quiet {
    color: var(--quiet);
  }
  .people {
    position: relative;
    text-decoration: underline dotted;
    text-underline-offset: var(--space-4);
  }
  .versions {
    padding-bottom: var(--space-24);
  }
  h2 {
    padding: var(--space-12) var(--space-16);
    border-bottom: var(--line) solid var(--ink);
    font: var(--text-14);
  }
  /* the whole picture can be pressed */
  figcaption button {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  figcaption button::before {
    content: '';
    position: absolute;
    inset: 0;
  }
  figure {
    position: relative;
    margin: 0;
    min-width: 0;
  }
  figcaption {
    padding: 0 var(--space-8) var(--space-8);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font: var(--text-12);
  }
  footer {
    position: relative;
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  /* At the same place as in the diary. With a line only if something can be scrolled behind it */
  footer.large {
    position: absolute;
    inset: auto 0 0 50%;
    padding: var(--space-16) var(--space-24) calc(2 * var(--space-16));
    border: solid var(--ink);
    border-width: 0 0 0 var(--line);
  }
  footer.over {
    border-top-width: var(--line);
  }
  footer div {
    max-width: var(--tray);
    margin: 0 auto;
  }
  footer.large div {
    max-width: none;
  }
  .return {
    position: absolute;
    left: var(--space-8);
    top: var(--space-8);
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    padding: var(--space-8) 0;
    border-top: var(--line-thin) solid var(--faint);
    font: var(--text-14);
  }
</style>
