<script lang="ts">
  import type { Mode } from 'virtual:engine';
  import { PlanetRules } from 'virtual:heavens';
  import BodyPicker from './BodyPicker.svelte';
  import LabelPicker from './LabelPicker.svelte';
  import { empty, problem, reach } from './planets.ts';
  import { blocked, BODY_TIPS, MODES, PARTS, quarrel, SETTINGS, stageOf, state, swatch } from './settings.ts';
  import { stage } from './plants.svelte.ts';
  import { store, type Recipe } from './store.svelte.ts';

  let { recipe, copy, remove }: { recipe: Recipe; copy: () => void; remove: () => void } = $props();

  const { CLIMATE } = PlanetRules;
  const wrong = $derived(problem(recipe));
  const percent = (part: number) => Math.round(part * 100);
  const reached = $derived(recipe.on && recipe.shared ? reach(store.content, recipe) : null);
  const change = (what: string, how: (r: Recipe) => void) => {
    const { id } = recipe;
    store.change(`${id}:${what}`, (content) => how(content.recipes.find((r) => r.id === id)!));
  };
  /** Shows the plants as they are when this setting can be seen */
  const look = (key: string) => (stage.now = stageOf(key) ?? stage.now);
  /** One of the rules for a setting: the first, or one of those that go with it */
  const lineOf = (r: Recipe, key: string, i: number) => (i ? r.rules[key].also![i - 1] : r.rules[key]);
  function add(key: string, i: number, ...values: string[]) {
    look(key);
    change(`${key}:${i}:+${values}`, (r) => lineOf(r, key, i).values.push(...values));
  }
  const another = (key: string) => change(`${key}:and`, (r) => (r.rules[key].also = [...(r.rules[key].also ?? []), { mode: 'never', values: [] }]));
  function drop(key: string, i: number) {
    change(`${key}:${i}:gone`, (r) => {
      const { also = [], ...first } = r.rules[key];
      const [next, ...rest] = [first, ...also].filter((_, n) => n !== i);
      if (next) r.rules[key] = { ...next, ...(rest.length && { also: rest }) };
      else delete r.rules[key];
    });
  }
  function toggle(what: string, level: string) {
    const all = CLIMATE[what].values;
    const now = recipe.when[what] ?? all;
    const next = all.filter((l) => (l === level ? !now.includes(l) : now.includes(l)));
    if (!next.length) return;
    change(`when:${what}:${level}`, (r) => {
      if (next.length === all.length) delete r.when[what];
      else r.when[what] = next;
    });
  }
</script>

