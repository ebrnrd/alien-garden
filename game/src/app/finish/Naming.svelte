<!-- The name of a plant, for everybody who discovered it. Names that are proposed already come first: one tap votes, another tap changes the vote.
     Building one from two words is the last row, for those who like none of them. If nobody has proposed one yet, the words are there at once.
     discovery: right after completing the plant. Goes into Screen. from: a picture its own grows out of. -->
<script lang="ts">
  import { tick, untrack } from 'svelte';
  import Button from '../../components/Button.svelte';
  import Icon from '../../components/Icon.svelte';
  import Proposal from '../../components/Proposal.svelte';
  import WordList from '../../components/WordList.svelte';
  import { size } from '../../design/measure.ts';
  import { dissolve, grow, type Small } from '../../design/motion.ts';
  import { CASE_HEIGHT, CASE_WIDTH } from '../../engine/pictures.ts';
  import { discoveredBy, written, type Look } from '../../game/catalogue.svelte.ts';
  import { nameOf } from '../../game/game.svelte.ts';
  import { isOpen, proposals, propose, tidy, timeLeft, usedBy, vote, voteOf, WORDS } from '../../game/names.svelte.ts';
  import { speciesOf } from '../../game/planets.ts';
  import LivePlant from '../LivePlant.svelte';
  import { say } from '../../texts.ts';

  interface Props {
    species: string;
    look: Look;
    discovery?: boolean;
    from?: Small;
    /** What that picture shows */
    image?: HTMLCanvasElement;
    width: number;
    height: number;
    onend: () => void;
  }
  let { species, look, discovery = false, from, image, width, height, onend }: Props = $props();

  untrack(() => tidy(species));
  const { code } = $derived(speciesOf(species));
  const open = $derived(isOpen(species));
  const mine = $derived(voteOf(species));

  // ---- the proposals. Their order stays while somebody looks at them, only the numbers change
  const order = untrack(() => proposals(species).map((x) => x.name));
  const rows = $derived.by(() => {
    const all = proposals(species);
    const place = (name: string) => (order.includes(name) ? order.indexOf(name) : Infinity);
    return all.map((x) => ({ ...x, place: place(x.name) })).sort((a, b) => (a.place === b.place ? 0 : a.place - b.place));
  });
  const votes = $derived(rows.reduce((sum, x) => sum + x.n, 0));

  // ---- building another one
  let building = $state(untrack(() => !order.length));
  let first: string | undefined = $state();
  let second: string | undefined = $state();
  const built = $derived(first && second ? `${first} ${second}` : undefined);
  const other = $derived(built ? usedBy(built, species) : undefined);
  const same = $derived(rows.find((x) => x.name === built));
  const title = $derived(!building || !open ? nameOf({ key: species, unknown: false }) : (built ?? (first ? `${first} …` : second ? `… ${second}` : rows.length ? say('naming.choose') : say('naming.needed'))));
  const note = $derived.by(() => {
    // the sign after each dash keeps the number in one line
    if (other) return say('naming.used', { number: speciesOf(other).code.replaceAll('-', '-\u2060'), star: speciesOf(other).star.name });
    return same ? say('naming.proposed', { count: same.n }) : '';
  });
  let list: HTMLElement | undefined = $state();
  async function send() {
    if (!built || other) return;
    // If somebody was faster, the words stay and the note says which plant has the name now
    if (!(same ? vote(species, built) : propose(species, built))) return;
    building = false;
    await tick();
    list?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' });
  }

  // ---- the plant is there, but the names need the room. On a wide page they stand beside it
  const WIDE = 720;
  const wide = $derived(width >= WIDE);
  const HEAD = size('space-24') + 31;
  const column = $derived(wide ? width / 2 : width);
  const room = $derived(wide ? Math.min(height - (discovery ? HEAD : 0), (column * CASE_HEIGHT) / CASE_WIDTH) : Math.max(110, Math.min(0.32 * height, height - 440 - (discovery ? HEAD : 0))) + (order.length ? 4 : 20));
  // Without the line about its discoverers the plant gets 16 px more. It keeps that size, also once a name is proposed
  const picture = $derived(Math.round((room * CASE_WIDTH) / CASE_HEIGHT));
  const tall = $derived(Math.floor((picture * CASE_HEIGHT) / CASE_WIDTH)); // no gap below the soil
</script>

