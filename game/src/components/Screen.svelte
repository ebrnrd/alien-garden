<!-- A page that covers everything, bars too, for a moment that wants all the attention. Show it with {#if}. oncancel: Escape was pressed.
     What it shows has to come and go by itself, with transitions that are |global. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { dissolve } from '../design/motion.ts';

  let { label, oncancel, children }: { label: string; oncancel?: () => void; children: Snippet } = $props();

  // As a dialog of the browser, it keeps the keyboard inside and gives it back afterwards
  const open = (dialog: HTMLDialogElement) => {
    dialog.showModal();
    return () => dialog.close();
  };
</script>

<dialog
  aria-label={label}
  {@attach open}
  oncancel={(event) => {
    event.preventDefault();
    oncancel?.();
  }}
>
  <div class="back on-grey" transition:dissolve|global></div>
  {@render children()}
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 0;
    width: 100%;
    height: 100%;
    max-width: none;
    max-height: none;
    margin: 0;
    padding: 0;
    border: 0;
    overflow: hidden;
    background: none;
    color: inherit;
  }
  dialog::backdrop {
    background: none;
  }
  .back {
    position: absolute;
    inset: 0;
  }
</style>
