<!-- Every word players read, sorted by where they meet it. Warns when a text asks for a value the game doesn't have. -->
<script lang="ts">
  import type { Text, TextName } from '../../src/texts.ts';
  import { store } from './store.svelte.ts';

  let { group = $bindable() }: { group: string } = $props();
  const GROUPS: Record<string, string> = {
    title: 'Name of the game',
    signIn: 'Signing in',
    menu: 'Menu',
    system: 'Solar system',
    seeds: 'Seeds',
    case: 'Plants in their cases',
    settings: 'Settings of a case',
    finish: 'Completing a plant',
    naming: 'Naming a plant',
    catalogue: 'Catalogue',
    people: 'Names of players and plants',
    diary: 'Diary',
    garden: 'Garden',
    guide: 'Care guide',
    signs: 'Care guide: signs',
    causes: 'Care guide: reasons',
    player: 'Account',
    other: 'Other',
  };
  const ALOUD = 'Not seen,';
  const all = $derived(Object.entries(store.texts) as [TextName, Text][]);
  const groupOf = (name: string) => name.split('.')[0];
  const groups = $derived([...new Set([...Object.keys(GROUPS), ...all.map(([name]) => groupOf(name))])].map((id) => ({ id, name: GROUPS[id] ?? id, texts: all.filter(([name]) => groupOf(name) === id) })).filter(({ texts }) => texts.length));
  let words = $state('');
  const found = $derived.by(() => {
    const wanted = words.trim().toLowerCase();
    return wanted ? groups.map((g) => ({ ...g, texts: g.texts.filter(([, t]) => [t.text, t.one ?? ''].some((x) => x.toLowerCase().includes(wanted))) })).filter(({ texts }) => texts.length) : groups.filter(({ id }) => id === (GROUPS[group] ? group : 'title'));
  });

  const asked = (text: string) => [...text.matchAll(/\{([^}]*)\}/g)].map((m) => m[1]);
  function wrong({ text, one, with: has = [] }: Text): string | undefined {
    if (!text.trim() || one?.trim() === '') return 'Empty: players would see nothing here.';
    const strange = [...asked(text), ...asked(one ?? '')].find((x) => !has.includes(x));
    if (strange !== undefined) return `The game doesn't know {${strange}} here, so players would see it like this.`;
    if (/[{}]/.test((text + (one ?? '')).replace(/\{[^{}]*\}/g, ''))) return 'A { or } is missing or left over.';
  }
  function missing({ text, with: has = [] }: Text): string | undefined {
    const gone = has.filter((x) => !asked(text).includes(x));
    return gone.length ? `Doesn't show ${gone.map((x) => `{${x}}`).join(' and ')}. That's fine if you mean it.` : undefined;
  }
  const bad = $derived(all.filter(([, t]) => wrong(t)));
  const write = (name: TextName, what: 'text' | 'one', value: string) => store.changeTexts(`${name}:${what}`, (texts) => (texts[name][what] = value));
</script>

{#snippet field(name: TextName, what: 'text' | 'one', value: string, label: string)}
  <textarea rows="1" aria-label={label} {value} oninput={(e) => write(name, what, e.currentTarget.value.replaceAll('\n', ' '))}></textarea>
{/snippet}

<div class="view">
  <nav aria-label="Parts of the game">
    <input type="search" placeholder="Search all texts" aria-label="Search all texts" bind:value={words} />
    {#each groups as { id, name, texts } (id)}
      <button aria-pressed={!words.trim() && id === found[0]?.id} onclick={() => ((group = id), (words = ''))}><span>{name}</span><span>{texts.some(([, t]) => wrong(t)) ? '! ' : ''}{texts.length}</span></button>
    {/each}
  </nav>
  <div class="texts">
    <p class="note">Every word players read. The game shows changes the next time its page is loaded. Longer texts than now may not fit on a phone, so have a look at them in the game.</p>
    {#if bad.length}<p class="warning">Something is wrong with {bad.length === 1 ? 'one text' : `${bad.length} texts`}, under {[...new Set(bad.map(([name]) => GROUPS[groupOf(name)] ?? groupOf(name)))].join(', ')}.</p>{/if}
    {#each found as { id, name, texts } (id)}
      <h1>{name}</h1>
      {#each [texts.filter(([, t]) => !t.where.startsWith(ALOUD)), texts.filter(([, t]) => t.where.startsWith(ALOUD))] as part, aloud (aloud)}
        {#if part.length}
          {#if aloud}<h2>Only read aloud, for blind players</h2>{/if}
          {#each part as [key, t] (key)}
            <div class="text">
              <div class="where">{aloud ? t.where.split(': ').slice(1).join(': ') : t.where}
                {#if t.with}<div class="note" data-tip="The game puts the real value there. You can move it, or leave it out.">With {t.with.map((x) => `{${x}}`).join(', ')}</div>{/if}
              </div>
              <div class="fields">
                {@render field(key, 'text', t.text, t.where)}
                {#if t.one !== undefined}<label data-tip={'Used instead when {count} is 1.'}><span class="note">For just one</span>{@render field(key, 'one', t.one, `${t.where}, for just one`)}</label>{/if}
                {#if wrong(t)}<p class="warning">{wrong(t)}</p>{:else if missing(t)}<p class="note">{missing(t)}</p>{/if}
              </div>
            </div>
          {/each}
        {/if}
      {/each}
    {:else}<p>No text has these words.</p>{/each}
  </div>
</div>

<style>
  .view { display: grid; grid-template-columns: 250px minmax(0, 900px); gap: 24px; align-items: start; }
  nav { position: sticky; top: 70px; display: flex; flex-direction: column; gap: 2px; }
  nav input { margin-bottom: 8px; padding: 4px 6px; border: 1px solid #ccc; border-radius: 4px; }
  nav button { display: flex; justify-content: space-between; border-color: transparent; background: none; text-align: left; }
  nav button[aria-pressed='true'] { background: #111; }
  .texts { display: flex; flex-direction: column; gap: 10px; }
  h1 { margin: 8px 0 0; font-size: 18px; }
  h2 { margin: 12px 0 0; }
  .text { display: grid; grid-template-columns: 280px minmax(0, 1fr); gap: 16px; align-items: start; padding: 8px 0; border-top: 1px solid #ddd; }
  .fields { display: flex; flex-direction: column; gap: 6px; }
  label .note { flex: none; }
  textarea { field-sizing: content; resize: none; }
  @media (max-width: 800px) { .view, .text { grid-template-columns: minmax(0, 1fr); } nav { position: static; } }
</style>