<div class={['naming', { wide }]}>
  <div class="cover on-grey" in:dissolve|global={{ time: 'moment' }} out:dissolve|global>
    {#if discovery}<p class="moment">{say('naming.moment')}</p>{/if}
    <div class="plant" style:height="{tall}px">
      <div style:width="{picture}px" in:grow|global={{ from: () => from }}><LivePlant {look} width={picture} side={(column - picture) / 2} first={image} /></div>
    </div>
  </div>
  <div class="words on-grey" in:dissolve|global={{ time: 'moment' }} out:dissolve|global>
    <section class="on-black">
      <div class="line"><h1>{title}</h1><span>{code}</span></div>
      {#if !building || !open}<p>{say('people.discoveredBy')} {discoveredBy(species, true)}</p>{/if}
    </section>
    {#if !open}
      <p class="final">{say('naming.final')}</p>
      <footer><div><Button size="large" wide onclick={onend}>{discovery ? say('naming.continue') : say('naming.done')}</Button></div></footer>
    {:else}
      <div class="line head">
        {#if !building}<h2>{say('naming.vote')}</h2>
        {:else if rows.length}<button type="button" onclick={() => (building = false)}><Icon name="back" size="small" />{say('naming.proposals')}</button>
        {:else}<h2>{say('naming.choose')}</h2>{/if}
        <!-- not below the title: there it would push the lists down while somebody chooses -->
        <span class="note" role="status">{(building && note) || timeLeft(species)}</span>
      </div>
      {#if building}
        <div class="build" in:dissolve={{ time: 'quick' }}>
          <WordList label={say('naming.first')} words={WORDS.first} chosen={first} isUsed={(word) => !!second && !!usedBy(`${word} ${second}`, species)} onchoose={(word) => (first = word)} />
          <WordList label={say('naming.second')} words={WORDS.second} chosen={second} isUsed={(word) => !!first && !!usedBy(`${first} ${word}`, species)} onchoose={(word) => (second = word)} />
        </div>
      {:else}
        <div class="list" bind:this={list} in:dissolve={{ time: 'quick' }}>
          {#each rows as { name, by, n } (name)}
            <Proposal {name} by={written(by, true)} votes={n} all={votes} mine={name === mine} onclick={() => vote(species, name)} />
          {/each}
          <button type="button" class="another" onclick={() => (building = true)}><Icon name="plus" />{say('naming.another')}</button>
        </div>
      {/if}
      <footer>
        <div>
          {#if building}
            <Button size="large" wide disabled={!built || !!other} onclick={send}>{same ? say('naming.voteFor') : say('naming.propose')}</Button>
            {#if !rows.length}<Button size="large" look="text" wide onclick={onend}>{say('naming.later')}</Button>{/if}
          {:else}
            <Button size="large" look={mine ? 'solid' : 'text'} wide onclick={onend}>{!mine ? say('naming.later') : discovery ? say('naming.continue') : say('naming.done')}</Button>
          {/if}
        </div>
      </footer>
    {/if}
  </div>
</div>

<style>
  .naming {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
  }
  .cover {
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    overflow: hidden;
  }
  .moment {
    padding: var(--space-16) var(--space-16) var(--space-8);
    font: var(--text-24);
    text-align: center;
  }
  .plant {
    display: flex;
    justify-content: center;
  }
  .words {
    flex: 1;
    min-height: 0;
    display: flex;
    flex-direction: column;
  }
  .wide {
    display: grid;
    grid-template: minmax(0, 1fr) / 1fr 1fr;
  }
  .wide .words {
    border-left: var(--line) solid var(--ink);
  }
  section {
    padding: var(--space-8) var(--space-16);
    font: var(--text-12);
  }
  .line {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: var(--space-16);
    font: var(--text-12);
  }
  h1 {
    font: var(--text-20);
  }
  .head {
    align-items: center;
    padding: 0 var(--space-16);
    border-bottom: var(--line) solid var(--ink);
  }
  .note {
    text-align: right;
    text-wrap: balance;
  }
  h2,
  .head button {
    flex: none;
    display: flex;
    align-items: center;
    gap: var(--space-8);
    min-height: var(--touch);
    font: var(--text-14);
  }
  .list,
  .build {
    flex: 1;
    min-height: 0;
  }
  .list {
    overflow: hidden auto;
    overscroll-behavior: contain;
  }
  .build {
    display: grid;
    grid-template: minmax(0, 1fr) / 1fr 1fr;
  }
  .build > :global(:first-child) {
    border-right: var(--line) solid var(--ink);
  }
  .another {
    display: flex;
    align-items: center;
    gap: var(--space-12);
    width: 100%;
    min-height: var(--bottom-bar);
    padding: 0 var(--space-16);
    font: var(--text-14);
  }
  .another:focus-visible {
    outline-offset: calc(-3 * var(--line));
  }
  .final {
    flex: 1;
    display: grid;
    place-items: center;
    font: var(--text-14);
  }
  footer {
    padding: var(--space-12) var(--space-16) var(--space-16);
    border-top: var(--line) solid var(--ink);
  }
  footer div {
    display: flex;
    flex-direction: column;
    gap: var(--space-12);
    max-width: var(--tray);
    margin: 0 auto;
  }
</style>
