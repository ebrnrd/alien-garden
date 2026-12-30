<!-- The first page and title screen: the game's name, as large as fits, behind a living plant. Signing in with a link sent by email, then once a username. Without an account there is the catalogue to look at.
     Above the ground a plant that somebody has grown, everything below is black, as in the garden. -->
<script lang="ts">
  import { tick } from 'svelte';
  import Button from '../../components/Button.svelte';
  import TextField from '../../components/TextField.svelte';
  import { dissolve } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH, fullest } from '../../engine/pictures.ts';
  import { account, enter, isEmail, LONGEST, openLink, problemWith, sendLink, SHORTEST } from '../../game/account.svelte.ts';
  import { best, plantsOf, type Look } from '../../game/catalogue.svelte.ts';
  import { starHere } from '../../game/journey.ts';
  import LivePlant from '../LivePlant.svelte';
  import { say } from '../../texts.ts';

  /** onvisit: looking around without an account. onsent: the email was sent once more */
  let { onvisit, onsent }: { onvisit: () => void; onsent: () => void } = $props();

  let step: 'email' | 'sent' | 'name' = $state('email');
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

  // ---- the plant: the one that fills the page best among the newest discoveries. It stays the same as long as the page is open
  const NEWEST = 8;
  let look: Look | undefined = $state.raw();
  const looks = [...plantsOf(starHere()), ...plantsOf(starHere() - 1)].slice(0, NEWEST).map((species) => best(species).look);
  const jobs = looks.map(({ species, planet, sibling, life }) => ({ key: species, art: planet, v: sibling, rec: life ?? { days: [{ c: 1 }] }, px: 1 }));
  if (jobs.length) fullest(jobs).then((i) => (look = looks[i]), (error) => console.error('No plant for the first page:', error));

  // ---- the plant takes the room the words leave. The keyboard of a phone may make the page lower: the plant then stays as it is, and the page scrolls
  const WIDE = 720;
  const SKY = 72; // free above the plant, so it only covers a part of the name
  let width = $state(0);
  let height = $state(0);
  let words = $state(0);
  let tallest = $state({ width: 0, height: 0 });
  $effect(() => {
    if (width !== tallest.width || height > tallest.height) tallest = { width, height };
  });
  const wide = $derived(width >= WIDE);
  const column = $derived(wide ? width / 2 : width);
  const room = $derived(tallest.height - (wide ? 0 : words));
  const picture = $derived(Math.round(Math.max(0, Math.min(column, ((room - SKY) * CASE_WIDTH) / CASE_HEIGHT))));
  const tall = $derived((picture * CASE_HEIGHT) / CASE_WIDTH);
</script>

<div class={['page', 'on-grey', { wide }]} bind:clientWidth={width} bind:clientHeight={height}>
  <div class="above" style:height="{Math.max(room, SKY)}px">
    <h1>{say('title.first')}<br />{say('title.second')}</h1>
    {#if look && picture > 100}
      <div class="plant" style:width="{picture}px" style:height="{tall}px"><LivePlant {look} width={picture} side={(column - picture) / 2} /></div>
    {/if}
  </div>
  <div class="below on-black" bind:clientHeight={words}>
    <div class="form" bind:this={form}>
      {#key step}
        <div class="step" in:dissolve>
          {#if step === 'email'}
            <h2>{say('signIn.title')}</h2>
            <form novalidate onsubmit={send}>
              <TextField label={say('signIn.email')} type="email" name="email" autocomplete="email" inputmode="email" autocapitalize="none" spellcheck="false" hint={say('signIn.emailHint')} {problem} bind:value={email} oninput={() => (problem = undefined)} />
              <Button type="submit" size="large" wide>{say('signIn.send')}</Button>
            </form>
            <div class="other"><Button look="text" onclick={onvisit}>{say('signIn.visit')}</Button></div>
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
      <p class="test">{say('signIn.test')}</p>
    </div>
  </div>
</div>

<style>
  .page {
    position: absolute;
    inset: 0;
    overflow: hidden auto;
  }
  .above {
    container-type: size;
    position: relative;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    overflow: hidden;
  }
  .plant {
    position: relative;
    z-index: 1; /* before the name. Its sky is empty */
    flex: none;
  }
  h1 {
    position: absolute;
    inset: var(--space-8) var(--space-16) auto; /* with the room above its letters, as much as at the sides */
    font: var(--text-title);
    white-space: nowrap;
    pointer-events: none;
  }
  .below {
    position: relative; /* over the soil that hangs out of the picture */
    padding: var(--space-16) var(--space-16) var(--space-12);
  }
  .form {
    max-width: var(--tray);
    margin: 0 auto;
  }
  /* The steps are equally high, so the plant doesn't move between them */
  .step {
    display: flex;
    flex-direction: column;
    gap: var(--space-16);
    min-height: calc(4 * var(--touch) + 3 * var(--space-24));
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
  .wide {
    display: grid;
    grid-template-columns: 1fr 1fr;
  }
  .wide .below {
    display: grid;
    align-content: center;
    min-height: 100%;
    padding: var(--space-24);
  }
  .wide .form {
    width: 100%;
  }
</style>
