<!-- A plant is completed: it runs back to its seed, then its whole life plays, one ring after the other, until its letter appears. A tap skips that.
     Then the player chooses whether it goes into the garden, and for a discovery its name follows (Naming.svelte).
     from: where the plant stood in its case. image: how it looked there. onend: with a few words about what happened. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Screen from '../../components/Screen.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve, isCalm, time, type Small } from '../../design/motion.ts';
  import { snapshot } from '../../engine/pictures.ts';
  import { own } from '../../game/catalogue.svelte.ts';
  import type { Entry } from '../../game/diary.svelte.ts';
  import { game, keepOut, nameOf } from '../../game/game.svelte.ts';
  import { Playback } from '../diary/playback.svelte.ts';
  import TryPage from '../diary/TryPage.svelte';
  import Naming from './Naming.svelte';

  let { plant: id, from, image, onend }: { plant: number; from?: Small; image?: HTMLCanvasElement; onend: (message: string) => void } = $props();

  // Its life is over, so nothing about it changes any more, except its name
  const plant = untrack(() => game.past.find((x) => x.id === id)!);
  const one = { plant, state: 'grown' as const, here: false, length: plant.days.length, look: own(plant) };
  const entry: Entry = $derived({ id: plant.key, species: plant.key, name: nameOf({ key: plant.key, unknown: false }), tries: [one] });

  let width = $state(0);
  let height = $state(0);
  const FOOTER = 2 * size('button-large') + 2 * size('space-12') + size('space-16') + size('line');
  const room = $derived(height - FOOTER);

  // ---- its life
  const life = new Playback(() => one.length);
  /** Before its life begins to play, while it plays, and when it may be looked at */
  let part = $state<'before' | 'plays' | 'over'>('before');
  const played = $derived(part === 'over' ? undefined : part === 'before' ? 0 : life.day);
  function begin() {
    if (part !== 'before') return;
    if (isCalm()) return finish();
    life.rewind(time('moment'), () => {
      part = 'plays';
      life.play(finish);
    });
  }
  function finish() {
    life.set(Infinity);
    part = 'over';
  }
  onMount(() => {
    // Should the plant never come alive, its result must not be lost
    const late = setTimeout(() => life.playing || begin(), 5000);
    return () => {
      clearTimeout(late);
      life.stop();
    };
  });

  // ---- garden or diary, then the name
  let start = untrack(() => from); // only on the way in it comes from the case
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
  const small = () => {
    const place = start;
    start = undefined;
    return place;
  };
</script>

<Screen label="Your plant is complete" oncancel={() => part !== 'over' && finish()}>
  <div class="page" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width && !naming}
      <div class="life" bind:this={cover}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class="scroll" tabindex="0" role="region" aria-label={entry.name}>
          <TryPage {entry} {one} number={1} {width} wide={width >= 720} height={room} least={120} day={life.day} playing={life.playing} active from={small} {played} first={image} onready={begin} onday={life.set} onplay={life.toggle} />
        </div>
        <footer class="on-grey" out:dissolve|global>
          {#if part === 'over'}
            <div in:dissolve>
              <Button size="large" wide onclick={() => choose(false)}>Add to the garden</Button>
              <Button size="large" look="text" wide onclick={() => choose(true)}>Only keep it in the diary</Button>
            </div>
          {/if}
        </footer>
        {#if part !== 'over'}<button type="button" class="skip" aria-label="Skip to the end" onclick={finish}></button>{/if}
      </div>
    {:else if naming}
      <Naming species={plant.key} look={one.look} discovery from={naming.from} image={naming.image} {width} {height} onend={() => onend(naming!.message)} />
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
  .scroll {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .scroll:focus-visible {
    outline: 0;
  }
  footer {
    box-sizing: border-box;
    height: calc(2 * var(--button-large) + 2 * var(--space-12) + var(--space-16) + var(--line));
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
