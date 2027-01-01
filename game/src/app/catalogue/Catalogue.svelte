<!-- The catalogue: all discovered plants of one star, in a grid; or those of one of its planets, in rows with more about each.
     On a computer always in rows, with the star and its planets in a column at the left.
     The search goes through all stars. On a phone it is in the bar at the top, with the star in a row below it; on a computer both are in the column.
     where: what is open. It is kept by the game's frame, so other pages can open it at a plant or planet. -->
<script lang="ts" module>
  import { say } from '../../texts.ts';
  export interface Where {
    star: number;
    /** undefined: all planets */
    planet?: number;
    /** The species whose page is open */
    plant?: string;
    /** How far the list is scrolled */
    top: number;
    /** What is being searched for */
    words?: string;
  }
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import Fold from '../../components/Fold.svelte';
  import Grid from '../../components/Grid.svelte';
  import Icon from '../../components/Icon.svelte';
  import PlantCell from '../../components/PlantCell.svelte';
  import PlantRow from '../../components/PlantRow.svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import SearchField from '../../components/SearchField.svelte';
  import Tag from '../../components/Tag.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { dissolve, isCalm, uncover } from '../../design/motion.ts';
  import { best, discoveredBy, grownBy, isYours, missingOf, plantsOf, search } from '../../game/catalogue.svelte.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { game, nameOf } from '../../game/game.svelte.ts';
  import { discovered, discoveredAll, starHere } from '../../game/journey.ts';
  import { distanceOf, rangeOf, speciesOf, starOf } from '../../game/planets.ts';
  import FlyingSeed from '../FlyingSeed.svelte';
  import HomeOf from '../HomeOf.svelte';
  import Finder from './Finder.svelte';
  import PlanetColumn from './PlanetColumn.svelte';
  import PlanetChoice from './PlanetChoice.svelte';
  import StarChoice from './StarChoice.svelte';
  import StarList from './StarList.svelte';
  import PlantPage from './PlantPage.svelte';

  interface Props {
    where: Where;
    /** Without an account: nothing to take, nothing to vote on */
    visitor?: boolean;
    onseeds: () => void;
    onplayer: () => void;
    /** A seed was taken, and has arrived in the player's hand */
    ontaken: () => void;
    /** Opens one of the player's own plants in the diary */
    ondiary: (plant: number) => void;
    /** Opens the vote on a name */
    onname: (species: string) => void;
  }
  let { where = $bindable(), visitor = false, onseeds, onplayer, ontaken, ondiary, onname }: Props = $props();

  const star = $derived(starOf(where.star));
  const planet = $derived(where.planet === undefined ? undefined : star.planets[where.planet]);
  const { found, all } = $derived(where.planet === undefined ? discoveredAll(where.star) : discovered(where.star, where.planet));
  // As words, so the list only changes when a plant is discovered, not with every beat of the clock
  const keys = $derived(plantsOf(where.star, where.planet).join());
  const plants = $derived(keys ? keys.split(',') : []);
  const searching = $derived(!!where.words?.trim());
  const hits = $derived(searching ? search(where.words!).join() : '');
  const results = $derived(hits ? hits.split(',') : []);
  const missing = $derived(where.planet === undefined ? [] : missingOf(where.star, where.planet).map((key) => speciesOf(key).code));

  let width = $state(0);
  let height = $state(0);
  let open = $state(false);
  let choosing = $state(false);
  let list: HTMLElement;
  let cover: HTMLElement;
  let page: HTMLElement;

  // Whoever was at the current star moves on with the ship
  let here = untrack(starHere);
  $effect(() => {
    const next = starHere();
    if (next === here) return;
    if (untrack(() => where.star) === here) choose(next);
    here = next;
  });
  // It goes to the top when the game asks for it
  $effect(() => {
    if (list.scrollTop !== where.top) list.scrollTop = where.top;
  });
  // Another list: from its top, and it appears dot by dot
  const which = () => (searching && desktop.current ? 'search' : `${where.star}/${where.planet}`);
  let shown = untrack(which);
  $effect(() => {
    const next = which();
    if (next === shown) return;
    shown = next;
    list.scrollTop = where.top = 0;
    uncover(cover);
  });
  function choose(star: number, planet?: number) {
    where = { star, planet, top: 0 };
    open = choosing = false;
  }
  function look(words: string) {
    where.words = words;
    where.plant = undefined;
    // On a phone the list keeps its place below what was found
    if (desktop.current) where.top = 0;
  }
  function stop() {
    where.words = undefined;
    page.focus({ preventScroll: true });
  }

  // ---- a plant's page grows out of its picture in the list, and back into it
  let small: Element | undefined;
  function show(key: string, event: MouseEvent) {
    small = (event.currentTarget as Element).closest('article')?.querySelector('canvas') ?? undefined;
    open = false;
    where.plant = key;
  }
  const nameable = (key: string) => !visitor && isOpen(key);
  const from = () => (small?.isConnected ? small : undefined);
  function back() {
    where.plant = undefined;
    page.focus({ preventScroll: true });
  }

  let flying: { x: number; y: number } | undefined = $state();
  function take({ x, y, width, height }: DOMRect) {
    if (isCalm()) return ontaken();
    const place = page.getBoundingClientRect();
    flying = { x: x + width / 2 - place.x, y: Math.max(0, y + height / 2 - place.y) };
  }
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && !document.querySelector('dialog') && (where.plant ? back() : where.words ? stop() : (choosing = false))} />

