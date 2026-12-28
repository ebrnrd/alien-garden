<!-- A plant is completed: its whole life plays, one ring after the other, until its letter appears. Below them the settings of each day.
     A tap skips that. Then the buttons slide in over the settings, and the player chooses whether it goes into the garden, and for a discovery its name follows (Naming.svelte).
     onend: with a few words about what happened. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import Rings from '../../components/Rings.svelte';
  import Screen from '../../components/Screen.svelte';
  import SettingTile from '../../components/SettingTile.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve, isCalm, rise, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, snapshot } from '../../engine/pictures.ts';
  import { own } from '../../game/catalogue.svelte.ts';
  import { game, keepOut, nameOf } from '../../game/game.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import { SETTINGS, type Setting } from '../../game/settings.ts';
  import { Playback } from '../diary/playback.svelte.ts';
  import LivePlant from '../LivePlant.svelte';
  import Naming from './Naming.svelte';

  let { plant: id, onend }: { plant: number; onend: (message: string) => void } = $props();

  // Its life is over, so nothing about it changes any more, except its name
  const plant = untrack(() => game.past.find((x) => x.id === id)!);
  const look = own(plant);
  const length = plant.days.length;
  const { planet, code } = speciesOf(plant.key);
  const name = $derived(nameOf({ key: plant.key, unknown: false }));

  // ---- everything fits without scrolling: the rings get about a quarter of the height, the plant what is left. On a wide page the plant stands beside the rest
  let width = $state(0);
  let height = $state(0);
  const HEAD = 68;
  const BOTTOM = 2 * size('button-large') + 2 * size('space-12') + size('space-16') + size('line');
  const wide = $derived(width >= 720 || width > height);
  const column = $derived(wide ? width / 2 : width);
  const free = $derived(height - HEAD - BOTTOM);
  const rings = $derived(Math.round(Math.min(column, free, wide ? 320 : Math.max(156, Math.min(256, height / 4)))));
  const picture = $derived(Math.round(Math.min(column, (Math.max(80, wide ? height : free - rings) * CASE_WIDTH) / CASE_HEIGHT)));
  const tall = $derived(Math.floor((picture * CASE_HEIGHT) / CASE_WIDTH)); // no gap below the soil

  // ---- its life
  const life = new Playback(() => length);
  /** Before its life begins to play, while it plays, and when it may be looked at */
  let part = $state<'before' | 'plays' | 'over'>(isCalm() ? 'over' : 'before');
  if (!isCalm()) life.day = 0.03; // a seed
  const day = $derived(plant.days[Math.min(length, Math.max(1, Math.ceil(life.day - 1e-6))) - 1]);
  const played = $derived(part === 'over' ? undefined : part === 'before' ? 0 : life.day);
  function begin() {
    if (part !== 'before') return;
    part = 'plays';
    life.play(finish);
  }
  function finish() {
    life.set(Infinity);
    part = 'over';
  }
  onMount(() => {
    // Should the plant never come alive, its result must not be lost
    const late = setTimeout(begin, 5000);
    return () => {
      clearTimeout(late);
      life.stop();
    };
  });

  // ---- garden or diary, then the name
  let cover: HTMLElement | undefined = $state();
  let naming: { from?: Small; image?: HTMLCanvasElement; message: string } | undefined = $state.raw();
  function choose(out: boolean) {
    life.stop();
    keepOut(plant.id, out);
    const message = out ? 'Kept in the diary' : 'Added to the garden';
    if (!plant.first) return onend(message);
    const place = cover?.querySelector('canvas:not(.still)')?.getBoundingClientRect();
    naming = { from: place && { getBoundingClientRect: () => place }, image: place && snapshot(cover!, place), message };
  }
</script>

{#snippet tile(setting: Setting)}
  {const { name, icon, show } = $derived(SETTINGS[setting])}
  <SettingTile {icon} label={name} value={show(day.after[setting])} />
{/snippet}

<Screen label="Your plant is complete" oncancel={() => part !== 'over' && finish()}>
  <div class="page" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width && !naming}
      <div class={['life', { wide }]} transition:dissolve|global>
        <div class="cover" bind:this={cover} style:height="{wide ? height : tall}px">
          <div style:width="{picture}px" style:height="{tall}px"><LivePlant {look} width={picture} side={(column - picture) / 2} day={life.day} onready={begin} /></div>
        </div>
        <div class="words">
          <section class="on-black" style:height="{HEAD}px">
            <div class="line"><h1>{name}</h1><span>{code}</span></div>
            <div class="line"><span class="planet"><Icon name="planet" size="small" />{planet.name}</span><span>{length} {length === 1 ? 'day' : 'days'}</span></div>
          </section>
          <div class="rings"><div style:width="{rings}px"><Rings large {played} days={plant.days.map((d) => d.care)} seed={plant.id} letter={plant.result?.letter} /></div></div>
          <div class="bottom">
            <div class="settings on-black">
              {@render tile('temperature')}
              {@render tile('light')}
              <SettingTile icon="water" label="Water" value={day.water} />
              {@render tile('humidity')}
              {@render tile('soil')}
            </div>
            {#if part === 'over'}
              <footer class="on-grey" in:rise>
                <div>
                  <Button size="large" wide onclick={() => choose(false)}>Add to the garden</Button>
                  <Button size="large" look="text" wide onclick={() => choose(true)}>Only keep it in the diary</Button>
                </div>
              </footer>
            {/if}
          </div>
        </div>
        {#if part !== 'over'}<button type="button" class="skip" aria-label="Skip to the end" onclick={finish}></button>{/if}
      </div>
    {:else if naming}
      <Naming species={plant.key} {look} discovery from={naming.from} image={naming.image} {width} {height} onend={() => onend(naming!.message)} />
    {/if}
  </div>
</Screen>

<style>
  .page,
  .life {
    position: absolute;
    inset: 0;
  }
  .life {
    display: flex;
    flex-direction: column;
  }
  .cover {
    flex: none;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
  }
  .words {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .wide {
    display: grid;
    grid-template: minmax(0, 1fr) / 1fr 1fr;
  }
  .wide .words {
    border-left: var(--line) solid var(--ink);
  }
  section {
    box-sizing: border-box;
    flex: none;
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
    display: flex;
    align-items: center;
    gap: var(--space-4);
    font: var(--text-14);
  }
  .rings {
    flex: 1;
    min-height: 0;
    display: grid;
    place-items: center;
  }
  /* The buttons lie exactly over the settings */
  .bottom {
    position: relative;
    flex: none;
    height: calc(2 * var(--button-large) + 2 * var(--space-12) + var(--space-16) + var(--line));
    overflow: hidden;
  }
  .settings {
    display: grid;
    grid-template-columns: 1fr 1fr 1.2fr 1fr 1fr;
    height: 100%;
  }
  footer {
    position: absolute;
    inset: 0;
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  footer div {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    max-width: var(--tray);
    margin: 0 auto;
  }
  .skip {
    position: absolute;
    inset: 0;
    z-index: 1;
  }
  .skip:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
</style>
