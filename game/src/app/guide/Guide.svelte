<!-- The care guide: what do I see on my plant, and what could it be? Covers everything, because the player's own plant is not to be compared with it at a glance: they have to remember.
     It always opens on the leaves, so every visit starts with the question. Swiping sideways brings the next part. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Screen from '../../components/Screen.svelte';
  import SquareButton from '../../components/SquareButton.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { PARTS, type Sign } from '../../game/guide.ts';
  import SignPage from './SignPage.svelte';
  import SignWall from './SignWall.svelte';
  import { say } from '../../texts.ts';

  let { onclose }: { onclose: () => void } = $props();

  let at = $state(0);
  let sign: Sign | undefined = $state.raw();
  let width = $state(0);
  let wide = $state(false);
  /** Too narrow for the title in its normal size on one line */
  const narrow = $derived(width < 380);
</script>

<Screen label={say('case.guide')} oncancel={() => (sign ? (sign = undefined) : onclose())}>
  <div class="guide" transition:dissolve|global>
    <header>
      {#if sign}<Button look="outline" icon="back" onclick={() => (sign = undefined)}>{say('guide.back')}</Button>{:else}<h1 class={{ narrow }}>{say('guide.title')}</h1>{/if}
      <SquareButton look="plain" icon="close" label={say('guide.close')} onclick={onclose} />
    </header>
    <div class="body" bind:clientWidth={width}>
      <div class="wall" inert={!!sign}>
        <SignWall bind:at bind:wide onsign={(x) => (sign = x)} keys={!sign} />
      </div>
      <!-- The pages of these signs, drawn in the background while the player is still looking -->
      {#if width}{#each PARTS[at].signs as x (x.id)}<div class="page ahead" inert aria-hidden="true"><SignPage sign={x} {wide} ahead /></div>{/each}{/if}
      {#if sign}<div class="page on-grey" transition:dissolve><SignPage {sign} {wide} /></div>{/if}
    </div>
  </div>
</Screen>

<style>
  .guide,
  .page {
    position: absolute;
    inset: 0;
  }
  .guide,
  .wall {
    display: flex;
    flex-direction: column;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: var(--top-bar);
    padding: 0 var(--space-8);
  }
  h1 {
    padding-left: var(--space-8);
    font: var(--text-20);
  }
  .narrow {
    font: var(--text-16);
  }
  .body {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .wall {
    height: 100%;
  }
  .ahead {
    visibility: hidden;
    z-index: -1;
  }
</style>
