<!-- Something that is on or off, with its words at the left. On: filled, and the square at the right. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { say } from '../texts.ts';

  let { on, onchange, children }: { on: boolean; onchange?: (on: boolean) => void; children: Snippet } = $props();
</script>

<button type="button" role="switch" aria-checked={on} onclick={() => onchange?.(!on)}>
  <span>{@render children()}</span>
  <span class="state" aria-hidden="true">{on ? say('player.on') : say('player.off')}</span>
  <span class={['track', { on }]} aria-hidden="true"><span class="knob"></span></span>
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    width: 100%;
    min-height: var(--touch);
    padding: var(--space-8) 0;
    font: inherit;
  }
  span:first-child {
    flex: 1;
  }
  .track {
    flex: none;
    width: calc(2 * var(--icon));
    padding: var(--space-4);
    border: var(--line) solid var(--ink);
  }
  .knob {
    display: block;
    width: var(--icon-small);
    height: var(--icon-small);
    background: var(--ink);
    transition: translate var(--time-quick) var(--pace-steps);
  }
  .on {
    background: var(--ink);
  }
  /* The track without its lines and gaps, less the square */
  .on .knob {
    background: var(--paper);
    translate: calc(2 * var(--icon) - 2 * var(--space-4) - 2 * var(--line) - var(--icon-small));
  }
</style>
