<!-- What stands on the base of a case: the plant's name and its planet. Pressing the planet shows what is known about it, needed to choose the settings:
     it opens below the name and pushes it up over the soil, so the case and its settings keep their size and place. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import Tag from '../../components/Tag.svelte';
  import { size } from '../../design/measure.ts';
  import { unfold } from '../../design/motion.ts';
  import { nameOf, save, seedIn, showsFacts, type PlantCase } from '../../game/game.svelte.ts';
  import { brightnessOf, distanceOf, rangeOf, speciesOf } from '../../game/planets.ts';
  import { say } from '../../texts.ts';

  interface Props {
    box: PlantCase;
    /** How far it reaches up over the glass, in pixels */
    over?: number;
    /** Opens the plant's menu */
    onmore: () => void;
  }
  let { box, over = $bindable(0), onmore }: Props = $props();

  const id = $props.id();
  const key = $derived(box.plant?.key ?? seedIn(box)?.key);
  const from = $derived(key ? speciesOf(key) : undefined);
  const open = $derived(!!from && showsFacts(box));
  function toggle() {
    box.facts = !open;
    save();
  }

  const head = size('case-label');
  let tall = $state(head);
  $effect(() => {
    over = Math.max(0, tall - head);
  });
</script>

<div class="place">
  <div class="label on-black" bind:offsetHeight={tall}>
    <div class="head">
      <div class="words">
        {#if box.plant}<p class="name">{nameOf(box.plant)}</p>
        {:else if !from}<p class="empty">{say('case.empty')}</p>{/if}
        {#if from}
          <button type="button" class={['planet', { open }]} aria-expanded={open} aria-controls={id} onclick={toggle}>
            <Icon name="planet" size="small" /><span>{from.planet.name}</span><Icon name="down" size="small" />
          </button>
        {/if}
      </div>
      {#if box.stage === 'growing'}
        <button type="button" class="more" aria-label={say('case.more')} aria-haspopup="dialog" onclick={onmore}><Icon name="more" /></button>
      {/if}
    </div>
    {#if from && open}
      <div {id} class="curtain" transition:unfold><div class="facts">
        <Tag filled size="normal">{say('case.temperature', { range: rangeOf(from.planet) })}</Tag>
        <Tag filled size="normal">{say('case.star', { brightness: brightnessOf(from.star) })}</Tag>
        <Tag filled size="normal">{say('case.distance', { distance: distanceOf(from.planet) })}</Tag>
        {#each from.planet.labels as label}<Tag size="normal">{label}</Tag>{/each}
      </div></div>
    {/if}
  </div>
</div>

<style>
  .place {
    position: relative;
    height: var(--case-label);
  }
  .label {
    position: absolute;
    inset: auto 0 0;
    background: var(--paper);
  }
  .head {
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
    gap: var(--space-4);
  }
  .name {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .empty {
    color: var(--quiet);
  }
  .planet {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
    width: fit-content;
    font: var(--text-14);
  }
  .planet span {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  /* The name above it is no button, so there is room for a finger */
  .planet::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) calc(-1 * var(--space-12));
  }
  /* It opens upwards */
  .planet:not(.open) > :global(svg:last-child) {
    rotate: 180deg;
  }
  /* What opens stays where it is, and the name slides over it. So the last pixels are the empty ones below, never the edge of a tag */
  .curtain {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  .facts {
    flex: none;
    display: flex;
    flex-wrap: wrap;
    align-content: flex-start;
    gap: var(--space-4);
    padding: 0 var(--space-12) var(--space-12);
  }
  .more {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--touch);
    height: var(--touch);
  }
</style>
