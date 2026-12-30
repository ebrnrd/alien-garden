<!-- A plant's life as rings, uneven like in a tree: one ring for each day, the first one inside. The thicker, the better the day went.
     In the middle its letter, or the day. As wide as the room it gets. large: bigger words, for a plant's own page. -->
<script lang="ts">
  import { dissolve } from '../design/motion.ts';
  import { say } from '../texts.ts';
  interface Props {
    /** How well each day went, 0 to 1 */
    days: number[];
    /** Its own number: no two plants have the same rings */
    seed: number;
    letter?: string;
    /** The moment that is being looked at, in days: its ring stands out. Without it: the whole life */
    at?: number;
    /** Still growing, and for so many days. All rings are alike then, and the last one fills up */
    growing?: number;
    large?: boolean;
    /** Even larger, for a plant's page on a computer */
    huge?: boolean;
    /** Its life is being played for the first time, and so many days have passed: the rings are drawn one after the other */
    played?: number;
  }
  let { days, seed, letter, at, growing, large = false, huge = false, played }: Props = $props();

  const INNER = 33; // the middle stays free for the letter. All of it in a field of 192 x 192
  const OUTER = 95;
  const GAP = 1.5;
  const s = $derived(1 + seed * 1.9);
  const wave = (t: number, k: number) => 0.4 * Math.sin(2 * t + s * 1.7 + k) + 0.3 * Math.sin(3 * t + s * 2.3 + k * 2) + 0.2 * Math.sin(4 * t + s * 3.1) + 0.1 * Math.sin(7 * t + s * 4.3 + k);
  function radius(r: number, t: number) {
    const from = INNER + 3 * (1 + wave(t, 0));
    const to = OUTER - 5.5 * (1 + wave(t, 0.8));
    return from + ((to - from) * (r - INNER)) / (OUTER - INNER);
  }
  /** part: how much of the circle, from the top */
  function ring(r: number, width: number, part = 1) {
    const n = Math.max(2, Math.ceil(72 * part));
    const side = (r: number, back = false) =>
      Array.from({ length: n + 1 }, (_, i) => {
        const t = (2 * Math.PI * part * (back ? n - i : i)) / n;
        const R = radius(r, t);
        return `${(96 + R * Math.sin(t)).toFixed(1)} ${(96 - R * Math.cos(t)).toFixed(1)}`;
      }).join('L');
    return `M${side(r + width / 2)}${part >= 0.999 ? 'ZM' : 'L'}${side(r - width / 2, true)}Z`;
  }

  const dayAt = (x: number) => Math.max(1, Math.ceil(x - 1e-6));
  const end = $derived(growing ?? days.length);
  const day = $derived(dayAt(Math.min(played ?? at ?? end, end)));
  const rings = $derived.by(() => {
    if (growing === undefined) {
      const room = (OUTER - INNER) / days.length;
      const seen = Math.min(played ?? end, end);
      return days.slice(0, dayAt(seen)).map((care, i) => ({ path: ring(INNER + room * (i + 0.5), Math.max(2.5, care * (room - GAP)), Math.max(0.005, Math.min(1, seen - i))), strong: at === undefined || i === day - 1 }));
    }
    // Each new day starts outside and pushes the others together
    const now = Math.min(at ?? growing, growing);
    const part = now - (day - 1);
    const e = day === 1 ? 1 : Math.min(1, part / 0.12);
    const middle = day - 1 + e * (2 - e);
    const apart = Math.min(13, 50 / Math.max(1, day - 1));
    return Array.from({ length: day }, (_, i) => {
      const r = Math.min(89, 89 - apart * (middle - 1 - i));
      return { path: ring(r, Math.min(9, apart - GAP), i === day - 1 ? Math.max(0.01, part) : 1), strong: at === undefined || i === day - 1 };
    });
  });
  const moment = $derived(played ?? at);
  const shown = $derived(moment === undefined || moment >= end - 0.01 ? letter : undefined);
</script>

<div role="img" aria-label={shown ? say('diary.result', { letter: shown, count: days.length }) : say('diary.day', { day })}>
  <svg viewBox="0 0 192 192" aria-hidden="true">
    {#each rings as { path, strong }}<path class={{ strong }} d={path} />{/each}
  </svg>
  <p class={{ large, huge }} aria-hidden="true">{#if shown}<b in:dissolve>{shown}</b>{:else}<span>{say('diary.ringDay')}</span><i>{day}</i>{/if}</p>
</div>

<style>
  div {
    position: relative;
    width: 100%;
    aspect-ratio: 1;
  }
  svg {
    display: block;
    width: 100%;
    height: 100%;
    fill: var(--faint);
    fill-rule: evenodd;
  }
  .strong {
    fill: var(--ink);
  }
  p {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
  }
  b {
    font: var(--text-24);
  }
  span {
    font: var(--text-10);
  }
  i {
    font: var(--text-14);
  }
  .large span {
    font: var(--text-14);
  }
  .large i {
    font: var(--text-20);
  }
  .huge b {
    font: var(--text-32);
  }
</style>
