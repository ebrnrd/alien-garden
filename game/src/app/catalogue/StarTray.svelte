<!-- Choosing a star on a phone. On a computer the list opens in the column at the left (PlanetColumn). -->
<script lang="ts">
  import Tray from '../../components/Tray.svelte';
  import StarList from './StarList.svelte';

  let { star, onchoose, onclose }: { star: number; onchoose: (star: number) => void; onclose: () => void } = $props();
</script>

<Tray title="Star systems" {onclose}><StarList {star} {onchoose} /></Tray>
