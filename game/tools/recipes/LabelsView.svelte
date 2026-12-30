<script lang="ts">
  import { PlanetRules } from 'virtual:heavens';
  import { aloneOn, bare, labelsWithRecipes, nameOf } from './planets.ts';
  import { store } from './store.svelte.ts';

  let { edit, planets }: { edit: (id: string) => void; planets: (label: string) => void } = $props();

  const { LABELS, GROUPS, CLIMATE } = PlanetRules;
  const TRIED = 300;
  const recipes = $derived(store.content.recipes);
  const used = $derived(labelsWithRecipes(store.content));
  const without = $derived(bare(store.content, TRIED));
  const rows = (group: string) => Object.entries(LABELS).filter(([, l]) => l.in === group);
  const asks = (label: string) => Object.entries(LABELS[label].climate ?? {}).map(([what, levels]) => `${CLIMATE[what].name}: ${levels.join(', ')}`);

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

<p>{used.length} of {Object.keys(LABELS).length} labels have recipes in use; planets only get those. {Math.round((100 * without) / TRIED)}% of planets have no recipe that fits.</p>
<p class="note">An idea is a recipe that is switched off. Planets get it once you switch it on.</p>
<table>
  <thead><tr><th>Label</th><th>Climate it asks for</th><th>Recipes</th><th>New idea</th></tr></thead>
  {#each Object.entries(GROUPS) as [name, group] (group)}
    <tbody>
      <tr><th class="group" colspan="4" scope="rowgroup">{name}</th></tr>
      {#each rows(group) as [label, { name: title }] (label)}
        {const mine = $derived(recipes.filter((r) => r.labels.includes(label)))}
        {const on = $derived(mine.filter((r) => r.on))}
        {const ordinary = $derived(on.filter((r) => r.shared === undefined))}
        <tr>
          <th scope="row" class={{ empty: !on.length }}><button class="link" title="See planets with it" onclick={() => planets(label)}>{title}</button></th>
          <td class="note">{#each asks(label) as line (line)}<div>{line}</div>{:else}Any{/each}</td>
          <td>
            {#each mine as r (r.id)}
              <div><button class="link" onclick={() => edit(r.id)}>{r.name || 'Without a name'}</button>{r.shared === undefined ? '' : ', shared'}{r.on ? '' : ' (off)'}{#if r.with.some((l) => l !== label)}<span class="note with">only with {r.with.filter((l) => l !== label).map(nameOf).join(', ')}</span>{/if}</div>
            {:else}<span class="note">None yet</span>{/each}
            {#if ordinary.length && !ordinary.some((r) => aloneOn(r, label))}<p class="warning">None grows where this is the only label.</p>{/if}
          </td>
          <td><form onsubmit={(e) => jot(e, label)}><input name="idea" aria-label="New idea for {title}" placeholder="Name: how it lives" autocomplete="off" /><button>Add</button></form></td>
        </tr>
      {/each}
    </tbody>
  {/each}
</table>

<style>
  table { width: 100%; max-width: 1200px; margin-top: 12px; border-collapse: collapse; }
  th, td { padding: 6px 16px 6px 0; border-bottom: 1px solid #ddd; text-align: left; vertical-align: top; }
  th { font-weight: 600; }
  th.empty { font-weight: 400; }
  .group { padding-top: 20px; border-bottom-color: #111; font-size: 16px; }
  .link { text-align: left; }
  td:last-child { width: 320px; padding-right: 0; }
  .with { margin-left: 6px; }
  form { display: flex; gap: 4px; }
</style>
