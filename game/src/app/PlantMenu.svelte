<!-- The menu behind a plant's three dots, in the laboratory and the garden. Like a Tray, but inside the box it stands in: it lies over everything in it.
     Closed by its cross, by a press anywhere beside it or with Escape. Show it with {#if}. children: its buttons.
     top: it hangs from the top, where the dots are in the garden, and is only as wide as a tray. -->
<script lang="ts">
  import { tick, untrack, type Snippet } from 'svelte';
  import Icon from '../components/Icon.svelte';
  import { dissolve, rise } from '../design/motion.ts';
  import { say } from '../texts.ts';

  let { name, top = false, onclose, children }: { name: string; top?: boolean; onclose: () => void; children: Snippet } = $props();
  const id = $props.id();
  const come = untrack(() => top) ? (node: HTMLElement) => dissolve(node, { time: 'quick' }) : rise;

  // The keyboard goes on in here, and afterwards where it was
  const before = document.activeElement as HTMLElement | null;
  let panel: HTMLElement | undefined;
  const open = (node: HTMLElement) => {
    panel = node;
    node.focus();
    return () => void tick().then(() => before?.focus());
  };
  const elsewhere = (event: PointerEvent) => !panel?.contains(event.target as Node) && onclose();
</script>

<svelte:window onpointerdowncapture={elsewhere} onkeydown={(event) => event.key === 'Escape' && onclose()} />

<div class={['menu', { top }]}>
  <div class="veil" transition:dissolve|global={{ time: 'quick' }}></div>
  <div class="panel on-grey" role="dialog" aria-labelledby={id} tabindex="-1" {@attach open} transition:come|global>
    <header>
      <h2 {id}>{name}</h2>
      <button type="button" aria-label={say('other.close')} onclick={onclose}><Icon name="close" /></button>
    </header>
    <div class="buttons">{@render children()}</div>
  </div>
</div>

<style>
  .menu,
  .veil {
    position: absolute;
    inset: 0;
  }
  .menu {
    z-index: 1;
    display: flex;
    align-items: flex-end;
    overflow: hidden; /* it comes up from below the edge */
  }
  .veil {
    background: var(--veil);
  }
  .panel {
    position: relative;
    width: 100%;
    border-top: var(--line) solid var(--ink);
    background: var(--paper);
    color: var(--ink);
  }
  .top {
    align-items: flex-start;
  }
  .top .panel {
    max-width: var(--tray);
    margin: 0 auto;
    border: solid var(--ink);
    border-width: 0 var(--line) var(--line);
  }
  .panel:focus {
    outline: 0;
  }
  header {
    display: flex;
    align-items: center;
    padding: var(--space-8) var(--space-4) var(--space-8) var(--space-16);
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
  .buttons {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    padding: 0 var(--space-16) var(--space-16);
  }
</style>
