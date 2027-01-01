// The stars around the ship. It flies through them: they come out of the distance in the middle, get faster and larger, and pass by.
// The faster the ship, the longer the line each of them draws, so the jump is the same flight, only much faster.
import { colour } from '../../design/measure.ts';

const MOST = 480;
const chance = (i: number, n: number) => Math.abs(Math.sin(i * 91.7 + n * 37.3) * 43758.5) % 1;

/** far: how far the ship has come (1: from where a star appears to the ship). speed: how far in a second. seen: how many of them, 0 to 1 */
export function space(canvas: HTMLCanvasElement, far: number, speed: number, seen: number) {
  const context = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const [x, y] = [width / 2, height / 2];
  const count = Math.min(MOST, 120 + (width * height) / 3400) * seen;
  const tail = Math.min(0.5, speed * 0.09);
  context.fillStyle = colour('warm-grey');
  for (let i = 0; i < count; i++) {
    const way = chance(i, 1) + far;
    const turn = Math.floor(way) % 997; // each time it comes from another place
    const near = Math.max(0.004, 1 - (way % 1)); // distance to the ship
    const [a, b] = [(chance(i, 2 * turn + 2) - 0.5) * 1.1 * width, (chance(i, 2 * turn + 3) - 0.5) * 1.1 * height];
    const size = near < 0.14 ? 3 : near < 0.4 ? 2 : 1;
    const from = { x: a / (near + tail), y: b / (near + tail) };
    if (Math.abs(from.x) > x || Math.abs(from.y) > y) continue;
    const [dx, dy] = [a / near - from.x, b / near - from.y];
    // Dot by dot, so that the lines are as crisp as everything else. What has left the screen doesn't come back
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / size));
    for (let s = steps === 1 ? 1 : 0; s <= steps; s++) {
      const [px, py] = [from.x + (dx * s) / steps, from.y + (dy * s) / steps];
      if (Math.abs(px) > x || Math.abs(py) > y) break;
      context.fillRect(Math.round(x + px), Math.round(y + py), size, size);
    }
  }
}
