<!-- The numbers that shape how the game feels, and what comes of them. Each says what it was at first. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { FIRST_NUMBERS, type Numbers } from '../../src/game/numbers.ts';
  import { hardOf, planetsOf } from '../../src/game/stars.ts';
  import { store } from './store.svelte.ts';

  const n = $derived(store.numbers);
  type Groups = Record<string, Record<string, number>>;
  interface Knob {
    group: keyof Numbers;
    key: string;
    name: string;
    tip: string;
    min: number;
    max: number;
    step: number;
    says: (x: number) => string;
  }
  const days = (x: number) => `${+x.toFixed(1)} ${+x.toFixed(1) === 1 ? 'day' : 'days'}`;
  const hours = (x: number) => (x < 1 ? `${x * 60} minutes` : `${x} ${x === 1 ? 'hour' : 'hours'}`);
  const percent = (x: number) => `${Math.round(x * 100)}%`;
  const valueOf = (from: Numbers, { group, key }: Knob) => (from as unknown as Groups)[group][key];
  /** Some numbers can't pass each other: moving one takes the other along */
  function set({ group, key }: Knob, value: number) {
    store.changeNumbers(`${group}:${key}`, (numbers) => {
      (numbers as unknown as Groups)[group][key] = value;
      const { growing, tolerance: t, grades: g } = numbers;
      if (key === 'fewest') growing.most = Math.max(growing.most, value);
      if (group === 'growing' && key === 'most') growing.fewest = Math.min(growing.fewest, value);
      if (group === 'tolerance' && key !== 'perfect') {
        if (key === 'narrow') t.medium = Math.max(t.medium, value);
        if (key === 'wide') t.medium = Math.min(t.medium, value);
        t.narrow = Math.min(t.narrow, t.medium);
        t.wide = Math.max(t.wide, t.medium);
      }
      if (group === 'grades') {
        const order = ['S', 'A', 'B', 'C'] as const;
        const at = order.indexOf(key as 'S');
        order.forEach((letter, i) => (g[letter] = i < at ? Math.max(g[letter], value) : i > at ? Math.min(g[letter], value) : value));
      }
    });
  }

  const TIME: Knob[] = [
    { group: 'ship', key: 'stay', name: 'The ship stays at a star', tip: 'How long players have for one star, before the ship flies on.', min: 3, max: 30, step: 1, says: days },
    { group: 'ship', key: 'travel', name: 'Travel to the next star', tip: 'How long the ship is on its way between two stars. Players can look after their plants, but not get seeds.', min: 0.25, max: 24, step: 0.25, says: hours },
    { group: 'ship', key: 'late', name: 'Seeds of a late discovery', tip: 'A plant that is discovered after the ship has left: for so long others can still take a seed of it.', min: 0.5, max: 14, step: 0.5, says: days },
    { group: 'ship', key: 'vote', name: 'Voting on a name', tip: 'From the first proposal until the name is final.', min: 0.5, max: 14, step: 0.5, says: days },
  ];
  const WORLD: Knob[] = [
    { group: 'plants', key: 'perPlayer', name: 'Plants for each active player', tip: 'How many plants a star has to discover, compared with the players who were active at the star before.', min: 0.25, max: 3, step: 0.05, says: (x) => `${x}` },
    { group: 'plants', key: 'most', name: 'Most plants a star can have', tip: 'However many players there are.', min: 50, max: 2000, step: 50, says: (x) => `${x} plants` },
  ];
  const SEEDS: Knob = { group: 'seeds', key: 'held', name: 'Seeds a player can hold', tip: 'Seeds in the seed tray, not yet planted.', min: 2, max: 6, step: 1, says: (x) => `${x} seeds` };
  const GROW: Knob[] = [
    { group: 'growing', key: 'fewest', name: 'Fastest plant is grown after', tip: 'With good care. Every plant has its own number of days, all between these two equally often.', min: 1, max: 14, step: 1, says: days },
    { group: 'growing', key: 'most', name: 'Slowest plant is grown after', tip: 'With good care. Mistakes make every plant slower.', min: 1, max: 21, step: 1, says: days },
  ];
  const DRY: Knob = { group: 'water', key: 'drying', name: 'How fast soil dries', tip: 'Decides how often players have to water. Warm, dry air makes it faster still, cool, damp air slower.', min: 0.5, max: 8, step: 0.25, says: (x) => `${Math.round(x * 4)}% a day` };
  const TOLERANCE: Knob[] = [
    { group: 'tolerance', key: 'narrow', name: 'Picky', tip: 'How far a setting can be off before it really harms a plant that is picky about it.', min: 0.2, max: 3, step: 0.05, says: around },
    { group: 'tolerance', key: 'medium', name: 'Ordinary', tip: 'The same for a plant that is neither picky nor tough about it.', min: 0.2, max: 3, step: 0.05, says: around },
    { group: 'tolerance', key: 'wide', name: 'Tough', tip: 'The same for a plant that is tough about it.', min: 0.2, max: 3, step: 0.05, says: around },
    { group: 'tolerance', key: 'perfect', name: 'Counts as perfect', tip: 'This part of the room above does no harm at all. The smaller, the harder it is to get an S.', min: 0, max: 0.9, step: 0.05, says: (x) => `the inner ${percent(x)}` },
  ];
  const TROUBLE: Knob[] = [
    { group: 'trouble', key: 'limit', name: 'What a plant can bear', tip: 'One setting that is far off counts as 1, a picky one up to 3. As long as they add up to less than this, a plant never dies, it only suffers and grows slower.', min: 1, max: 4.5, step: 0.1, says: (x) => `less than ${x}` },
    { group: 'trouble', key: 'slow', name: 'How slowly it weakens', tip: 'The higher, the more time there is to notice a mistake. It recovers more slowly too.', min: 0.5, max: 10, step: 0.25, says: (x) => `${x}×` },
  ];
  const GRADES: Knob[] = (['S', 'A', 'B', 'C'] as const).map((key) => ({ group: 'grades', key, name: `${key} from`, tip: 'How well a plant was kept over its life and at its end, compared with a perfect life. For an S its whole life has to reach this too, not only its end.', min: 0.05, max: 1, step: 0.01, says: percent }));
  const RARE: Knob[] = [
    ['coat', 'Coat', 'Wool, hairs, crystals or a crust.'],
    ['turned', 'Turned one way', 'All leaves face the same way.'],
    ['shut', 'Shut', 'Leaves that are closed.'],
    ['floats', 'Floats', 'Parts filled with air.'],
  ].map(([key, name, tip]) => ({ group: 'rare', key, name, tip: `${tip} Over all climates together: some make it likelier. Recipes can always ask for it. 0: never by chance.`, min: 0, max: 300, step: 5, says: (x) => (x ? `1 plant in ${x}` : 'never') }));

  function around(x: number) {
    return `± ${+(x * 5).toFixed(1)} °C, ± ${Math.round(x * 25)}% light or humidity`;
  }

  // ---- what comes of them
  const HERB = 21; // days of a real plant until it has faded; a day here is 15 of them (life.js, case.js)
  const until = (harm: number) => (harm > n.trouble.limit ? ((HERB / 15) * n.trouble.slow * n.trouble.limit) / (harm - n.trouble.limit) : 0);
  const fate = (harm: number) => (until(harm) ? `dies in about ${days(until(harm))}` : 'never dies');
  const wateringDays = $derived(Math.log((2 + 0.04 * 80) / (2 + 0.04 * 40)) / (0.04 * n.water.drying));
  const plantsFor = (players: number) => Math.min(n.plants.most, Math.round(players * n.plants.perPlayer));

  // Their climates don't follow from any number here, so they are made once, a few at a time
  const STARS = 120;
  let climates = $state.raw<Record<string, string>[]>([]);
  onMount(() => {
    const source = { content: store.content, names: store.names, rules: store.stars, coming: {}, labels: store.labels };
    const found: Record<string, string>[] = [];
    let star = 0;
    let timer: ReturnType<typeof setTimeout>;
    const more = () => {
      const from = performance.now();
      while (star < STARS && performance.now() - from < 12) found.push(...planetsOf(source, ++star).map(({ climate }) => climate));
      if (star < STARS) timer = setTimeout(more, 0);
      else climates = found;
    };
    more();
    return () => clearTimeout(timer);
  });
  const LEVELS = ['1', '2', '3', '4', '5'];
  const spread = $derived(LEVELS.map((level) => climates.filter((c) => hardOf(c, n.difficulty.far) === +level).length / (climates.length || 1)));
  const FAR: Knob = { group: 'difficulty', key: 'far', name: 'How hard planets are overall', tip: 'The further a climate is from the middle, the harder its planet. This makes all of them easier or harder.', min: 0.5, max: 2.5, step: 0.05, says: (x) => `${x}×` };
  const OTHER: Knob = { group: 'difficulty', key: 'other', name: 'Easier or harder than their planet', tip: 'So many plants are one level easier, and as many one level harder, so the number of a planet is only an average.', min: 0, max: 0.5, step: 0.05, says: (x) => `${percent(x)} each way` };
  const SLIDERS = 4; // temperature, light, humidity, water
  function level(at: string, which: 0 | 1, value: number) {
    store.changeNumbers(`level:${at}:${which}`, ({ difficulty: { levels } }) => {
      const other = Math.min(levels[at][1 - which], SLIDERS - value);
      levels[at] = which ? [other, value] : [value, other];
    });
  }
  const sameLevels = $derived(JSON.stringify(n.difficulty.levels) === JSON.stringify(FIRST_NUMBERS.difficulty.levels));
