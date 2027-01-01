<!-- The first page and title screen: the game's name, as large as fits, behind a living plant. Signing in with a link sent by email, then once a username. Without an account there is the catalogue to look at.
     Above the ground a plant that somebody has grown, everything below is black, as in the garden. -->
<script lang="ts">
  import { GROUND } from 'virtual:engine';
  import { tick, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import TextField from '../../components/TextField.svelte';
  import { dissolve, ORDER } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { account, enter, isEmail, LONGEST, openLink, problemWith, sendLink, SHORTEST } from '../../game/account.svelte.ts';
  import { plantsOf, type Look } from '../../game/catalogue.svelte.ts';
  import { starHere } from '../../game/journey.ts';
  import { speciesOf } from '../../game/planets.ts';
  import LivePlant from '../LivePlant.svelte';
  import NightSky from './NightSky.svelte';
  import { choosePlant, LIFE, MOMENT, type Chosen } from './titlePlant.ts';
  import { say } from '../../texts.ts';

  /** asked: the form at once. onvisit: looking around without an account. onsent: the email was sent once more */
  let { asked = false, onvisit, onsent }: { asked?: boolean; onvisit: () => void; onsent: () => void } = $props();

  let step: 'start' | 'email' | 'sent' | 'name' = $state(untrack(() => asked) ? 'email' : 'start');
  let email = $state(account.email);
  let username = $state('');
  let problem: string | undefined = $state();
  let form: HTMLElement;

  async function show(next: typeof step) {
    problem = undefined;
    step = next;
    await tick();
    (form.querySelector('input') ?? form.querySelector('h2'))?.focus();
  }
  function send(event: SubmitEvent) {
    event.preventDefault();
    if (!isEmail(email)) return void (problem = email.trim() ? say('signIn.noEmail') : say('signIn.emailMissing'));
    sendLink(email);
    show('sent');
  }
  function follow() {
    if (!openLink(email)) show('name');
  }
  function choose(event: SubmitEvent) {
    event.preventDefault();
    problem = problemWith(username.trim());
    if (!problem) enter(email, username.trim());
  }

  // ---- under the ground the soil turns black behind the words, dot by dot, or nobody could read them over the roots
  const EDGE = 40;
  const edge = (() => {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [4, EDGE];
    const context = canvas.getContext('2d')!;
    for (let y = 0; y < EDGE; y++) for (let x = 0; x < 4; x++) if (((y + 0.5) / EDGE) * 16 > ORDER[(y & 3) * 4 + x]) context.fillRect(x, y, 1, 1);
    return `url(${canvas.toDataURL()})`;
  })();

  // ---- the plant: a big one, another each time the page is opened
  let plant: Chosen | undefined = $state.raw();
  $effect(() => {
    const search = new AbortController();
    const all = untrack(() => Array.from({ length: starHere() }, (_, i) => plantsOf(i + 1)).flat());
    choosePlant(all.map((key) => ({ key, art: speciesOf(key).made })), search.signal, (x) => (plant = x));
    return () => search.abort();
  });
  const look: Look | undefined = $derived(plant && { species: plant.key, planet: plant.art, sibling: 0, life: LIFE });

  // ---- where everything stands. The keyboard of a phone may make the page lower: everything then stays as it is, and the page scrolls
  const WIDE = 720;
  let width = $state(0);
  let height = $state(0);
  let tallest = $state({ width: 0, height: 0 });
  $effect(() => {
    if (width !== tallest.width || height > tallest.height) tallest = { width, height };
  });
  let title = $state(0);
  let titleWidth = $state(0);
  let words = $state(0);
  let opened = $state(0);
  /** Name and words beside the plant instead of the words under the ground */
  const wide = $derived(width >= WIDE && width > tallest.height);
  /** On trial (2027-01-01): on a computer the name in one line across the whole page, at the top. Seen with ?title=wide */
  const trial = new URLSearchParams(location.search).get('title');
  const line = trial === 'wide';
  /** Also on trial: in two lines across the whole page, standing on the ground, and the words in the ground. Seen with ?title=two */
  const two = $derived(wide && trial === 'two');
  const STRIP = 140; // the least height of the ground then: the form just fits
  const LAND = $derived(wide ? 0.82 : 0.56); // where the ground begins, in parts of the page
  const NEAR = 24; // between the name and the words under it
  const both = $derived(title + NEAR + opened);
  /** On a very low page the form would stand in the soil: then the page is made higher and scrolls */
  const high = $derived(Math.max(tallest.height, wide && !two ? Math.ceil((both + 2 * NEAR + Math.max(0, words - opened)) / LAND) : 0));
  const ground = $derived(Math.round(two ? Math.min(high - STRIP, Math.max(0.66 * high, 12 + 0.927 * title)) : high * LAND));
  /** On a computer the name and the opened form stand together in the middle of the sky. With only the two buttons the name is already there, so it never moves */
  const top = $derived(two ? Math.round(16 - 0.031 * title) : line ? 8 : Math.round((ground - both) / 2));
  /** Where the words begin: under the name, or in the middle between it and the ground */
  const under = $derived(two ? ground : top + title + (line ? Math.round((ground - top - title - opened) / 2) : NEAR));
  /** Where the plant stands: at the right of a computer, beside the words */
  const middle = $derived(wide ? 0.73 : 0.5);
  /** How wide its case is. The plant reaches the second line of the title, unless it is so wide that it would leave the page */
  const picture = $derived.by(() => {
    if (!plant || !high) return 0;
    const { left, right, top } = plant.size;
    const tall = (ground - (two ? 0.25 : 0.45) * title) / (GROUND - top);
    const broad = ((wide ? 0.6 : 1.3) * width) / (right - left);
    return Math.round(CASE_WIDTH * Math.min(tall, broad));
  });
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
  const from = $derived(Math.round(middle * width - picture / 2));
  const side = $derived(Math.max(0, from, width - from - picture));
  /** Under the ground all is black from where the words begin, or from where the soil of a small plant ends */
  let below = $state(0);
  const ROOM = 56; // above and below the two buttons, at least
  const least = $derived(step === 'start' ? words + 2 * ROOM : below);
  const black = $derived(Math.floor(Math.min(two ? high : high - least, picture ? ground + tall - (picture * GROUND) / CASE_WIDTH : ground + (two ? 1 : EDGE))) - 1);
</script>

{#snippet test()}<p class="test">{say('signIn.test')}</p>{/snippet}
{#snippet emailForm(wrong?: string)}
  <h2>{say('signIn.title')}</h2>
  <form novalidate onsubmit={send}>
    <TextField label={say('signIn.email')} type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" hint={say('signIn.emailHint')} problem={wrong} bind:value={email} oninput={() => (problem = undefined)} />
    <Button type="submit" size="large" wide>{say('signIn.send')}</Button>
  </form>
  <div class="other"><Button look="text" onclick={() => show('start')}>{say('signIn.back')}</Button></div>
{/snippet}

<div class={['page', 'on-grey', { wide, line: wide && line, two }]} bind:clientWidth={width} bind:clientHeight={height}>
  <div class="stage" style:height="{high}px">
    <h1 bind:clientHeight={title} bind:clientWidth={titleWidth} style:top={wide ? `${top}px` : undefined}>{say('title.first')}{#if wide && line}&nbsp;{:else}<br />{/if}{say('title.second')}</h1>
    {#if ground}<div class="sky" style:height="{ground}px"><NightSky x={0.5} y={high / ground} /></div>{/if}
    {#if look && picture}
      <div class="plant" style:left="{from}px" style:top="{ground - (picture * GROUND) / CASE_WIDTH}px" style:width="{picture}px" style:height="{tall}px"><LivePlant {look} width={picture} {side} day={MOMENT} handy black /></div>
    {/if}
    {#if !wide || two}
      <div class="black on-black" style:top="{black}px"><div class="edge" style:height="{EDGE}px" style:background-image={edge}></div></div>
    {/if}
    <div class={['below', { 'on-black': !wide || two, alone: step === 'start' }]} bind:clientHeight={below} style:top={wide ? `${under}px` : undefined} style:width={wide && !line && !two ? `${titleWidth}px` : undefined} style:height={two ? `${high - ground}px` : step === 'start' ? `${wide ? opened : high - black}px` : undefined}>
      <div class="form" bind:this={form} bind:clientHeight={words}>
      {#key step}
        <div class="step" in:dissolve>
          {#if step === 'start'}
            <Button size="large" wide onclick={() => show('email')}>{say('signIn.enter')}</Button>
            <Button look="text" size="medium" wide onclick={onvisit}>{say('signIn.visit')}</Button>
          {:else if step === 'email'}
            {@render emailForm(problem)}
          {:else if step === 'sent'}
            <h2 tabindex="-1">{say('signIn.check')}</h2>
            <p class="sent">{say('signIn.sentTo')} <strong>{email.trim()}</strong></p>
            <Button size="large" wide onclick={follow}>{say('signIn.open')}</Button>
            <div class="other">
              <Button look="text" onclick={() => show('email')}>{say('signIn.other')}</Button>
              <Button look="text" onclick={() => (sendLink(email), onsent())}>{say('signIn.again')}</Button>
            </div>
          {:else}
            <h2>{say('signIn.chooseName')}</h2>
            <form novalidate onsubmit={choose}>
              <TextField label={say('signIn.username')} name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength={LONGEST} hint={say('signIn.usernameHint', { least: SHORTEST, most: LONGEST })} {problem} bind:value={username} oninput={() => (problem = undefined)} />
              <Button type="submit" size="large" wide>{say('signIn.start')}</Button>
            </form>
          {/if}
        </div>
      {/key}
      {#if !wide && step !== 'start'}{@render test()}{/if}
      </div>
      {#if !wide && step === 'start'}{@render test()}{/if}
    </div>
    <!-- Never seen: how high the form is once it is open -->
    {#if wide}<div class="step measure" bind:clientHeight={opened} style:width={line ? undefined : `${titleWidth}px`} aria-hidden="true" inert>{@render emailForm()}</div>{/if}
    {#if wide && (!two || step === 'start')}<p class="test on-black">{say('signIn.test')}</p>{/if}
  </div>
</div>

<style>
  .page {
    position: absolute;
    inset: 0;
    overflow: hidden auto;
  }
  .stage {
    position: relative;
    isolation: isolate;
    background: var(--paper); /* the stars invert it */
    overflow: hidden;
    container-type: inline-size;
  }
  /* Over the name, and inverting what is under it: black stars on the grey, grey ones on the black letters */
  .sky {
    position: absolute;
    inset: 0 0 auto;
    color: var(--paper);
    mix-blend-mode: difference;
    pointer-events: none;
  }
  h1 {
    position: absolute;
    left: var(--space-16);
    top: var(--space-8); /* with the room above its letters, as much as at the sides */
    font: var(--text-title);
    white-space: nowrap;
  }
  .plant {
    position: absolute; /* before the name. Its sky is empty */
  }
  .below {
    position: absolute;
    inset: auto 0 0;
    padding: var(--space-16) var(--space-16) var(--space-12);
  }
  /* The two buttons stand in the middle of the black, a little higher because the black begins with dots */
  .alone {
    display: grid;
    align-content: center;
    padding-block: 0 var(--space-16);
  }
  .alone > .form {
    width: 100%;
  }
  .alone > .test {
    position: absolute;
    inset: auto var(--space-16) var(--space-12);
  }
  .black {
    position: absolute;
    inset: 0;
    pointer-events: none;
  }
  .edge {
    position: absolute;
    inset: auto 0 100%;
    pointer-events: none;
    image-rendering: pixelated;
  }
  .form {
    position: relative;
    max-width: var(--tray);
    margin: 0 auto;
  }
  .step {
    display: flex;
    flex-direction: column;
    gap: var(--space-16);
  }
  .measure {
    position: absolute;
    visibility: hidden;
  }
  form {
    display: flex;
    flex-direction: column;
    gap: var(--space-8);
  }
  h2 {
    font: var(--text-20);
    outline: 0;
  }
  .sent {
    flex: 1;
    overflow-wrap: anywhere;
  }
  strong {
    display: block;
    font: inherit;
  }
  .other {
    display: flex;
    justify-content: space-between;
    gap: var(--space-16);
    margin: 0 calc(-1 * var(--space-8));
  }
  .test {
    padding-top: var(--space-8);
    font: var(--text-10);
    color: var(--quiet);
  }
  .wide h1 {
    font: var(--text-title-half);
  }
  .line h1 {
    font: var(--text-title-line);
  }
  .line .below,
  .line .measure {
    width: min(var(--tray), 42cqw);
  }
  .two h1 {
    font: var(--text-title-two);
  }
  /* Under the name and as wide. The two buttons stand in the middle of the room that the open form takes */
  .wide .below {
    inset: 0 auto auto var(--space-16);
    display: grid;
    align-content: center;
    padding: 0;
  }
  .wide .form {
    width: 100%;
    max-width: none;
  }
  /* In the ground: everything in one or two low rows */
  .two .below {
    width: min(calc(1.4 * var(--tray)), 46cqw);
    background: none;
  }
  .two .alone {
    padding-bottom: var(--space-24);
  }
  .two .form {
    background: var(--paper);
  }
  .two .step {
    display: grid;
    grid-template-columns: 1fr auto;
    align-items: center;
    gap: var(--space-4) var(--space-16);
  }
  .two .step form {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: 1fr 40%;
    align-items: center;
    gap: var(--space-16);
  }
  .two .other {
    grid-area: 1 / 2;
  }
  /* At the bottom of the page, on the soil, so it doesn't push the rest out of the middle */
  .wide .test {
    position: absolute;
    left: var(--space-16);
    bottom: var(--space-16);
    padding: var(--space-4) var(--space-8);
  }
</style>
