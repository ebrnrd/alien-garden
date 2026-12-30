<!-- What stars are like. So far only how many planets they have; their kinds still take turns. -->
<script lang="ts">
  import { chancesOf } from './planets.ts';
  import { store } from './store.svelte.ts';

  const YEAR = 26; // stars, one every two weeks
  const chances = $derived(chancesOf(store.stars));
  const nothing = $derived(chances.every(({ count }) => !store.stars.planets[count]));
</script>

<div class="view">
  <h1>How many planets a star has</h1>
  <p>Move a slider up to see that number of planets more often, or to 0 to never see it. Only stars the ship hasn't reached yet follow it.</p>
  <table>
    <thead><tr><th>Planets</th><th>How often</th><th>Chance</th><th>In a year</th></tr></thead>
    <tbody>
      {#each chances as { count, chance } (count)}
        <tr>
          <th scope="row">{count}</th>
          <td><input type="range" min="0" max="100" step="5" aria-label="How often a star has {count} planets" value={store.stars.planets[count] ?? 0} oninput={(e) => { const often = +e.currentTarget.value; store.changeStars(String(count), { ...store.stars, planets: { ...store.stars.planets, [count]: often } }); }} /></td>
          <td>{Math.round(chance * 100)}%</td>
          <td>about {Math.round(chance * YEAR)} of {YEAR} stars</td>
        </tr>
      {/each}
    </tbody>
  </table>
  {#if nothing}<p class="note">All are at 0, so every star has three.</p>{/if}
  <p class="note">A star has about as many plants as there are active players, however many planets it has. With four planets each has fewer plants, with two each has more.</p>
</div>

<style>
  .view { display: flex; flex-direction: column; gap: 12px; max-width: 640px; }
  h1, p { margin: 0; }
  h1 { font-size: 18px; }
  table { border-collapse: collapse; }
  th, td { padding: 6px 16px 6px 0; text-align: left; }
  input { width: 200px; }
</style>
