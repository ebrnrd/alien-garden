<!-- Draws all pictures of the guide in the background, so it opens without waiting. The same wall as in the guide at the same size, but never seen. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import SignWall from './SignWall.svelte';

  /** In ms: the player's own plants come first */
  const AFTER = 2000;
  let now = $state(false);
  onMount(() => {
    const timer = setTimeout(() => (now = true), AFTER);
    return () => clearTimeout(timer);
  });
</script>

{#if now}<div inert aria-hidden="true"><SignWall ahead /></div>{/if}

<style>
  div {
    position: fixed;
    inset: var(--top-bar) 0 0;
    z-index: -1;
    display: flex;
    flex-direction: column;
    visibility: hidden;
  }
</style>
