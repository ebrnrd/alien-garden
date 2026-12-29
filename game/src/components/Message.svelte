<!-- A short message above the bottom bar, which goes by itself. text: what it says, or nothing. onend: when its time is over.
     low: there is no bar at the bottom (sign-in, a computer), so it goes to the edge. -->
<script lang="ts">
  import { dissolve } from '../design/motion.ts';

  let { text, low = false, onend }: { text?: string; low?: boolean; onend?: () => void } = $props();
  const READ = 2200; // milliseconds

  $effect(() => {
    if (!text) return;
    const timer = setTimeout(() => onend?.(), READ);
    return () => clearTimeout(timer);
  });
</script>

<div class={['place', { low }]} role="status">
  {#if text}<p transition:dissolve={{ time: 'quick' }}>{text}</p>{/if}
</div>

<style>
  .place {
    position: fixed;
    inset: auto 0 calc(var(--bottom-bar) + var(--space-16));
    z-index: var(--layer-message);
    display: flex;
    justify-content: center;
    pointer-events: none;
  }
  .low {
    bottom: var(--space-16);
  }
  p {
    padding: var(--space-8) var(--space-12);
    background: var(--ink);
    color: var(--paper);
    border: var(--line) solid var(--paper);
    font: var(--text-14);
  }
</style>
