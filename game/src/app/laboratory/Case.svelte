<!-- A case, one object: glass, soil, and a base with its label, settings and water. Black at the bottom, so the soil goes on into the base. -->
<script lang="ts">
  import { GROUND } from 'virtual:engine';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { dayOf, plant, pour, poured, type PlantCase } from '../../game/game.svelte.ts';
  import CaseLabel from './CaseLabel.svelte';
  import CaseMenu from './CaseMenu.svelte';
  import CaseSettings from './CaseSettings.svelte';
  import Glass from './Glass.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    box: PlantCase;
    index: number;
    width: number;
    glass: number;
    picture: number;
    active: boolean;
    onseeds: () => void;
    ondiary: (plant: number) => void;
    oncatalogue: (species: string) => void;
    onsecret: () => void;
    /** The player completes a fully grown plant */
    oncomplete: () => void;
  }
  let { box, index, width, glass, picture, active, onseeds, ondiary, oncatalogue, onsecret, oncomplete }: Props = $props();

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

  // ---- in the corners of the glass: the day, and how the plant's life went
  const ENDS = { grown: say('case.grown'), dead: say('case.dead') };
  const end = $derived(box.stage === 'grown' || box.stage === 'dead' ? box.stage : undefined);
  /** How far the label reaches up over the glass while something is open in it */
  let over = $state(0);

  // ---- the plant's menu. It closes when the plant ends, or another case comes to the front
  let menu = $state(false);
  $effect(() => {
    if (box.stage !== 'growing' || !active) menu = false;
  });

  // ---- the seed falls from the button into the soil
  let falling = $state(false);
  const soil = $derived(glass - ((CASE_HEIGHT - GROUND) * picture) / CASE_WIDTH);
  function sow() {
    falling = true;
    plant(box);
  }
</script>

<section aria-label={say('case.number', { number: index + 1 })} style:width="{width}px">
  <div inert={menu}>
    <Glass {box} {index} {width} height={glass} {picture} {active} {pouring} {over} />
    {#if box.plant}
      <div class="corners">
        {#if end}<p class="end on-black" in:dissolve><Icon name={end} size="small" />{ENDS[end]}</p>{/if}
        <p class="day on-grey">{say('case.day', { day: dayOf(box.plant) })}</p>
      </div>
    {/if}
    {#if box.stage === 'empty' || box.stage === 'ready'}
      <div class="start" in:dissolve out:dissolve={{ time: 'quick' }}>
        {#if box.stage === 'empty'}<Button size="large" onclick={onseeds}>{say('case.choose')}</Button>
        {:else}<Button size="large" onclick={sow}>{say('case.plant')}</Button>{/if}
      </div>
    {/if}
    {#if falling}<span class="seed" style:--soil="{soil}px" onanimationend={() => (falling = false)}></span>{/if}
    <div class="base on-black">
      <CaseLabel {box} bind:over onmore={() => (menu = true)} />
      <CaseSettings {box} {active} onpour={hold} {oncomplete} />
    </div>
  </div>
  {#if menu}<CaseMenu {box} onclose={() => (menu = false)} {ondiary} {oncatalogue} {onsecret} />{/if}
</section>

<style>
  section {
    position: relative;
    flex: none;
    overflow: hidden;
    background: var(--black);
  }
  /* A warm grey sky would melt into the warm grey page */
  section::after {
    content: '';
    position: absolute;
    inset: 0;
    border: var(--line) solid var(--black);
    pointer-events: none;
  }
  /* Attached to the outline */
  .corners {
    position: absolute;
    inset: var(--line) var(--line) auto;
    display: flex;
    align-items: flex-start;
    pointer-events: none;
  }
  .corners p {
    padding: var(--space-4) var(--space-8);
    background: var(--paper);
    color: var(--ink);
    font: var(--text-14);
  }
  /* Its own outline lies on the one of the case, so there is as much black on all sides of the words */
  .end {
    margin: calc(-1 * var(--line)) 0 0 calc(-1 * var(--line));
    border: var(--line) solid var(--black);
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }
  .day {
    margin-left: auto;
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
