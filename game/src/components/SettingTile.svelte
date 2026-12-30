<!-- One setting of a case at a glance: its icon and its value. A tap opens it. -->
<script lang="ts">
  import type { IconName } from '../design/icons.ts';
  import Icon from './Icon.svelte';

  interface Props {
    icon: IconName;
    value: string;
    /** The name of the setting, for screen readers */
    label: string;
    onclick?: () => void;
  }
  let { icon, value, label, onclick }: Props = $props();
</script>

<button type="button" aria-label="{label}: {value}" {onclick}>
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
</style>
