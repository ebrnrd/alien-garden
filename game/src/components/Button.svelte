<!-- A button with words.
     solid: the normal one, with its dashed shadow (not if it is only an icon). outline: small steps like "back", on top of pictures. text: the quieter choice beside a solid one.
     disabled: can't be pressed. aria-disabled: looks the same, but can be pressed, to say why it does nothing. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import type { HTMLButtonAttributes } from 'svelte/elements';
  import type { IconName } from '../design/icons.ts';
  import Icon from './Icon.svelte';
  import Shadow from './Shadow.svelte';

  interface Props extends HTMLButtonAttributes {
    look?: 'solid' | 'outline' | 'text';
    size?: 'normal' | 'medium' | 'large';
    icon?: IconName;
    /** Takes the whole width it can get */
    wide?: boolean;
    /** Without words it needs an aria-label */
    children?: Snippet;
  }
  let { look = 'solid', size = 'normal', icon, wide = false, children, ...rest }: Props = $props();
  const off = $derived(rest.disabled || rest['aria-disabled'] === true);
</script>

<button type="button" {...rest} class={[look, size, { wide, off }]}>
  {#if icon}<Icon name={icon} size={look === 'outline' ? 'small' : 'normal'} />{/if}
  {#if children}<span>{@render children()}</span>{/if}
  {#if look === 'solid' && children && !off}<Shadow />{/if}
</button>

<style>
  button {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    min-height: var(--icon-large);
    padding: 0 var(--space-8);
    font: var(--text-14);
    white-space: nowrap;
    transition: translate var(--time-press);
  }
  /* easier to hit than it looks */
  button::before {
    content: '';
    position: absolute;
    inset: 50% 0 auto;
    height: max(100%, var(--touch));
    translate: 0 -50%;
  }
  button:active:not(.off) {
    translate: 0 var(--line);
  }
  .solid {
    background: var(--ink);
    color: var(--paper);
  }
  .outline {
    min-height: 0;
    padding: var(--space-2) var(--space-8) var(--space-2) var(--space-4);
    background: var(--paper);
    border: var(--line) solid var(--ink);
  }
  .text span {
    text-decoration: underline dotted;
    text-underline-offset: var(--space-4);
  }
  .medium {
    min-height: var(--button-medium);
    font: var(--text-16);
  }
  .large {
    min-height: var(--button-large);
    padding: 0 var(--space-16);
    font: var(--text-16);
    text-transform: uppercase;
  }
  .wide {
    display: flex;
    width: 100%;
  }
  .off {
    background: none;
    color: var(--quiet);
    cursor: default;
  }
  .solid.off {
    box-shadow: inset 0 0 0 var(--line-thin) var(--faint);
  }
</style>
