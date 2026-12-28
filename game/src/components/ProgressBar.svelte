<!-- How much is discovered: a thick line for what is done, a thin one for what is left. The numbers always stand beside it in words. -->
<script lang="ts">
  interface Props {
    value: number;
    max: number;
    /** What is counted, for screen readers */
    label: string;
  }
  let { value, max, label }: Props = $props();
  const part = $derived(max > 0 ? Math.min(1, Math.max(0, value / max)) : 0);
</script>

<div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={value} style:--part={part}></div>

<style>
  div {
    position: relative;
    height: calc(2 * var(--line));
    border-top: var(--line-thin) solid var(--ink);
  }
  div::before {
    content: '';
    position: absolute;
    left: 0;
    top: calc(-1 * var(--line-thin));
    width: calc(100% * var(--part));
    height: calc(2 * var(--line));
    background: var(--ink);
    transition: width var(--time-move) var(--pace-steps);
  }
</style>
