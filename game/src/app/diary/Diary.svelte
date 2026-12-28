<!-- The diary: every plant the player has ever grown. Those in the cases first, then star by star. A plant with several tries opens and shows them below it.
     where: what is open. It is kept by the game's frame, so other pages can open it at a plant. -->
<script lang="ts" module>
  export interface Where {
    /** The number of the plant whose page is open */
    plant?: number;
    /** How far the list is scrolled */
    top: number;
    /** What is being searched for */
    words: string;
    /** Entries that show their tries */
    unfolded: string[];
  }
  export const START: Where = { top: 0, words: '', unfolded: [] };
</script>

<script lang="ts">
  import { tick } from 'svelte';
  import Grid from '../../components/Grid.svelte';
  import Icon from '../../components/Icon.svelte';
  import PlantRow from '../../components/PlantRow.svelte';
  import Rings from '../../components/Rings.svelte';
  import SearchField from '../../components/SearchField.svelte';
  import SectionLabel from '../../components/SectionLabel.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { bestOf, chapters, describe, search, type Entry, type Try } from '../../game/diary.svelte.ts';
  import { dayOf, game } from '../../game/game.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import DiaryPage from './DiaryPage.svelte';

  interface Props {
    where: Where;
    onseeds: () => void;
    onplayer: () => void;
    /** Shows its planet in the catalogue, or with whole also the species' own page */
    oncatalogue: (species: string, whole: boolean) => void;
    /** Opens the vote on a name */
    onname: (species: string) => void;
  }
  let { where = $bindable(), onseeds, onplayer, oncatalogue, onname }: Props = $props();

  const all = $derived(chapters());
  const found = $derived(search(all, where.words));
  const entry = $derived(all.flatMap((c) => c.entries).find((x) => x.tries.some((t) => t.plant.id === where.plant)));

  let width = $state(0);
  let height = $state(0);
  let list: HTMLElement;
  let page: HTMLElement;

  // It opens where it was left, and goes to the top when the game asks for it
  $effect(() => {
    if (list.scrollTop !== where.top) list.scrollTop = where.top;
  });
  function look(words: string) {
    where.words = words;
    where.top = 0;
  }
  function unfold({ id }: Entry) {
    where.unfolded = where.unfolded.includes(id) ? where.unfolded.filter((x) => x !== id) : [...where.unfolded, id];
  }

  // ---- a plant's page grows out of its picture in the list, and back into it
  let last = 0;
  const from = () => list.querySelector(`[data-plant="${where.plant ?? last}"] canvas`) ?? undefined;
  /** Whatever try was looked at last is in view again */
  async function back() {
    if (!entry || where.plant === undefined) return;
    last = where.plant;
    if (entry.tries.length > 1 && !where.unfolded.includes(entry.id)) unfold(entry);
    await tick();
    list.querySelector(`[data-plant="${last}"]`)?.scrollIntoView({ block: 'nearest' });
    where.top = list.scrollTop;
    where.plant = undefined;
    page.focus({ preventScroll: true });
  }
</script>

<svelte:window onkeydown={(event) => event.key === 'Escape' && where.plant !== undefined && !document.querySelector('dialog') && back()} />

{#snippet rings({ plant, state }: Try)}
  <div class="rings"><Rings days={plant.days.map((d) => d.care)} seed={plant.id} letter={state === 'grown' ? plant.result?.letter : undefined} /></div>
{/snippet}

<div class="page" tabindex="-1" bind:this={page}>
  <TopBar seeds={game.seeds.length} {onseeds} {onplayer}>
    <!-- Whoever starts to search wants to see the list -->
    <div class="search" onfocusin={() => (where.plant = undefined)}><SearchField label="Search the diary" bind:value={() => where.words, look} /></div>
  </TopBar>
  <div class="body" bind:clientWidth={width} bind:clientHeight={height}>
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="list" tabindex="0" role="region" aria-label="Your plants" inert={!!entry} bind:this={list} onscroll={() => (where.top = list.scrollTop)}>
      {#each found as chapter (chapter.title)}
        <section>
          <SectionLabel filled={chapter.now}>{chapter.title}</SectionLabel>
          <div class="rows">
            <Grid size="large">
              {#each chapter.entries as x (x.id)}
                {const several = $derived(x.tries.length > 1)}
                {const best = $derived(bestOf(x))}
                {const unfolded = $derived(several && where.unfolded.includes(x.id))}
                <div class={['entry', { here: best.here }]} data-plant={several ? undefined : best.plant.id}>
                  <PlantRow name={x.name} {...best.look} dark={best.here} expanded={several ? unfolded : undefined} onclick={() => (several ? unfold(x) : (where.plant = best.plant.id))} onname={isOpen(x.species) ? () => onname(x.species) : undefined}>
                    <p class="code">{speciesOf(x.species).code}</p>
                    {#if several}<p class={['count', { unfolded }]}><span>{x.tries.length} tries</span><Icon name="down" size="small" /></p>
                    {:else}<p>{describe(best)}</p>{/if}
                    {#if best.here}<p>Day {dayOf(best.plant)}</p>{/if}
                    {#snippet side()}{#if !best.here}{@render rings(best)}{/if}{/snippet}
                  </PlantRow>
                  {#if unfolded}
                    <div class="tries" transition:dissolve={{ time: 'quick' }}>
                      {#each x.tries as t, i (t.plant.id)}
                        <div data-plant={t.plant.id}>
                          <PlantRow name="Try {x.tries.length - i}" {...t.look} inset onclick={() => (where.plant = t.plant.id)}>
                            <p>{describe(t)}</p>
                            {#snippet side()}{@render rings(t)}{/snippet}
                          </PlantRow>
                        </div>
                      {/each}
                    </div>
                  {/if}
                </div>
              {/each}
            </Grid>
          </div>
        </section>
      {:else}
        <p class="nothing">{all.length ? 'No plant with this name' : 'No plants yet'}</p>
      {/each}
    </div>
    {#if entry && width}
      <DiaryPage {entry} plant={where.plant!} {width} {height} {from} onback={back} ontry={(id) => (where.plant = id)} onplanet={() => oncatalogue(entry.species, false)} oncatalogue={() => oncatalogue(entry.species, true)} onname={isOpen(entry.species) ? () => onname(entry.species) : undefined} />
    {/if}
  </div>
</div>

<style>
  .page {
    display: flex;
    flex-direction: column;
    height: 100%;
    outline: none;
  }
  .search {
    width: 100%;
    max-width: calc(1.2 * var(--column));
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .list {
    height: 100%;
    scroll-padding-top: var(--space-24); /* what is brought into view doesn't hide under the label */
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .list:focus-visible {
    outline-offset: calc(-1 * var(--line));
  }
  .rows {
    border-bottom: var(--line) solid var(--ink);
  }
  section:first-child {
    margin-top: var(--space-12);
  }
  /* The grid draws the line below an entry */
  .entry > :global(article:last-child),
  .tries > :last-child > :global(article) {
    border-bottom: 0;
  }
  .entry.here {
    border-color: var(--paper);
  }
  .code {
    margin-top: calc(-1 * var(--space-4));
  }
  .count {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .count span {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .unfolded > :global(svg) {
    rotate: 180deg;
  }
  .rings {
    width: var(--rings);
  }
  .nothing {
    padding: var(--space-24) var(--space-16);
    color: var(--quiet);
    font: var(--text-14);
  }
</style>
