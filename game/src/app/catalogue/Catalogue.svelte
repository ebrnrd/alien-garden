<!-- The catalogue: all discovered plants of one star, in a grid; or those of one of its planets, in rows with more about each.
     On a computer always in rows, with the star and its planets in a column at the left.
     where: what is open. It is kept by the game's frame, so other pages can open it at a plant or planet. -->
<script lang="ts" module>
  export interface Where {
    star: number;
    /** undefined: all planets */
    planet?: number;
    /** The species whose page is open */
    plant?: string;
    /** How far the list is scrolled */
    top: number;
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
  import Tag from '../../components/Tag.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { isCalm, uncover } from '../../design/motion.ts';
  import { best, discoveredBy, grownBy, isYours, missingOf, plantsOf } from '../../game/catalogue.svelte.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { game, nameOf } from '../../game/game.svelte.ts';
  import { discovered, discoveredAll, isTravelling, starHere } from '../../game/journey.ts';
  import { distanceOf, rangeOf, speciesOf, starOf } from '../../game/planets.ts';
  import FlyingSeed from '../FlyingSeed.svelte';
  import PlanetColumn from './PlanetColumn.svelte';
  import PlanetChoice from './PlanetChoice.svelte';
  import PlantPage from './PlantPage.svelte';
  import StarTray from './StarTray.svelte';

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
  let shown = untrack(() => `${where.star}/${where.planet}`);
  $effect(() => {
    const next = `${where.star}/${where.planet}`;
    if (next === shown) return;
    shown = next;
    list.scrollTop = where.top = 0;
    uncover(cover);
  });
  function choose(star: number, planet?: number) {
    where = { star, planet, top: 0 };
    open = choosing = false;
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

<svelte:window onkeydown={(event) => event.key === 'Escape' && where.plant && !document.querySelector('dialog') && back()} />

<div class="page" tabindex="-1" bind:this={page}>
  {#if !desktop.current}<TopBar seeds={visitor ? undefined : game.seeds.length} {onseeds} {onplayer}>
    <button type="button" class="star" aria-haspopup="dialog" onclick={() => (choosing = true)}>
      <span class="words"><span class="name">{star.name}</span><span class="small">{where.star === starHere() && !isTravelling() ? 'Current system' : 'Departed'}</span></span>
      <Icon name="down" />
    </button>
  </TopBar>{/if}
  <div class="body" bind:clientWidth={width} bind:clientHeight={height}>
    <div class={['under', { beside: desktop.current }]} inert={!!where.plant}>
      {#if desktop.current}<PlanetColumn star={where.star} planet={where.planet} bind:choosing onchoose={choose} />
      {:else}<Fold bind:open>
        {#snippet summary()}
          <span class="title">{planet?.name ?? 'All planets'}</span>
          <span class="count">{found} of {all} plants discovered</span>
          <ProgressBar value={found} max={all} label="Discovered on {planet?.name ?? 'all planets'}" />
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
        <div class="list" tabindex="0" role="region" aria-label="Plants" bind:this={list} onscroll={() => (where.top = list.scrollTop)}>
          {#if planet || desktop.current}
            <Grid size={desktop.current ? 'half' : 'large'}>
              {#each plants as key (key)}
                <PlantRow name={nameOf({ key, unknown: false })} {...best(key).look} size="half" onclick={(event) => show(key, event)} onname={nameable(key) ? () => onname(key) : undefined}>
                  <p class="code">{speciesOf(key).code}</p>
                  {#if !planet}<button type="button" class="planet" onclick={() => choose(where.star, speciesOf(key).p)}><Icon name="planet" size="small" /><span>{speciesOf(key).planet.name}</span></button>{/if}
                  <p><span class="quiet">Discovered by</span><br />{discoveredBy(key)}</p>
                  <p><span class="quiet">Grown by</span><br />{grownBy(key)}</p>
                </PlantRow>
              {/each}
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
          <p class={['end', { line: plants.length }]}>{found === all ? 'All plants discovered' : `${all - found} still undiscovered`}</p>
          {#if missing.length}
            <ul>
              {#each missing as code (code)}<li>{code}</li>{/each}
            </ul>
          {/if}
        </div>
        <div class="cover" bind:this={cover}></div>
      </div>
    </div>
    {#if where.plant && width}
      <PlantPage species={where.plant} {visitor} {width} {height} {from} onback={back} onplanet={() => choose(where.star, speciesOf(where.plant!).p)} ontake={take} {ondiary} onname={nameable(where.plant) ? () => onname(where.plant!) : undefined} />
    {/if}
  </div>
  {#if flying}<FlyingSeed from={flying} onend={() => ((flying = undefined), ontaken())} />{/if}
</div>

{#if choosing && !desktop.current}<StarTray star={where.star} onchoose={(star) => choose(star)} onclose={() => (choosing = false)} />{/if}

<style>
  .page {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    outline: none;
  }
  .star {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    height: var(--top-bar);
  }
  .words {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .name {
    font: var(--text-20);
  }
  .small {
    font: var(--text-10);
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
  .planet {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    text-decoration: underline;
    text-underline-offset: var(--space-2);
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
