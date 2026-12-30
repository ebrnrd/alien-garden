<!-- What stars are like: how many planets they have, and the kinds of stars there are. -->
<script lang="ts">
  import KindEditor from './KindEditor.svelte';
  import { chancesOf, kindsOf } from './planets.ts';
  import { store } from './store.svelte.ts';

  const YEAR = 26; // stars, one every two weeks
  const chances = $derived(chancesOf(store.stars));
  const nothing = $derived(chances.every(({ count }) => !store.stars.planets[count]));
  const kinds = $derived(kindsOf(store.stars));
  let open = $state('');
  const kind = $derived(store.stars.kinds.find(({ id }) => id === open) ?? store.stars.kinds[0]);

  function add() {
    const id = crypto.randomUUID().slice(0, 8);
    store.changeStars(`add:${id}`, { ...store.stars, kinds: [...store.stars.kinds, { id, name: 'New kind', hue: '#70bcfa', brightness: [1, 2], often: 0 }] });
    open = id;
  }
  const often = (id: string, value: number) => store.changeStars(`often:${id}`, { ...store.stars, kinds: store.stars.kinds.map((k) => (k.id === id ? { ...k, often: value } : k)) });
</script>

<div class="view">
  <section>
    <h1>Kinds of stars</h1>
    <p>Each star is one of these. Only stars the ship hasn't reached yet follow changes here.</p>
    <table>
      <thead><tr><th>Kind</th><th>How often</th><th>Chance</th><th>In a year</th></tr></thead>
      <tbody>
        {#each kinds as { kind: k, chance } (k.id)}
          <tr>
            <th scope="row"><button aria-pressed={k === kind} data-tip="Opens this kind, to change its name, colour, brightness and looks." onclick={() => (open = k.id)}>{k.name || 'Without a name'}</button></th>
            <td><input type="range" min="0" max="100" step="5" aria-label="How often a star is: {k.name}" value={k.often} oninput={(e) => often(k.id, +e.currentTarget.value)} /></td>
            <td>{Math.round(chance * 100)}%</td>
            <td>about {Math.round(chance * YEAR)} of {YEAR} stars</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if store.stars.kinds.every((k) => !k.often)}<p class="note">All are at 0, so all kinds are equally likely.</p>{/if}
    <div><button data-tip="Adds a kind. No star gets it before you move its slider up." onclick={add}>New kind</button></div>
    {#if kind}{#key kind.id}<KindEditor {kind} />{/key}{/if}
  </section>

  <section>
    <h1>How many planets a star has</h1>
    <p>Move a slider up to see that number of planets more often, or to 0 to never see it.</p>
    <table>
      <thead><tr><th>Planets</th><th>How often</th><th>Chance</th><th>In a year</th></tr></thead>
      <tbody>
        {#each chances as { count, chance } (count)}
          <tr>
            <th scope="row">{count}</th>
            <td><input type="range" min="0" max="100" step="5" aria-label="How often a star has {count} planets" value={store.stars.planets[count] ?? 0} oninput={(e) => { const value = +e.currentTarget.value; store.changeStars(String(count), { ...store.stars, planets: { ...store.stars.planets, [count]: value } }); }} /></td>
            <td>{Math.round(chance * 100)}%</td>
            <td>about {Math.round(chance * YEAR)} of {YEAR} stars</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if nothing}<p class="note">All are at 0, so every star has three.</p>{/if}
    <p class="note">A star has about as many plants as there are active players, however many planets it has. With four planets each has fewer plants, with two each has more.</p>
  </section>
</div>

<style>
  .view { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); gap: 40px; align-items: start; max-width: 1500px; }
  section { display: flex; flex-direction: column; gap: 12px; }
  h1 { margin: 0; font-size: 18px; }
  table { border-collapse: collapse; }
  th, td { padding: 4px 14px 4px 0; text-align: left; }
  td input { width: 170px; }
  @media (max-width: 1100px) { .view { grid-template-columns: minmax(0, 1fr); } }
</style>
