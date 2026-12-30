<!-- Where a plant comes from: its star › its planet, each with its icon. Below the plant's name in the garden, the diary and the catalogue.
     onplace: shows the star in the catalogue, or its planet. Without it they are only words. large: for a wide page. -->
<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import { speciesOf } from '../game/planets.ts';

  let { species, large = false, onplace }: { species: string; large?: boolean; onplace?: (star: number, planet?: number) => void } = $props();
  const { n, p, star, planet } = $derived(speciesOf(species));
</script>

{#snippet place(icon: 'system' | 'planet', name: string, go: () => void)}
  {#if onplace}<button type="button" onclick={go}><Icon name={icon} size="small" /><span>{name}</span></button>
  {:else}<span class="words"><Icon name={icon} size="small" /><span>{name}</span></span>{/if}
{/snippet}

<div class={['home', { large }]}>
  <!-- An arrow of the design: the font's own › is a quotation mark, only as high as small letters. It stays with the star when the planet needs a line of its own -->
  <div>{@render place('system', star.name, () => onplace?.(n))}<span class="in"><Icon name="down" size="small" /></span></div>
  {@render place('planet', planet.name, () => onplace?.(n, p))}
</div>

<style>
  .home,
  .home > div {
    display: flex;
  }
  .home {
    flex-wrap: wrap;
    gap: 0 var(--space-4);
    font: var(--text-14);
  }
  .home > div {
    align-items: center;
    gap: var(--space-4);
  }
  .in {
    margin: 0 calc(-0.5 * var(--space-4)); /* the icon has room of its own around the arrow */
    rotate: -90deg;
    color: var(--quiet);
  }
  .large {
    font: var(--text-16);
  }
  button,
  .words {
    position: relative;
    display: flex;
    align-items: center;
    gap: var(--space-4);
  }
  .large button,
  .large .words {
    gap: var(--space-8);
  }
  button {
    text-decoration: underline;
    text-underline-offset: var(--space-4);
  }
  button::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-12)) 0;
  }
</style>
