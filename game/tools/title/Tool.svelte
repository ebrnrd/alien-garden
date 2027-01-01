<!-- A test page (title.html): the title screen in several arrangements and looks, to choose from. Nothing of it is in the game, and it never opens the saved game.
     What is chosen stands in the address, such as #one.day.0.0 -->
<script lang="ts">
  import { GROUND } from 'virtual:engine';
  import Button from '../../src/components/Button.svelte';
  import TextField from '../../src/components/TextField.svelte';
  import { dissolve, isCalm, ORDER } from '../../src/design/motion.ts';
  import { measure } from './plants.ts';
  import { paint, type Paint, type Scene, type Standing } from './scene.ts';

  const PLACES = { one: 'One plant', row: 'A row' };
  const LOOKS = { day: 'Day', white: 'Night, white', night: 'Night, colours', waking: 'Night, colours arrive' };
  // Large ones in full flower, none that glow (their light is cut off at the edge of the picture), found among the plants of the game's first twelve stars
  const ONE = ['11-2-3', '8-2-4', '4-1-4', '11-0-3', '5-1-4', '8-2-3', '11-0-2'];
  /** From left to right: tall ones at the sides, low ones in the middle */
  const ROW = [
    ['8-2-4', '11-0-2', '12-1-2', '11-2-3'],
    ['4-1-4', '8-2-3', '8-0-1', '5-1-4'],
    ['11-2-3', '8-0-1', '11-0-2', '11-0-3'],
  ];
  const LINES = ['Something is growing out there.', 'Grow plants nobody has seen before.', 'Strange seeds from distant stars.', 'Far from home, something takes root.', 'Every seed is a stranger.', ''];

  const [a, b, c, d] = location.hash.slice(1).split('.');
  let place = $state((a in PLACES ? a : 'one') as keyof typeof PLACES);
  let look = $state((b in LOOKS ? b : 'day') as keyof typeof LOOKS);
  let plant = $state(+c || 0);
  let line = $state(+d || 0);
  let open = $state(innerWidth >= 720);
  let asking = $state(false);
  let email = $state('');
  $effect(() => history.replaceState(null, '', `#${place}.${look}.${plant}.${line}`));

  let width = $state(0);
  let height = $state(0);
  const wide = $derived(width >= 720 && width > height);
  /** Where the ground is, as a part of the height */
  const level = $derived(wide ? 0.86 : 0.64);

  // ---- the picture
  let canvas: HTMLCanvasElement;
  let scene: Scene | undefined = $state.raw();
  $effect(() => {
    if (!width || !height) return;
    const size = Math.max(1, Math.round(devicePixelRatio)) / devicePixelRatio;
    const [W, H] = [Math.round(width / size), Math.round(height / size)];
    const ground = Math.round(level * H);
    const [isWide, one, number] = [wide, place === 'one', plant];
    let current = true;
    const soon = setTimeout(async () => {
      let standing: Standing[];
      let px: number;
      if (one) {
        const key = ONE[number % ONE.length];
        const { top, left, right } = (await measure(key))!;
        // As high as the page allows, but not much wider than its part of it
        px = Math.min((ground - (isWide ? 0.07 : 0.13) * H) / (GROUND - top), ((isWide ? 0.64 : 1.35) * W) / (right - left));
        standing = [{ key, x: isWide ? 0.73 : 0.5 }];
      } else {
        const keys = ROW[number % ROW.length];
        px = (ground - (isWide ? 0.12 : 0.1) * H) / GROUND;
        standing = isWide ? keys.map((key, i) => ({ key, x: [0.09, 0.37, 0.64, 0.92][i] })) : [0, 1, 3].map((i) => ({ key: keys[i], x: [0.04, 0.5, 0, 0.96][i] }));
      }
      if (!current) return;
      const made = await paint(standing, W, H, ground, px, isWide ? H + Math.round(0.1 * H) : ground + Math.round(0.14 * H));
      if (current) scene = made;
    }, 100);
    return () => {
      current = false;
      clearTimeout(soon);
    };
  });
  $effect(() => {
    if (!scene) return;
    const { W, H } = scene;
    [canvas.width, canvas.height] = [W, H];
    const context = canvas.getContext('2d')!;
    if (look !== 'waking') return context.putImageData(scene[look as Paint], 0, 0);
    // The colours rise from the ground, dot by dot
    const [WAIT, RISE, SOFT] = [1200, 3500, 0.35];
    const shown = new ImageData(new Uint8ClampedArray(scene.white.data), W, H);
    const [to, from] = [new Uint32Array(shown.data.buffer), new Uint32Array(scene.night.data.buffer)];
    context.putImageData(shown, 0, 0);
    const start = performance.now() + (isCalm() ? -WAIT - RISE : WAIT);
    let frame = requestAnimationFrame(function step(now) {
      const t = (now - start) / RISE;
      if (t > 0) {
        for (let y = 0, o = 0; y < H; y++) {
          const far = Math.abs(y / H - level) / level;
          const k = (t * (1 + SOFT) - far) / SOFT;
          for (let x = 0; x < W; x++, o++) if (k * 16 > ORDER[(y & 3) * 4 + (x & 3)]) to[o] = from[o];
        }
        context.putImageData(shown, 0, 0);
      }
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  });
</script>

<div class={['page', place, look === 'day' ? 'on-grey' : 'on-black', { wide }]} bind:clientWidth={width} bind:clientHeight={height}>
  <h1>Cosmic{#if wide && place === 'row'}{' '}{:else}<br />{/if}Garden</h1>
  <canvas bind:this={canvas} aria-hidden="true"></canvas>
  <div class={['words', { 'on-black': !wide }]}>
    {#if LINES[line] && (wide || !asking)}<p class="line">{LINES[line]}</p>{/if}
    {#key asking}
      <div class="ways" in:dissolve>
        {#if asking}
          <form onsubmit={(event) => (event.preventDefault(), (asking = false))}>
            <TextField label="Email" type="email" hint="We send you a link. No password needed." bind:value={email} />
            <Button type="submit" size="large" wide>Send me a link</Button>
            <div><Button look="text" onclick={() => (asking = false)}>Back</Button></div>
          </form>
        {:else}
          <Button size="large" onclick={() => (asking = true)}>Enter your garden</Button>
          <Button look="text" size="medium">Look around</Button>
        {/if}
      </div>
    {/key}
  </div>
</div>

<div class="controls on-white">
  {#if open}
    <div>{#each Object.entries(PLACES) as [key, name] (key)}<Button look={place === key ? 'solid' : 'text'} aria-pressed={place === key} onclick={() => (place = key as typeof place)}>{name}</Button>{/each}</div>
    <div>{#each Object.entries(LOOKS) as [key, name] (key)}<Button look={look === key ? 'solid' : 'text'} aria-pressed={look === key} onclick={() => (look = key as typeof look)}>{name}</Button>{/each}</div>
    <div>
      <Button look="text" onclick={() => plant++}>Other plants</Button>
      <Button look="text" onclick={() => (line = (line + 1) % LINES.length)}>Other line</Button>
      <Button look="text" onclick={() => (open = false)}>Hide this</Button>
    </div>
  {:else}
    <Button look="text" onclick={() => (open = true)}>Versions</Button>
  {/if}
</div>

<style>
  .page {
    position: fixed;
    inset: 0;
    overflow: hidden;
  }
  canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    image-rendering: pixelated;
    pointer-events: none;
  }
  h1 {
    position: absolute;
    left: 16px;
    top: 8px;
    font: 500 calc((100vw - 32px) / 3.58) / 0.92 var(--font);
    white-space: nowrap;
  }
  .wide h1 {
    left: 40px;
    top: 32px;
    font-size: min(13.5vw, 24vh);
  }
  .wide.row h1 {
    left: 0;
    right: 0;
    text-align: center;
    font-size: min(12.2vw, 26vh);
  }
  .words {
    position: absolute;
    inset: auto 16px 16px;
    display: flex;
    flex-direction: column;
    gap: 16px;
  }
  .line {
    font: var(--text-16);
  }
  .ways {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .wide .words {
    inset: calc(32px + 2 * 0.92 * min(13.5vw, 24vh) + 32px) auto auto 48px;
    width: 340px;
    gap: 24px;
  }
  .wide .line {
    font: var(--text-20);
  }
  .wide .ways {
    align-items: flex-start;
  }
  .wide form {
    width: 100%;
  }
  .wide.row .words {
    inset: calc(32px + min(12.2vw, 26vh)) 0 auto;
    margin: 0 auto;
    width: 440px;
    gap: 16px;
    text-align: center;
  }
  .wide.row .ways {
    align-items: center;
  }
  .controls {
    position: fixed;
    right: 0;
    bottom: 0;
    padding: 4px;
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    border: 2px solid;
  }
  .controls div {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
  }
</style>
