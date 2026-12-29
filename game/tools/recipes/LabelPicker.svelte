<script lang="ts">
  import { PlanetRules } from 'virtual:heavens';
  import { nameOf } from './planets.ts';

  let { title, chosen, change }: { title: string; chosen: string[]; change: (labels: string[]) => void } = $props();
  const { LABELS, GROUPS } = PlanetRules;
</script>

<div class="field">
  <span>{title}</span>
  <div class="chips">
    {#each chosen as label (label)}
      <button class="chip" aria-label="Remove {nameOf(label)}" onclick={() => change(chosen.filter((l) => l !== label))}>{nameOf(label)} ×</button>
    {/each}
    <select aria-label="Add: {title}" value="" onchange={(e) => { const label = e.currentTarget.value; e.currentTarget.value = ''; if (label) change([...chosen, label]); }}>
      <option value="">Add…</option>
      {#each Object.entries(GROUPS) as [name, group] (group)}
        <optgroup label={name}>
          {#each Object.entries(LABELS).filter(([key, l]) => l.in === group && !chosen.includes(key)) as [key, l] (key)}<option value={key}>{l.name}</option>{/each}
        </optgroup>
      {/each}
    </select>
  </div>
</div>
