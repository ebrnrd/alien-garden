<!-- How many tries there are and which one is open, from the first to the newest. On a wide page each has its number and can be pressed, with an arrow at both ends;
     on a phone they only tell, because the tries are swiped. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { say } from '../../texts.ts';

  let { count, at, wide, ongo }: { count: number; at: number; wide: boolean; ongo: (to: number) => void } = $props();
</script>

{#if wide}
  <div class="tries wide">
    <button type="button" class="arrow" aria-label={say('diary.earlier')} disabled={at === 0} onclick={() => ongo(at - 1)}><Icon name="back" size="small" /></button>
    {#each { length: count } as _, i}
      <button type="button" class={['number', { now: i === at }]} aria-label={say('diary.tryNumber', { number: i + 1 })} aria-current={i === at ? 'true' : undefined} onclick={() => ongo(i)}>{i + 1}</button>
    {/each}
    <button type="button" class="arrow later" aria-label={say('diary.later')} disabled={at === count - 1} onclick={() => ongo(at + 1)}><Icon name="back" size="small" /></button>
  </div>
{:else}<div class="tries" aria-hidden="true">{#each { length: count } as _, i}<span class={{ now: i === at }}></span>{/each}</div>{/if}

<style>
  .tries {
    display: flex;
    gap: var(--space-4);
    padding: var(--space-4);
    background: var(--paper);
  }
  span {
    width: var(--space-8);
    height: var(--space-8);
    border: var(--line-thin) solid var(--ink);
  }
  .wide {
    flex-wrap: wrap;
    justify-content: flex-end;
    pointer-events: auto;
  }
  button {
    display: grid;
    place-items: center;
    width: var(--icon);
    height: var(--icon);
    font: var(--text-12);
  }
  .number {
    border: var(--line) solid var(--ink);
  }
  .later > :global(svg) {
    rotate: 180deg;
  }
  .arrow:disabled {
    color: var(--faint);
  }
  .now {
    background: var(--ink);
    color: var(--paper);
  }
</style>
