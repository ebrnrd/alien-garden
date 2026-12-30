<script lang="ts">
  import { LeafColor } from 'virtual:engine';

  let { hue }: { hue: number } = $props();
</script>

<i style:background={LeafColor.hex(0.65, LeafColor.most(0.65, hue) * 0.7, hue)}></i>{LeafColor.family(hue)}

<style>
  i { display: inline-block; width: 11px; height: 11px; margin-right: 5px; border: 1px solid #111; }
</style>
