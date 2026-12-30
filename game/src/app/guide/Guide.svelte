<!-- The care guide: what do I see on my plant, and what could it be? Covers everything, because the player's own plant is not to be compared with it at a glance: they have to remember.
     It always opens on the leaves, so every visit starts with the question. Swiping sideways brings the next part. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Screen from '../../components/Screen.svelte';
  import SquareButton from '../../components/SquareButton.svelte';
  import Tabs from '../../components/Tabs.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { Swipe } from '../../design/swipe.svelte.ts';
  import { PARTS, type Sign } from '../../game/guide.ts';
  import SignPage from './SignPage.svelte';
  import SignPicture from './SignPicture.svelte';
  import { say } from '../../texts.ts';

  let { onclose }: { onclose: () => void } = $props();

  let at = $state(0);
  let sign: Sign | undefined = $state.raw();
  let width = $state(0);
  const wide = $derived(width >= 720);
  /** Too narrow for the title in its normal size on one line */
  const narrow = $derived(width < 380);
  let gliding = $state(false);
  const swipe = new Swipe({ step: () => width, has: (by) => !!PARTS[at + by], ongo: (by) => go(at + by) });
  function go(i: number) {
    gliding = true;
    if (PARTS[i]) at = i;
  }
  function key(event: KeyboardEvent) {
    if (sign) return;
    if (event.key === 'ArrowLeft') go(at - 1);
    if (event.key === 'ArrowRight') go(at + 1);
  }
</script>

<svelte:window onkeydown={key} />

<Screen label={say('case.guide')} oncancel={() => (sign ? (sign = undefined) : onclose())}>
  <div class="guide" transition:dissolve|global>
    <header>
      {#if sign}<Button look="outline" icon="back" onclick={() => (sign = undefined)}>{say('guide.back')}</Button>{:else}<h1 class={{ narrow }}>{say('guide.title')}</h1>{/if}
      <SquareButton look="plain" icon="close" label={say('guide.close')} onclick={onclose} />
    </header>
    <div class="body">
      <div class="wall" inert={!!sign}>
        <Tabs label={say('guide.where')} names={PARTS.map((x) => x.name)} {at} onchoose={go} />
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="view" bind:clientWidth={width} onpointerdown={swipe.press} onpointermove={swipe.move} onpointerup={swipe.release} onpointercancel={swipe.release} onclickcapture={swipe.click}>
          <div class={['track', { gliding: gliding && !swipe.dragging }]} style:transform="translateX({Math.round(swipe.drag - at * width)}px)" ontransitionend={(event) => event.target === event.currentTarget && (gliding = false)}>
            {#each PARTS as part, i (part.name)}
              <div class={['part', { wide }]} role="group" aria-label={part.name} inert={i !== at} style:width="{width}px">
                {#if Math.abs(i - at) < 2}
                  {#each part.signs as x (x.id)}
                    <button type="button" onclick={() => (sign = x)}>
                      <span class="picture"><SignPicture guide={x.picture} /></span>
                      <span class="name">{x.name}</span>
                    </button>
                  {/each}
                {/if}
              </div>
            {/each}
          </div>
        </div>
      </div>
      {#if sign}<div class="page on-grey" transition:dissolve><SignPage {sign} {wide} /></div>{/if}
    </div>
  </div>
</Screen>

<style>
  .guide,
  .page {
    position: absolute;
    inset: 0;
  }
  .guide,
  .wall {
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--top-bar);
    padding: 0 var(--space-8);
  }
  h1 {
    padding-left: var(--space-8);
    font: var(--text-20);
  }
  .narrow {
    font: var(--text-16);
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .wall {
    height: 100%;
  }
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
  /* Six fit without scrolling: two beside each other on a phone, three on a wide page */
  .part {
    display: grid;
    grid-template: repeat(3, minmax(0, 1fr)) / repeat(2, minmax(0, 1fr));
    height: 100%;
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
  .wide > button:nth-child(n) {
    border-right: var(--line) solid var(--ink);
  }
  .wide > button:nth-child(3n) {
    border-right: 0;
  }
</style>
