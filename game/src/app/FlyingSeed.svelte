<!-- A seed on its way into the seed button at the top left. Lies in the page; from: where it starts there, in pixels. -->
<script lang="ts">
  let { from, onend }: { from: { x: number; y: number }; onend: () => void } = $props();
</script>

<span style:--x="{from.x}px" style:--y="{from.y}px" onanimationend={onend}></span>

<style>
  span {
    position: absolute;
    z-index: var(--layer-panel);
    left: calc(var(--space-8) + var(--square-button) / 2 - var(--space-4));
    top: calc(var(--top-bar) / 2 - var(--space-4));
    width: var(--space-8);
    height: var(--space-8);
    background: var(--ink);
    outline: var(--line) solid var(--paper);
    animation: fly calc(2 * var(--time-move)) ease-in;
  }
  @keyframes fly {
    from {
      left: var(--x);
      top: var(--y);
    }
  }
</style>
