<!-- The bottom row of a case: all settings with the water in the middle, or the one that is being changed, or one button when nothing is left to set. -->
<script lang="ts">
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import SettingTile from '../../components/SettingTile.svelte';
  import Slider from '../../components/Slider.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { clear, isOver, settle, type PlantCase } from '../../game/game.svelte.ts';
  import { SETTINGS, wetness, type Setting } from '../../game/settings.ts';
  import { say } from '../../texts.ts';

  interface Props {
    box: PlantCase;
    /** False while another case is in front: then an open setting closes */
    active: boolean;
    onpour: (down: boolean) => void;
    /** The player completes a fully grown plant */
    oncomplete: () => void;
  }
  let { box, active, onpour, oncomplete }: Props = $props();

  let open: Setting | undefined = $state();
  let before = 0;
  $effect(() => {
    if (!active || isOver(box)) open = undefined;
  });
  function choose(setting: Setting) {
    before = box.settings[setting];
    open = setting;
  }
  function done(setting: Setting) {
    settle(box, setting, before);
    before = box.settings[setting];
  }
</script>

{#snippet tile(setting: Setting, onclick: () => void)}
  {const { name, icon, show } = $derived(SETTINGS[setting])}
  <SettingTile {icon} label={name} value={show(box.settings[setting])} {onclick} />
{/snippet}

<div class="row">
  {#if isOver(box)}
    <div class="end" in:dissolve>
      <Button size="large" wide onclick={() => (box.stage === 'dead' ? clear(box) : oncomplete())}>{box.stage === 'dead' ? say('case.clear') : say('case.complete')}</Button>
    </div>
  {:else if open}
    {const setting = $derived(open)}
    {const { name, min, max, show } = $derived(SETTINGS[setting])}
    <div class="one" in:dissolve={{ time: 'quick' }}>
      {@render tile(setting, () => (open = undefined))}
      <Slider label={name} {min} {max} bind:value={box.settings[setting]} text={show(box.settings[setting])} onsettle={() => done(setting)} />
      <button type="button" class="done" aria-label={say('case.done')} onclick={() => (open = undefined)}><Icon name="check" size="large" /></button>
    </div>
  {:else}
    <div class="all" in:dissolve={{ time: 'quick' }}>
      {@render tile('temperature', () => choose('temperature'))}
      {@render tile('light', () => choose('light'))}
      <SettingTile icon="water" label={say('case.pour')} value={wetness(box.water)} onhold={onpour} />
      {@render tile('humidity', () => choose('humidity'))}
      {@render tile('soil', () => choose('soil'))}
    </div>
  {/if}
</div>

<style>
  .row {
    height: var(--case-settings);
  }
  .all,
  .one {
    display: grid;
    height: 100%;
    padding-bottom: var(--space-4);
  }
  .all {
    grid-template-columns: 1fr 1fr 1.2fr 1fr 1fr;
  }
  .one {
    grid-template-columns: 1fr 3.4fr 0.9fr;
    align-items: center;
  }
  .done {
    display: grid;
    place-items: center;
    height: 100%;
  }
  .end {
    padding: var(--space-4) var(--space-12) 0;
  }
</style>
