<!-- One kind of star: its name, colour, brightness and what it can look like, with examples. -->
<script lang="ts">
  import { onMount } from 'svelte';
  import { Star } from 'virtual:heavens';
  import type { StarHue } from '../../src/engine/heavens.ts';
  import type { StarKind } from '../../src/game/making.ts';
  import { sunLike } from '../../src/game/stars.ts';
  import { previews } from './previews.ts';
  import { store } from './store.svelte.ts';

  let { kind }: { kind: StarKind } = $props();
  const COUNT = 6;
  const SIZE = 200;
  const WAIT = 150; // after the last change, until they are drawn
  const BRIGHTEST = 20;
  const LOOKS = [
    { key: 'surfaces', name: 'Surface', all: Star.SURFACES },
    { key: 'borders', name: 'Border', all: Star.BORDERS },
    { key: 'reaches', name: 'Length of the border', all: Star.REACH },
  ] as const;

  let round = $state(0);
  const suns = $derived(Array.from({ length: COUNT }, (_, i) => sunLike(kind, `example:${round}:${i}`)));
  const using = $derived(Object.entries(store.coming).filter(([, { sun }]) => sun?.kind === kind.id).map(([n]) => n));

  const change = (what: string, how: (kind: StarKind) => StarKind) => store.changeStars(`${kind.id}:${what}`, { ...store.stars, kinds: store.stars.kinds.map((k) => (k.id === kind.id ? how(k) : k)) });
  function bright(end: 0 | 1, text: string) {
    const value = Math.min(BRIGHTEST, Math.max(0.01, +text));
    if (!Number.isFinite(value)) return;
    const [low, high] = kind.brightness;
    change(`brightness:${end}`, (k) => ({ ...k, brightness: end ? [Math.min(low, value), value] : [value, Math.max(high, value)] }));
  }
  function toggle(what: (typeof LOOKS)[number], key: string) {
    const all = Object.keys(what.all);
    const now = kind[what.key] ?? all;
    const next = all.filter((k) => (k === key ? !now.includes(k) : now.includes(k)));
    if (!next.length) return;
    change(`${what.key}:${key}`, (k) => {
      const { [what.key]: _, ...rest } = k;
      return next.length === all.length ? rest : { ...rest, [what.key]: next };
    });
  }

  const canvases: HTMLCanvasElement[] = $state([]);
  let pictures = $state.raw<ReturnType<typeof previews>>();
  onMount(() => {
    const p = (pictures = previews(canvases));
    return p.stop;
  });
  const specs = $derived(JSON.stringify(suns.map(({ look }) => JSON.stringify({ star: look }))));
  $effect(() => {
    const now = JSON.parse(specs) as string[];
    const p = pictures;
    const timer = setTimeout(() => p?.show(now), WAIT);
    return () => clearTimeout(timer);
  });
</script>

<div class="kind">
  <div class="row">
    <label>Name <input aria-label="Name of the kind" value={kind.name} oninput={(e) => { const name = e.currentTarget.value; change('name', (k) => ({ ...k, name })); }} /></label>
    <label data-tip="The colour of its border. The star itself only gets a hint of it and stays almost white, because words are printed on it. Very dark colours are made lighter, so the border shows on black.">Colour
      <input type="color" value={kind.hue} oninput={(e) => { const hue = e.currentTarget.value as StarHue; change('hue', (k) => ({ ...k, hue })); }} /> <span class="note">{kind.hue}</span>
    </label>
  </div>
  {#if !kind.name.trim()}<p class="warning">It needs a name: players see it.</p>{/if}
  <div class="row" data-tip="How bright it is, compared with our Sun. Players see the number. The brighter a star, the further away its planets are. It doesn't change how bright it is on them.">
    Brightness, from <input class="number" type="number" min="0.01" max={BRIGHTEST} step="0.05" aria-label="Lowest brightness" value={kind.brightness[0]} onchange={(e) => bright(0, e.currentTarget.value)} />
    to <input class="number" type="number" min="0.01" max={BRIGHTEST} step="0.05" aria-label="Highest brightness" value={kind.brightness[1]} onchange={(e) => bright(1, e.currentTarget.value)} /> <span class="note">Suns</span>
  </div>
  {#each LOOKS as what (what.key)}
    <div class="field"><span>{what.name}</span>
      <div class="levels">{#each Object.entries(what.all) as [key, name] (key)}<button aria-pressed={kind[what.key]?.includes(key) ?? true} onclick={() => toggle(what, key)}>{name}</button>{/each}</div>
    </div>
  {/each}
  <p class="note">Each star gets one of those that are filled. Crossed out: never.</p>
  <div class="row">
    <button data-tip="Shows six others of this kind." onclick={() => round++}>Other examples</button>
    <span data-tip="Removes this kind for good. Undo brings it back while the tool stays open."><button disabled={store.stars.kinds.length < 2 || !!using.length} onclick={() => store.changeStars(`remove:${kind.id}`, { ...store.stars, kinds: store.stars.kinds.filter((k) => k.id !== kind.id) })}>Delete this kind</button></span>
    {#if using.length}<span class="note">Chosen for star {using.join(', ')} under Coming up, so it can't be deleted.</span>{/if}
  </div>
  <div class="examples">
    {#each suns as { brightness, look }, i (i)}
      <figure>
        <canvas bind:this={canvases[i]} width={SIZE} height={SIZE} aria-label="Example {i + 1}"></canvas>
        <figcaption>{Star.SURFACES[look.surface]}, {Star.BORDERS[look.border].toLowerCase()}<div class="note">{Star.REACH[look.reach]}, {brightness.toFixed(2)} Suns</div></figcaption>
      </figure>
    {/each}
  </div>
</div>

<style>
  .kind { display: flex; flex-direction: column; gap: 12px; padding: 14px; background: #fff; border: 1px solid #ccc; border-radius: 4px; }
  .row { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; }
  .number { width: 75px; padding: 4px 6px; border: 1px solid #ccc; border-radius: 4px; }
  .examples { display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 10px; }
  figure { margin: 0; border: 1px solid #ddd; }
  canvas { display: block; box-sizing: content-box; width: 200px; height: 200px; padding: 0 calc(50% - 100px); background: #000; image-rendering: pixelated; }
  figcaption { padding: 6px 8px; }
</style>
