<!-- One species: the best plant anybody has grown, large and alive, who found it, everybody's own plants of it, and its seed.
     A tap on one of the others shows that one large instead, until the page is closed.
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
  import { dissolve, grow, isCalm } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { best, discoveredBy, everyone, findersOf, grownBy, written } from '../../game/catalogue.svelte.ts';
  import { game, isOffered, MOST_SEEDS, nameOf, takeKnown } from '../../game/game.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import HomeOf from '../HomeOf.svelte';
  import LivePlant from '../LivePlant.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    species: string;
    visitor?: boolean;
    /** The room there is, in pixels */
    width: number;
    height: number;
    from: () => Element | undefined;
    onback: () => void;
    /** Shows its star in the catalogue, or its planet */
    onplace: (star: number, planet?: number) => void;
    /** A seed was taken. from: where the plant is on the screen */
    ontake: (from: DOMRect) => void;
    /** Opens one of the player's own plants in the diary */
    ondiary: (plant: number) => void;
    /** Opens the vote on its name, as long as there is one */
    onname?: () => void;
  }
  let { species, visitor = false, width, height, from, onback, onplace, ontake, ondiary, onname }: Props = $props();

  const { code } = $derived(speciesOf(species));
  const name = $derived(nameOf({ key: species, unknown: false }));
  const all = $derived(everyone(species));
  /** Whose plant is seen large. Without a choice: the best one */
  let chosen: { species: string; id: string } | undefined = $state();
  const idOf = ({ who, look }: ReturnType<typeof best>) => `${who}/${look.sibling}`;
  const { who, look } = $derived((chosen?.species === species && all.find((x) => idOf(x) === chosen!.id)) || best(species));
  /** It has an icon wherever it is shown, so it is quick to find among the others */
  const top = $derived(idOf(best(species)));
  let scroll: HTMLElement;
  function choose(id: string) {
    chosen = { species, id };
    // On a phone the plant is further up
    scroll.scrollTo({ top: 0, behavior: isCalm() ? 'instant' : 'smooth' });
  }
  const finders = $derived(findersOf(species));
  const full = $derived(game.seeds.length >= MOST_SEEDS);
  let people = $state(false);

  // ---- the picture is as large as fits, with the name still in view below, and the first of everybody's plants cut off, so it is clear that the page goes on.
  // On a wide page the words stand beside it
  const WIDE = 720;
  const WORDS = 236;
  const LEAST = 0.5; // of the page, on a low screen
  const FOOTER = size('button-large') + size('space-12') + size('space-16') + size('line');
  const FOOT = size('button-large') + 3 * size('space-16'); // see the styles of the footer
  const offered = $derived(!visitor && isOffered(species));
  const large = $derived(desktop.current);
  const wide = $derived(width >= WIDE);
  /** On a wide page the button stands below the words, and the plant is as high as the page */
  const foot = $derived(offered && wide ? FOOT : 0);
  const room = $derived(height - (offered && !wide ? FOOTER : 0));
  let words = $state(0);
  const column = $derived(wide ? width / 2 : width);
  const picture = $derived(Math.round(Math.max(120, Math.min(column, ((wide ? room : Math.max(room - WORDS, LEAST * room)) * CASE_WIDTH) / CASE_HEIGHT))));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
  let cover: HTMLElement | undefined = $state();

  function take() {
    if (takeKnown(species)) ontake(cover!.getBoundingClientRect());
  }
</script>

