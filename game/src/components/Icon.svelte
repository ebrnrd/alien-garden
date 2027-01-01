<!-- An icon of the design, in the colour of the text around it.
     Give it a label only if no text beside it says the same. -->
<script lang="ts">
  import { ICONS, type IconName } from '../design/icons.ts';

  interface Props {
    name: IconName;
    size?: 'small' | 'normal' | 'large' | 'lines';
    label?: string;
  }
  let { name, size = 'normal', label }: Props = $props();
  const icon = $derived(ICONS[name]);
</script>

<svg class={size} viewBox="0 0 {icon[0]} {icon[0]}" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
  {#each icon[1] as [x, y, path]}
    <path transform="translate({x} {y})" d={path} />
  {/each}
</svg>

<style>
  svg {
    display: block;
    flex: none;
    width: var(--icon);
    height: var(--icon);
    fill: currentColor;
    fill-rule: evenodd;
  }
  .small {
    width: var(--icon-small);
    height: var(--icon-small);
  }
  .large {
    width: var(--icon-large);
    height: var(--icon-large);
  }
  .lines {
    width: var(--icon-lines);
    height: var(--icon-lines);
  }
</style>
