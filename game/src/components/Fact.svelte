<!-- One line of facts in a tray: what it is at the left, its value at the right. -->
<script lang="ts">
  let { name, value }: { name: string; value: string } = $props();
</script>

<div><span>{name}</span><span>{value}</span></div>

<style>
  div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-16);
    padding: var(--space-8) 0;
    border-top: var(--line-thin) solid var(--faint);
    font: var(--text-14);
  }
</style>
