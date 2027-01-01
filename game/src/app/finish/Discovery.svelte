<!-- "New Discovery!": the first thing after completing a plant nobody knew. The plant grows from its seed and fills the screen. Once it is grown, the words come up above it, their letters floating,
     confetti flies from both sides, and the button appears. A tap skips the growing. Goes into Screen.
     onend: the plant's place on the screen and what it showed there, so it can glide on from it. -->
<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve, isCalm, lift, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, snapshot } from '../../engine/pictures.ts';
  import type { Look } from '../../game/catalogue.svelte.ts';
  import { PACE, Playback } from '../diary/playback.svelte.ts';
  import LivePlant from '../LivePlant.svelte';
  import { say } from '../../texts.ts';
  import Confetti from './Confetti.svelte';

  interface Props {
    look: Look;
    /** How many days it took to grow */
    length: number;
    width: number;
    height: number;
    onend: (from?: Small, image?: HTMLCanvasElement) => void;
  }
  let { look, length, width, height, onend }: Props = $props();

  // The plant is as wide as the screen, or as high as the room the words leave
  const SKY = 120; // free above it, where the words are
  const room = $derived(height - size('button-large') - 3 * size('space-16'));
  const picture = $derived(Math.round(Math.max(0, Math.min(width, ((room - SKY) * CASE_WIDTH) / CASE_HEIGHT))));
  const tall = $derived(Math.floor((picture * CASE_HEIGHT) / CASE_WIDTH)); // no gap below the soil

  // ---- it grows, faster than in the diary: its life plays again later, with its rings
  const LONGEST = 4000;
  const life = untrack(() => new Playback(() => length, Math.min(PACE, LONGEST / length)));
  let part = $state<'before' | 'grows' | 'grown'>(isCalm() ? 'grown' : 'before');
  if (!isCalm()) life.day = 0.03; // a seed
  function begin() {
    if (part !== 'before') return;
    part = 'grows';
    life.play(() => (part = 'grown'));
  }
  function skip() {
    life.set(Infinity);
    part = 'grown';
  }
  onMount(() => {
    const late = setTimeout(begin, 5000); // should the plant never come alive
    return () => {
      clearTimeout(late);
      life.stop();
    };
  });

  const moment = say('naming.moment');
  let plant: HTMLElement | undefined = $state();
  function next() {
    const place = plant?.getBoundingClientRect();
    onend(place && { getBoundingClientRect: () => place }, place && snapshot(plant!, place));
  }
</script>

<div class="discovery on-grey" in:dissolve|global out:dissolve|global>
  <div class="above" style:height="{room}px">
    {#if part === 'grown'}<h1 in:lift={{ time: 'moment' }} aria-label={moment}>{#each moment as letter, i (i)}<span aria-hidden="true" style:--turn={i}>{letter}</span>{/each}</h1>{/if}
    <div class="plant" bind:this={plant} style:width="{picture}px" style:height="{tall}px"><LivePlant {look} width={picture} side={(width - picture) / 2} day={life.day} onready={begin} /></div>
    {#if part === 'grown'}<Confetti {width} height={room} />{/if}
  </div>
  <footer class="on-black">
    {#if part === 'grown'}<div in:lift><Button size="large" wide onclick={next}>{say('naming.continue')}</Button></div>{/if}
  </footer>
  {#if part !== 'grown'}<button type="button" class="skip" aria-label={say('finish.skip')} onclick={skip}></button>{/if}
</div>

<style>
  .discovery {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
  }
  .above {
    container-type: size;
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
  }
  .plant {
    position: relative;
    z-index: 1; /* before the words, should a branch reach them. Its sky is empty */
    flex: none;
  }
  h1 {
    position: absolute;
    inset: calc(2 * var(--space-16) + var(--space-24)) var(--space-16) auto;
    font: var(--text-moment);
    text-align: center;
    white-space: pre;
    pointer-events: none;
  }
  /* Each letter floats a little later than the one before */
  h1 span {
    display: inline-block;
    animation: float var(--time-float) ease-in-out infinite alternate;
    animation-delay: calc(var(--turn) * var(--time-float) / -5);
  }
  @keyframes float {
    from {
      translate: 0 calc(-1 * var(--space-2));
    }
    to {
      translate: 0 var(--space-2);
    }
  }
  footer {
    position: relative; /* over the soil that hangs out of the picture */
    flex: 1;
    margin-top: calc(-1 * var(--line-thin)); /* the soil may end a part of a pixel too early */
    padding: var(--space-16) var(--space-16) calc(2 * var(--space-16));
  }
  footer div {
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
