<!-- A panel that comes up from the bottom edge, over everything. Closed by its cross, by a tap beside it or with Escape.
     Show it with {#if}. footer: its buttons, always in view. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { dissolve, rise } from '../design/motion.ts';
  import Icon from './Icon.svelte';

  interface Props {
    title: string;
    onclose: () => void;
    children: Snippet;
    footer?: Snippet;
  }
  let { title, onclose, children, footer }: Props = $props();
  const id = $props.id();

  // As a dialog of the browser, it keeps the keyboard inside and gives it back afterwards
  const open = (dialog: HTMLDialogElement) => {
    dialog.showModal();
    return () => dialog.close();
  };
</script>

<dialog
  aria-labelledby={id}
  {@attach open}
  oncancel={(event) => {
    event.preventDefault();
    onclose();
  }}
>
  <div class="veil" transition:dissolve|global={{ time: 'quick' }} onclick={onclose} aria-hidden="true"></div>
  <section class="on-grey" transition:rise|global>
    <header>
      <h2 {id}>{title}</h2>
      <button type="button" aria-label="Close" onclick={onclose}><Icon name="cross" /></button>
    </header>
    <div class="content">{@render children()}</div>
    {#if footer}<footer>{@render footer()}</footer>{/if}
  </section>
</dialog>

<style>
  dialog {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    align-items: center;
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
  .veil {
    position: absolute;
    inset: 0;
    background: var(--veil);
  }
  section {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: var(--tray);
    max-height: 85%;
    border-top: var(--line) solid var(--ink);
  }
  header {
    display: flex;
    align-items: center;
    padding: var(--space-8) var(--space-4) 0 var(--space-16);
  }
  h2 {
    flex: 1;
    min-width: 0;
    font: var(--text-20);
  }
  header button {
    display: grid;
    place-items: center;
    width: var(--touch);
    height: var(--touch);
  }
  .content {
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    padding: var(--space-8) var(--space-16) var(--space-16);
  }
  footer {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    padding: 0 var(--space-16) var(--space-24);
  }
</style>
