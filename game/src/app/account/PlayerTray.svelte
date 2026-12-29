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

  interface Props {
    onclose: () => void;
    onleave: () => void;
    ondelete: () => void;
    /** Opens the buttons for testing. They go away with the test version */
    ontest: () => void;
  }
  let { onclose, onleave, ondelete, ontest }: Props = $props();

  type View = 'menu' | 'privacy' | 'delete';
  const TITLES: Record<View, string | undefined> = { menu: undefined, privacy: 'Privacy', delete: 'Delete your account?' };
  let view: View = $state('menu');
  let views: HTMLElement;
  // Once the account is gone, its name stays until the tray has closed
  const name = account.username;
  const email = account.email;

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
      <Fact name="Email" value={email} />
      <div class="row"><Switch on={account.reminder} onchange={remind}>Email me when a new star system arrives</Switch></div>
      {@render row('Privacy', () => show('privacy'), 'privacy')}
      {@render row('Delete account', () => show('delete'), 'delete')}
      {@render row('For testing', ontest)}
      <div class="buttons"><Button size="large" wide onclick={onleave}>Sign out</Button></div>
    </div>
    <div class={{ open: view === 'privacy' }}>
      <p>This is a test version. The game sends nothing: your email address, your username and your plants stay in this browser.</p>
      <p>Once people play together, others will see your username, the plants you completed, and the names you propose for plants. Never your email address.</p>
      <div class="buttons"><Button size="large" wide onclick={() => show('menu')}>Back</Button></div>
    </div>
    <div class={{ open: view === 'delete' }}>
      <p>Your email address, your username, your seeds, and all plants in your cases, diary and garden are deleted. This can't be undone.</p>
      <div class="buttons">
        <Button size="large" wide onclick={() => show('menu')}>Keep my account</Button>
        <Button size="large" look="text" wide onclick={ondelete}>Delete it for good</Button>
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
