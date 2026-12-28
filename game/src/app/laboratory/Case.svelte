<!-- A case, one object: glass, soil, and a base with its label, settings and water. Black at the bottom, so the soil goes on into the base. -->
<script lang="ts">
  import { GROUND } from 'virtual:engine';
  import Button from '../../components/Button.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, snapshot } from '../../engine/pictures.ts';
  import { plant, pour, poured, type PlantCase } from '../../game/game.svelte.ts';
  import CaseLabel from './CaseLabel.svelte';
  import CaseSettings from './CaseSettings.svelte';
  import Glass from './Glass.svelte';

  interface Props {
    box: PlantCase;
    index: number;
    width: number;
    glass: number;
    picture: number;
    active: boolean;
    onkeep: () => void;
    onseeds: () => void;
    onplanet: (species: string) => void;
    onmore: () => void;
    /** A fully grown plant is completed. from: where it stands on the screen, image: how it looks */
    oncomplete: (from: DOMRect, image: HTMLCanvasElement) => void;
  }
  let { box, index, width, glass, picture, active, onkeep, onseeds, onplanet, onmore, oncomplete }: Props = $props();

  // ---- water runs as long as the finger is down
  let pouring = $state(false);
  let last = 0;
  let stream: ReturnType<typeof setInterval> | undefined;
  function hold(down: boolean) {
    pouring = down;
    clearInterval(stream);
    if (!down) return poured(box);
    last = performance.now();
    stream = setInterval(() => {
      const time = performance.now();
      pour(box, (time - last) / 1000);
      last = time;
    }, 40);
  }

  let place: HTMLElement;
  function complete() {
    const { left, top } = place.getBoundingClientRect();
    const tall = (picture * CASE_HEIGHT) / CASE_WIDTH;
    const from = new DOMRect(left + (width - picture) / 2, top + glass - tall, picture, tall);
    oncomplete(from, snapshot(place, from));
  }

  // ---- the seed falls from the button into the soil
  let falling = $state(false);
  const soil = $derived(glass - ((CASE_HEIGHT - GROUND) * picture) / CASE_WIDTH);
  function sow() {
    falling = true;
    plant(box);
  }
</script>

<section bind:this={place} aria-label="Case {index + 1}" style:width="{width}px">
  <Glass {box} {index} {width} height={glass} {picture} {active} {pouring} {onkeep} />
  {#if box.stage === 'empty' || box.stage === 'ready'}
    <div class="start" in:dissolve out:dissolve={{ time: 'quick' }}>
      {#if box.stage === 'empty'}<Button size="large" onclick={onseeds}>Choose a seed</Button>
      {:else}<Button size="large" onclick={sow}>Plant the seed</Button>{/if}
    </div>
  {/if}
  {#if falling}<span class="seed" style:--soil="{soil}px" onanimationend={() => (falling = false)}></span>{/if}
  <div class="base on-black">
    <CaseLabel {box} {onplanet} {onmore} />
    <CaseSettings {box} {active} onpour={hold} oncomplete={complete} />
  </div>
</section>

<style>
  section {
    position: relative;
    flex: none;
    overflow: hidden;
    border-radius: var(--corner-case);
    background: var(--black);
  }
  /* A warm grey sky would melt into the warm grey page */
  section::after {
    content: '';
    position: absolute;
    inset: 0;
    border: var(--line) solid var(--black);
    border-radius: inherit;
    pointer-events: none;
  }
  .start {
    position: absolute;
    inset: 0 0 auto;
    top: 25%;
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .start > :global(*) {
    pointer-events: auto;
  }
  .base {
    user-select: none;
    -webkit-user-select: none;
  }
  .seed {
    position: absolute;
    left: calc(50% - var(--space-4));
    top: 30%;
    width: var(--space-8);
    height: var(--space-8);
    background: var(--black);
    animation: fall calc(1.5 * var(--time-move)) ease-in forwards;
  }
  @keyframes fall {
    to {
      top: var(--soil);
    }
  }
</style>
