<!-- Water falling into a case while it is poured. The last drops still land after the finger lets go. -->
<script lang="ts">
  import { colour } from '../../design/measure.ts';
  import { isCalm } from '../../design/motion.ts';
  import { dots } from '../../engine/pictures.ts';

  let { width, height, on }: { width: number; height: number; on: boolean } = $props();
  const PER_SECOND = 70;
  const SPEED = 1.1; // of the height, per second, when a drop starts to fall
  const PULL = 2.4;
  const LONG = 5; // dots

  let canvas: HTMLCanvasElement;
  let drops: { x: number; y: number; speed: number }[] = [];
  let frame = 0;
  let last = 0;
  let due = 0;

  function fall(time: number) {
    const passed = Math.min(0.05, (time - last) / 1000);
    last = time;
    const context = canvas.getContext('2d')!;
    const { width: W, height: H } = canvas;
    context.clearRect(0, 0, W, H);
    if (on)
      for (due += passed * PER_SECOND; due >= 1; due--) drops.push({ x: Math.floor(Math.random() * W), y: -Math.random() * 0.1, speed: SPEED });
    context.fillStyle = colour('black');
    drops = drops.filter((drop) => {
      drop.speed += PULL * passed;
      drop.y += drop.speed * passed;
      context.fillRect(drop.x, Math.round(drop.y * H) - LONG, 1, LONG);
      return drop.y < 1;
    });
    frame = on || drops.length ? requestAnimationFrame(fall) : 0;
    if (!frame) context.clearRect(0, 0, W, H);
  }
  $effect(() => {
    if (!on || frame || isCalm()) return;
    last = performance.now();
    frame = requestAnimationFrame(fall);
  });
  $effect(() => () => cancelAnimationFrame(frame));
  const { size } = $derived(dots(width));
</script>

<canvas bind:this={canvas} width={Math.round(width / size)} height={Math.round(height / size)} style:width="{width}px" style:height="{height}px" aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    left: 0;
    top: 0;
    pointer-events: none;
    image-rendering: pixelated;
  }
</style>
