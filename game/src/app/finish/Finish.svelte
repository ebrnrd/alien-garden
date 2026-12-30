<!-- A plant is completed: its whole life plays, one ring after the other, until its letter appears. A tap skips that.
     Then the buttons slide in, and the player chooses whether it goes into the garden, and for a discovery its name follows (Naming.svelte), unless that is final already.
     onend: whether it goes into the garden. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Screen from '../../components/Screen.svelte';
  import { desktop } from '../../design/desktop.ts';
  import { size } from '../../design/measure.ts';
  import { dissolve, isCalm, push, rise, time, type Small } from '../../design/motion.ts';
  import { snapshot } from '../../engine/pictures.ts';
  import { own } from '../../game/catalogue.svelte.ts';
  import type { Entry } from '../../game/diary.svelte.ts';
  import { game, keepOut, nameOf } from '../../game/game.svelte.ts';
  import { isOpen } from '../../game/names.svelte.ts';
  import { Playback } from '../diary/playback.svelte.ts';
  import TryPage from '../diary/TryPage.svelte';
  import Naming from './Naming.svelte';
  import { say } from '../../texts.ts';

  let { plant: id, onend }: { plant: number; onend: (garden: boolean) => void } = $props();

  // Its life is over, so nothing about it changes any more, except its name
  const plant = untrack(() => game.past.find((x) => x.id === id)!);
  const one = { plant, state: 'grown' as const, here: false, length: plant.days.length, look: own(plant) };
  const entry: Entry = $derived({ id: plant.key, species: plant.key, name: nameOf({ key: plant.key, unknown: false }), tries: [one] });

  /** Before its life begins to play, while it plays, and when it may be looked at */
  let part = $state<'before' | 'plays' | 'over'>(isCalm() ? 'over' : 'before');

  let width = $state(0);
  let height = $state(0);
  const FOOTER = 2 * size('button-large') + 2 * size('space-12') + size('space-16') + size('line');
  const wide = $derived(width >= 720);
  const beside = $derived(wide && height - FOOTER >= (desktop.current ? 474 : 372));
  // On a phone the page is as high as the screen while the life plays. Then the buttons push it up, and the plant gets smaller.
  // On a wide page nothing has to move: the buttons come below the words, if those still fit, or have their room from the start
  const end = $derived(beside ? height : height - FOOTER);
  const room = $derived(wide || part === 'over' ? end : height);

  // ---- its life
  const life = new Playback(() => one.length);
  if (!isCalm()) life.day = 0.03; // a seed
  const played = $derived(part === 'over' ? undefined : part === 'before' ? 0 : life.day);
  function begin() {
    if (part !== 'before') return;
    part = 'plays';
    life.play(finish);
  }
  let scroll: HTMLElement | undefined = $state();
  function finish() {
    if (part === 'over') return;
    life.set(Infinity);
    part = 'over';
    if (!wide && time('move')) scroll?.animate([{ transform: `translateY(${FOOTER}px)` }, { transform: 'none' }], push());
  }
  // The line and its button work from the start. The buttons only come once the end is reached
  function move(day: number) {
    if (part === 'before') part = 'plays';
    if (day === Infinity && part === 'plays') finish();
    else life.set(day);
  }
  function toggle() {
    if (part === 'over' || life.playing) life.toggle();
    else if (part === 'plays') life.play(finish);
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
  let naming: { from?: Small; image?: HTMLCanvasElement; garden: boolean } | undefined = $state.raw();
  function choose(out: boolean) {
    life.stop();
    keepOut(plant.id, out);
    if (!plant.first || !isOpen(plant.key)) return onend(!out);
    const place = cover?.querySelector('canvas:not(.still)')?.getBoundingClientRect();
    naming = { from: place && { getBoundingClientRect: () => place }, image: place && snapshot(cover!, place), garden: !out };
  }
</script>

<Screen label={say('finish.title')} oncancel={() => part !== 'over' && finish()}>
  <div class="page" bind:clientWidth={width} bind:clientHeight={height}>
    {#if width && !naming}
      <div class="life" bind:this={cover}>
        <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
        <div class={['scroll', { wide }]} bind:this={scroll} tabindex="0" role="region" aria-label={entry.name} style:height="{room}px">
          <TryPage {entry} {one} number={1} {width} {wide} height={room} least={80} {end} day={life.day} playing={life.playing} active from={() => undefined} foot={beside ? FOOTER : 0} {played} onready={begin} onday={move} onplay={toggle} />
        </div>
        {#if part === 'over'}
          <footer class={['on-grey', { beside }]} in:rise out:dissolve|global>
            <div>
              <Button size="large" wide onclick={() => choose(false)}>{say('finish.garden')}</Button>
              <Button size="large" look="text" wide onclick={() => choose(true)}>{say('finish.diary')}</Button>
            </div>
          </footer>
        {/if}
        {#if part !== 'over'}<button type="button" class="skip" aria-label={say('finish.skip')} onclick={finish}></button>{/if}
      </div>
    {:else if naming}
      <Naming species={plant.key} look={one.look} discovery from={naming.from} image={naming.image} {width} {height} onend={() => onend(naming!.garden)} />
    {/if}
  </div>
</Screen>

<style>
  .page,
  .life {
    position: absolute;
    inset: 0;
  }
  /* Should it not fit, the sky is cut off at the top, never the rings */
  .scroll {
    position: relative;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
  }
  .scroll.wide {
    display: block;
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .scroll:focus-visible {
    outline: 0;
  }
  footer {
    position: absolute;
    inset: auto 0 0;
    box-sizing: border-box;
    height: calc(2 * var(--button-large) + 2 * var(--space-12) + var(--space-16) + var(--line));
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  .beside {
    left: 50%;
    border-left: var(--line) solid var(--ink);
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
