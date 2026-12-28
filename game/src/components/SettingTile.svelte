<!-- One setting of a case at a glance: its icon and its value. A tap opens it.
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

<button
  type="button"
  class={{ down, holds: onhold }}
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
  <Icon name={icon} size="large" />
  <span>{value}</span>
</button>

<style>
  button {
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
