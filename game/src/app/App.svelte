<!-- The game. Empty until the laboratory is built; the pages will stand between the two bars. -->
<script lang="ts">
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import TopBar from '../components/TopBar.svelte';

  let place: Place = $state('plants');
</script>

<div class="app">
  <TopBar seeds={0} />
  <main></main>
  <BottomBar current={place} ongo={(next) => (place = next)} />
</div>

<style>
  .app {
    display: grid;
    grid-template-rows: auto 1fr auto;
    height: 100dvh;
  }
  main {
    min-height: 0;
    overflow: auto;
  }
</style>
