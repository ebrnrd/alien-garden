<!-- How likely everything is that a plant can be without a recipe, how often it really comes, and plants to look at meanwhile.
     Every trait of the generator is an ordinary choice in here. When the generator gets a new body, trait or value, it has to be added here and in shares.worker.ts. -->
<script lang="ts">
  import { FlowerGen, FlowerPlan, FlowerRender, FruitGen, LeafVeins, PlantGen, RootGen, StemRender, type GrownShape, type Taste } from 'virtual:engine';
  import { onMount } from 'svelte';
  import { planetsOf } from '../../src/game/stars.ts';
  import Plant from './Plant.svelte';
  import { stage, type PlantJob } from './plants.svelte.ts';
  import { SETTINGS } from './settings.ts';
  import type { Answer, Ask, Counts, Part, SharesMessage } from './shares.worker.ts';
  import { store } from './store.svelte.ts';

  let { open }: { open: (shape: GrownShape, title: string) => void } = $props();

  /** what: the trait in the generator. tip: what it does. rule: the setting of recipes that asks for the same; without one, plants to look at are grown with nothing else left to choose. needs: what a plant has to have as well before this can be seen */
  interface List {
    what: string;
    name: string;
    tip: string;
    values: [string, string][];
    rule?: string;
    needs?: Record<string, string>;
  }
  type Names = Record<string, string> | [string, string][];
  /** With the words of the recipes. only: these values of the setting */
  const list = (what: string, tip: string, name = SETTINGS[what].name, values: Names = SETTINGS[what].values, needs?: List['needs']): List => ({ what, name, tip, values: Array.isArray(values) ? values : Object.entries(values), rule: what, needs });
  /** Not something recipes can ask for */
  const free = (what: string, name: string, tip: string, values: Names, needs?: List['needs']): List => ({ what, name, tip, values: Array.isArray(values) ? values : Object.entries(values).map(([v, text]) => [v, text.toLowerCase()]), needs });
  const without = (what: string, ...values: string[]) => Object.entries(SETTINGS[what].values).filter(([v]) => !values.includes(v));
  const TYPES: Record<string, string> = { woody: 'Woody plants', herb: 'Soft plants', climber: 'Climbers', succulent: 'Succulents', geophyte: 'Bulbs and tubers' };
  const { none: spotless, ...MARKS } = RootGen.MARKS;
  const { plain: _, ...PATTERNS } = FlowerRender.PATTERNS;
  const BLOOM = { flowers: 'yes' };
  const BEAR = { flowers: 'yes', fruits: 'yes' };
  const PARTS: Record<Part, List[]> = {
    Bodies: PlantGen.TYPES.map((type) => list('body', 'The build of the whole plant. All bodies share one 100%, whatever their kind.', TYPES[type], Object.keys(PlantGen.SF[type].base).map((body) => [body, body]))),
    Stems: [
      list('size', 'How large the plant gets.'),
      list('stout', 'How thick its stems are.'),
      free('pattern', 'Branching', 'How a stem goes on where it branches.', { leader: 'one main stem goes on', relay: 'a branch takes over', fork: 'splits evenly' }),
      list('depth', 'How often branches branch again. 0: no branches.'),
      list('angle', 'How far branches stand away from their stem.'),
      list('place', 'Where along the stem branches grow.'),
      free('internodes', 'Distance between leaves', 'How long a stem is from one leaf to the next.', { short: 'short', normal: 'normal', long: 'long' }),
      list('curve', 'The line a stem follows.'),
      list('taper', 'How the thickness changes along a stem.'),
      list('surface', 'What is drawn on the main stem.'),
      list('sedge', 'The outline of the main stem.'),
      free('sform', 'Shading', 'How light falls on the main stem.', StemRender.FORMS),
      list('arm', 'What defends the stems.'),
      list('coat', 'What covers the stems. Only where it can be seen: not under large leaves or on tiny plants.'),
      list('shut', 'Whether the stems are open or held in.'),
      { ...list('rhythm', 'Only seen while a plant grows, not on the plants beside this.'), what: 'beat' },
    ],
    Leaves: [
      list('str', 'Floats are leaves too: see-through bladders filled with gas.', undefined, [...Object.entries(SETTINGS.str.values), ['float', 'a float']]),
      list('leaf', 'How large they are, or none at all. Bodies that are little without leaves always keep theirs.', undefined, [['none', 'no leaves'], ...Object.entries(SETTINGS.leaf.values)]),
      free('lpn', 'Leaves at one place', 'How many leaves grow from the same place on a stem.', { 1: 'one', 2: 'two', 3: 'three', 6: 'six' }),
      list('langle', 'How leaves stand on their stem.'),
      list('turned', 'Whether leaves and branches all face the same way.'),
      list('lflesh', 'Some bodies always have fleshy leaves.'),
      list('fat', 'Only on fleshy leaves.'),
      list('outline', 'The shape of a flat blade. Fleshy leaves have shapes of their own.'),
      list('tip', 'Only on flat blades that are longer than wide.'),
      list('edge', 'Only on flat leaves. Small leaves are drawn with a smooth edge, and a leaf that is already striking can keep one.'),
      list('holes', 'Only on wide, flat, single blades. A leaf that is already striking can stay without.'),
      free('veins', 'Veins', 'Which ones are possible depends on the shape of the leaf.', LeafVeins.LAYOUTS),
      free('vstyle', 'How veins are drawn', 'Only on leaves with veins.', LeafVeins.STYLES),
      { ...list('pattern', 'Busy shapes and many veins make a plain leaf likelier.', undefined, [['none', 'plain'], ...without('pattern', 'none')]), what: 'leafpattern' },
      list('bend', 'Only on flat leaves, as light and shadow.'),
    ],
    Colours: [
      list('chue', 'The main colour of the leaves. Stems that are not woody often share it.', undefined, without('chue', 'grey')),
      list('cstrength', 'How strong the colours of the leaves are.'),
      list('cpair', 'How the dark and the light colour of a leaf go together.'),
      free('frule', 'Flower colour, from the stem', 'Where the colour of the petals is on the colour wheel, seen from the colour of the stem.', FlowerGen.RULES, BLOOM),
      free('fharmony', 'Second flower colour', 'Used for patterns and the middle of the flower.', FlowerGen.HARMONY, BLOOM),
      free('fstrength', 'Flower colour strength', 'How strong the colours of the flowers are.', FlowerGen.STRENGTH, BLOOM),
      free('urule', 'Fruit colour, from the stem', 'The same for ripe fruit.', FlowerGen.RULES, BEAR),
      free('utone', 'Fruit colour strength', 'How bright or dark ripe fruit is.', FruitGen.TONES, BEAR),
    ],
    Flowers: [
      list('flowers', 'Plants without flowers spread in other ways, and never bear fruit.', 'Any flowers', { yes: 'flowers', none: 'no flowers' }),
      free('budget', 'Number and size', 'Big flowers are always few.', { few: 'few and big', middle: 'in between', many: 'many and tiny' }, BLOOM),
      list('fspot', 'Only where the body has such a place.', undefined, undefined, BLOOM),
      free('fgroup', 'How they stand together', 'Too few flowers for a group stand alone.', FlowerPlan.GROUPS, BLOOM),
      list('flook', 'The kind of flower.', undefined, undefined, BLOOM),
      free('fpetal', 'Shape of the petals', 'Many kinds of flower allow only some of them.', Object.fromEntries(Object.keys(FlowerRender.PETALS).map((petal) => [petal, petal])), BLOOM),
      free('fstar', 'What stands out', 'Every flower has at most one special detail.', { pattern: 'a pattern', edge: 'the edge of its petals', heart: 'its middle', extra: 'something extra, like sepals', none: 'nothing' }, BLOOM),
      free('fpattern', 'Pattern on the petals', 'Only on flowers that have one.', PATTERNS, { ...BLOOM, fstar: 'pattern' }),
      list('glow', 'Flowers that give off light. Rare, a bit less so in deep shade, and almost never in strong light.', undefined, undefined, BLOOM),
    ],
    Fruit: [
      list('fruits', 'Of the plants with flowers.', 'Any fruit', { yes: 'fruit', none: 'no fruit' }, BLOOM),
      list('usize', 'Plants with many flowers mostly have small fruit.', undefined, without('usize', 'huge'), BEAR),
      list('ulook', 'The flower it grew from has a say too.', undefined, undefined, BEAR),
      free('ustar', 'What stands out', 'Only on simple shapes: the others are special enough.', { skin: 'its skin', open: 'an opening', ends: 'its ends', none: 'nothing' }, BEAR),
      list('uskin', 'Some shapes are always smooth.', undefined, undefined, BEAR),
      list('uopen', 'Only fruit where an opening stands out.', undefined, without('uopen', 'none'), BEAR),
      free('ucap', 'At the stalk', 'What is left of the flower where the fruit hangs.', FruitGen.CAPS, BEAR),
      free('uend', 'At the far end', 'What is left of the flower at the other end.', FruitGen.ENDS, BEAR),
    ],
    Roots: [
      list('roots', 'Bulbs, stilts and lanterns have roots of their own.'),
      list('hanging', 'Only on bodies with stems high enough.', undefined, undefined),
      free('rrelief', 'Shape of each root', 'How the thickness changes along a root.', RootGen.RELIEFS),
      free('rmarks', 'Pattern on the roots', 'Roots with a strong shape seldom have one.', { none: spotless, ...MARKS }),
      free('rtrim', 'On the roots', 'Small things that grow on them.', RootGen.TRIMS),
      free('rtip', 'Root tips', 'How roots end.', RootGen.TIPS),
    ],
  };
  const NAMES = Object.keys(PARTS) as Part[];
  let part = $state<Part>(NAMES[0]);
  function turnTo(name: Part) {
    part = name;
    only = undefined;
    if (name === 'Fruit') stage.now = 'fruit';
    if (name === 'Flowers') stage.now = 'flower';
  }

  // ---- the sliders: from never, over as it was in the middle, to ten times
  const STEPS = [0, 0.1, 0.25, 0.5, 0.75, 1, 1.5, 2, 3, 5, 10];
  const taste = $derived(store.generator);
  const timesOf = (what: string, value: string) => taste.odds[what]?.[value] ?? 1;
  const stepOf = (times: number) => STEPS.reduce((best, x, i) => (Math.abs(x - times) < Math.abs(STEPS[best] - times) ? i : best), 0);
  const says = (times: number) => (times === 0 ? 'never' : times === 1 ? 'as it was' : `${times}×`);
  /** Only what differs from the generator is kept */
  function put({ odds }: Taste, what: string, value: string, times: number) {
    const one = (odds[what] ??= {});
    if (times === 1) delete one[value];
    else one[value] = times;
    if (!Object.keys(one).length) delete odds[what];
  }
  const set = (what: string, value: string, times: number) => store.changeGenerator(`${what}:${value}`, (to) => put(to, what, value, times));
  const changed = ({ what, values }: List) => values.some(([value]) => timesOf(what, value) !== 1);
  const back = ({ what, name, values }: List) => store.changeGenerator(`back:${what}:${name}`, (to) => values.forEach(([value]) => put(to, what, value, 1)));
  const emptied = ({ what }: List) => {
    const values = PARTS[part].filter((l) => l.what === what).flatMap((l) => l.values);
    return values.every(([value]) => timesOf(what, value) === 0);
  };
  /** Unusual traits of a plant on average (signatures in plant-gen.js) */
  const odd = $derived(taste.strange > 0 ? 1 + Math.min(1, 0.3 + taste.strange) + Math.max(0, taste.strange - 0.25) : 0);

  // ---- how often everything really comes
  type Shares = Record<string, Record<string, number>>;
  const FIRST: Taste = { strange: 0.3, odds: {} };
  const TOGETHER = Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 2) - 2));
  /** By part of the plant: as it is, and as it was at first */
  let measured = $state.raw<Partial<Record<Part, Shares>>>({});
  let atFirst = $state.raw<Partial<Record<Part, Shares>>>({});
  const shares = $derived(measured[part]);
  const first = $derived(atFirst[part]);
  let latest = $state(0);
  let answered = $state(0);
  const old = $derived(answered < latest);
  let workers = $state.raw<Worker[]>([]);
  let number = 0;
  const askedFirst = new Set<Part>();
  const answers = new Map<number, Counts[]>();
  function ask(about: Omit<Ask, 'id'>) {
    const id = ++number;
    answers.set(id, []);
    for (const worker of workers) worker.postMessage({ id, ...about } satisfies SharesMessage);
    return id;
  }
  function add({ ask: { id, part, first }, counts }: Answer) {
    const all = answers.get(id);
    if (!all) return;
    all.push(counts);
    if (all.length < workers.length) return;
    answers.delete(id);
    const found: Shares = {};
    for (const what of new Set(all.flatMap(({ sums }) => Object.keys(sums)))) {
      const plants = all.reduce((sum, one) => sum + (one.all[what] ?? 0), 0);
      found[what] = {};
      for (const { sums } of all) for (const value in sums[what]) found[what][value] = (found[what][value] ?? 0) + sums[what][value] / plants;
    }
    if (first) atFirst = { ...atFirst, [part]: found };
    else if (id === latest) {
      measured = { ...measured, [part]: found };
      answered = id;
    }
  }
  onMount(() => {
    const labels = $state.snapshot(store.labels) as typeof store.labels;
    const from = $state.snapshot(source) as typeof source;
    const made = Array.from({ length: TOGETHER }, (_, mine) => {
      const worker = new Worker(new URL('./shares.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<Answer>) => add(data);
      worker.postMessage({ source: from, labels, mine, of: TOGETHER } satisfies SharesMessage);
      return worker;
    });
    workers = made;
    return () => made.forEach((worker) => worker.terminate());
  });
  $effect(() => {
    const about = { part, taste };
    if (!workers.length) return;
    const timer = setTimeout(() => {
      if (!askedFirst.has(about.part)) {
        askedFirst.add(about.part);
        ask({ part: about.part, taste: FIRST, first: true });
      }
      for (const id of answers.keys()) if (id === latest) answers.delete(id);
      latest = ask({ ...about, first: false });
    }, 150);
    return () => clearTimeout(timer);
  });
  const share = (from: Shares | undefined, what: string, value: string) => (from ? (from[what]?.[value] ?? 0) : undefined);
  const percent = (x: number | undefined) => (x === undefined ? '…' : x === 0 ? '0%' : x < 0.001 ? '<0.1%' : x < 0.0995 ? `${(x * 100).toFixed(1)}%` : `${Math.round(x * 100)}%`);
  const most = (one: List) => Math.max(0.01, ...one.values.flatMap(([value]) => [share(shares, one.what, value) ?? 0, share(first, one.what, value) ?? 0]));

  // ---- plants to look at: from as many planets as there are plants
  const PLANTS = 12;
  const source = { content: store.content, names: store.names, rules: store.stars, coming: {}, labels: store.labels };
  let batch = $state(0);
  /** Only plants that have this */
  let only = $state.raw<{ one: List; value: string; name: string }>();
  const places = $derived.by(() => {
    const found: { climate: PlantJob['climate']; hue: number }[] = [];
    for (let star = 1 + batch * PLANTS; found.length < PLANTS; star++) {
      const [planet] = planetsOf(source, star);
      found.push({ climate: planet.climate, hue: planet.hue ?? 0 });
    }
    return found;
  });
  const FLOATS = Object.keys(SETTINGS.floats.values).filter((v) => v !== 'none');
  // A recipe asks for it where recipes can; some values have settings of their own there
  const certain = (...values: string[]) => ({ mode: 'always' as const, values });
  const rules = $derived.by((): PlantJob['rules'] => {
    if (!only) return null;
    const { one, value } = only;
    const needed = Object.fromEntries(Object.entries(one.needs ?? {}).filter(([what]) => what in SETTINGS).map(([what, needs]) => [what, certain(needs)]));
    if (value === 'float') return { floats: certain(...FLOATS) };
    if (one.what === 'leaf' && value === 'none') return { amount: certain('none') };
    if (one.what === 'leafpattern' && value === 'none') return { deco: certain('none') };
    return one.rule ? { ...needed, [one.rule]: certain(value) } : needed;
  });
  // Where recipes can't, nothing else is left to choose from
  const forced = $derived.by((): Taste | undefined => {
    if (!only) return;
    const { one, value } = only;
    const alone = (what: string, wanted: string) => [what, Object.fromEntries(Object.values(PARTS).flat().filter((l) => l.what === what).flatMap((l) => l.values).map(([v]) => [v, v === wanted ? 1 : 0]))];
    const odds = Object.fromEntries([...Object.entries(one.needs ?? {}).filter(([what]) => !(what in SETTINGS)).map(([what, needs]) => alone(what, needs)), ...(one.rule ? [] : [alone(one.what, value)])]) as Taste['odds'];
    return Object.keys(odds).length ? { ...taste, odds: { ...taste.odds, ...odds } } : undefined;
  });
  const jobs = $derived(places.map((place, i): PlantJob => ({ ...place, rules, seed: `generator-${batch}-${i}`, ...(forced && { taste: forced }), ...(only && !only.one.rule && { wanted: [only.one.what, only.value] as [string, string] }) })));
  const shows = (one: List, value: string) => only?.one.what === one.what && only.value === value;
  const look = (one: List, value: string, name: string) => (only = shows(one, value) ? undefined : { one, value, name });
</script>

<div class="view">
  <div class="controls">
    <p>How likely everything is on plants without a recipe. Recipes can still ask for anything, even for what never comes here.</p>
    <p class="warning">Careful: changes here also reach older plants. Plants that were already discovered, or that grow in a garden, are grown again from their seed and can look different.</p>

    <section>
      <div class="row strange">
        <span data-tip="How often a plant gets a trait that is unlikely for it, such as branches unlike its trunk.">Strangeness</span>
        <input type="range" min="0" max="0.6" step="0.05" aria-label="Strangeness" aria-valuetext="{odd.toFixed(1)} unusual traits per plant" value={taste.strange} oninput={(e) => { const value = +e.currentTarget.value; store.changeGenerator('strange', (to) => (to.strange = value)); }} />
        <strong>{taste.strange === 0 ? 'no unusual traits' : `about ${odd.toFixed(1)} unusual traits per plant`}</strong>
        {#if taste.strange !== 0.3}<button data-tip="Back to what it was at first." onclick={() => store.changeGenerator('strange', (to) => (to.strange = 0.3))}>As it was</button>{/if}
      </div>
    </section>

    <div class="parts" role="group" aria-label="Part of the plant">
      {#each NAMES as name (name)}<button aria-pressed={part === name} onclick={() => turnTo(name)}>{name}</button>{/each}
    </div>

    {#each PARTS[part] as one (one.name)}
      {const top = $derived(most(one))}
      <section>
        <div class="head">
          <h1 data-tip={one.tip}>{one.name}</h1>
          {#if one.what === 'body'}<span class="note">{percent(shares && one.values.reduce((sum, [value]) => sum + (share(shares, 'body', value) ?? 0), 0))} of all plants</span>{/if}
          {#if changed(one)}<button data-tip="Every slider of this list goes back to the middle." onclick={() => back(one)}>All as they were</button>{/if}
        </div>
        {#if emptied(one)}<p class="warning">Everything is set to never, so these sliders do nothing. At least one has to be left.</p>{/if}
        {#each one.values as [value, name] (value)}
          {const times = $derived(timesOf(one.what, value))}
          {const now = $derived(share(shares, one.what, value))}
          {const was = $derived(share(first, one.what, value))}
          {const shown = $derived(shows(one, value))}
          <div class="row">
            <button class={['name', { shown }]} aria-pressed={shown} data-tip="Shows only plants like this on the right. Click again for all plants." onclick={() => look(one, value, `${one.name}: ${name}`)}>{name}</button>
            <input type="range" min="0" max={STEPS.length - 1} step="1" aria-label="{one.name}: {name}" aria-valuetext={says(times)} value={stepOf(times)} oninput={(e) => set(one.what, value, STEPS[+e.currentTarget.value])} />
            <span class={['times', { moved: times !== 1 }]}>{says(times)}</span>
            <span class={['share', { old }]} aria-hidden="true">
              <span class="bar" style:width="{((now ?? 0) / top) * 100}%"></span>
              {#if was !== undefined}<span class="was" style:left="{(was / top) * 100}%"></span>{/if}
            </span>
            <span class={['number', { old }]} data-tip={was === undefined ? 'Of the plants that can have it.' : `Of the plants that can have it. It was ${percent(was)} at first.`}>{percent(now)}</span>
          </div>
        {/each}
      </section>
    {/each}
    <p class="note">The bars show how often each really comes, measured on 1600 to 4000 plants of the coming planets; the thin line is how often it came at first. Climate and body have a say too, so 2× is not always twice as many.</p>
  </div>

  <aside>
    <div class="head">
      <h1>{only ? only.name : 'Any plants'}</h1>
      {#if only}<button onclick={() => (only = undefined)}>Show any plants</button>{/if}
      <button data-tip="Twelve others, from other planets." onclick={() => batch++}>Other plants</button>
    </div>
    <div class="plants">
      {#each jobs as job, i (i)}<Plant {job} px={1} name="plant {i + 1}" open={(shape) => open(shape, only?.name ?? shape.gen.sub)} />{/each}
    </div>
  </aside>
</div>

<style>
  .view { display: grid; grid-template-columns: minmax(526px, 1fr) minmax(0, 1fr); gap: 16px; align-items: start; }
  .controls { display: flex; flex-direction: column; gap: 12px; }
  section { display: flex; flex-direction: column; gap: 4px; padding: 14px; background: #fff; border: 1px solid #ccc; border-radius: 4px; }
  h1 { margin: 0; font-size: 16px; }
  .head { display: flex; flex-wrap: wrap; gap: 10px; align-items: center; min-height: 32px; }
  .head h1 { margin-right: auto; }
  .parts { display: flex; gap: 4px; }
  .row { display: grid; grid-template-columns: 150px 130px 64px minmax(60px, 1fr) 48px; gap: 10px; align-items: center; min-height: 28px; }
  .strange { grid-template-columns: 150px 130px minmax(0, 1fr) auto; }
  .row input { width: 100%; }
  .name { padding: 2px 6px; border-color: transparent; background: none; text-align: left; white-space: normal; }
  .name.shown { background: #111; }
  .moved { font-weight: 600; }
  .share { position: relative; height: 12px; background: #eee; }
  .bar { position: absolute; inset: 0 auto 0 0; background: #555; }
  .was { position: absolute; top: -3px; bottom: -3px; width: 2px; margin-left: -1px; background: #111; outline: 1px solid #fff; }
  .number { text-align: right; font-variant-numeric: tabular-nums; }
  .old { opacity: 0.45; }
  aside { position: sticky; top: 68px; max-height: calc(100vh - 84px); overflow: auto; }
  .plants { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 8px; margin-top: 8px; }
  @media (max-width: 900px) { .view { grid-template-columns: minmax(0, 1fr); } aside { position: static; max-height: none; order: -1; } .row { grid-template-columns: 1fr 1fr 64px; } }
</style>