</script>

{#snippet knob(k: Knob)}
  {const value = $derived(valueOf(n, k))}
  {const first = $derived(valueOf(FIRST_NUMBERS, k))}
  <div class="knob">
    <span class="name" data-tip={k.tip}>{k.name}</span>
    <input type="range" min={k.min} max={k.max} step={k.step} aria-label={k.name} aria-valuetext={k.says(value)} {value} oninput={(e) => set(k, +e.currentTarget.value)} />
    <strong>{k.says(value)}</strong>
    {#if value !== first}<button data-tip="Back to what it was at first." onclick={() => set(k, first)}>Was {k.says(first)}</button>{/if}
  </div>
{/snippet}

<div class="view">
  <p class="top">How the game feels. Point at a name to read what it does. The game uses changes the next time its page is loaded.</p>

  <section>
    <h1>Time and the ship</h1>
    {#each TIME as k (k.key)}{@render knob(k)}{/each}
    <p class="note">About {Math.round(365 / (n.ship.stay + n.ship.travel / 24))} stars a year. A game that has started keeps these four: start again in the game's test menu to try them.</p>
    {#if n.ship.travel >= n.ship.late * 24}<p class="warning">The journey takes at least as long as late seeds are kept, so some can never be taken.</p>{/if}
  </section>

  <section>
    <h1>Plants to discover</h1>
    {#each WORLD as k (k.key)}{@render knob(k)}{/each}
    {@render knob(SEEDS)}
    <p class="note">Plants of a star: {plantsFor(50)} for 50 active players, {plantsFor(300)} for 300 players, {plantsFor(2000)} for 2000 players. A game that has started keeps its number of plants.</p>
  </section>

  <section>
    <h1>Growing and watering</h1>
    {#each GROW as k (k.key)}{@render knob(k)}{/each}
    {@render knob(DRY)}
    <p class="note">At 20 °C and 50% humidity, soil goes from 80% to 40% water in about {days(wateringDays)}. {n.growing.most > n.ship.stay ? 'The slowest plants need longer than the ship stays.' : ''}</p>
  </section>

  <section>
    <h1>How exact care has to be</h1>
    {#each TOLERANCE as k (k.key)}{@render knob(k)}{/each}
    <p class="note">Inside this room a plant shows a mistake only faintly. At twice as far off it can't get worse, except where it is picky.</p>
  </section>

  <section>
    <h1>Difficulty of planets</h1>
    {@render knob(FAR)}
    <table>
      <thead><tr><th>Difficulty</th><th>Planets</th><th data-tip="About how many of temperature, light, humidity and water its plants are picky. The rest are ordinary.">Picky about</th><th data-tip="About how many of the four its plants are tough.">Tough about</th></tr></thead>
      <tbody>
        {#each LEVELS as at, i (at)}
          <tr>
            <th scope="row">{at}</th>
            <td>{#if climates.length}<span class="bar" style:width="{spread[i] * 160}px"></span> {percent(spread[i])}{:else}…{/if}</td>
            {#each [0, 1] as const as which (which)}
              <td><select aria-label="Difficulty {at}: {which ? 'tough' : 'picky'} about how many" value={n.difficulty.levels[at][which]} onchange={(e) => level(at, which, +e.currentTarget.value)}>{#each { length: SLIDERS + 1 }, count (count)}<option value={count}>{count} of 4</option>{/each}</select></td>
            {/each}
          </tr>
        {/each}
      </tbody>
    </table>
    {#if !sameLevels}<div><button data-tip="Picky and tough as they were at first." onclick={() => store.changeNumbers('levels', ({ difficulty }) => (difficulty.levels = structuredClone(FIRST_NUMBERS.difficulty.levels)))}>Table as it was</button></div>{/if}
    {@render knob(OTHER)}
  </section>

  <section>
    <h1>Suffering and dying</h1>
    {#each TROUBLE as k (k.key)}{@render knob(k)}{/each}
    <ul>
      <li>One ordinary setting as wrong as it gets: {fate(1)}</li>
      <li>Two of them: {fate(2)}</li>
      <li>One picky setting as wrong as it gets: {fate(3)}</li>
      <li>Everything very wrong: {fate(5)}</li>
    </ul>
  </section>

  <section>
    <h1>Grades</h1>
    {#each GRADES as k (k.key)}{@render knob(k)}{/each}
    <p class="note">Below C it is a D.</p>
  </section>

  <section>
    <h1>Rare looks</h1>
    {#each RARE as k (k.key)}{@render knob(k)}{/each}
    <p class="note">Plants in this tool follow after you reload its page.</p>
  </section>
</div>

<style>
  .view { display: grid; grid-template-columns: repeat(auto-fit, minmax(560px, 1fr)); gap: 16px; align-items: start; max-width: 1500px; }
  .top { grid-column: 1 / -1; margin: 0; }
  section { display: flex; flex-direction: column; gap: 10px; padding: 14px; background: #fff; border: 1px solid #ccc; border-radius: 4px; }
  h1, p, ul { margin: 0; }
  h1 { font-size: 16px; }
  ul { padding-left: 18px; }
  .knob { display: grid; grid-template-columns: 190px 130px minmax(0, 1fr) auto; gap: 10px; align-items: center; min-height: 30px; }
  .knob input { width: 100%; }
  table { border-collapse: collapse; }
  th, td { padding: 3px 14px 3px 0; text-align: left; }
  td:nth-child(2) { width: 220px; }
  .bar { display: inline-block; height: 10px; background: #111; }
  @media (max-width: 640px) { .view { grid-template-columns: minmax(0, 1fr); } .knob { grid-template-columns: 1fr 1fr; } }
</style>
