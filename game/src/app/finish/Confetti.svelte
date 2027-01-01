<!-- Confetti from both sides, once: black squares of different sizes, each dithered as dark as it likes (user, 2027-01-01). Fills its box and lets every touch through.
     Whoever asks their device for less motion gets none. -->
<script lang="ts">
  import { colour } from '../../design/measure.ts';
  import { isCalm, ORDER } from '../../design/motion.ts';
  import { dots } from '../../engine/pictures.ts';

  let { width, height }: { width: number; height: number } = $props();

  const between = (a: number, b: number) => a + Math.random() * (b - a);

  // ---- a square with so many of 16 dots filled. The dots belong to the square, so it doesn't flicker on its way
  const made = new Map<string, HTMLCanvasElement>();
  function square(side: number, level: number) {
    const name = `${side} ${level}`;
    let canvas = made.get(name);
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = side;
      const context = canvas.getContext('2d')!;
      context.fillStyle = colour('black');
      for (let y = 0; y < side; y++) for (let x = 0; x < side; x++) if (ORDER[(y % 4) * 4 + (x % 4)] < level) context.fillRect(x, y, 1, 1);
      made.set(name, canvas);
    }
    return canvas;
  }

  const DRAG = 1.8; // how soon a piece stops flying sideways
  function shoot(canvas: HTMLCanvasElement) {
    if (isCalm()) return;
    const { size } = dots(width);
    const [W, H] = [Math.round(width / size), Math.round(height / size)];
    [canvas.width, canvas.height] = [W, H];
    const context = canvas.getContext('2d')!;
    const count = Math.round(70 + width / 8);
    // In heights and widths of the box, per second, so it looks alike on every screen
    let pieces = Array.from({ length: count }, (_, i) => {
      const side = Math.round(between(4, 15) / size);
      const left = i % 2 === 0;
      const from = between(0.5, 0.66) * H;
      const top = between(0.02, 0.42) * H;
      const up = between(0.5, 0.85); // seconds until it is at its highest
      const pull = (2 * (from - top)) / up ** 2;
      return {
        image: square(side, [3, 5, 8, 11, 16][Math.floor(Math.random() * 5)]),
        wait: between(0, 0.3),
        x: left ? -side : W,
        y: from,
        vx: (left ? 1 : -1) * between(0.08, 0.8) * W * DRAG,
        vy: -pull * up,
        pull,
        fall: between(0.22, 0.42) * H, // paper doesn't fall faster than that
        sway: between(0.01, 0.03) * H,
        turn: between(0, 6),
        pace: between(3, 6),
      };
    });
    let last = 0;
    let frame = requestAnimationFrame(function step(time) {
      const passed = last ? Math.min(0.04, (time - last) / 1000) : 0;
      last = time;
      context.clearRect(0, 0, W, H);
      for (const p of pieces) {
        if ((p.wait -= passed) > 0) continue;
        p.vy = Math.min(p.fall, p.vy + p.pull * passed);
        p.vx *= Math.exp(-DRAG * passed);
        p.x += p.vx * passed;
        p.y += p.vy * passed;
        p.turn += p.pace * passed;
        const sway = p.vy > 0 ? Math.sin(p.turn) * p.sway * (p.vy / p.fall) : 0;
        context.drawImage(p.image, Math.round(p.x + sway), Math.round(p.y));
      }
      pieces = pieces.filter((p) => p.y < H);
      if (pieces.length) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }
</script>

<canvas {@attach shoot} aria-hidden="true"></canvas>

<style>
  canvas {
    position: absolute;
    inset: 0;
    z-index: 2;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    pointer-events: none;
  }
</style>
