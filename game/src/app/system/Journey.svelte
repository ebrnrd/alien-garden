<!-- Between two stars. The old one shrinks into the distance, and the ship flies through an endless field of stars while the next one grows from a dot.
     At the end the ship gets faster and faster, the stars stretch into lines, and the new star comes up from the middle to its place.
     moment: 'leave' and 'arrive' only happen if somebody is watching; onend: they are over.
     All is drawn on one canvas. The stars themselves are living pictures, hidden here (and the huge one in System.svelte), which it copies from. -->
<script lang="ts">
  import { onDestroy, untrack } from 'svelte';
  import ProgressBar from '../../components/ProgressBar.svelte';
  import StarPicture from '../../components/StarPicture.svelte';
  import { dissolve, isCalm } from '../../design/motion.ts';
  import { dots } from '../../engine/pictures.ts';
  import { now } from '../../game/game.svelte.ts';
  import { arrivesAt, discoveredAll, leavesAt, yours } from '../../game/journey.ts';
  import { starOf } from '../../game/planets.ts';
  import Countdown from './Countdown.svelte';
  import { away, between, flight, heightAt, paint, prepareFlight, put, radiusAt, towards, type Picture } from './flight.ts';
  import { starIn, type Plan } from './plan.ts';
  import { space } from './space.ts';
  import { say } from '../../texts.ts';

  interface Props {
    /** The star that is left */
    from: number;
    moment: 'leave' | 'travel' | 'arrive';
    plan: Plan;
    /** What holds the huge star of the page: the old one while leaving, the new one while arriving */
    sky: HTMLElement | undefined;
    onend: () => void;
    /** Whether a star is behind the buttons at the top */
    bright: boolean;
    /** The huge star is drawn here now, so the page hides its own */
    flying: boolean;
  }
  let { from, moment, plan, sky, onend, bright = $bindable(), flying = $bindable() }: Props = $props();
  const { width, height } = $derived(plan);
  const old = $derived(starOf(from));
  const next = $derived(starOf(from + 1));
  const { found, all } = $derived(discoveredAll(from));
  const mine = $derived(yours(from));
  const at = $derived(between(height));
  const size = $derived(dots(width).size);

  // All in milliseconds, or in parts of the way a star comes closer in a second
  const LEAVING = 2600;
  const FASTER = 2000; // the stars stretch into lines
  const HELD = 500; // and stay like that
  const COMING = 1700; // the new star comes up
  const PATIENCE = 4000; // for pictures that aren't ready. Then it goes on with those there are
  const CRUISE = 0.08;
  const RUSH = 3.4;
  const BEFORE = 20_000; // so long before the arrival the ship begins to get a little faster
  const HURRY = 3; // times as fast as on the way, at the arrival
  const SOON = 90_000; // the pictures for the arrival are made so long before it
  const EVERY = 1000 / 30; // on the way, which takes an hour, fewer pictures are enough
  const LEAST = 6; // the smallest radius of the old star
  const DOT = 3; // of the new one

  let canvas: HTMLCanvasElement;
  let shows = $state(false); // the words

  const mix = (a: number, b: number, t: number) => a + (b - a) * t;
  const part = (t: number) => Math.max(0, Math.min(1, t));
  const smooth = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

  // ---- the two small stars, always drawn at exactly the size they have. A new size takes a moment: until then the last picture stays
  const roomOf = (r: number) => Math.ceil(1.6 * r) + 4;
  class Small {
    radius = $state(DOT);
    box: HTMLElement | undefined = $state();
    #canvas: HTMLCanvasElement | undefined;
    #drawn = 0;
    #kept = document.createElement('canvas');
    ready = () => {
      this.#canvas = this.box?.querySelector('canvas') ?? undefined;
      this.#drawn = this.radius;
    };
    get picture(): Picture | undefined {
      const live = this.#canvas;
      if (live?.isConnected && live.width) {
        [this.#kept.width, this.#kept.height] = [live.width, live.height];
        this.#kept.getContext('2d')!.drawImage(live, 0, 0);
      }
      const room = roomOf(this.#drawn);
      return this.#drawn ? { image: this.#kept, width: 2 * room, height: 2 * room, x: room, y: room, radius: this.#drawn, unit: this.#drawn / 4 } : undefined;
    }
  }
  const behind = new Small();
  const ahead = new Small();
  /** The living huge star, once it is drawn */
  function huge(): Picture | undefined {
    const image = sky?.querySelector('canvas');
    return image?.width && image.style.visibility === 'visible' ? { ...starIn(plan), image } : undefined;
  }

  const soon = $derived(moment === 'travel' && arrivesAt() - now() < SOON);
  $effect(() => {
    if (soon) prepareFlight(towards(plan), next.look);
  });

  let far = 0; // how far the ship has come
  $effect(() => {
    void [moment, width, height, sky];
    return untrack(play);
  });
  function play() {
    const m = moment;
    const calm = isCalm();
    if (calm && m !== 'travel') return onend();
    const begin = performance.now();
    const x = width / 2;
    const way = m === 'leave' ? away(plan) : towards(plan);
    const pictures = m === 'travel' ? undefined : flight(way, (m === 'leave' ? old : next).look);
    const top = sky?.parentElement ? sky.getBoundingClientRect().top - sky.parentElement.getBoundingClientRect().top : 0;
    const place = starIn(plan);
    const edge = m === 'leave' ? top + place.y + place.radius : way.edge;
    shows = m === 'travel';
    if (m !== 'leave') bright = false;
    if (m === 'leave') behind.radius = way.small;
    if (m === 'arrive') ahead.radius = way.small;
    let frame = 0;
    let last = begin;
    let gone: number | undefined; // when the flight itself began
    let over = false;
    /** The star on its way, k: 0 at the page's own place, 1 small */
    const fly = (k: number, small: Picture | undefined) => {
      const r = radiusAt(way, k);
      const y = heightAt(way, r, edge);
      const big = huge();
      const there = [...(big ? [big] : []), ...pictures!.pictures, ...(small ? [small] : [])].sort((a, b) => b.radius - a.radius);
      if (there.length) paint(canvas, there, x, y, r, size);
      bright = Math.hypot(x, y - 45) < r; // measured at the corners
    };
    const step = (t: number) => {
      frame = requestAnimationFrame(step);
      if (m === 'travel' && t - last < EVERY - 4) return;
      const passed = Math.min(100, t - last) / 1000;
      last = t;
      const context = canvas.getContext('2d')!;
      const begins = (speed: number, seen: number) => {
        context.clearRect(0, 0, canvas.width, canvas.height);
        if (!calm) far += speed * passed;
        space(canvas, far, calm ? 0 : speed, seen);
      };
      if (m === 'leave') {
        const small = behind.picture;
        if (gone === undefined) {
          // The page's own star waits until all is there
          if (!(pictures!.ready && small && huge()) && t - begin < PATIENCE) return;
          gone = t;
        }
        const u = part((t - gone) / LEAVING);
        begins(CRUISE * u, u);
        fly(smooth(u), small);
        flying = true;
        if (u === 1 && !over) {
          over = true;
          onend();
        }
      } else if (m === 'travel') {
        const p = part((now() - leavesAt()) / (arrivesAt() - leavesAt()));
        const hurry = part(1 - (arrivesAt() - now()) / BEFORE);
        begins(CRUISE * mix(1, HURRY, hurry ** 2), 1);
        behind.radius = Math.round(mix(at.small, LEAST, p));
        ahead.radius = Math.round(mix(DOT, at.small, p * p));
        const [a, b] = [behind.picture, ahead.picture];
        if (a) put(context, a, x, at.old, a.radius, size);
        if (b) put(context, b, x, at.next, b.radius, size);
      } else {
        const u = part((t - begin) / FASTER);
        if (gone === undefined && t - begin > FASTER + HELD && ((pictures!.ready && huge()) || t - begin > FASTER + PATIENCE)) gone = t;
        const v = gone === undefined ? 0 : part((t - gone) / COMING);
        begins(mix(CRUISE * HURRY, RUSH, u ** 3) * (1 - v) ** 2, 1 - v ** 2);
        const [a, b] = [behind.picture, ahead.picture];
        // The old star falls behind, the new one comes before the ship
        if (a && u < 1) put(context, a, x, at.old + u ** 2 * 2 * (height - at.old), a.radius, size);
        if (gone === undefined) {
          if (b) put(context, b, x, mix(at.next, way.end, smooth(u)), b.radius, size);
        } else fly((1 - v) ** 3, b);
        if (v === 1 && !over) {
          over = true;
          onend();
        }
      }
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }
  onDestroy(() => (flying = false));
</script>

{#snippet living(star: Small, look: typeof old.look)}
  {const room = $derived(roomOf(star.radius))}
  <div class="living" bind:this={star.box} aria-hidden="true"><StarPicture {look} width={2 * room} height={2 * room} x={room} y={room} radius={star.radius} sudden onready={star.ready} /></div>
{/snippet}

<div class="space">
  {@render living(behind, old.look)}
  {@render living(ahead, next.look)}
  <canvas bind:this={canvas} width={Math.round(width / size)} height={Math.round(height / size)} aria-hidden="true"></canvas>
  {#if shows}
    <div class="next" style:top="{at.words}px" in:dissolve out:dissolve={{ time: 'quick' }}>
      <p class="quiet">{say('system.travelling')}</p>
      <h1>{next.name}</h1>
      <Countdown to={arrivesAt()} label={say('system.untilArrival')} />
    </div>
    <div class="old" style:top="{at.old + at.small + 24}px" in:dissolve out:dissolve={{ time: 'quick' }}>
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
  /* Only there to be copied from */
  .living {
    position: absolute;
    opacity: 0;
    pointer-events: none;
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
  .next {
    translate: -50% -50%;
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
