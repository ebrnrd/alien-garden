<!-- A case in small, to go there. The one in front has a solid line, the others a dashed one. Fully grown or dead: black, with only an icon. -->
<script lang="ts">
  import Icon from '../../components/Icon.svelte';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { colour, size } from '../../design/measure.ts';
  import { isHollow, isOver, type PlantCase } from '../../game/game.svelte.ts';
  import { living } from '../../game/life.svelte.ts';
  import { say } from '../../texts.ts';

  let { box, index, current, onclick }: { box: PlantCase; index: number; current: boolean; onclick: () => void } = $props();
  const alive = $derived(box.plant && living.get(box.plant.id));
  const state = $derived({ empty: say('case.isEmpty'), ready: say('case.isReady'), growing: '', grown: say('case.isGrown'), dead: say('case.isDead') }[box.stage]);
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

<button type="button" class={{ current, over: isOver(box) }} aria-label="{say('case.number', { number: index + 1 })}{state}" aria-current={current} {onclick}>
  {#if box.stage === 'grown' || box.stage === 'dead'}<Icon name={box.stage} />
  {:else if !isHollow(box)}<canvas width={SHARP * size('small-case-width')} height={SHARP * size('small-case-height')} {@attach draw} aria-hidden="true"></canvas>{/if}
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
  /* The gaps between the dashes stay open */
  .over {
    display: grid;
    place-items: center;
    background: var(--ink) padding-box;
    color: var(--paper);
  }
</style>
