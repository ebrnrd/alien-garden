<script lang="ts">
  import { isWhole, LONGEST, PLANETS, suggest, wordsOf, type NameSet } from '../../src/game/naming.ts';
  import { store } from './store.svelte.ts';

  const EACH = 8;
  const WEEKS = 2; // how long the ship stays at a star
  const PARTS = [
    { key: 'first', name: 'First words', write: (word: string) => word[0].toUpperCase() + word.slice(1) },
    { key: 'second', name: 'Second words', write: (word: string) => word[0].toLowerCase() + word.slice(1) },
  ] as const;
  const plain = (name: string) => name.trim().toLowerCase();
  const seed = () => crypto.randomUUID();
  const offer = () => ({ seed: seed(), turns: Array.from({ length: PLANETS + 1 }, () => 0) });
  const fresh = () => Array.from({ length: EACH }, offer);
  const ORDER = ['1st planet', '2nd planet', '3rd planet', '4th planet'];

  const names = $derived(store.names);
  const taken = $derived([...names.stars.flatMap(wordsOf), ...names.first, ...names.second]);
  let offers = $state(fresh());
  const offered = $derived(offers.map(({ seed, turns }) => suggest(seed, taken, turns)));

  /** How often each name is in the list */
  const counts = $derived.by(() => {
    const out = new Map<string, number>();
    for (const name of names.stars.flatMap(wordsOf).map(plain)) out.set(name, (out.get(name) ?? 0) + 1);
    return out;
  });
  function problems(set: NameSet): string[] {
    const all = wordsOf(set);
    const twice = [...new Set(all.filter((name) => name.trim() && counts.get(plain(name))! > 1))];
    const long = all.filter((name) => name.trim().length > LONGEST);
    return [
      ...(all.some((name) => !name.trim()) ? ['A name is missing.'] : []),
      ...(twice.length ? [`Used more than once: ${twice.join(', ')}.`] : []),
      ...(long.length ? [`Longer than ${LONGEST} letters, so it may not fit on a phone: ${long.join(', ')}.`] : []),
      ...(isWhole(set) ? [] : ['The game leaves this set out until all its names are there and different.']),
    ];
  }
  const whole = $derived(names.stars.filter(isWhole).length);
  const months = $derived(Math.round((whole * WEEKS * 12) / 52));
  const lasts = $derived(whole * WEEKS < 9 ? `${whole * WEEKS} weeks` : `about ${months} months`);

  function keep(i: number) {
    const set = offered[i];
    store.changeNames(`keep:${offers[i].seed}`, ({ stars }) => stars.push(set));
    offers[i] = offer();
  }
  function write(i: number, slot: number, name: string) {
    store.changeNames(`set:${i}:${slot}`, ({ stars }) => {
      if (slot) stars[i].planets[slot - 1] = name;
      else stars[i].star = name;
    });
  }
  const move = (i: number) => store.changeNames(`up:${i}:${Date.now()}`, ({ stars }) => stars.splice(i - 1, 0, ...stars.splice(i, 1)));
  const drop = (i: number) => store.changeNames(`drop:${i}:${Date.now()}`, ({ stars }) => stars.splice(i, 1));

  // ---- words for plants
  let round = $state(0);
  const examples = $derived.by(() => {
    void round;
    const any = (words: string[]) => words[Math.floor(Math.random() * words.length)];
    return Array.from({ length: 12 }, () => `${any(names.first)} ${any(names.second)}`);
  });
  const both = $derived(names.first.filter((word) => names.second.some((other) => plain(other) === plain(word))));
  let says = $state({ first: '', second: '' });
  function add(event: SubmitEvent, { key, write }: (typeof PARTS)[number]) {
    event.preventDefault();
    const input = (event.currentTarget as HTMLFormElement).elements.namedItem('words') as HTMLInputElement;
    const typed = [...new Map(input.value.split(',').map((w) => w.trim().replaceAll("'", '’')).filter(Boolean).map((w) => [plain(w), write(w)])).values()];
    const there = typed.filter((word) => names[key].some((other) => plain(other) === plain(word)));
    const added = typed.filter((word) => !there.includes(word));
    says[key] = there.length ? `Already there: ${there.join(', ')}.` : '';
    if (added.length) store.changeNames(`add:${added.join()}`, (all) => (all[key] = [...all[key], ...added].sort()));
    input.value = '';
  }
  const remove = (key: 'first' | 'second', word: string) => store.changeNames(`remove:${word}`, (all) => (all[key] = all[key].filter((w) => w !== word)));
</script>

