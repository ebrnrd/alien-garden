<!-- Something to type: a label, a line to write on, and a hint below. problem: takes the place of the hint, with a mark in front, so nothing moves. -->
<script lang="ts">
  import type { HTMLInputAttributes } from 'svelte/elements';

  interface Props extends Omit<HTMLInputAttributes, 'value'> {
    label: string;
    value?: string;
    hint?: string;
    problem?: string;
  }
  let { label, value = $bindable(''), hint = '', problem, ...rest }: Props = $props();
  const id = $props.id();
</script>

<div class={['field', { wrong: problem }]}>
  <label for={id}>{label}</label>
  <input type="text" {...rest} {id} bind:value aria-invalid={!!problem} aria-describedby="{id}-hint" />
  <p id="{id}-hint" aria-live="polite">{#if problem}<span class="mark" aria-hidden="true">!</span>{/if}{problem ?? hint}</p>
</div>

<style>
  label {
    display: block;
    font: var(--text-12);
  }
  input {
    appearance: none;
    display: block;
    width: 100%;
    height: var(--touch);
    padding: 0;
    border: 0;
    border-bottom: var(--line) solid var(--ink);
    background: none;
    /* Not smaller: below 16 px an iPhone zooms the whole page in when a field is tapped */
    font: var(--text-16);
  }
  input:focus-visible,
  .wrong input {
    outline: 0;
    border-bottom-width: calc(2 * var(--line));
  }
  input::placeholder {
    color: var(--quiet);
    opacity: 1;
  }
  /* Browsers paint what they fill in themselves light blue */
  input:autofill {
    box-shadow: inset 0 0 0 var(--touch) var(--paper);
    -webkit-text-fill-color: var(--ink);
    caret-color: var(--ink);
  }
  /* Two lines of room, so a longer problem doesn't push anything. Where the field is wide, the page sets less: --hint-room */
  p {
    display: flex;
    gap: var(--space-8);
    min-height: var(--hint-room, calc(2 * var(--space-16) + var(--space-8)));
    padding-top: var(--space-8);
    font: var(--text-12);
    color: var(--quiet);
  }
  .wrong p {
    color: var(--ink);
  }
  .mark {
    flex: none;
    align-self: flex-start;
    width: var(--icon-small);
    background: var(--ink);
    color: var(--paper);
    text-align: center;
  }
</style>
