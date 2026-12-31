<script lang="ts">
  import { PlanetRules } from 'virtual:heavens';
  import LabelEditor from './LabelEditor.svelte';
  import { aloneOn, bare, labelsOn, nameOf } from './planets.ts';
  import { store } from './store.svelte.ts';

  let { label = $bindable(), edit, planets }: { label: string; edit: (id: string) => void; planets: (label: string) => void } = $props();

  const { GROUPS, CLIMATE } = PlanetRules;
  const labels = $derived(store.labels);
  const TRIED = 300;
  const recipes = $derived(store.content.recipes);
  const used = $derived(labelsOn());
  const without = $derived(bare(store.content, TRIED));
  const rows = (group: string) => Object.entries(labels).filter(([, l]) => l.in === group);
  const asks = (label: string) => Object.entries(labels[label].climate ?? {}).map(([what, levels]) => `${CLIMATE[what].name}: ${levels.join(', ')}`);

  /** "Name: how it lives". What comes after the colon can be left out */
  function jot(event: SubmitEvent, label: string) {
    event.preventDefault();
    const input = (event.currentTarget as HTMLFormElement).elements.namedItem('idea') as HTMLInputElement;
    const text = input.value.trim();
    if (!text) return;
    const colon = text.indexOf(':');
    const name = colon < 0 ? text : text.slice(0, colon).trim();
    if (store.add({ name, idea: colon < 0 ? '' : text.slice(colon + 1).trim(), labels: [label] })) input.value = '';
  }
</script>

{#if labels[label]}
<LabelEditor id={label} back={() => (label = '')} {edit} {planets} />
{:else}
<p>{used.length} of {Object.keys(labels).length} labels are switched on. Planets can get all of those, with or without recipes. {Math.round((100 * without) / TRIED)}% of planets have no recipe that fits: there the climate alone decides about the plants.</p>
<p class="note">Labels in bold have recipes in use. An idea is a recipe that is switched off; planets get it once you switch it on.</p>
<table>
  <thead><tr><th>Label</th><th>Climate it asks for</th><th>Recipes</th><th>New idea</th></tr></thead>
  {#each Object.entries(GROUPS) as [title, group] (group)}
    <tbody>
      <tr><th class="group" colspan="4" scope="rowgroup">{title} <button aria-label="New label in {title}" data-tip="Adds a label to this group and opens it. Planets can get it at once, unless you switch it off." onclick={() => (label = store.addLabel(group))}>New label</button></th></tr>
      {#each rows(group) as [id, { name, on: able = true }] (id)}
        {const title = $derived(name || 'Without a name')}
        {const mine = $derived(recipes.filter((r) => r.labels.includes(id)))}
        {const on = $derived(mine.filter((r) => r.on))}
        {const ordinary = $derived(on.filter((r) => r.shared === undefined))}
        <tr>
          <th scope="row" class={{ empty: !on.length }}><button class="link" data-tip="Opens this label, to change it and to see planets with it." onclick={() => (label = id)}>{title}</button>{able ? '' : ' (off)'}</th>
          <td class="note">{#each asks(id) as line (line)}<div>{line}</div>{:else}Any{/each}</td>
          <td>
            {#each mine as r (r.id)}
              <div><button class="link" onclick={() => edit(r.id)}>{r.name || 'Without a name'}</button>{r.shared === undefined ? '' : ', shared'}{r.on ? '' : ' (off)'}{#if r.with.some((l) => l !== id)}<span class="note with">only with {r.with.filter((l) => l !== id).map(nameOf).join(', ')}</span>{/if}</div>
            {:else}<span class="note">None yet</span>{/each}
            {#if ordinary.length && !ordinary.some((r) => aloneOn(r, id))}<p class="warning">None grows where this is the only label.</p>{/if}
          </td>
          <td><form onsubmit={(e) => jot(e, id)}><input name="idea" aria-label="New idea for {title}" placeholder="Name: how it lives" autocomplete="off" /><button data-tip="Writes the idea down as a recipe for this label, switched off. The part before the colon becomes its name.">Add</button></form></td>
        </tr>
      {/each}
    </tbody>
  {/each}
</table>
{/if}

<style>
  table { width: 100%; max-width: 1200px; margin-top: 12px; border-collapse: collapse; }
  th, td { padding: 6px 16px 6px 0; border-bottom: 1px solid #ddd; text-align: left; vertical-align: top; }
  th { font-weight: 600; }
  th.empty { font-weight: 400; }
  .group { padding-top: 20px; border-bottom-color: #111; font-size: 16px; }
  .group button { margin-left: 8px; font-size: 13px; font-weight: 400; padding: 2px 8px; }
  .link { text-align: left; }
  td:last-child { width: 320px; padding-right: 0; }
  .with { margin-left: 6px; }
  form { display: flex; gap: 4px; }
</style>
