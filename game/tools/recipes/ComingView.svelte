<!-- The stars of the game in their order, as they will be when the ship arrives. The author can change single ones, and keep them as they are. -->
<script lang="ts">
  import type { GrownShape } from 'virtual:engine';
  import { onMount } from 'svelte';
  import { PlanetRules, Star } from 'virtual:heavens';
  import { FEWEST } from '../../src/game/making.ts';
  import { LONGEST, PLANETS, wordsOf } from '../../src/game/naming.ts';
  import { followedBy, hardOf, madeOf, nameStars, planetsOf, sunOf, type PlanetChoice, type Source, type StarChoice, type SunChoice } from '../../src/game/stars.ts';
  import LabelPicker from './LabelPicker.svelte';
  import Plant from './Plant.svelte';
  import { previews } from './previews.ts';
  import { store } from './store.svelte.ts';

  let { star = $bindable(), edit, open }: { star: number; edit: (recipe: string) => void; open: (shape: GrownShape, title: string) => void } = $props();

  const YEAR = 26; // stars
  const SIZE = 220;
  const WAIT = 150; // after the last change, until the planets are drawn
  const { CLIMATE } = PlanetRules;
  const LOOKS = [['surface', 'Surface', Star.SURFACES], ['border', 'Border', Star.BORDERS], ['reach', 'Border length', Star.REACH]] as const;
  const SLOTS = Array.from({ length: PLANETS }, (_, i) => i);

  let shown = $state(Math.ceil(star / YEAR) * YEAR);
  /** The slot of the planet whose plants are shown. -1: the nearest one */
  let picked = $state(-1);
  let many = $state(6);

  const source = $derived<Source>({ content: $state.snapshot(store.content), names: store.names, rules: store.stars, coming: store.coming });
  const names = $derived((void store.labels, nameStars(source, shown)));
  const counts = $derived((void store.labels, Array.from({ length: shown }, (_, i) => planetsOf(source, i + 1).length)));
  const own = $derived<StarChoice>(store.coming[star] ?? {});
  const planets = $derived((void store.labels, planetsOf(source, star)));
  const sun = $derived(sunOf(source, star));
  const called = $derived(names[star]);
  const kept = $derived(!!own.kept);
  const planet = $derived(planets.find(({ slot }) => slot === picked) ?? planets[0]);
  const at = $derived(planets.indexOf(planet));

  /** Something about it was chosen by hand, besides keeping it */
  const isChanged = ({ again, name, count, planets, sun }: StarChoice = {}) => !!(again || name || count || planets || sun);
  const stateOf = (n: number) => (store.coming[n]?.kept ? 'kept' : isChanged(store.coming[n]) ? 'changed' : '');
  const byHand = (slot: number) => {
    const { again, name, labels, climate } = own.planets?.[slot] ?? {};
    return [name && 'name', labels && 'labels', ...Object.keys(climate ?? {}).map((what) => CLIMATE[what].name.toLowerCase()), again && 'made again'].filter(Boolean).join(', ');
  };
  const wrong = $derived.by(() => {
    const out: string[] = [];
    const mine = wordsOf({ star: called.star, planets: called.planets.slice(0, planets.length) });
    const plain = (name: string) => name.trim().toLowerCase();
    const others = new Set(Object.entries(names).flatMap(([n, set]) => (+n === star ? [] : wordsOf(set).map(plain))));
    const double = mine.filter((name, i) => others.has(plain(name)) || mine.findIndex((x) => plain(x) === plain(name)) !== i);
    if (double.length) out.push(`Used more than once: ${[...new Set(double)].join(', ')}.`);
    const long = mine.filter((name) => name.length > LONGEST);
    if (long.length) out.push(`Longer than ${LONGEST} letters, so it may not fit on a phone: ${long.join(', ')}.`);
    return out;
  });

  function change(what: string, how: (choice: StarChoice) => void) {
    const n = star;
    store.changeComing(`${n}:${what}`, (coming) => {
      const choice = (coming[n] ??= {});
      how(choice);
      // What was emptied again is left to the rules
      for (const [slot, p] of Object.entries(choice.planets ?? {})) {
        if (p.climate && !Object.keys(p.climate).length) delete p.climate;
        if (!p.name) delete p.name;
        if (!Object.keys(p).length) delete choice.planets![slot];
      }
      if (choice.planets && !Object.keys(choice.planets).length) delete choice.planets;
      if (choice.sun && !Object.keys(choice.sun).length) delete choice.sun;
      if (!choice.name) delete choice.name;
      if (!Object.keys(choice).length) delete coming[n];
    });
  }
  const changePlanet = (slot: number, what: string, how: (choice: PlanetChoice) => void) => {
    picked = slot; // it can move to another place
    change(`${slot}:${what}`, (choice) => how(((choice.planets ??= {})[slot] ??= {})));
  };
  const changeSun = (what: keyof SunChoice, value: string) =>
    change(`sun:${what}`, (choice) => {
      const own = (choice.sun ??= {});
      if (value) own[what] = value;
      else delete own[what];
    });
  /** All its planets are new. What was chosen for the star itself stays, and how many planets it has */
  const anew = () =>
    change('again', (choice) => {
      choice.again = (choice.again ?? 0) + 1;
      delete choice.planets;
    });
  const planetAnew = (slot: number) =>
    changePlanet(slot, 'again', (p) => {
      p.again = (p.again ?? 0) + 1;
      delete p.labels;
      delete p.climate;
    });
  const keep = () => {
    const now = { names: called, planets, sun };
    change('keep', (choice) => (choice.kept = JSON.parse(JSON.stringify(now)) as typeof now));
  };
  const fitting = (labels: string[]) => (label: string) => !PlanetRules.clash(labels, label);

  function choose(n: number) {
    star = n;
    picked = -1;
    many = 6;
  }

  // The pictures
  // The star first
  const specs = $derived(JSON.stringify([JSON.stringify({ star: sun.look }), ...planets.map(({ seed, climate, labels }) => JSON.stringify(PlanetRules.propose({ climate, labels, colour: 'hint' }, seed, 1)[0].spec))]));
  const canvases: HTMLCanvasElement[] = $state([]);
  let pictures = $state.raw<ReturnType<typeof previews>>();
  onMount(() => {
    const p = (pictures = previews(canvases));
    return p.stop;
  });
  $effect(() => {
    const now = JSON.parse(specs) as string[];
    const p = pictures;
    const timer = setTimeout(() => p?.show(now), WAIT);
    return () => clearTimeout(timer);
  });
