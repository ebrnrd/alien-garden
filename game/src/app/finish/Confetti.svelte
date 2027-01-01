<!-- Confetti from both sides, once: black squares of different sizes, each dithered as dark as it likes (user, 2027-01-01). Fills its box and lets every touch through.
     Whoever asks their device for less motion gets none. -->
<script lang="ts">
  import { colour } from '../../design/measure.ts';
  import { isCalm, ORDER } from '../../design/motion.ts';
  import { dots } from '../../engine/pictures.ts';

  let { width, height }: { width: number; height: number } = $props();

  const between = (a: number, b: number) => a + Math.random() * (b - a);

  // ---- a square with so many of 16 dots filled. The dots belong to the square, so it doesn't flicker on its way. With fewer and fewer it vanishes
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

  // Light as paper: the air stops a piece soon after the shot, then it only sinks slowly. As soon as it does, it goes dot by dot
  const AIR = 3.6;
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
      return {
        side,
        level: [3, 5, 8, 11, 16][Math.floor(Math.random() * 5)],
        wait: between(0, 0.2),
        x: left ? -side : W,
        y: between(0.45, 0.6) * H,
        // In still air a shot goes as far as its speed divided by AIR
        vx: (left ? 1 : -1) * between(0.05, 0.75) * W * AIR,
        vy: -between(0.08, 0.6) * H * AIR,
        sink: between(0.05, 0.1) * H,
        sway: between(0.01, 0.025) * H,
        turn: between(0, 6),
        pace: between(2, 4),
        left: 1, // how much of it is still there
        life: between(0.5, 1), // seconds it takes to go
      };
    });
    let last = 0;
    let frame = requestAnimationFrame(function step(time) {
      const passed = last ? Math.min(0.04, (time - last) / 1000) : 0;
      last = time;
      context.clearRect(0, 0, W, H);
      const slower = Math.exp(-AIR * passed);
      for (const p of pieces) {
        if ((p.wait -= passed) > 0) continue;
        p.vx *= slower;
        p.vy = p.sink + (p.vy - p.sink) * slower;
        p.turn += p.pace * passed;
        // It sways more the slower it flies
        p.x += (p.vx + Math.cos(p.turn) * p.sway * p.pace * Math.exp(-Math.hypot(p.vx, p.vy) / (0.2 * H))) * passed;
        p.y += p.vy * passed;
        if (p.vy > 0) p.left -= passed / p.life;
        const level = Math.ceil(p.level * p.left);
        if (level > 0) context.drawImage(square(p.side, level), Math.round(p.x), Math.round(p.y));
      }
      pieces = pieces.filter((p) => p.left > 0);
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
