<script lang="ts">
  import { LeafColor } from 'virtual:engine';
  import { PlanetRules, type Label, type Look } from 'virtual:heavens';
  import LabelPicker from './LabelPicker.svelte';
  import LabelPlanets from './LabelPlanets.svelte';
  import { CHOICES, chosen, has, LISTS, put, RANGES, SWITCHES, unseen } from './looks.ts';
  import PlanetColour from './PlanetColour.svelte';
  import { nameOf, problem } from './planets.ts';
  import { store, type Labels } from './store.svelte.ts';

  let { id, back, edit, planets }: { id: string; back: () => void; edit: (recipe: string) => void; planets: (label: string) => void } = $props();

  const { CLIMATE, GROUPS } = PlanetRules;
  const label = $derived(store.labels[id]);
  const others = $derived(Object.keys(store.labels).filter((l) => l !== id));
  const recipes = $derived(store.content.recipes.filter((r) => r.labels.includes(id)));
  /** Recipes that name it anywhere */
  const naming = $derived(store.content.recipes.filter((r) => [...r.labels, ...r.with, ...r.without].includes(id)));
  /** Stars it was chosen for, or that are kept with it */
  const stars = $derived(Object.entries(store.coming).filter(([, { planets = {}, kept }]) => [...Object.values(planets), ...(kept?.planets ?? [])].some((p) => p.labels?.includes(id))).map(([n]) => n));
  const pairs = $derived(others.filter((l) => label.not?.includes(l) || store.labels[l].not?.includes(id)));
  const byClimate = $derived(others.filter((l) => !pairs.includes(l) && PlanetRules.clash([l], id)));
  const double = $derived(others.some((l) => store.labels[l].name.trim().toLowerCase() === label.name.trim().toLowerCase()));
  const hidden = $derived(unseen(label));

  const change = (what: string, how: (label: Label, labels: Labels) => void) => store.changeLabels(`${id}:${what}`, (labels) => how(labels[id], labels));
  function exclude(now: string[]) {
    change('not', (mine, labels) => {
      const without = (l: Label, gone: (other: string) => boolean) => {
        l.not = l.not?.filter((other) => !gone(other));
        if (!l.not?.length) delete l.not;
      };
      for (const l of others) if (!now.includes(l)) without(labels[l], (other) => other === id);
      without(mine, (other) => !now.includes(other));
      const more = now.filter((l) => !pairs.includes(l));
      if (more.length) mine.not = [...(mine.not ?? []), ...more];
    });
  }
  function toggle(what: string, level: string) {
    const all = CLIMATE[what].values;
    const now = label.climate?.[what] ?? all;
    const next = all.filter((l) => (l === level ? !now.includes(l) : now.includes(l)));
    if (!next.length) return;
    change(`climate:${what}:${level}`, (l) => {
      const climate = { ...l.climate, [what]: next };
      if (next.length === all.length) delete climate[what];
      if (Object.keys(climate).length) l.climate = climate;
      else delete l.climate;
    });
  }
  function range(key: 'cover' | 'ice' | 'plants', end: 0 | 1, value: number) {
    const [from, to] = label.look![key]!;
    const next: [number, number] = end ? [Math.min(from, value), value] : [value, Math.max(to, value)];
    change(`${key}:${end}`, (l) => put(l, [], { [key]: next }));
  }
  const familyOf = (at: number) => LeafColor.family(at).toLowerCase();
  function remove() {
    const gone = id; // going back empties it
    back();
    store.changeLabels(`remove:${gone}`, (labels) => {
      delete labels[gone];
      for (const l of Object.values(labels)) {
        l.not = l.not?.filter((other) => other !== gone);
        if (!l.not?.length) delete l.not;
      }
    });
  }
  function recipe() {
    const made = store.add({ labels: [id] });
    if (made) edit(made);
  }
</script>

