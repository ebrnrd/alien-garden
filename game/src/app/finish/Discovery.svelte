<!-- "New Discovery!": the first thing after completing a plant nobody knew. The plant fills the screen, the words float behind it, as the game's name does on the title screen.
     The button says what comes next: proposing a name, or voting if somebody has proposed one already. If its name is final, it only goes on. Goes into Screen.
     onend: the plant's place on the screen and what it showed there, so it can glide on from it. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, snapshot } from '../../engine/pictures.ts';
  import type { Look } from '../../game/catalogue.svelte.ts';
  import { isOpen, proposals } from '../../game/names.svelte.ts';
  import LivePlant from '../LivePlant.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    species: string;
    look: Look;
    width: number;
    height: number;
    onend: (from?: Small, image?: HTMLCanvasElement) => void;
  }
  let { species, look, width, height, onend }: Props = $props();

  // The plant is as wide as the screen, or as high as the room the words leave
  const SKY = 96; // free above it, so it only covers a part of the words
  const room = $derived(height - size('button-large') - 3 * size('space-16'));
  const picture = $derived(Math.round(Math.max(0, Math.min(width, ((room - SKY) * CASE_WIDTH) / CASE_HEIGHT))));
  const tall = $derived(Math.floor((picture * CASE_HEIGHT) / CASE_WIDTH)); // no gap below the soil

  const call = $derived(!isOpen(species) ? say('naming.continue') : proposals(species).length ? say('naming.vote') : say('naming.give'));

  const moment = say('naming.moment');
  // Each letter floats a little later than the one before it, over the gap between the words too
  const words = moment.split(' ').map((word, i, all) => ({ letters: [...word], start: all.slice(0, i).join(' ').length + (i ? 1 : 0) }));

  let plant: HTMLElement | undefined = $state();
  function next() {
    const place = plant?.getBoundingClientRect();
    onend(place && { getBoundingClientRect: () => place }, place && snapshot(plant!, place));
  }
</script>

<div class="discovery on-grey" in:dissolve|global={{ time: 'moment' }} out:dissolve|global>
  <div class="above" style:height="{room}px">
    <h1 aria-label={moment}>
      {#each words as { letters, start }, w (w)}
        <span class="word" aria-hidden="true">{#each letters as letter, i (i)}<span class="letter" style:--turn={start + i}>{letter}</span>{/each}</span>
      {/each}
    </h1>
    <div class="plant" bind:this={plant} style:width="{picture}px" style:height="{tall}px"><LivePlant {look} width={picture} side={(width - picture) / 2} /></div>
  </div>
  <footer class="on-black"><div><Button size="large" wide onclick={next}>{call}</Button></div></footer>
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
    z-index: 1; /* before the words. Its sky is empty */
    flex: none;
  }
  h1 {
    position: absolute;
    inset: var(--space-16) var(--space-16) auto;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    column-gap: 0.5ch;
    font: var(--text-moment);
    white-space: nowrap;
    pointer-events: none;
  }
  .letter {
    display: inline-block;
    animation: float var(--time-float) ease-in-out infinite alternate;
    animation-delay: calc(var(--turn) * var(--time-float) / -5);
  }
  @keyframes float {
    from {
      translate: 0 calc(-1 * var(--space-4));
    }
    to {
      translate: 0 var(--space-4);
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
</style>
