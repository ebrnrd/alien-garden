<!-- All signs of the guide: five parts as tabs, with up to nine pictures each. Swiping sideways brings the next part.
     ahead: nothing is shown, but all pictures are drawn in the background at the size they will have. -->
<script lang="ts">
  import Tabs from '../../components/Tabs.svelte';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { PARTS, type Sign } from '../../game/guide.ts';
  import SignPicture from './SignPicture.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    at?: number;
    /** A wide page shows three beside each other */
    wide?: boolean;
    onsign?: (sign: Sign) => void;
    /** Whether the arrow keys bring the next part */
    keys?: boolean;
    ahead?: boolean;
  }
  let { at = $bindable(0), wide = $bindable(false), onsign, keys = false, ahead = false }: Props = $props();

  let width = $state(0);
  $effect(() => {
    wide = width >= 720;
  });
  let gliding = $state(false);
  const swipe = new Swipe({ step: () => width, has: (by) => !!PARTS[at + by], ongo: (by) => go(at + by) });
  function go(i: number) {
    gliding = true;
    if (PARTS[i]) at = i;
  }
  function key(event: KeyboardEvent) {
    if (event.key === 'ArrowLeft') go(at - 1);
    if (event.key === 'ArrowRight') go(at + 1);
  }
</script>

<svelte:window onkeydown={keys ? key : undefined} />

<Tabs label={say('guide.where')} names={PARTS.map((x) => x.name)} {at} onchoose={go} />
<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="view" bind:clientWidth={width} onpointerdown={swipe.press} onpointermove={swipe.move} onpointerup={swipe.release} onpointercancel={swipe.release} onclickcapture={swipe.click}>
  <div class={['track', { gliding: gliding && !swipe.dragging }]} style:transform="translateX({Math.round(swipe.drag - at * width)}px)" ontransitionend={(event) => event.target === event.currentTarget && (gliding = false)}>
    {#each PARTS as part, i (part.name)}
      <div class={['part', { wide, many: part.signs.length > 6 }]} role="group" aria-label={part.name} inert={i !== at} style:width="{width}px">
        {#if ahead || Math.abs(i - at) < 2}
          {#each part.signs as x (x.id)}
            <button type="button" onclick={() => onsign?.(x)}>
              <span class="picture"><SignPicture guide={x.picture} {ahead} /></span>
              <span class="name">{x.name}</span>
            </button>
          {/each}
        {/if}
      </div>
    {/each}
  </div>
</div>

<style>
  .view {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    touch-action: pan-y;
  }
  .track {
    display: flex;
    width: max-content;
    height: 100%;
    user-select: none;
    -webkit-user-select: none;
  }
  .gliding {
    transition: transform var(--time-move) var(--pace-glide);
  }
  /* Two beside each other on a phone, three on a wide page. Six fit without scrolling, on a wide page nine */
  .part {
    display: grid;
    grid-template: repeat(3, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr));
    height: 100%;
  }
  /* More than fit on a phone: a piece of the next row shows that there is more below */
  .many {
    grid-template-rows: none;
    grid-auto-rows: calc(100% / 3.4);
    overflow-y: auto;
    touch-action: pan-y;
  }
  .part > button {
    display: flex;
    flex-direction: column;
    min-width: 0;
    border-bottom: var(--line) solid var(--ink);
  }
  .part > button:nth-child(odd) {
    border-right: var(--line) solid var(--ink);
  }
  .part > button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .picture {
    flex: 1;
    min-height: 0;
  }
  .name {
    display: flex;
    align-items: center;
    min-height: var(--touch);
    padding: var(--space-4) var(--space-8);
    background: var(--ink);
    color: var(--paper);
    font: var(--text-14);
  }
  .part.wide {
    grid-template: repeat(2, minmax(0, 1fr)) / repeat(3, minmax(0, 1fr));
  }
  .many.wide {
    grid-template-rows: none;
    grid-auto-rows: calc(100% / 3);
  }
  .wide > button:nth-child(n) {
    border-right: var(--line) solid var(--ink);
  }
  .wide > button:nth-child(3n) {
    border-right: 0;
  }
</style>
