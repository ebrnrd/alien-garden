<!-- The menu of a growing plant: its diary, its page in the catalogue, and discarding it. Like a Tray, but inside the case: it lies over everything in it, the settings too.
     Closed by its cross, by a press anywhere beside it or with Escape. Show it with {#if}. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import { dissolve, rise } from '../../design/motion.ts';
  import { clear, isSecret, nameOf, type PlantCase } from '../../game/game.svelte.ts';
  import { say } from '../../texts.ts';

  interface Props {
    box: PlantCase;
    onclose: () => void;
    ondiary: (plant: number) => void;
    /** Opens the page of its species */
    oncatalogue: (species: string) => void;
    /** It has no page yet: nobody has discovered it */
    onsecret: () => void;
  }
  let { box, onclose, ondiary, oncatalogue, onsecret }: Props = $props();
  const secret = $derived(!!box.plant && isSecret(box.plant));
  const id = $props.id();
  let sure = $state(false);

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

<div class="menu">
  <div class="veil" transition:dissolve|global={{ time: 'quick' }}></div>
  <div class="panel on-grey" role="dialog" aria-labelledby={id} tabindex="-1" {@attach open} transition:rise|global>
    <header>
      <h2 {id}>{box.plant ? nameOf(box.plant) : ''}</h2>
      <button type="button" aria-label={say('other.close')} onclick={onclose}><Icon name="close" /></button>
    </header>
    <div class="buttons">
      {#if sure}
        <Button size="large" wide onclick={() => (sure = false)}>{say('case.keep')}</Button>
        <!-- not by the second tap of a double tap on the button before -->
        <Button size="large" look="text" wide onclick={(event) => event.detail < 2 && clear(box)}>{say('case.sure')}</Button>
      {:else}
        <Button size="large" wide onclick={() => ondiary(box.plant!.id)}>{say('case.toDiary')}</Button>
        <Button size="large" wide aria-disabled={secret} onclick={() => (secret ? onsecret() : oncatalogue(box.plant!.key))}>{say('case.toCatalogue')}</Button>
        <Button size="large" look="text" wide onclick={() => (sure = true)}>{say('case.discard')}</Button>
      {/if}
    </div>
  </div>
</div>

<style>
  .menu,
  .veil {
    position: absolute;
    inset: 0;
  }
  .menu {
    display: flex;
    align-items: flex-end;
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
