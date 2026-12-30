<!-- The player's menu: who is signed in, the one reminder there is, privacy, deleting the account, signing out.
     Its parts lie on top of each other, so the tray is always as high as the highest one and nothing jumps. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Fact from '../../components/Fact.svelte';
  import Icon from '../../components/Icon.svelte';
  import Switch from '../../components/Switch.svelte';
  import Tray from '../../components/Tray.svelte';
  import { account, remind } from '../../game/account.svelte.ts';
  import { SLOW } from '../../game/mode.ts';
  import { testData } from '../../game/slow.svelte.ts';
  import { say } from '../../texts.ts';

  interface Props {
    onclose: () => void;
    onleave: () => void;
    ondelete: () => void;
    /** Opens the buttons for testing. They go away with the test version */
    ontest: () => void;
  }
  let { onclose, onleave, ondelete, ontest }: Props = $props();

  type View = 'menu' | 'privacy' | 'delete';
  const TITLES: Record<View, string | undefined> = { menu: undefined, privacy: say('player.privacy'), delete: say('player.deleteTitle') };
  let view: View = $state('menu');
  let views: HTMLElement;
  // Once the account is gone, its name stays until the tray has closed
  const name = account.username;
  const email = account.email;

  // Only in the slow test
  const COPY = 'Copy test data';
  let copied = $state(COPY);
  async function copy() {
    const text = testData();
    let ok = true;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const area = document.createElement('textarea');
      area.value = text;
      document.body.append(area);
      area.select();
      ok = document.execCommand('copy');
      area.remove();
    }
    copied = ok ? 'Copied' : 'Copying failed';
    setTimeout(() => (copied = COPY), 2000);
  }

  async function show(next: View) {
    const before = view;
    view = next;
    await tick();
    // The keyboard goes along, and back to where it came from
    (views.querySelector(next === 'menu' ? `[data-to='${before}']` : '.open button') as HTMLElement | null)?.focus();
  }
</script>

{#snippet row(name: string, onclick: () => void, to?: View)}
  <button type="button" class="row" data-to={to} {onclick}><span>{name}</span><span class="on"><Icon name="down" /></span></button>
{/snippet}

<Tray title={TITLES[view] ?? name} side="right" {onclose}>
  <div class="views" bind:this={views}>
    <div class={{ open: view === 'menu' }}>
      <Fact name={say('player.email')} value={email} />
      <div class="row"><Switch on={account.reminder} onchange={remind}>{say('player.remind')}</Switch></div>
      {@render row(say('player.privacy'), () => show('privacy'), 'privacy')}
      {@render row(say('player.delete'), () => show('delete'), 'delete')}
      {#if SLOW}{@render row(copied, copy)}{:else}{@render row('For testing', ontest)}{/if}
      <div class="buttons"><Button size="large" wide onclick={onleave}>{say('player.signOut')}</Button></div>
    </div>
    <div class={{ open: view === 'privacy' }}>
      <p>{say('player.privacyTest')}</p>
      <p>{say('player.privacyLater')}</p>
      <div class="buttons"><Button size="large" wide onclick={() => show('menu')}>{say('player.back')}</Button></div>
    </div>
    <div class={{ open: view === 'delete' }}>
      <p>{say('player.deleteText')}</p>
      <div class="buttons">
        <Button size="large" wide onclick={() => show('menu')}>{say('player.keep')}</Button>
        <Button size="large" look="text" wide onclick={ondelete}>{say('player.sure')}</Button>
      </div>
    </div>
  </div>
</Tray>

<style>
  .views {
    display: grid;
  }
  .views > div {
    grid-area: 1 / 1;
    display: flex;
    flex-direction: column;
    min-width: 0;
    visibility: hidden;
  }
  .views > .open {
    visibility: visible;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-16);
    min-height: var(--touch);
    border-top: var(--line-thin) solid var(--faint);
    font: var(--text-14);
  }
  .on {
    display: flex;
    rotate: -90deg;
  }
  p {
    padding-bottom: var(--space-12);
    font: var(--text-14);
  }
  .buttons {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    margin-top: auto;
    padding: var(--space-16) 0 var(--space-8);
  }
</style>
