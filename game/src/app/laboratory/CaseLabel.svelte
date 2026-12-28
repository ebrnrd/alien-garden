<!-- What stands on the base of a case: the plant's name and day, where it comes from, and the numbers needed to choose its settings. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import Tag from '../../components/Tag.svelte';
  import { dayOf, nameOf, seedIn, type PlantCase } from '../../game/game.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';

  interface Props {
    box: PlantCase;
    onplanet: () => void;
    onmore: () => void;
  }
  let { box, onplanet, onmore }: Props = $props();

  const LONG = 16; // letters. The day of a plant that has ended gives way to a longer name
  const key = $derived(box.plant?.key ?? seedIn(box)?.key);
  const from = $derived(key ? speciesOf(key) : undefined);
  const name = $derived(box.plant ? nameOf(box.plant) : '');
  const end = $derived(box.stage === 'grown' ? 'Fully grown' : box.stage === 'dead' ? 'Dead' : '');
  const degrees = (v: number) => String(v).replace('-', '−');
</script>

<div class="label">
  <div class="words">
    {#if box.plant}
      <p class="line first">
        <span class="name">{name}</span>
        {#if !end || name.length <= LONG}<span class="day">Day {dayOf(box.plant)}</span>{/if}
        {#if end}<span>{end}</span>{/if}
      </p>
    {:else if !from}
      <p class="day">Empty case</p>
    {/if}
    {#if from}
      <div class="line">
        <button type="button" class="planet" onclick={onplanet}><Icon name="planet" /><span>{from.planet.name}</span></button>
        <Tag filled size="normal">{degrees(from.planet.range[0])}–{degrees(from.planet.range[1])}°C</Tag>
        <Tag filled size="normal">{from.star.brightness.toFixed(2)}L</Tag>
        <Tag filled size="normal">{from.planet.distance.toFixed(2)}AU</Tag>
      </div>
      {#if !box.plant}
        <div class="line labels">{#each from.planet.labels as label}<Tag>{label}</Tag>{/each}</div>
      {/if}
    {/if}
  </div>
  {#if box.stage === 'growing'}
    <button type="button" class="more" aria-label="More about this plant" onclick={onmore}><Icon name="more" /></button>
  {/if}
</div>

<style>
  .label {
    display: flex;
    align-items: center;
    height: var(--case-label);
    padding-left: var(--space-12);
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    white-space: nowrap;
  }
  .first {
    gap: var(--space-8);
    margin-bottom: var(--space-4);
  }
  .labels {
    flex-wrap: wrap;
    gap: var(--space-2) var(--space-4);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .day {
    color: var(--quiet);
  }
  .planet {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    margin-right: var(--space-4);
  }
  .planet span {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  .planet::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
  .more {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--touch);
    height: var(--touch);
  }
</style>
