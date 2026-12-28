<!-- The laboratory: three cases side by side. On a phone one fills the screen; swiping anywhere but on the plant, or the small cases on top, bring the next.
     On a wide screen all three are there at once. -->
<script lang="ts">
  import { untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import TopBar from '../../components/TopBar.svelte';
  import { size } from '../../design/measure.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { game, save, sync, type PlantCase } from '../../game/game.svelte.ts';
  import { fit } from '../../game/life.svelte.ts';
  import Case from './Case.svelte';
  import PlantTray from './PlantTray.svelte';
  import SmallCase from './SmallCase.svelte';

  interface Props {
    onseeds: () => void;
    onplayer: () => void;
    onguide: () => void;
    onplanet: () => void;
  }
  let { onseeds, onplayer, onguide, onplanet }: Props = $props();

  // ---- how large everything is. The plant's picture always keeps its shape; where the glass is wider, sky and soil go on
  let width = $state(0);
  let height = $state(0); // of the room for the cases with the small ones above
  const gap = size('case-gap');
  const base = size('case-label') + size('case-settings');
  const row = size('small-case-height') + size('space-16');

  const even = (x: number) => 2 * Math.floor(x / 2);
  const plan = $derived.by(() => {
    const sizes = (head: number) => {
      const glass = Math.max(120, height - head - base);
      return { glass, picture: even(Math.min(width, (glass * CASE_WIDTH) / CASE_HEIGHT)) };
    };
    const wide = sizes(gap);
    if (3 * wide.picture + 4 * gap <= width) return { ...wide, wide: true, tight: false, width: wide.picture };
    // On a short screen the small cases move up into the top bar, or the plant would lose about a third of its width
    const normal = sizes(row);
    const tight = normal.picture < Math.min(width, size('tray')) * 0.85;
    const best = tight ? sizes(size('space-4')) : normal;
    return { ...best, wide: false, tight, width: Math.min(width, Math.max(best.picture, size('tray'))) };
  });
  const step = $derived(plan.width + gap);
  const middle = $derived(plan.wide ? 1 : game.at);

  $effect(() => {
    if (!width || !height) return;
    fit(plan.picture, () => !!swipe?.on || pressed);
    untrack(sync);
  });

  // ---- changing the case
  const MOVED = 8; // pixels, before a touch counts as a swipe
  const ENOUGH = 110; // pixels, or a quick flick
  let swipe: { id: number; from: number; last: number; at: number; speed: number; on: boolean } | undefined;
  let pressed = false;
  let drag = $state(0);
  let dragging = $state(false);
  let gliding = $state(false);
  let slid = false;

  function go(i: number) {
    gliding = true;
    dragging = false;
    drag = 0;
    if (i === game.at || !game.cases[i]) return;
    game.at = i;
    save();
  }
  function press(event: PointerEvent) {
    slid = false;
    if (!event.isPrimary || plan.wide) return;
    swipe = { id: event.pointerId, from: event.clientX, last: event.clientX, at: performance.now(), speed: 0, on: false };
  }
  function move(event: PointerEvent) {
    if (!swipe || event.pointerId !== swipe.id) return;
    const x = event.clientX;
    if (!swipe.on) {
      if (Math.abs(x - swipe.from) < MOVED) return;
      swipe.from += Math.sign(x - swipe.from) * MOVED;
      swipe.on = slid = dragging = true;
      gliding = false;
      (event.currentTarget as Element).setPointerCapture(event.pointerId);
    }
    const time = performance.now();
    swipe.speed = 0.6 * swipe.speed + (0.4 * (x - swipe.last)) / Math.max(4, time - swipe.at);
    swipe.last = x;
    swipe.at = time;
    const far = x - swipe.from;
    const atEnd = far > 0 ? game.at === 0 : game.at === game.cases.length - 1;
    drag = atEnd ? far / 4 : Math.max(-step, Math.min(step, far));
  }
  function release(event: PointerEvent) {
    if (!swipe || event.pointerId !== swipe.id) return;
    const { on, from, at, speed: v } = swipe;
    swipe = undefined;
    if (!on) return;
    const far = event.clientX - from;
    const speed = performance.now() - at < 80 ? v : 0;
    const enough = event.type === 'pointerup' && (Math.abs(far) > ENOUGH || (Math.abs(speed) > 0.35 && speed * far > 0));
    go(enough ? Math.max(0, Math.min(game.cases.length - 1, game.at + (far < 0 ? 1 : -1))) : game.at);
  }
  const keep = () => (swipe = undefined);

  let about: PlantCase | undefined = $state();
</script>

<svelte:window onpointerdowncapture={() => (pressed = true)} onpointerupcapture={() => (pressed = false)} onpointercancelcapture={() => (pressed = false)} />

{#snippet small()}
  <div class="small">
    {#each game.cases as box, i}<SmallCase {box} index={i} current={i === game.at} onclick={() => go(i)} />{/each}
  </div>
{/snippet}

<div class="page">
  <TopBar seeds={game.seeds.length} {onseeds} {onplayer}>
    {#if plan.tight}{@render small()}{:else}<Button icon="guide" onclick={onguide}>Plants Care Guide</Button>{/if}
    {#snippet aside()}
      {#if plan.tight}<Button icon="guide" aria-label="Plants Care Guide" onclick={onguide} />{/if}
    {/snippet}
  </TopBar>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div
    class="room"
    bind:clientWidth={width}
    bind:clientHeight={height}
    onpointerdown={press}
    onpointermove={move}
    onpointerup={release}
    onpointercancel={release}
    onclickcapture={(event) => {
      // The end of a swipe is not a tap on what lies under the finger
      if (slid) event.stopPropagation();
      slid = false;
    }}
  >
    {#if width}
      {#if !plan.wide && !plan.tight}{@render small()}{/if}
      <div class={['track', { gliding }]} style:gap="{gap}px" style:transform="translateX({Math.round(width / 2 - plan.width / 2 - middle * step + drag)}px)" ontransitionend={(event) => event.target === event.currentTarget && (gliding = false)}>
        {#each game.cases as box, i}
          {const inFront = $derived(plan.wide || i === game.at)}
          <div class="unit" inert={!inFront} onpointerdowncapture={() => plan.wide && (game.at = i)}>
            <Case {box} index={i} width={plan.width} glass={plan.glass} picture={plan.picture} active={inFront && !dragging} onkeep={keep} onseeds={() => ((game.at = i), onseeds())} {onplanet} onmore={() => (about = box)} />
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>

{#if about}<PlantTray box={about} onclose={() => (about = undefined)} />{/if}

<style>
  .page {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .room {
    position: relative;
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    overflow: hidden;
    touch-action: pan-y;
  }
  .small {
    display: flex;
    justify-content: center;
    gap: var(--space-4);
  }
  .room > .small {
    flex: 1;
    align-items: center;
    padding-bottom: var(--space-4);
  }
  .track {
    display: flex;
    width: max-content;
  }
  .gliding {
    transition: transform var(--time-move) var(--pace-glide);
  }
</style>