<div class="view">
  <div class="editor">
    <div><button onclick={back} data-tip="Back to the table with all labels.">All labels</button></div>
    <input class="name" aria-label="Name of the label" value={label.name} oninput={(e) => { const text = e.currentTarget.value; change('name', (l) => (l.name = text)); }} />
    {#if !label.name.trim()}<p class="warning">It needs a name: players see it.</p>{:else if double}<p class="warning">Another label has the same name.</p>{/if}
    <label data-tip="On: any new planet can get this label, with or without recipes. Off: no new planet gets it. Planets that have it keep it."><input type="checkbox" checked={label.on !== false} onchange={(e) => { const on = e.currentTarget.checked; change('on', (l) => { if (on) delete l.on; else l.on = false; }); }} /> New planets can get it</label>
    <label class="group" data-tip="Under which heading it is listed in this tool. It changes nothing in the game.">Group
      <select value={label.in} onchange={(e) => { const group = e.currentTarget.value; change('group', (l) => (l.in = group)); }}>{#each Object.entries(GROUPS) as [name, group] (group)}<option value={group}>{name}</option>{/each}</select>
    </label>
    <div class="actions">
      <button data-tip="Opens the page Planet Preview and shows only planets that have this label, together with other labels it can meet and with the plants that grow there." onclick={() => planets(id)}>Show it on planets with plants</button>
      <span data-tip={naming.length || stars.length ? 'Recipes or stars need this label, so it can\'t be deleted. Switch it off instead, or take it out there first.' : 'Removes this label for good. Undo brings it back while the tool stays open.'}><button disabled={!!(naming.length || stars.length)} onclick={remove}>Delete</button></span>
    </div>
    {#if naming.length}<p class="note">It can't be deleted while recipes name it: {naming.map((r) => r.name || 'Without a name').join(', ')}.</p>{/if}
    {#if stars.length}<p class="note">It can't be deleted, because it was chosen for or kept with star {stars.join(', ')} under Coming up.</p>{/if}

    <h2>Recipes</h2>
    {#each recipes as r (r.id)}
      {const wrong = $derived(r.on ? problem(r) : '')}
      <div><button class="link" onclick={() => edit(r.id)}>{r.name || 'Without a name'}</button>{r.shared === undefined ? '' : ', shared'}{r.on ? '' : ' (off)'}{#if wrong}<p class="warning">{wrong}</p>{/if}</div>
    {/each}
    {#if !recipes.some((r) => r.on)}<p class="note">None in use, so this label is only background: where it stands alone, the climate decides about the plants.</p>{/if}
    <div><button data-tip="Makes an empty recipe that belongs to this label and opens it. It starts switched off." onclick={recipe}>New recipe for it</button></div>

    <h2>Climate it allows</h2>
    {#each Object.entries(CLIMATE) as [what, { name, values }] (what)}
      <div class="field" data-tip="Planets with this label only get a climate from the dark ones. Click one to allow it or rule it out.">
        <span>{name}{label.climate?.[what] ? '' : ': any'}</span>
        <div class="levels">{#each values as level (level)}<button aria-pressed={label.climate?.[what]?.includes(level) ?? true} onclick={() => toggle(what, level)}>{level}</button>{/each}</div>
      </div>
    {/each}

    <h2>Other labels</h2>
    <LabelPicker title="Never on one planet with" chosen={pairs} tip="A planet with this label never gets one of these, and the other way round." except={id} change={exclude} />
    {#if byClimate.length}<p class="note">Its climate already rules out: {byClimate.map(nameOf).join(', ')}.</p>{/if}

    <h2>How the planet looks</h2>
    <p class="note">What isn't settled here is left to the climate and to chance.</p>
    {#each hidden as text (text)}<p class="warning">{text}</p>{/each}
    {#each LISTS as { key, name, values, tip } (key)}
      {const now = $derived(label.look?.[key] ?? [])}
      <div class="field" data-tip={tip}>
        <span>{name}{now.length > 1 ? ': one of these' : ''}</span>
        <div class="chips">
          {#each now as value (value)}<button class="chip" aria-label="Remove {values[value]}" onclick={() => change(`${key}:-${value}`, (l) => put(l, [{ [key]: [] }], now.length > 1 ? { [key]: now.filter((v) => v !== value) } : {}))}>{values[value]} ×</button>{/each}
          <select aria-label="{name}: add a kind" value="" onchange={(e) => { const value = e.currentTarget.value; e.currentTarget.value = ''; if (value) change(`${key}:+${value}`, (l) => put(l, [], { [key]: [...now, value] })); }}>
            <option value="">{now.length ? 'or…' : 'By chance'}</option>
            {#each Object.entries(values).filter(([v]) => !now.includes(v)) as [value, text] (value)}<option {value}>{text}</option>{/each}
          </select>
        </div>
      </div>
    {/each}
    {#each RANGES as { key, name, most, start, tip } (key)}
      {const now = $derived(label.look?.[key])}
      <div class="field">
        <label data-tip="{tip} Each planet gets an amount between the two sliders."><input type="checkbox" checked={!!now} onchange={(e) => { const on = e.currentTarget.checked; change(`${key}:on`, (l) => put(l, [{ [key]: start }], on ? { [key]: start } : {})); }} /> {name}{now ? `: ${Math.round(now[0] * 100)} to ${Math.round(now[1] * 100)}%` : ': by chance'}</label>
        {#if now}
          <div class="range">
            {#each [0, 1] as const as end (end)}<input type="range" aria-label="{name}, {end ? 'at most' : 'at least'}" min="0" max={most} value={Math.round(now[end] * 100)} oninput={(e) => range(key, end, +e.currentTarget.value / 100)} />{/each}
          </div>
        {/if}
      </div>
    {/each}
    {#each CHOICES as choice (choice.name)}
      {const at = $derived(chosen(choice, label.look))}
      <label class="choice" data-tip={choice.tip}><span>{choice.name}</span>
        <select value={at} onchange={(e) => { const n = +e.currentTarget.value; change(choice.name, (l) => put(l, choice.options.map(([, part]) => part), choice.options[n]?.[1] ?? {})); }}>
          <option value={-1}>By chance</option>
          {#if at === -2}<option value={-2} disabled>Its own value</option>{/if}
          {#each choice.options as [text], n (text)}<option value={n}>{text}</option>{/each}
        </select>
      </label>
    {/each}
    {#each SWITCHES as { name, look, tip } (name)}
      <label data-tip={tip}><input type="checkbox" checked={has(label.look, look)} onchange={(e) => { const on = e.currentTarget.checked; change(name, (l) => put(l, [look], on ? look : {} as Look)); }} /> {name}</label>
    {/each}

    <label class="choice" data-tip="Pulls the colour of the ground or of the clouds towards one you choose. The rest of the planet keeps colours by chance."><span>Colour it leans to</span>
      <select value={label.hue?.of ?? ''} onchange={(e) => { const of = e.currentTarget.value as 'ground' | 'clouds' | ''; change('hue', (l) => { const at = l.hue?.at ?? 45; if (of) l.hue = { of, at, word: l.hue?.word ?? familyOf(at) }; else delete l.hue; }); }}>
        <option value="">None</option><option value="ground">The ground</option><option value="clouds">The clouds</option>
      </select>
    </label>
    {#if label.hue}
      <label class="column"><span><PlanetColour hue={label.hue.at} /> ({label.hue.at}°)</span>
        <input type="range" min="0" max="359" value={label.hue.at} oninput={(e) => { const at = +e.currentTarget.value; change('hue:at', (l) => { if (l.hue) l.hue = { ...l.hue, at, word: familyOf(at) }; }); }} />
      </label>
      <p class="note">Only a lean: planets come out a little to either side of it{label.hue.of === 'ground' ? ', and one in three ignores it' : ''}.</p>
    {/if}
  </div>
  <LabelPlanets {id} />
</div>

<style>
  .view { display: grid; grid-template-columns: 340px minmax(0, 1fr); gap: 24px; align-items: start; }
  .editor { display: flex; flex-direction: column; gap: 8px; }
  .name { font-size: 18px; font-weight: 600; }
  h2 { margin: 14px 0 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; }
  .choice, .group { justify-content: space-between; }
  .range { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .range input { width: 100%; min-width: 0; }
  .column { flex-direction: column; align-items: stretch; }
  @media (max-width: 760px) { .view { grid-template-columns: minmax(0, 1fr); } }
</style>
