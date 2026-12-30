<!-- A proposed name to vote for, with its share of all votes. mine: the player votes for it. Rows draw the line below themselves. -->
<script lang="ts">
  import Icon from './Icon.svelte';
  import ProgressBar from './ProgressBar.svelte';
  import { say } from '../texts.ts';

  interface Props {
    name: string;
    by: string;
    votes: number;
    /** Of all proposals together */
    all: number;
    mine?: boolean;
    onclick?: () => void;
  }
  let { name, by, votes, all, mine = false, onclick }: Props = $props();
</script>

<button type="button" aria-pressed={mine} {onclick}>
  <span class={['box', { mine }]}>{#if mine}<Icon name="check" size="small" />{/if}</span>
  <span class="words">
    <span class="line"><span class="name">{name}</span><span>{votes} {votes === 1 ? 'vote' : 'votes'}</span></span>
    <ProgressBar value={votes} max={all} label={say('naming.share')} />
    <span class="by">{say('naming.by', { name: by })}</span>
  </span>
</button>

<style>
  button {
    display: flex;
    gap: var(--space-12);
    width: 100%;
    padding: var(--space-12) var(--space-16);
    border-bottom: var(--line) solid var(--ink);
    font: var(--text-12);
  }
  button:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .box {
    display: grid;
    place-items: center;
    flex: none;
    width: var(--icon);
    height: var(--icon);
    border: var(--line) solid var(--ink);
  }
  .mine {
    background: var(--ink);
    color: var(--paper);
  }
  .words {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }
  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-8);
  }
  .name {
    font: var(--text-16);
  }
  .by {
    color: var(--quiet);
  }
</style>