{#snippet credit()}
  <!-- The player's own plant leads to its page in the diary -->
  <p class="credit on-black"><span>{say('people.grownBy')}</span>{#if who === 'You'}<button type="button" onclick={() => ondiary(+look.sibling)}>{say('people.youInside')}</button>{:else}{who}{/if}{#if idOf({ who, look }) === top}<Icon name="best" size="small" label={say('people.best')} />{/if}</p>
{/snippet}

<div class="page">
  <div class="back on-grey" transition:dissolve></div>
  <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
  <div class={['scroll', { wide, large }]} tabindex="0" role="region" aria-label={name} bind:this={scroll}>
    <div class="cover" style:height="{wide ? room : tall}px">
      <div class="picture" bind:this={cover} style:width="{picture}px" style:height="{tall}px" transition:grow={{ from }} onintrostart={() => (chosen = undefined)}>
        <LivePlant {look} width={picture} side={(column - picture) / 2} zoomable high={wide ? room : tall} corner={who ? credit : undefined} />
      </div>
    </div>
    <div class="words" style:height={wide ? `${height - foot}px` : undefined} transition:dissolve><div bind:clientHeight={words}>
      <section class="on-black">
        <div class="line">
          <div class="name"><h1>{name}</h1>{#if onname}<Pencil onclick={onname} />{/if}</div>
          <span>{code}</span>
        </div>
        <HomeOf {species} {large} {onplace} />
        <div class="credits">
            <p class="quiet">{say('people.discoveredBy')}</p>
            {#if finders.length > 1}<button type="button" class="people" aria-haspopup="dialog" onclick={() => (people = true)}>{discoveredBy(species)}</button>
            {:else}<p>{discoveredBy(species)}</p>{/if}
        </div>
      </section>
      <div class="versions">
        <h2>{say('people.grownBy')} {grownBy(species, true)}</h2>
        <div class="cards"><Grid size={large ? 'normal' : 'small'} outlined>
          {#each all as x (idOf(x))}
            {const seen = $derived(x.look === look)}
            <figure>
              <PlantPicture {...x.look} />
              <figcaption class={seen ? 'on-black' : 'on-grey'}><button type="button" aria-pressed={seen} aria-label="{say('people.grownBy')} {written(x.who, true)}" onclick={() => choose(idOf(x))}>{written(x.who)}</button>{#if idOf(x) === top}<Icon name="best" size="small" label={say('people.best')} />{/if}</figcaption>
            </figure>
          {/each}
        </Grid></div>
      </div>
    </div></div>
  </div>
  <footer class={['on-grey', { wide, over: words > height - foot }]} hidden={!offered} transition:dissolve>
    <div><Button size="large" wide disabled={full} onclick={take}>{full ? say('seeds.full', { count: MOST_SEEDS }) : say('seeds.get')}</Button></div>
  </footer>
  <div class="return" transition:dissolve><Button look="outline" icon="back" onclick={onback}>{say('catalogue.plants')}</Button></div>
</div>

{#if people}
  <Tray title={say('people.discoverers', { count: finders.length })} onclose={() => (people = false)}>
    <ul>
      {#each finders as finder (finder)}<li>{written(finder)}</li>{/each}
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
  .scroll.wide {
    display: grid;
    grid-template-columns: 1fr 1fr;
    align-items: start;
  }
  .wide .cover {
    position: sticky;
    top: 0;
    overflow: hidden;
  }
  /* The words scroll by themselves, above the button */
  .wide .words {
    border-left: var(--line) solid var(--ink);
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
  .people::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
  .credit {
    display: flex;
    align-items: center;
    gap: 0.6ch;
    padding: var(--space-4) var(--space-8);
    font: var(--text-12);
  }
  .credit button {
    position: relative;
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .credit button::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) calc(-1 * var(--space-8));
  }
  .credits {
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
  /* Beside the plant there is a line already */
  .wide .cards {
    margin-left: calc(-1 * var(--line));
  }
  h2 {
    padding: var(--space-12) var(--space-16);
    border-bottom: var(--line) solid var(--ink);
    font: var(--text-14);
  }
  /* the whole picture can be pressed */
  figcaption button {
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  figcaption button:focus-visible {
    outline: 0;
  }
  figcaption button:focus-visible::before {
    outline: var(--line) solid var(--ink);
    outline-offset: calc(-2 * var(--line));
    box-shadow: inset 0 0 0 calc(3 * var(--line)) var(--paper);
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
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-8);
    white-space: nowrap;
    font: var(--text-12);
    user-select: none;
    -webkit-user-select: none;
  }
  footer {
    position: relative;
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  /* At the same place as in the diary. With a line only if something can be scrolled behind it */
  footer.wide {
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
  footer.wide div {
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