</script>

<div class="view">
  <nav aria-label="Stars">
    <p class="note">In the order the ship visits them. Your test game starts at star 3 and keeps the stars it has reached until you start again.</p>
    <ol>
      {#each { length: shown }, i}
        {const n = i + 1}
        <li><button class="star" aria-pressed={n === star} onclick={() => choose(n)}><span class="n">{n}</span><span class="name">{names[n].star}</span><span class="note">{stateOf(n) ? `${stateOf(n)}, ` : ''}{counts[i]} planets</span></button></li>
      {/each}
    </ol>
    <button data-tip="Lists the stars of another year." onclick={() => (shown += YEAR)}>More stars</button>
  </nav>

  <section aria-label="Star {star}">
    <div class="bar">
      <label data-tip="Empty it to go back to the name from your list.">Star {star} <input class="title" aria-label="Name of the star" disabled={kept} value={own.kept ? called.star : (own.name ?? called.star)} oninput={(e) => { const name = e.currentTarget.value; change('name', (choice) => (choice.name = name)); }} onblur={(e) => (e.currentTarget.value = called.star)} /></label>
      <label data-tip="How many planets this star has. By itself it follows the chances on the Stars page.">Planets
        <select disabled={kept} value={planets.length} onchange={(e) => { const count = +e.currentTarget.value; change('count', (choice) => (choice.count = count)); }}>{#each { length: PLANETS - FEWEST + 1 }, i}<option value={FEWEST + i}>{FEWEST + i}</option>{/each}</select>
      </label>
    </div>
    <div class="bar">
      {#if kept}
        <button data-tip="Lets you change it again. It then also follows changes to labels, recipes and names, so it may look different." onclick={() => change('keep', (choice) => delete choice.kept)}>Let it change again</button>
        <strong>Kept like this.</strong>
      {:else}
        <button data-tip="Fixes this star with its looks, planets, names and plants. Later changes to labels, recipes, names and chances don't touch it any more." onclick={keep}>Keep it like this</button>
        <button data-tip="Other planets with other labels, climates and plants. What you chose for the star itself stays, and the number of planets." onclick={anew}>Make this star again</button>
        <span data-tip="Takes away everything you chose for this star."><button disabled={!isChanged(own)} onclick={() => change('rules', (choice) => { for (const key of Object.keys(choice)) delete choice[key as keyof StarChoice]; })}>Back to how it was</button></span>
        <span class="note">It can still change, when you change labels, recipes, names or chances.</span>
      {/if}
    </div>
    {#if wrong.length}<p class="warning">{wrong.join(' ')}</p>{/if}

    <div class="planets">
      <article>
        <canvas bind:this={canvases[0]} width={SIZE} height={SIZE} aria-label="The star"></canvas>
        <div class="about">
          <strong>{sun.kind}, {sun.brightness.toFixed(2)} Suns</strong>
          <div class="climate">
            <span>Kind</span>
            {#if kept}<span>{sun.kind}</span>{:else}<select aria-label="Kind of star" value={own.sun?.kind ?? ''} onchange={(e) => changeSun('kind', e.currentTarget.value)}><option value="">By chance</option>{#each store.stars.kinds as { id, name } (id)}<option value={id}>{name}</option>{/each}</select>{/if}
            {#each LOOKS as [key, name, all] (key)}
              <span>{name}</span>
              {#if kept}<span>{all[sun.look[key]]}</span>{:else}<select aria-label="{name} of the star" value={own.sun?.[key] ?? ''} onchange={(e) => changeSun(key, e.currentTarget.value)}><option value="">{own.sun?.[key] ? "By chance" : `${all[sun.look[key]]} (by chance)`}</option>{#each Object.entries(all) as [value, text] (value)}<option {value}>{text}</option>{/each}</select>{/if}
            {/each}
          </div>
        </div>
      </article>
      {#each SLOTS as i (i)}
        {const p = $derived(planets[i])}
        <article hidden={!p} class={{ picked: p === planet }}>
          <canvas bind:this={canvases[i + 1]} width={SIZE} height={SIZE} aria-label="Planet {i + 1}"></canvas>
          {#if p}
            {const { slot, labels, climate } = $derived(p)}
            {const hand = $derived(byHand(slot))}
            {#key slot}<div class="about">
              <input aria-label="Name of planet {i + 1}" data-tip="Planet {i + 1}, counted from the star. Empty it to go back to the name from your list." disabled={kept} value={own.kept ? called.planets[i] : (own.planets?.[slot]?.name ?? called.planets[i])} oninput={(e) => { const name = e.currentTarget.value; changePlanet(slot, 'name', (choice) => (choice.name = name)); }} onblur={(e) => (e.currentTarget.value = called.planets[i])} />
              {#if kept}
                <ul>{#each labels as label (label)}<li>{PlanetRules.LABELS[label]?.name ?? 'A label that was deleted'}</li>{/each}</ul>
              {:else}
                <LabelPicker title="Labels" chosen={labels} may={fitting(labels)} tip="Up to three look best. Only labels that go together with the others can be added. They decide which climates and recipes are possible." change={(now) => changePlanet(slot, 'labels', (choice) => (choice.labels = now))} />
              {/if}
              <div class="climate">
                {#each Object.entries(CLIMATE) as [what, { name }] (what)}
                  <span>{name}</span>
                  <select aria-label="{name} of planet {i + 1}" disabled={kept} value={climate[what]} onchange={(e) => { const level = e.currentTarget.value; changePlanet(slot, what, (choice) => ((choice.climate ??= {})[what] = level)); }}>{#each kept ? [climate[what]] : PlanetRules.limits(labels, what) as level (level)}<option value={level}>{level}</option>{/each}</select>
                {/each}
                <span>Difficulty</span><span>{hardOf(climate, store.numbers.difficulty.far)} of 5</span>
              </div>
              <div class="chips">
                <button aria-pressed={p === planet} data-tip="Shows the plants of this planet below." onclick={() => ((picked = slot), (many = 6))}>Plants</button>
                {#if !kept}
                  <button data-tip="Another planet in its place. The other planets of this star stay." onclick={() => planetAnew(slot)}>Make it again</button>
                  {#if hand}<button data-tip="Takes away everything you chose for this planet." onclick={() => changePlanet(slot, 'rules', (choice) => { for (const key of Object.keys(choice)) delete choice[key as keyof PlanetChoice]; })}>Undo my choices</button>{/if}
                {/if}
              </div>
              {#if hand}<p class="note">By hand: {hand}</p>{/if}
            </div>{/key}
          {/if}
        </article>
      {/each}
    </div>

    <h2>Plants of {called.planets[at]}</h2>
    <p class="note">
      {planet.shared ? `All share: ${planet.shared.name}. ` : ''}{#if planet.recipes.length}Recipes: {#each planet.recipes as r, i (r.id)}{i ? ', ' : ''}<button class="link" onclick={() => edit(r.id)}>{r.name || 'Without a name'}</button>{/each}{:else}No recipe fits, so only the climate decides.{/if}
    </p>
    <div class="plants">
      {#each Array.from({ length: many }, (_, i) => i) as number (`${star}-${planet.slot}-${number}`)}
        {const made = $derived(madeOf(planet, number, store.numbers.difficulty.far))}
        {const title = $derived(`${at + 1}-${String(number + 1).padStart(2, '0')} ${followedBy(planet, number)?.name ?? 'Climate only'}`)}
        <Plant job={{ climate: made.climate, hue: made.hue ?? 0, rules: made.rules, seed: made.seed }} name="plant {number + 1}" caption={title} open={(shape) => open(shape, title)} />
      {/each}
    </div>
    <div><button data-tip="A planet has as many plants as the number of active players asks for, usually between 10 and 25 with 50 players." onclick={() => (many += 6)}>More plants</button></div>
  </section>
</div>

<style>
  .view { display: grid; grid-template-columns: 250px minmax(0, 1fr); gap: 24px; align-items: start; }
  nav, section { display: flex; flex-direction: column; gap: 10px; }
  ol, ul { margin: 0; padding: 0; list-style: none; }
  .star { display: flex; gap: 8px; align-items: baseline; width: 100%; padding: 3px 8px; text-align: left; }
  .star[aria-pressed='false'] { border-color: transparent; background: none; }
  .star[aria-pressed='true'] .note { color: inherit; }
  .n { min-width: 20px; }
  .name { flex: 1; font-weight: 600; }
  .bar { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
  input.title { width: 160px; font-size: 18px; font-weight: 600; }
  .planets { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 14px 10px; align-items: start; }
  article { background: #fff; border: 1px solid #ddd; }
  article[hidden] { display: none; }
  .picked { outline: 2px solid #111; }
  canvas { display: block; box-sizing: content-box; width: 220px; height: 220px; padding: 10px calc(50% - 110px); background: #15121a; image-rendering: pixelated; }
  .about { display: flex; flex-direction: column; gap: 8px; padding: 8px; }
  .about > input { font-weight: 600; }
  .climate { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 4px 8px; align-items: center; }
  h2 { margin: 6px 0 0; }
  .plants { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 14px 10px; }
</style>
