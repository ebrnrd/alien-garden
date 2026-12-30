<!-- Between two stars. The old one shrinks into the distance, the new one grows from a dot on the way, and then the ship jumps:
     the stars around stretch into lines, a moment of darkness, and the new star is there, huge.
     moment: 'leave' and 'arrive' only happen if somebody is watching; onend: they are over. -->
<script lang="ts">
  import ProgressBar from '../../components/ProgressBar.svelte';
  import StarPicture from '../../components/StarPicture.svelte';
  import { colour } from '../../design/measure.ts';
  import { dissolve, isCalm } from '../../design/motion.ts';
  import { dots } from '../../engine/pictures.ts';
  import { now } from '../../game/game.svelte.ts';
  import { arrivesAt, discoveredAll, leavesAt, yours } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import Countdown from './Countdown.svelte';
  import type { Plan } from './plan.ts';
  import { say } from '../../texts.ts';

  interface Props {
    /** The star that is left */
    from: number;
    moment: 'leave' | 'travel' | 'arrive';
    plan: Plan;
    onend: () => void;
    /** Whether a star is behind the buttons at the top */
    bright: boolean;
  }
  let { from, moment, plan, onend, bright = $bindable() }: Props = $props();
  const { width, height, radius, edge } = $derived(plan);
  const old = $derived(starOf(from));
  const next = $derived(starOf(from + 1));
  const { found, all } = $derived(discoveredAll(from));
  const mine = $derived(yours(from));

  // Both stars are drawn once as whole balls and made larger or smaller from there. BALL: their radius, ROOM: around them for their borders
  const BALL = 120;
  const ROOM = 70;
  const LARGE = 44; // the radius of the nearer star on the way
  const ahead = $derived(height * 0.165); // how high the next star stands
  const behind = $derived(height * 0.6);

  let field: HTMLCanvasElement;
  let near: HTMLElement;
  let far: HTMLElement;
  let shows = $state(false); // the words
  let ready = $state(false); // the old star is drawn. Until then the page behind can be seen

  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);
  function put(star: HTMLElement, x: number, y: number, r: number) {
    if (r > LARGE) bright = Math.hypot(x, y - 45) < r; // measured at the corners
    star.style.visibility = r > 0 ? 'visible' : 'hidden';
    star.style.transform = `translate(${x}px, ${y}px) scale(${Math.max(r, 0.01) / BALL})`;
  }

  // The stars around: they drift by, and stretch before the jump
  const chance = (i: number, n: number) => Math.abs(Math.sin(i * 91.7 + n * 37.3) * 43758.5) % 1;
  const around = Array.from({ length: 220 }, (_, i) => ({ angle: chance(i, 1) * 2 * Math.PI, far: chance(i, 2), wide: chance(i, 3) > 0.8 ? 2 : 1, early: i < 70 }));
  /** drift: how far they have come. speed: 0 to 1, on the way to the jump. seen: how many of them */
  function space(drift: number, speed: number, seen: number) {
    const context = field.getContext('2d')!;
    const { width: W, height: H } = field;
    const dot = W / width;
    context.clearRect(0, 0, W, H);
    context.fillStyle = colour(speed > 0.5 ? 'white' : 'warm-grey');
    const all = Math.hypot(W, H);
    const rush = speed ** 3;
    around.forEach(({ angle, far: at, wide, early }, i) => {
      if (!(early ? i / 70 < seen : chance(i, 4) < speed * 3)) return;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      const start = all * (0.04 + ((at + drift) % 1) * 0.8 + rush * at * 0.6);
      const long = 1 + rush * all * (0.08 + at * 0.7);
      // Drawn dot by dot, so that the lines are as crisp as everything else
      for (let d = 0; d < long; d++) context.fillRect(Math.round(W / 2 + c * (start + d)), Math.round(ahead * dot + s * (start + d)), wide, wide);
    });
  }

  $effect(() => {
    if (!ready) return;
    const begin = performance.now();
    const calm = isCalm();
    const m = moment;
    shows = m === 'travel';
    if (m !== 'leave') bright = false;
    let frame = 0;
    let over = false;
    const end = () => {
      if (!over) onend();
      over = true;
    };
    const step = () => {
      const t = performance.now() - begin;
      const x = width / 2;
      const drift = calm ? 0 : t / 400000;
      if (m === 'leave') {
        const u = calm ? 1 : Math.min(1, t / 2400);
        const k = smooth(u);
        const r = radius * (LARGE / radius) ** k;
        put(near, x, mix(edge, behind + LARGE, k) - r, r);
        put(far, x, ahead, u > 0.8 ? 3 : 0);
        space(0, 0, k);
        if (u === 1) return end();
      } else if (m === 'travel') {
        const p = Math.max(0, Math.min(1, (now() - leavesAt()) / (arrivesAt() - leavesAt())));
        const r = mix(LARGE, 6, p);
        put(near, x, behind + LARGE - r, r);
        put(far, x, ahead, 3 + (LARGE - 3) * p * p);
        space(drift, 0, 1);
        if (calm) return;
      } else {
        if (calm) return end();
        if (t < 700) {
          put(near, x, behind + LARGE + t / 10, t < 250 ? 6 : 0);
          put(far, x, ahead, LARGE);
          space(0, t / 700, 1);
        } else if (t < 810) {
          put(near, 0, 0, 0);
          put(far, 0, 0, 0);
          space(0, 0, 0);
        } else {
          const u = Math.min(1, (t - 810) / 900);
          const k = u === 1 ? 1 : 1 - 2 ** (-16 * u);
          const r = 60 * (radius / 60) ** k;
          const shake = u < 1 ? 9 * Math.exp(-7 * u) : 0;
          const fall = u < 1 ? 46 * Math.exp(-6 * u) * Math.sin(u * 8) : 0;
          put(far, x + shake * Math.sin(t / 13), mix(180, edge, k) + fall + shake * Math.cos(t / 17) - r, r);
          if (u === 1) return end();
        }
      }
      frame = requestAnimationFrame(step);
    };
    step();
    return () => cancelAnimationFrame(frame);
  });
  const dot = $derived(dots(width).size);
