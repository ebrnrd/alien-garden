<script lang="ts">
  import { PlanetRules } from 'virtual:heavens';
  import { nameOf } from './planets.ts';

  let { title, chosen, except = '', may = () => true, tip, untitled = false, change }: { title: string; chosen: string[]; except?: string; may?: (label: string) => boolean; tip?: string; /** For places where the title is already written above, like in a table */ untitled?: boolean; change: (labels: string[]) => void } = $props();
  const { GROUPS } = PlanetRules;
</script>

<div class="field" data-tip={tip}>
  {#if !untitled}<span>{title}</span>{/if}
  <div class="chips">
    {#each chosen as label (label)}
      <button class="chip" aria-label="Remove {nameOf(label)}" onclick={() => change(chosen.filter((l) => l !== label))}>{nameOf(label)} ×</button>
    {/each}
    <select aria-label="Add: {title}" value="" onchange={(e) => { const label = e.currentTarget.value; e.currentTarget.value = ''; if (label) change([...chosen, label]); }}>
      <option value="">Add…</option>
      {#each Object.entries(GROUPS) as [name, group] (group)}
        <optgroup label={name}>
          {#each Object.entries(PlanetRules.LABELS).filter(([key, l]) => l.in === group && !chosen.includes(key) && key !== except && may(key)) as [key, l] (key)}<option value={key}>{nameOf(key)}{l.on === false ? ' (off)' : ''}</option>{/each}
        </optgroup>
      {/each}
    </select>
  </div>
</div>
