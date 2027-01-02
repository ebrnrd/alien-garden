<!-- A button that is only an icon in a square, such as seeds and player in the top bar. badge: a number at its corner.
     Only an icon, so no dashed shadow. 
     outline: the normal one. solid: filled, for the one that stands out. chosen: filled, with a light outline so it shows on dark soil too, for the one of a group that is active. plain: without its outline, such as the cross that closes a page. -->
<script lang="ts">
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { IconName } from '../design/icons.ts';
  import Icon from './Icon.svelte';

  interface Props extends HTMLButtonAttributes {
    icon: IconName;
    /** What it does, for screen readers */
    label: string;
    badge?: number;
    look?: 'outline' | 'solid' | 'chosen' | 'plain';
  }
  let { icon, label, badge, look = 'outline', ...rest }: Props = $props();
</script>

<button type="button" class={look} {...rest} aria-label={badge === undefined ? label : `${label}: ${badge}`}>
  <Icon name={icon} />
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
  .solid,
  .chosen {
    background: var(--ink);
    color: var(--paper);
  }
  .chosen {
    border-color: var(--paper);
  }
  .plain {
    border-color: transparent;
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
