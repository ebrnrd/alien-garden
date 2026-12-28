<!-- A button that is only an icon in a square, such as seeds and player in the top bar. badge: a number at its corner.
     flat: without the dashed shadow, as in the top bar. -->
<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { IconName } from '../design/icons.ts';
  import Icon from './Icon.svelte';
  import Shadow from './Shadow.svelte';

  interface Props extends HTMLButtonAttributes {
    icon: IconName;
    /** What it does, for screen readers */
    label: string;
    badge?: number;
    flat?: boolean;
  }
  let { icon, label, badge, flat = false, ...rest }: Props = $props();
</script>

<button type="button" {...rest} aria-label={badge === undefined ? label : `${label}: ${badge}`}>
  <Icon name={icon} />
  {#if !flat}<Shadow />{/if}
  {#if badge !== undefined}<span class="badge">{badge}</span>{/if}
</button>

<style>
  button {
    position: relative;
    display: grid;
    place-items: center;
    flex: none;
    width: var(--square-button);
    height: var(--square-button);
    border: var(--line) solid var(--ink);
    transition: translate var(--time-press);
  }
  button::before {
    content: '';
    position: absolute;
    inset: calc((var(--square-button) - var(--touch)) / 2 - var(--line));
  }
  button:active {
    translate: 0 var(--line);
  }
  button > :global(.shadow) {
    top: calc(100% + var(--line));
    left: calc(-1 * var(--line));
    right: calc(-1 * var(--line));
  }
  .badge {
    position: absolute;
    left: calc(100% - var(--space-8));
    top: calc(100% - var(--space-8));
    min-width: var(--icon-small);
    background: var(--ink);
    color: var(--paper);
    font: var(--text-12);
    text-align: center;
  }
</style>
