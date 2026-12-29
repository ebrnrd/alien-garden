<!-- A case in small, to go there. The one in front has a solid line, the others a dashed one. A mark says that a plant is fully grown or dead. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { colour, size } from '../../design/measure.ts';
  import { isHollow, type PlantCase } from '../../game/game.svelte.ts';
  import { living } from '../../game/life.svelte.ts';

  let { box, index, current, onclick }: { box: PlantCase; index: number; current: boolean; onclick: () => void } = $props();
  const alive = $derived(box.plant && living.get(box.plant.id));
  const state = $derived({ empty: ', empty', ready: ', a seed is ready', growing: '', grown: ', fully grown', dead: ', dead' }[box.stage]);
  const SHARP = 4; // dots per pixel, for fine screens

  const draw = (canvas: HTMLCanvasElement) => {
    void alive?.changes;
    const context = canvas.getContext('2d')!;
    const { width: W, height: H } = canvas;
    const { light } = box.settings;
    context.fillStyle = colour('warm-grey');
    context.fillRect(0, 0, W, H);
    context.globalAlpha = (Math.abs(light - 50) / 50) * 0.85;
    context.fillStyle = colour(light > 50 ? 'white' : 'dusk');
    context.fillRect(0, 0, W, H);
    context.globalAlpha = 1;
    if (!alive) return;
    const from = alive.view.canvas;
    const tall = (W * CASE_HEIGHT) / CASE_WIDTH;
    const wide = (tall * from.width) / from.height; // with the room for branches on both sides
    context.imageSmoothingQuality = 'high';
    context.drawImage(from, (W - wide) / 2, H - tall, wide, tall);
  };
</script>

<button type="button" class={{ current }} aria-label="Case {index + 1}{state}" aria-current={current} {onclick}>
  {#if !isHollow(box)}<canvas width={SHARP * size('small-case-width')} height={SHARP * size('small-case-height')} {@attach draw} aria-hidden="true"></canvas>{/if}
  {#if box.stage === 'grown' || box.stage === 'dead'}<span class="mark"><Icon name={box.stage === 'grown' ? 'check' : 'cross'} size="small" /></span>{/if}
</button>

<style>
  button {
    position: relative;
    width: var(--small-case-width);
    height: var(--small-case-height);
    border: var(--line) dashed var(--ink);
  }
  .current {
    border-style: solid;
  }
  button::before {
    content: '';
    position: absolute;
    inset: calc(-1 * var(--space-4)) calc(-1 * var(--space-2));
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .mark {
    position: absolute;
    right: calc(-1 * var(--space-4));
    bottom: calc(-1 * var(--space-4));
    background: var(--ink);
    color: var(--paper);
  }
</style>
