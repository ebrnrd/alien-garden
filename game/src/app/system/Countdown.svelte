<!-- The time until something happens, counting down. days: with the days in front. -->
<script lang="ts">
  import { clock } from '../../game/game.svelte.ts';

  let { to, days = false, label }: { to: number; days?: boolean; label: string } = $props();
  const left = $derived.by(() => {
    const seconds = Math.max(0, Math.ceil((to - clock.now) / 1000));
    const hours = Math.floor(seconds / 3600);
    return [...(days ? [Math.floor(hours / 24), hours % 24] : [hours]), Math.floor(seconds / 60) % 60, seconds % 60].map((x) => String(x).padStart(2, '0')).join(':');
  });
</script>

<div role="timer">
  <span class="time">{left}</span>
  <span>{label}</span>
</div>

<style>
  div {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: var(--space-4) var(--space-8);
    background: var(--ink);
    color: var(--paper);
    font: var(--text-10);
  }
  .time {
    font: var(--text-14);
  }
</style>