</script>

{#snippet ball(look: typeof old.look, onready?: () => void)}
  <div class="ball"><StarPicture {look} width={2 * (BALL + ROOM)} height={2 * (BALL + ROOM)} x={BALL + ROOM} y={BALL + ROOM} radius={BALL} sudden {onready} /></div>
{/snippet}

<div class={['space', { ready }]}>
  <canvas bind:this={field} width={Math.round(width / dot)} height={Math.round(height / dot)} aria-hidden="true"></canvas>
  <div class="star" bind:this={near}>{@render ball(old.look, () => (ready = true))}</div>
  <div class="star" bind:this={far}>{@render ball(next.look)}</div>
  {#if shows}
    <div class="next" style:top="{ahead + LARGE + 30}px" in:dissolve out:dissolve={{ time: 'quick' }}>
      <p class="quiet">{say('system.travelling')}</p>
      <h1>{next.name}</h1>
      <Countdown to={arrivesAt()} label={say('system.untilArrival')} />
    </div>
    <div class="old" style:top="{behind + LARGE + 24}px" in:dissolve out:dissolve={{ time: 'quick' }}>
      <h2>{old.name}</h2>
      <p>{say('system.found', { found, all })}</p>
      <ProgressBar value={found} max={all} label={say('other.discoveredAt', { name: old.name })} />
      <p class="quiet">{say('system.youGrew', { count: mine.grown })}</p>
      {#if mine.first}<p class="quiet">{say('system.youFound', { count: mine.first })}</p>{/if}
    </div>
  {/if}
</div>

<style>
  .space,
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    overflow: hidden;
  }
  canvas {
    image-rendering: pixelated;
  }
  .ready {
    background: var(--paper);
  }
  .star {
    position: absolute;
    left: 0;
    top: 0;
    width: 0;
    height: 0;
  }
  .star:not(.ready *) {
    display: none;
  }
  .ball {
    position: absolute;
    translate: -50% -50%;
    width: max-content;
  }
  .next,
  .old {
    position: absolute;
    left: 50%;
    translate: -50% 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    font: var(--text-12);
  }
  .old {
    gap: var(--space-4);
    width: var(--column);
  }
  .old > :global([role='progressbar']) {
    width: 100%;
    margin: var(--space-4) 0;
  }
  h1 {
    margin-bottom: var(--space-12);
    font: var(--text-24);
  }
  h2 {
    font: var(--text-20);
  }
  .quiet {
    color: var(--quiet);
  }
</style>
