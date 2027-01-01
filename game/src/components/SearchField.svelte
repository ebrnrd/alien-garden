<!-- A search: icon, words and a line under them. -->
<script lang="ts">
  import Icon from './Icon.svelte';
  let { value = $bindable(''), label }: { value?: string; label: string } = $props();
</script>

<label>
  <Icon name="search" />
  <span class="unseen">{label}</span>
  <input type="search" bind:value placeholder={label} autocomplete="off" spellcheck="false" />
</label>

<style>
  label {
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }
  input {
    appearance: none;
    flex: 1;
    min-width: 0;
    height: var(--icon-large);
    padding: 0;
    border: 0;
    border-bottom: var(--line) solid var(--ink);
    background: none;
    /* Not smaller: below 16 px an iPhone zooms the whole page in when a field is tapped */
    font: var(--text-16);
  }
  input:focus-visible {
    outline: 0;
    border-bottom-width: calc(2 * var(--line));
  }
  input::placeholder {
    color: var(--ink);
    opacity: 1;
  }
  input::-webkit-search-cancel-button {
    display: none;
  }
</style>
