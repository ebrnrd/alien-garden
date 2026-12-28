<!-- The pencil at the right of a plant's name: its name can still be voted on. -->
<script lang="ts">
  import Icon from './Icon.svelte';
  let { onclick }: { onclick?: () => void } = $props();
</script>

<button type="button" aria-label="Vote on its name" {onclick}><Icon name="pencil" size="small" /></button>

<style>
  button {
    position: relative;
    flex: none;
  }
  button::before {
    content: '';
    position: absolute;
    inset: calc((var(--icon-small) - var(--touch)) / 2);
  }
</style>