{#snippet row(key: string, everywhere: boolean)}
  {const { n, p, code, planet: home } = $derived(speciesOf(key))}
  <PlantRow name={nameOf({ key, unknown: false })} {...best(key).look} size="half" onclick={(event) => show(key, event)} onname={nameable(key) ? () => onname(key) : undefined}>
    <p class="code">{code}</p>
    {#if everywhere}<HomeOf species={key} onplace={choose} />
    {:else if !planet}<button type="button" class="home" onclick={() => choose(n, p)}><Icon name="planet" size="small" /><span>{home.name}</span></button>{/if}
    <p><span class="quiet">{say('people.discoveredBy')}</span><br />{discoveredBy(key)}</p>
    <p><span class="quiet">{say('people.grownBy')}</span><br />{grownBy(key)}</p>
  </PlantRow>
{/snippet}
{#snippet matches()}
  <Grid size={desktop.current ? 'half' : 'large'}>{#each results as key (key)}{@render row(key, true)}{/each}</Grid>
  {#if !results.length}<p class="nothing">{say('catalogue.nothing')}</p>{/if}
{/snippet}

<div class="page" tabindex="-1" bind:this={page}>
  {#if !desktop.current}<TopBar seeds={visitor ? undefined : game.seeds.length} {onseeds} {onplayer}>
    <!-- Whoever searches again wants to see what was found -->
    <div class="search" onfocusin={() => searching && (where.plant = undefined)}><SearchField label={say('catalogue.search')} bind:value={() => where.words ?? '', look} /></div>
  </TopBar>{/if}
  <div class="body" bind:clientWidth={width} bind:clientHeight={height}>
    <div class={['under', { beside: desktop.current }]} inert={!!where.plant || (searching && !desktop.current)}>
      {#if desktop.current}<PlanetColumn star={where.star} planet={where.planet} bind:choosing words={where.words ?? ''} onsearch={look} onchoose={choose} />
      {:else}<StarChoice star={where.star} bind:choosing />
      {/if}
      <div class="rest">
        {#if !desktop.current}<Fold bind:open>
          {#snippet summary()}
            <span class="about">
              <Icon name="planet" size="lines" />
              <span class="words">
                <span class="title">{planet?.name ?? say('catalogue.allPlanets')}</span>
                <span class="count">{say('catalogue.found', { found, all })}</span>
                <ProgressBar value={found} max={all} label={planet ? say('other.discoveredOn', { name: planet.name }) : say('other.discoveredAll')} />
              </span>
            </span>
            {#if planet}
              <span class="tags">
                <Tag filled>{rangeOf(planet)}</Tag>
                <Tag filled>{distanceOf(planet)}</Tag>
                {#each planet.labels as label}<Tag>{label}</Tag>{/each}
              </span>
            {/if}
          {/snippet}
          <PlanetChoice star={where.star} planet={where.planet} onchoose={(planet) => choose(where.star, planet)} />
        </Fold>{/if}
        <div class="view">
          <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
          <div class="list" tabindex="0" role="region" aria-label={say('catalogue.plants')} bind:this={list} onscroll={() => (where.top = list.scrollTop)}>
            {#if searching && desktop.current}{@render matches()}
            {:else if planet || desktop.current}
              <Grid size={desktop.current ? 'half' : 'large'}>
                {#each plants as key (key)}{@render row(key, false)}{/each}
              </Grid>
            {:else}
              <Grid>
                {#each plants as key (key)}
                  {const { p, planet } = $derived(speciesOf(key))}
                  <PlantCell
                    name={nameOf({ key, unknown: false })}
                    {...best(key).look}
                    planetName={planet.name}
                    mine={isYours(key)}
                    onclick={(event) => show(key, event)}
                    onplanet={() => choose(where.star, p)}
                    onname={nameable(key) ? () => onname(key) : undefined}
                  />
                {/each}
              </Grid>
            {/if}
            {#if !searching || !desktop.current}<p class={['end', { line: plants.length }]}>{found === all ? say('catalogue.end') : say('catalogue.left', { count: all - found })}</p>{/if}
            {#if missing.length && !(searching && desktop.current)}
              <ul>
                {#each missing as code (code)}<li>{code}</li>{/each}
              </ul>
            {/if}
          </div>
          <div class="cover" bind:this={cover}></div>
        </div>
        {#if choosing && !desktop.current}<div class="stars on-grey" transition:dissolve={{ time: 'quick' }}><StarList star={where.star} onchoose={(star) => choose(star)} /></div>{/if}
      </div>
    </div>
    {#if searching && !desktop.current}
      <Finder inert={!!where.plant} onback={stop} children={matches} />
    {/if}
    {#if where.plant && width}
      <PlantPage species={where.plant} {visitor} {width} {height} {from} onback={back} onplace={choose} ontake={take} {ondiary} onname={nameable(where.plant) ? () => onname(where.plant!) : undefined} />
    {/if}
  </div>
  {#if flying}<FlyingSeed from={flying} onend={() => ((flying = undefined), ontaken())} />{/if}
</div>

<style>
  .page {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    outline: none;
  }
  .search {
    width: 100%;
    max-width: var(--tray);
  }
  /* All below the star's row, where the list of stars opens */
  .rest {
    position: relative;
    flex: 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .stars {
    position: absolute;
    inset: 0;
    z-index: 1;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .stars :global(button) {
    padding-inline: var(--space-16);
    border-bottom: var(--line) solid var(--ink);
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .under {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .beside {
    flex-direction: row;
  }
  .home {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    text-decoration: underline;
    text-underline-offset: var(--space-2);
  }
  .about {
    display: flex;
    align-items: center;
    gap: var(--space-8);
  }
  .words {
    flex: 1;
    min-width: 0;
  }
  .title,
  .count {
    display: block;
  }
  .count {
    padding: var(--space-4) 0 calc(var(--space-2) + var(--space-4));
    font: var(--text-12);
  }
  .tags {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-4);
    padding-top: var(--space-12);
  }
  .view {
    position: relative;
    flex: 1;
    min-width: 0;
    min-height: 0;
  }
  .list {
    height: 100%;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .list:focus-visible {
    outline-offset: calc(-1 * var(--line));
  }
  .cover {
    position: absolute;
    inset: 0;
    background: var(--paper);
    visibility: hidden;
    pointer-events: none;
  }
  .code {
    margin-top: calc(-1 * var(--space-8));
  }
  .quiet {
    color: var(--quiet);
  }
  .nothing {
    padding: var(--space-24) var(--space-16);
    color: var(--quiet);
    font: var(--text-14);
  }
  .end {
    padding: var(--space-24) var(--space-16);
    font: var(--text-12);
    text-align: center;
  }
  .line {
    border-top: var(--line) solid var(--ink);
  }
  ul {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(calc(var(--column) / 3), 1fr));
    gap: var(--space-8);
    margin: 0;
    padding: 0 var(--space-16) var(--space-24);
    list-style: none;
  }
  li {
    padding: var(--space-8) 0;
    border: var(--line-thin) solid var(--faint);
    color: var(--quiet);
    font: var(--text-12);
    text-align: center;
  }
</style>
