<!-- In the corner while a plant is looked at from closer (closer.svelte.ts): one button for each level, the closest on top and the one it is at filled, and below them the one back to the whole plant.
     loading: the picture for this level isn't ready yet. A label in the middle says so, level with the last button.
     over: so many pixels are covered from below. -->
<script lang="ts">
  import SquareButton from '../components/SquareButton.svelte';
  import { dissolve } from '../design/motion.ts';
  import { say } from '../texts.ts';
  import type { Closer } from './closer.svelte.ts';

  interface Props {
    zoom: Closer;
    loading: boolean;
    over?: number;
  }
  let { zoom, loading, over = 0 }: Props = $props();

  // Drawing the finer picture can hold up the page. The label only goes once that is over, or nobody would see it dissolve
  let waiting = $state(false);
  $effect(() => {
    if (loading) {
      waiting = true;
      return;
    }
    let frame = requestAnimationFrame(() => (frame = requestAnimationFrame(() => (waiting = false))));
    return () => cancelAnimationFrame(frame);
  });

  const LEVELS = [
    { level: 2, icon: 'fourfold', times: 4 },
    { level: 1, icon: 'twice', times: 2 },
  ] as const;
</script>

{#if zoom.zoomed}
  <div class="buttons" style:--over="{over}px" transition:dissolve={{ time: 'quick' }}>
    {#each LEVELS as { level, icon, times } (level)}
      <div class="on-grey"><SquareButton {icon} look={zoom.level === level ? 'chosen' : 'outline'} label={say('other.closer', { times })} aria-pressed={zoom.level === level} onclick={() => zoom.to(level)} /></div>
    {/each}
    <div class="on-grey"><SquareButton icon="out" label={say('other.whole')} onclick={() => zoom.back()} /></div>
  </div>
{/if}
{#if zoom.zoomed && waiting}
  <p class="on-black" role="status" style:--over="{over}px" transition:dissolve>{say('other.loading')}</p>
{/if}

<style>
  .buttons {
    position: absolute;
    right: var(--space-12);
    bottom: calc(var(--space-12) + var(--over));
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }
  p {
    position: absolute;
    left: 50%;
    bottom: calc(var(--space-12) + var(--over));
    display: grid;
    place-items: center;
    height: var(--square-button);
    padding: 0 var(--space-12);
    border: var(--line) solid var(--ink);
    font: var(--text-14);
    translate: -50% 0;
    pointer-events: none;
  }
</style>
