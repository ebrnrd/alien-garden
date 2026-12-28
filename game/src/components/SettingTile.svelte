<!-- One setting of a case at a glance: its icon and its value. A tap opens it. Without onclick and onhold it only shows them.
     With onhold it is for holding down instead, like water: onhold(true) when a finger is down, onhold(false) when it lets go. Meanwhile it turns around. -->
<script lang="ts">
  import type { IconName } from '../design/icons.ts';
  import Icon from './Icon.svelte';

  interface Props {
    icon: IconName;
    value: string;
    /** The name of the setting, for screen readers */
    label: string;
    onclick?: () => void;
    onhold?: (down: boolean) => void;
  }
  let { icon, value, label, onclick, onhold }: Props = $props();
  let down = $state(false);

  function hold(now: boolean) {
    if (!onhold || down === now) return;
    down = now;
    onhold(now);
  }
  const isPress = (event: KeyboardEvent) => event.key === ' ' || event.key === 'Enter';
  // If the tile leaves the page while it is held, it lets go as well
  $effect(() => () => hold(false));
</script>

{#snippet content()}
  <Icon name={icon} size="large" />
  <span>{value}</span>
{/snippet}

{#if !onclick && !onhold}
  <div class="tile" role="group" aria-label="{label}: {value}">{@render content()}</div>
{:else}
  <button
    type="button"
    class={['tile', { down, holds: onhold }]}
    aria-label="{label}: {value}"
    {onclick}
    onpointerdown={(event) => {
      if (!onhold) return;
      event.stopPropagation(); // holding is not the start of a swipe
      event.currentTarget.setPointerCapture(event.pointerId);
      hold(true);
    }}
    onpointerup={() => hold(false)}
    onpointercancel={() => hold(false)}
    onblur={() => hold(false)}
    onkeydown={(event) => {
      if (onhold && isPress(event)) {
        event.preventDefault();
        hold(true);
      }
    }}
    onkeyup={(event) => isPress(event) && hold(false)}
    oncontextmenu={(event) => onhold && event.preventDefault()}
  >
    {@render content()}
  </button>
{/if}

<style>
  .tile {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-width: 0;
    width: 100%;
    padding: var(--space-4) 0;
    white-space: nowrap;
  }
  .holds {
    touch-action: none;
    user-select: none;
    -webkit-user-select: none;
  }
  .down {
    background: var(--ink);
    color: var(--paper);
  }
</style>
