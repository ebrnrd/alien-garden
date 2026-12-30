<!-- What the case was set to on one day. A setting that was changed opens and lists when, and from what to what. large: for a computer. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import type { IconName } from '../../design/icons.ts';
  import type { Day } from '../../game/game.svelte.ts';
  import { SETTINGS, type Setting } from '../../game/settings.ts';
  import { say } from '../../texts.ts';

  let { day, large = false }: { day: Day; large?: boolean } = $props();
  type Row = Setting | 'water';
  const ROWS: Row[] = ['temperature', 'light', 'water', 'humidity', 'soil'];
  const about = (row: Row): { name: string; icon: IconName } => (row === 'water' ? { name: say('settings.water'), icon: 'water' } : SETTINGS[row]);
  function value(row: Row) {
    if (row === 'water') return day.water;
    const { show } = SETTINGS[row];
    const [before, after] = [show(day.before[row]), show(day.after[row])];
    return before === after ? after : `${before} → ${after}`;
  }
  let open: Row | undefined = $state();
  const edits = $derived(open && day.edits[open]);
  const clock = (at: number) => new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
</script>

<div class={['settings', { large }]}>
  {#if open && edits}
    <button type="button" class="row" aria-label={say('diary.allSettings')} onclick={() => (open = undefined)}><Icon name="back" size="small" /><span>{about(open).name}</span></button>
    <ul>
      {#each edits as { at, from, text }}<li><span class="quiet">{clock(at)}</span><span>{from ? `${from} → ${text}` : text}</span></li>{/each}
    </ul>
  {:else}
    {#each ROWS as row (row)}
      {const { name, icon } = $derived(about(row))}
      <svelte:element this={day.edits[row] ? 'button' : 'div'} type={day.edits[row] ? 'button' : undefined} class="row" role={day.edits[row] ? 'button' : 'group'} aria-label="{name}: {value(row)}" onclick={day.edits[row] ? () => (open = row) : undefined}>
        <Icon name={icon} size={large ? 'large' : 'normal'} />
        <span class="value">{value(row)}</span>
        {#if day.edits[row]}<span class="arrow"><Icon name="down" size="small" /></span>{/if}
      </svelte:element>
    {/each}
  {/if}
</div>

<style>
  .settings {
    display: flex;
    flex-direction: column;
    min-width: 0;
    height: calc(5 * var(--row)); /* the same with all settings or with the changes of one */
    --row: calc(var(--icon-large) + var(--space-4));
    font: var(--text-12);
  }
  .large {
    --row: calc(var(--touch) + var(--space-4));
    font: var(--text-16);
  }
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    width: 100%;
    flex: none;
    height: var(--row);
    white-space: nowrap;
  }
  .row + .row,
  li {
    border-top: var(--line-thin) solid var(--faint);
  }
  .value {
    flex: 1;
  }
  .arrow {
    rotate: -90deg;
  }
  ul {
    flex: 1;
    min-height: 0;
    margin: 0;
    padding: 0;
    overflow: auto;
    list-style: none;
  }
  li {
    display: flex;
    justify-content: space-between;
    gap: var(--space-8);
    padding: var(--space-8) 0;
  }
  .quiet {
    color: var(--quiet);
  }
</style>
