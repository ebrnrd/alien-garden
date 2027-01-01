<!-- How much of something, in small squares: so many are filled, the rest are hollow. Its name stands before them, without a box. -->
<script lang="ts">
  interface Props {
    name: string;
    value: number;
    max: number;
    /** The same in words, for screen readers */
    label: string;
  }
  let { name, value, max, label }: Props = $props();
</script>

<div role="img" aria-label={label}>
  <span>{name}</span>
  {#each { length: max } as _, i}<i class={{ filled: i < value }}></i>{/each}
</div>

<style>
  div {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    font: var(--text-14);
  }
  span {
    margin-right: var(--space-4);
  }
  i {
    width: var(--space-12);
    height: var(--space-12);
    border: var(--line-thin) solid var(--ink);
  }
  .filled {
    background: var(--ink);
  }
</style>
