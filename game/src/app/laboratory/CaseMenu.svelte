<!-- The menu of a growing plant: its diary, its page in the catalogue, and discarding it. Lies over everything in the case, the settings too. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import { clear, isSecret, nameOf, type PlantCase } from '../../game/game.svelte.ts';
  import { say } from '../../texts.ts';
  import PlantMenu from '../PlantMenu.svelte';

  interface Props {
    box: PlantCase;
    onclose: () => void;
    ondiary: (plant: number) => void;
    /** Opens the page of its species */
    oncatalogue: (species: string) => void;
    /** It has no page yet: nobody has discovered it */
    onsecret: () => void;
  }
  let { box, onclose, ondiary, oncatalogue, onsecret }: Props = $props();
  const secret = $derived(!!box.plant && isSecret(box.plant));
  let sure = $state(false);
</script>

<PlantMenu name={box.plant ? nameOf(box.plant) : ''} {onclose}>
  {#if sure}
    <Button size="large" wide onclick={() => (sure = false)}>{say('case.keep')}</Button>
    <!-- not by the second tap of a double tap on the button before -->
    <Button size="large" look="text" wide onclick={(event) => event.detail < 2 && clear(box)}>{say('case.sure')}</Button>
  {:else}
    <Button size="large" wide onclick={() => ondiary(box.plant!.id)}>{say('case.toDiary')}</Button>
    <Button size="large" wide aria-disabled={secret} onclick={() => (secret ? onsecret() : oncatalogue(box.plant!.key))}>{say('case.toCatalogue')}</Button>
    <Button size="large" look="text" wide onclick={() => (sure = true)}>{say('case.discard')}</Button>
  {/if}
</PlantMenu>
