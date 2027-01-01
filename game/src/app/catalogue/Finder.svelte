<!-- The plants a search in the catalogue finds on a phone (children). Lies over the list. On a computer they stand in the list itself. -->
<script lang="ts">
  import type { Snippet } from 'svelte';
  import Button from '../../components/Button.svelte';
  import SectionLabel from '../../components/SectionLabel.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { say } from '../../texts.ts';

  let { inert, onback, children }: { inert: boolean; onback: () => void; children: Snippet } = $props();
</script>

<div class="finder on-grey" {inert} transition:dissolve={{ time: 'quick' }}>
  <div class="back"><Button look="outline" icon="back" onclick={onback}>{say('catalogue.back')}</Button></div>
  <SectionLabel>{say('catalogue.plants')}</SectionLabel>
  {@render children()}
</div>

<style>
  .finder {
    position: absolute;
    inset: 0;
    z-index: var(--layer-bars);
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .back {
    padding: var(--space-8);
  }
</style>
