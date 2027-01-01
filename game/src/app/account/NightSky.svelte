<!-- A starry sky behind the title, turning slowly around one point as in a film of a whole night. Every star is a dot or a few, in the text colour of its box.
     x, y: that point, in parts of the box. It may lie outside. Fills its box. Stands still for whoever wants less motion. -->
<script lang="ts">
  import { isCalm } from '../../design/motion.ts';

  let { x, y }: { x: number; y: number } = $props();
  const ROOM = 2600; // dots of sky for each star
  const TURN = (1.1 * Math.PI) / 180; // in a second
  const EACH = 1000 / 30; // milliseconds between two pictures

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let height = $state(0);

  $effect(() => {
    if (!width || !height) return;
    const size = Math.max(1, Math.round(devicePixelRatio)) / devicePixelRatio;
    const [W, H] = [Math.round(width / size), Math.round(height / size)];
    [canvas.width, canvas.height] = [W, H];
    const context = canvas.getContext('2d')!;
    context.fillStyle = getComputedStyle(canvas).color;
    const [cx, cy] = [x * W, y * H];
    const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    // Evenly over the whole circle that passes through the picture
    const stars = Array.from({ length: Math.round((Math.PI * far * far) / ROOM) }, () => {
      const luck = Math.random();
      return { away: far * Math.sqrt(Math.random()), at: 2 * Math.PI * Math.random(), dots: luck < 0.45 ? 1 : luck < 0.84 ? 2 : luck < 0.96 ? 3 : 4 };
    });
    function draw(turned: number) {
      context.clearRect(0, 0, W, H);
      for (const { away, at, dots } of stars) {
        const [u, v] = [Math.round(cx + away * Math.cos(at + turned)), Math.round(cy + away * Math.sin(at + turned))];
        if (u < -4 || v < -4 || u > W || v > H) continue;
        // The larger ones are round: without their corners
        if (dots < 3) context.fillRect(u, v, dots, dots);
        else {
          context.fillRect(u, v + 1, dots, dots - 2);
          context.fillRect(u + 1, v, dots - 2, dots);
        }
      }
    }
    draw(0);
    if (isCalm()) return;
    const start = performance.now();
    let last = start;
    let frame = requestAnimationFrame(function step(now) {
      if (now - last >= EACH - 2) {
        last = now;
        draw(((now - start) / 1000) * TURN);
      }
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<div bind:clientWidth={width} bind:clientHeight={height}><canvas bind:this={canvas} aria-hidden="true"></canvas></div>

<style>
  div {
    position: absolute;
    inset: 0;
    overflow: hidden;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
  }
</style>