<div class="editor">
  <input class="name" aria-label="Name of the recipe" value={recipe.name} oninput={(e) => { const text = e.currentTarget.value; change('name', (r) => (r.name = text)); }} />
  <textarea rows="3" aria-label="How these plants live" value={recipe.idea} oninput={(e) => { const text = e.currentTarget.value; change('idea', (r) => (r.idea = text)); }}></textarea>
  <div class="actions">
    <label data-tip="On: plants of new planets can follow this recipe. Stars that were already visited keep the recipes they had."><input type="checkbox" checked={recipe.on} onchange={(e) => { const on = e.currentTarget.checked; change('on', (r) => (r.on = on)); }} /> Planets can use it</label>
    <button onclick={copy} data-tip="Makes a copy of this recipe, switched off.">Duplicate</button>
    <button onclick={remove} data-tip="Removes this recipe. Undo brings it back.">Delete</button>
  </div>
  <label data-tip="On: a planet that picks this recipe gives it to all its plants. Off: each plant follows its own recipe."><input type="checkbox" checked={recipe.shared !== undefined} onchange={(e) => { const on = e.currentTarget.checked; change('shared', (r) => { if (on) r.shared = 0.5; else delete r.shared; }); }} /> Shared: for all plants of a planet</label>
  {#if recipe.shared !== undefined}
    <label class="chance">Chance that a planet picks it: {percent(recipe.shared)}%
      <input type="range" min="0" max="1" step="0.05" value={recipe.shared} oninput={(e) => { const chance = +e.currentTarget.value; change('chance', (r) => (r.shared = chance)); }} />
    </label>
    {#if reached !== null && percent(reached) !== percent(recipe.shared)}<p class="note">Other shared recipes compete for the same planets, so it ends up on about {percent(reached)}% of those it fits.</p>{/if}
    <p class="note">A planet has one shared recipe at most. From several values it draws one, for all its plants. A plant's own recipe wins where both settle the same thing. Best kept to one or two settings.</p>
  {/if}
  {#if wrong}<p class="warning">{wrong}</p>{/if}
  {#if recipe.on && empty(recipe)}<p class="warning">It fixes nothing yet, so its plants are like those without a recipe.</p>{/if}

  <h2>Where it grows</h2>
  <LabelPicker title="Planets with any of these labels" chosen={recipe.labels} tip="The recipe can grow on a planet that has at least one of these labels." change={(labels) => change('labels', (r) => (r.labels = labels))} />
  <LabelPicker title="Only together with" chosen={recipe.with} tip="The planet needs all of these labels as well." change={(labels) => change('with', (r) => (r.with = labels))} />
  <LabelPicker title="Never together with" chosen={recipe.without} tip="The recipe never grows on a planet that has one of these labels." change={(labels) => change('without', (r) => (r.without = labels))} />
  {#each Object.entries(CLIMATE) as [what, { name, values }] (what)}
    <div class="field" data-tip="The recipe only grows where the planet's climate is one of the dark ones. Click one to allow it or rule it out.">
      <span>{name}{recipe.when[what] ? '' : ': any'}</span>
      <div class="levels">
        {#each values as level (level)}
          <button aria-pressed={recipe.when[what]?.includes(level) ?? true} onclick={() => toggle(what, level)}>{level}</button>
        {/each}
      </div>
    </div>
  {/each}

  <h2>What it fixes</h2>
  <p class="note">The climate decides everything that isn't here. How often each thing comes without a rule is set on the page Plants Generator.</p>
  {#each Object.entries(recipe.rules).filter(([key]) => key in SETTINGS) as [key, rule] (key)}
    {const setting = $derived(SETTINGS[key])}
    {const { off, note } = $derived(state(key, recipe.rules))}
    {const lines = $derived([rule, ...(rule.also ?? [])])}
    <div class={["rule", { off }]}>
      <strong>{setting.name}</strong>
      {#each lines as line, i (i)}
        {const wrong = $derived(quarrel(key, rule, i))}
        {#if i}<span class="and">and</span>{/if}
        <select aria-label="{setting.name}: how strict" data-tip="How strict this is. Must be: every plant. Is usually: about six plants in seven. More or less likely: only changes the odds." value={line.mode} onchange={(e) => { const mode = e.currentTarget.value as Mode; change(`${key}:${i}:mode`, (r) => (lineOf(r, key, i).mode = mode)); }}>
          {#each MODES as [mode, text] (mode)}<option value={mode}>{text}</option>{/each}
        </select>
        <button class="x" aria-label={lines.length > 1 ? `Remove this rule for ${setting.name}` : `Leave ${setting.name} to the climate`} data-tip={lines.length > 1 ? 'Removes this rule. The others for this setting stay.' : 'Takes this setting out of the recipe, so the climate and chance decide it again.'} onclick={() => drop(key, i)}>×</button>
        <div class="chips">
          {#each line.values as value (value)}
            <button class="chip" aria-label="Remove {setting.values[value] ?? value}" data-tip={key === 'body' ? BODY_TIPS[value] : undefined} onclick={() => change(`${key}:${i}:-${value}`, (r) => { const to = lineOf(r, key, i); to.values = to.values.filter((v) => v !== value); })}>{#if swatch(key, value)}<i style:background={swatch(key, value)}></i>{/if}{setting.values[value] ?? value} ×</button>
          {/each}
          {#if key === 'body'}
            <BodyPicker chosen={line.values} why={(body) => blocked(key, body, recipe.rules)} add={(bodies) => add(key, i, ...bodies)} />
          {:else if line.values.length < Object.keys(setting.values).length}
            <select aria-label="Add a value to {setting.name}" value="" onchange={(e) => { const value = e.currentTarget.value; e.currentTarget.value = ''; if (value) add(key, i, value); }}>
              <option value="">{line.values.length ? 'or…' : 'Choose…'}</option>
              {#each Object.entries(setting.values).filter(([v]) => !line.values.includes(v)) as [value, text] (value)}
                {const why = $derived(blocked(key, value, recipe.rules))}
                <option {value} disabled={!!why}>{text}{why ? ` (${why})` : ''}</option>
              {/each}
            </select>
          {/if}
          {#if i === lines.length - 1 && line.values.length}<button class="link more" aria-label="Another rule for {setting.name}" data-tip="Adds another rule for the same setting. All its rules hold at once." onclick={() => another(key)}>and…</button>{/if}
        </div>
        {#if wrong}<p class="warning">{wrong}</p>{/if}
      {/each}
      {#if off}<p class="warning">Does nothing now: {off}.</p>{:else if note}<p class="warning">{note}</p>{/if}
    </div>
  {/each}
  <select aria-label="Fix something else" data-tip="Adds a setting to the recipe. Everything that isn't in the recipe is left to the climate and chance." value="" onchange={(e) => { const key = e.currentTarget.value; e.currentTarget.value = ''; if (!key) return; if (recipe.rules[key]) another(key); else change(`${key}:new`, (r) => (r.rules[key] = { mode: 'always', values: [] })); }}>
    <option value="">Fix something else…</option>
    {#each Object.entries(PARTS) as [part, keys] (part)}
      <optgroup label={part}>
        {#each keys as key (key)}
          {const { off } = $derived(state(key, recipe.rules))}
          <option value={key} disabled={!!off}>{SETTINGS[key].name}{off ? ` (${off})` : recipe.rules[key] ? ' (another rule)' : ''}</option>
        {/each}
      </optgroup>
    {/each}
  </select>
</div>

<style>
  .editor { display: flex; flex-direction: column; gap: 8px; }
  .name { font-size: 18px; font-weight: 600; }
  textarea { resize: vertical; }
  h2 { margin: 12px 0 0; }
  .actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
  .actions label { margin-right: auto; }
  .chance { flex-direction: column; align-items: stretch; }
  .rule { display: grid; grid-template-columns: 1fr auto auto; gap: 4px 6px; align-items: center; border-top: 1px solid #ddd; padding-top: 8px; }
  .rule.off strong { text-decoration: line-through; }
  .rule .chips, .rule p { grid-column: 1 / -1; }
  .and { font-weight: 600; }
  .more { margin-left: 4px; }
  .chip i { display: inline-block; width: 11px; height: 11px; margin-right: 5px; border: 1px solid #111; }
  .x { border-color: transparent; padding: 2px 7px; }
</style>