<div class="view">
  <section>
    <h1>Stars and planets</h1>
    <p>{whole ? `${whole} ${whole === 1 ? 'set' : 'sets'}, enough for ${lasts}.` : 'No sets yet, so the game invents all names by itself.'} Each new star takes the next set from the top. When none is left, the game invents one.</p>
    <p class="note">Planets are counted from the nearest to their star. A star with fewer planets leaves the last names unused; how many it has isn't decided here.</p>
    <p class="note">A new game starts at its third star, so it takes three sets at once. Stars that have a name keep it, whatever changes here.</p>
    {#if names.stars.length}
      <table>
        <thead><tr><th></th><th>Star</th>{#each ORDER as name (name)}<th>{name}</th>{/each}<th></th></tr></thead>
        <tbody>
          {#each names.stars as set, i (i)}
            {const wrong = $derived(problems(set))}
            <tr>
              <td class="note">{i + 1}</td>
              {#each wordsOf(set) as name, slot (slot)}
                <td><input class={{ star: !slot }} aria-label="{slot ? `Planet ${slot}` : 'Star'} of set {i + 1}" value={name} oninput={(e) => write(i, slot, e.currentTarget.value)} /></td>
              {/each}
              <td class="do">
                <span data-tip="Moves this set up, so it is used sooner."><button aria-label="Move set {i + 1} up" disabled={!i} onclick={() => move(i)}>↑</button></span>
                <button aria-label="Remove set {i + 1}" data-tip="Removes this set. Undo brings it back." onclick={() => drop(i)}>×</button>
              </td>
            </tr>
            {#if wrong.length}<tr><td></td><td colspan="6"><p class="warning">{wrong.join(' ')}</p></td></tr>{/if}
          {/each}
        </tbody>
      </table>
    {/if}
    <div><button data-tip="Adds an empty set to the list, to write all its names yourself." onclick={() => store.changeNames(`own:${Date.now()}`, ({ stars }) => stars.push({ star: '', planets: Array.from({ length: PLANETS }, () => '') }))}>Write a set myself</button></div>

    <h2>Suggestions</h2>
    <p class="note">Click a name for another one with the same sounds. After you keep a set, you can still change it in the list.</p>
    <div class="offers">
      {#each offered as set, i (offers[i].seed)}
        <div class="offer">
          {#each wordsOf(set) as name, slot (slot)}<button class={["link", { star: !slot }]} data-tip="Another name with the same sounds." onclick={() => offers[i].turns[slot]++}>{name}</button>{/each}
          <span class="do"><button data-tip="Puts this set at the end of your list." onclick={() => keep(i)}>Keep</button><button aria-label="Another set instead of {set.star}" data-tip="Throws this set away and suggests another." onclick={() => (offers[i] = offer())}>×</button></span>
        </div>
      {/each}
    </div>
    <div><button data-tip="Throws all of these away and suggests eight new sets." onclick={() => (offers = fresh())}>Other suggestions</button></div>
  </section>

  <section>
    <h1>Words for plants</h1>
    <p>{names.first.length} × {names.second.length} words make {(names.first.length * names.second.length).toLocaleString('en')} names. Players choose one of each, and every name is used only once.</p>
    <p class="note">In your test game, the names that made-up players gave to plants can change when you change the words.</p>
    {#if both.length}<p class="warning">In both lists: {both.join(', ')}.</p>{/if}
    <h2>Examples <button data-tip="Puts words together at random, to see whether they fit." onclick={() => round++}>Others</button></h2>
    <ul class="examples">{#each examples as name, i (i)}<li>{name}</li>{/each}</ul>
    {#each PARTS as part (part.key)}
      <h2>{part.name}</h2>
      <form onsubmit={(e) => add(e, part)}><input name="words" aria-label="Add to: {part.name}" placeholder="One word, or several with commas" autocomplete="off" /><button>Add</button></form>
      {#if says[part.key]}<p class="note" role="status">{says[part.key]}</p>{/if}
      <div class="chips" data-tip={names[part.key].length > 1 ? 'Click a word to remove it. Undo brings it back.' : 'The last word has to stay.'}>
        {#each names[part.key] as word (word)}<button class="chip" aria-label="Remove {word}" disabled={names[part.key].length < 2} onclick={() => remove(part.key, word)}>{word} ×</button>{/each}
      </div>
    {/each}
  </section>
</div>

<style>
  .view { display: grid; grid-template-columns: minmax(0, 3fr) minmax(300px, 2fr); gap: 40px; align-items: start; max-width: 1400px; }
  section { display: flex; flex-direction: column; gap: 8px; }
  h1 { margin: 0; font-size: 18px; }
  h2 { margin: 14px 0 0; }
  h2 button { margin-left: 8px; font-size: 13px; font-weight: 400; padding: 2px 8px; }
  table { border-collapse: collapse; }
  th, td { padding: 2px 6px 2px 0; text-align: left; }
  th { font-size: 13px; font-weight: 600; }
  .star { font-weight: 600; }
  .do { white-space: nowrap; }
  .do button { padding: 3px 8px; margin-left: 2px; }
  .offers { display: grid; }
  .offer { display: grid; grid-template-columns: repeat(5, minmax(0, 1fr)) auto; gap: 8px; align-items: center; padding: 5px 0; border-bottom: 1px solid #ddd; }
  .link { text-align: left; }
  .examples { margin: 0; padding: 0; list-style: none; columns: 2; }
  form { display: flex; gap: 4px; }
  @media (max-width: 1000px) { .view { grid-template-columns: minmax(0, 1fr); } }
</style>
