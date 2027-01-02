<!-- One sign: a healthy plant beside the same plant with the sign, and everything it could be. It never says which one is right.
     ahead: only its pictures are drawn, in the background. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import SectionLabel from '../../components/SectionLabel.svelte';
  import type { Sign } from '../../game/guide.ts';
  import SignPicture from './SignPicture.svelte';
  import { say } from '../../texts.ts';

  let { sign, wide, ahead = false }: { sign: Sign; wide: boolean; ahead?: boolean } = $props();
</script>

<div class={['sign', { wide }]}>
  <div class="pair">
    <figure>
      <div class="picture"><SignPicture guide={sign.picture} healthy {ahead} /></div>
      <figcaption>{say('guide.healthy')}</figcaption>
    </figure>
    <figure>
      <div class="picture"><SignPicture guide={sign.picture} {ahead} /></div>
      <figcaption class="on-black">{sign.name}</figcaption>
    </figure>
  </div>
  <section>
    <SectionLabel>{say('guide.causes')}</SectionLabel>
    <ul>
      {#each sign.causes as { name, icon } (name)}<li><Icon name={icon} />{name}</li>{/each}
    </ul>
  </section>
</div>

<style>
  .sign {
    display: flex;
    flex-direction: column;
    height: 100%;
    overflow: hidden auto;
    border-top: var(--line) solid var(--ink);
    container-type: size;
  }
  /* As high as a case would be, or lower if the list needs the room */
  .pair {
    flex: 0 1 70cqw;
    min-height: 35cqh;
    display: grid;
    grid-template-columns: 1fr 1fr;
    border-bottom: var(--line) solid var(--ink);
  }
  figure {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    margin: 0;
  }
  figure + figure {
    border-left: var(--line) solid var(--ink);
  }
  .picture {
    flex: 1;
    min-height: 0;
  }
  figcaption {
    display: flex;
    align-items: center;
    min-height: var(--touch);
    padding: var(--space-4) var(--space-8);
    border-top: var(--line) solid var(--ink);
    font: var(--text-14);
  }
  figcaption.on-black {
    border-color: var(--paper);
  }
  section {
    flex: none;
  }
  ul {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  li {
    display: flex;
    align-items: center;
    gap: var(--space-12);
    padding: var(--space-8) var(--space-16);
    border-bottom: var(--line-thin) solid var(--ink);
    font: var(--text-16);
  }
  .wide .pair {
    flex-basis: 45cqw;
  }
</style>
