<!-- The night sky behind the title, turning slowly around one point as in a film of a whole night: every star draws a short arc behind it, in single dots that thin out.
     x, y: that point, in parts of the box. Takes the colour of its surface, held back so that it stays behind everything. Fills its box. Stands still for whoever wants less motion. -->
<script lang="ts">
  import { isCalm, ORDER } from '../../design/motion.ts';

  let { x, y }: { x: number; y: number } = $props();
  const ROOM = 3400; // dots of sky for each star
  const TURN = (1.1 * Math.PI) / 180; // in a second
  const TRAIL = (13 * Math.PI) / 180; // the longest arc
  const EACH = 1000 / 15; // milliseconds between two pictures. It turns slowly, and the plant needs the time more

  let canvas: HTMLCanvasElement;
  let width = $state(0);
  let height = $state(0);

  $effect(() => {
    if (!width || !height) return;
    const size = Math.max(1, Math.round(devicePixelRatio)) / devicePixelRatio;
    const [W, H] = [Math.round(width / size), Math.round(height / size)];
    [canvas.width, canvas.height] = [W, H];
    const context = canvas.getContext('2d')!;
    const [cx, cy] = [x * W, y * H];
    const far = Math.hypot(Math.max(cx, W - cx), Math.max(cy, H - cy));
    // Evenly over the whole circle that passes through the picture
    const stars = Array.from({ length: Math.round((Math.PI * far * far) / ROOM) }, () => ({
      away: far * Math.sqrt(Math.random()),
      at: 2 * Math.PI * Math.random(),
      bright: 0.25 + 0.6 * Math.random() ** 3,
      large: Math.random() < 0.07,
    }));
    context.fillStyle = getComputedStyle(canvas).color;
    context.fillRect(0, 0, 1, 1);
    const [colour] = new Uint32Array(context.getImageData(0, 0, 1, 1).data.buffer);
    const image = context.createImageData(W, H);
    const dots = new Uint32Array(image.data.buffer);
    const put = (u: number, v: number) => {
      if (u >= 0 && v >= 0 && u < W && v < H) dots[v * W + u] = colour;
    };
    function draw(turned: number) {
      dots.fill(0);
      for (const { away, at, bright, large } of stars) {
        const head = at + turned;
        const steps = Math.max(1, Math.round(away * TRAIL));
        for (let i = 0; i < steps; i++) {
          const angle = head - i / Math.max(1, away);
          const [u, v] = [Math.round(cx + away * Math.cos(angle)), Math.round(cy + away * Math.sin(angle))];
          if (!i || bright * (1 - i / steps) * 16 > ORDER[(v & 3) * 4 + (u & 3)] + 0.5) put(u, v);
          if (!i && large) [[1, 0], [0, 1], [1, 1]].forEach(([du, dv]) => put(u + du, v + dv));
        }
      }
      context.putImageData(image, 0, 0);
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
    color: var(--quiet);
    image-rendering: pixelated;
  }
</style>
