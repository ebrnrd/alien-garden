<!-- A panel that comes up from the bottom edge, over everything. Closed by its cross, by a tap beside it or with Escape.
     Show it with {#if}.
     side: on a computer it is a sidebar instead, below the bar. The page beside it can still be used, so it closes with its cross, its button in the bar or Escape.
     footer: its buttons, always in view. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import { desktop } from '../design/desktop.ts';
  import { dissolve, rise, slide } from '../design/motion.ts';
  import Icon from './Icon.svelte';
  import { say } from '../texts.ts';

  interface Props {
    title: string;
    onclose: () => void;
    children: Snippet;
    footer?: Snippet;
    side?: 'left' | 'right';
  }
  let { title, onclose, children, footer, side }: Props = $props();
  const id = $props.id();

  // As a dialog of the browser, it keeps the keyboard inside and gives it back afterwards
  const open = (dialog: HTMLDialogElement) => {
    dialog.showModal();
    return () => dialog.close();
  };
  const aside = $derived(!!side && desktop.current);
  const beside = (dialog: HTMLDialogElement) => {
    dialog.show();
    return () => dialog.close();
  };
  // Whatever lies over everything closes first
  const key = (event: KeyboardEvent) => event.key === 'Escape' && !document.querySelector('dialog:modal') && onclose();
</script>

{#snippet inside()}
  <header>
    <h2 {id}>{title}</h2>
    <button type="button" aria-label={say('other.close')} onclick={onclose}><Icon name="close" /></button>
  </header>
  <div class="content">{@render children()}</div>
  {#if footer}<footer>{@render footer()}</footer>{/if}
{/snippet}

<svelte:window onkeydown={aside ? key : undefined} />

{#if aside}
<dialog class="aside on-grey {side}" aria-labelledby={id} {@attach beside} transition:slide|global={{ side: side! }}>{@render inside()}</dialog>
{:else}
<dialog
  class="modal"
  aria-labelledby={id}
  {@attach open}
  oncancel={(event) => {
    event.preventDefault();
    onclose();
  }}
>
  <div class="veil" transition:dissolve|global={{ time: 'quick' }} onclick={onclose} aria-hidden="true"></div>
  <section class="on-grey" transition:rise|global>
    {@render inside()}
  </section>
</dialog>
{/if}

<style>
  .modal {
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
  .modal::backdrop {
    background: none;
  }
  .veil {
    position: absolute;
    inset: 0;
    background: var(--veil);
  }
  .aside {
    position: fixed;
    inset: var(--top-bar) auto 0 0;
    z-index: var(--layer-panel);
    display: flex;
    flex-direction: column;
    width: var(--sidebar);
    height: auto;
    max-height: none;
    margin: 0;
    padding: 0;
    border: solid var(--ink);
    border-width: 0 var(--line) 0 0;
  }
  .aside.right {
    left: auto;
    right: 0;
    border-width: 0 0 0 var(--line);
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
  .aside header {
    padding: var(--space-16) var(--space-12) var(--space-8) var(--space-24);
  }
  .aside .content {
    flex: 1;
    padding: var(--space-8) var(--space-24) var(--space-24);
  }
  .aside footer {
    padding: 0 var(--space-24) var(--space-24);
  }
</style>
