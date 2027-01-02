<!-- Every variable and component of the design in all its states, to compare with Figma. Not part of the game.
     The names and numbers in here are placeholders. -->
<script lang="ts">
  import BottomBar, { type Place } from '../components/BottomBar.svelte';
  import Button from '../components/Button.svelte';
  import DesktopBar from '../components/DesktopBar.svelte';
  import Fact from '../components/Fact.svelte';
  import Fold from '../components/Fold.svelte';
  import Grid from '../components/Grid.svelte';
  import Icon from '../components/Icon.svelte';
  import Message from '../components/Message.svelte';
  import Pencil from '../components/Pencil.svelte';
  import PlantCell from '../components/PlantCell.svelte';
  import Level from '../components/Level.svelte';
  import PlanetPicture from '../components/PlanetPicture.svelte';
  import PlantRow from '../components/PlantRow.svelte';
  import ProgressBar from '../components/ProgressBar.svelte';
  import Proposal from '../components/Proposal.svelte';
  import Rings from '../components/Rings.svelte';
  import Screen from '../components/Screen.svelte';
  import SearchField from '../components/SearchField.svelte';
  import SectionLabel from '../components/SectionLabel.svelte';
  import SettingTile from '../components/SettingTile.svelte';
  import Slider from '../components/Slider.svelte';
  import SquareButton from '../components/SquareButton.svelte';
  import StarPicture from '../components/StarPicture.svelte';
  import Switch from '../components/Switch.svelte';
  import Tabs from '../components/Tabs.svelte';
  import Tag from '../components/Tag.svelte';
  import TextField from '../components/TextField.svelte';
  import TopBar from '../components/TopBar.svelte';
  import Tray from '../components/Tray.svelte';
  import WordList from '../components/WordList.svelte';
  import { ICON_NAMES } from '../design/icons.ts';
  import { dissolve, type Time } from '../design/motion.ts';
  import type { Made } from '../engine/pictures.ts';
  import Example from './Example.svelte';

  const colours = ['black', 'warm-grey', 'white', 'dusk', 'quiet', 'faint'];
  const texts = [10, 12, 14, 16, 20, 24, 32];
  const spaces = [2, 4, 8, 12, 16, 20, 24];
  const times: Time[] = ['quick', 'move', 'moment'];
  const plants: { species: string; planet: Made }[] = [
    { species: '1-0-1', planet: 0 },
    { species: '1-1-1', planet: 1 },
    { species: '1-2-1', planet: 2 },
    { species: '1-0-2', planet: 0 },
  ];

  let light = $state(70);
  let settled = $state(70);
  let open = $state(true);
  let place: Place = $state('plants');
  let words = $state('');
  let tab = $state(0);
  let on = $state(false);
  let tray = $state(false);
  let screen = $state(false);
  let vote = $state('Name one');
  let word = $state('Second');
  let message: string | undefined = $state();
  let shown = $state({ quick: true, move: true, moment: true, press: true });

</script>

<main>
  <h1>Components</h1>

  <div class="examples">
    <Example name="Colours" about="Two colours carry everything. White and dusk are only for the sky of a case.">
      <ul class="swatches">
        {#each colours as name}<li><span style:background="var(--{name})"></span>{name}</li>{/each}
      </ul>
    </Example>

    <Example name="Text" about="DM Mono, one weight, six sizes.">
      {#each texts as size}<span style:font="var(--text-{size})">Text {size}</span>{/each}
    </Example>

    <Example name="Space" about="Distances between things and inside them.">
      {#each spaces as size}<span class="space"><i style:width="var(--space-{size})"></i>{size}</span>{/each}
    </Example>

    <Example name="Motion" about="Things appear and vanish dot by dot. Tap one to see its time.">
      {#each times as name}
        <div class="motion">
          <Button onclick={() => (shown[name] = !shown[name])}>{name}</Button>
          <div class="box">{#if shown[name]}<div class="block" transition:dissolve={{ time: name }}></div>{/if}</div>
        </div>
      {/each}
    </Example>

    <Example name="Icon" about="From Figma, in the colour of the text around it. Three sizes." both>
      <div class="line">{#each ICON_NAMES as name}<Icon {name} label={name} />{/each}</div>
      <div class="line"><Icon name="water" size="small" /><Icon name="water" /><Icon name="water" size="large" /></div>
    </Example>

    <Example name="Button" about="The dashed shadow means: this can be pressed. Pressed, it goes down onto it." both>
      <Button>Solid</Button>
      <Button icon="guide">With icon</Button>
      <Button disabled>Disabled</Button>
      <Button aria-disabled onclick={() => {}}>Says why not</Button>
      <Button look="outline" icon="back">Outline</Button>
      <Button look="text">Text</Button>
      <Button size="medium" icon="guide">Medium</Button>
      <Button size="large" wide>Large and wide</Button>
      <Button size="large" look="text" wide>Large text</Button>
    </Example>

    <Example name="DesktopBar" about="The one bar of a computer, instead of the bars at the top and bottom." full>
      <DesktopBar current={place} news={['system']} seeds={2} ongo={(x) => (place = x)} />
    </Example>

    <Example name="SquareButton" about="Only an icon, with or without a number. Without words there is no dashed shadow." both>
      <div class="line"><SquareButton icon="seeds" label="Seeds" badge={2} /><SquareButton icon="player" label="Player" /><SquareButton look="chosen" icon="twice" label="2 times as large" /><SquareButton icon="fourfold" label="4 times as large" /><SquareButton icon="out" label="See the whole plant" /><SquareButton look="solid" icon="guide" label="Guide" /><SquareButton look="plain" icon="close" label="Close" /></div>
    </Example>

    <Example name="Tag" about="Filled for measured numbers, outlined for properties in words. Three sizes." both>
      {#each ['small', 'normal', 'large'] as const as size}
        <div class="line tight"><Tag filled {size}>4–10 °C</Tag><Tag filled {size}>1.39 AU</Tag><Tag {size}>Low gravity</Tag></div>
      {/each}
    </Example>

    <Example name="ProgressBar" about="Thick for what is discovered, thin for what is left." both>
      {#each [0, 5, 12, 15] as value}
        <div class="stretch"><ProgressBar {value} max={15} label="Plants discovered" /></div>
      {/each}
    </Example>

    <Example name="Level" about="So many of the squares are filled. For a planet's difficulty." both>
      {#each [1, 3, 5] as value}<Level name="Difficulty" {value} max={5} label="Difficulty {value} of 5" />{/each}
    </Example>

    <Example name="Slider" about="Follows the finger. The game hears about it once, when the finger lets go." both>
      <div class="stretch"><Slider label="Light" bind:value={light} text="{light}%" onsettle={(value) => (settled = value)} /></div>
      <span>{light}%, settled at {settled}%</span>
      <div class="stretch"><Slider label="With marks" value={40} marks={[20, 60, 80]} /></div>
    </Example>

    <Example name="Switch" about="On or off. Filled and at the right: on." both><div class="stretch"><Switch {on} onchange={(x) => (on = x)}>What it switches</Switch></div></Example>

    <Example name="SettingTile" about="A setting at a glance." both>
      <div class="tiles">
        <SettingTile icon="temperature" value="23°" label="Temperature" />
        <SettingTile icon="light" value="{light}%" label="Light" />
        <SettingTile icon="water" value="50%" label="Water" />
        <SettingTile icon="humidity" value="50%" label="Humidity" />
        <SettingTile icon="soil" value="Loam" label="Soil" />
      </div>
    </Example>

    <Example name="SectionLabel" about="The heading of a part of a list. It stays at the top while its part is scrolled. Black: what is happening now." full><SectionLabel filled>Growing now</SectionLabel><SectionLabel icon="system">Star name</SectionLabel></Example>

    <Example name="Tabs" about="Parts of one page, one of them open." full><Tabs label="Parts" names={['One', 'Two', 'Three parts']} at={tab} onchoose={(i) => (tab = i)} /></Example>

    <Example name="SearchField" about="A search in the top bar."><SearchField label="Search the diary" bind:value={words} /></Example>

    <Example name="TextField" about="Something to type. A problem takes the place of the hint." both><div class="stretch"><TextField label="Label" hint="A hint" /><TextField label="Label" value="Words" problem="What is wrong" /></div></Example>

    <Example name="Fold" about="A bar that opens a panel below it." full>
      <Fold bind:open>
        {#snippet summary()}
          Planet A<br /><span class="small">12 of 15 plants discovered</span>
          <ProgressBar value={12} max={15} label="Plants discovered" />
        {/snippet}
        <p class="panel">Whatever the page puts in here.</p>
      </Fold>
    </Example>

    <Example name="Tray" about="Comes up from the bottom edge, over everything. Behind it every second dot is black.">
      <Button onclick={() => (tray = true)}>Open</Button>
    </Example>

    <Example name="Screen" about="Covers everything, bars too, for a moment that wants all the attention."><Button onclick={() => (screen = true)}>Open</Button></Example>

    <Example name="Proposal" about="A name to vote for. The check and the filled box: the player's vote. The bar: its share of all votes." full>
      {#each ['Name one', 'Name two'] as name, i}<Proposal {name} by="Player" votes={3 - i} all={5} mine={vote === name} onclick={() => (vote = name)} />{/each}
    </Example>

    <Example name="WordList" about="Words to choose one from. Struck through: together with the other word, that name is used already.">
      <div class="stretch list"><WordList label="Words" words={['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth']} chosen={word} isUsed={(x) => x === 'Third'} onchoose={(x) => (word = x)} /></div>
    </Example>

    <Example name="Pencil" about="Beside a plant's name: it can still be voted on." both><div class="line">Plant name <Pencil /></div></Example>

    <Example name="Fact" about="One line of facts in a tray."><div class="stretch"><Fact name="Temperature" value="4–26 °C" /><Fact name="Star" value="2.40 L" /></div></Example>

    <Example name="Message" about="Something short to know. It goes by itself."><Button onclick={() => (message = 'A short message')}>Show</Button></Example>

    <Example name="Bars" about="At the top and bottom of every page. The small square marks a place where something happened." full>
      <TopBar seeds={2}>Title</TopBar>
      <div class="gap"></div>
      <BottomBar current={place} news={['diary']} ongo={(next) => (place = next)} />
    </Example>

    <Example name="PlanetPicture" about="A living planet, one of each kind so far. It turns, and its clouds drift." full>
      <div class="planets on-black">
        {#each [0, 1, 2, 3] as const as kind}<div><PlanetPicture star={3} planet={kind} {kind} size={160} /></div>{/each}
      </div>
    </Example>
    <Example name="StarPicture" about="A living star. The system page only shows the edge of a huge one." full>
      <div class="planets on-black">
        {#each ['white', 'yellow', 'orange', 'red'] as const as hue, i}<StarPicture look={{ seed: 7 + i, hue, surface: 'grains', border: ['rings', 'plumes', 'jets', 'bubbles'][i], reach: 'medium' }} width={160} height={160} x={80} y={80} radius={50} />{/each}
      </div>
    </Example>
    <Example name="Rings" about="A plant's life, a ring for each day. Thick: a good day. Finished, at one of its days, and still growing." both>
      <div class="line">
        <div class="rings"><Rings days={[1, 0.9, 0.6, 0.35, 0.8]} seed={2} letter="B" /></div>
        <div class="rings"><Rings days={[1, 0.9, 0.6, 0.35, 0.8]} seed={2} letter="B" at={2.5} /></div>
        <div class="rings"><Rings days={[1, 1, 1]} seed={5} growing={2.6} /></div>
      </div>
    </Example>

    <Example name="PlantCell" about="A plant in a grid. Two columns on a phone, more on a wide page. The sprout: the player has grown it." full>
      <Grid>
        {#each plants as { species, planet }, i}
          <PlantCell name={i === 1 ? 'A plant name on two lines' : 'Plant name'} {species} {planet} planetName="Planet name" mine={i === 0} />
        {/each}
      </Grid>
    </Example>

    <Example name="PlantRow" about="A plant in a list. Tries that belong to it have a black edge, growing plants are dark." full>
      <PlantRow name="Growing" {...plants[1]} dark><span>Code</span><span>Day 5</span></PlantRow>
      <PlantRow name="Plant name on two lines" {...plants[0]} onname={() => {}}>
        <span>Code</span><span>5 days</span>
        {#snippet side()}<div class="rings"><Rings days={[1, 0.9, 0.6, 0.35, 0.8]} seed={2} letter="B" /></div>{/snippet}
      </PlantRow>
      <PlantRow name="#2" {...plants[0]} sibling={1} inset><span>4 days</span></PlantRow>
      <PlantRow name="Large" {...plants[1]} size="large"><span>5 days</span></PlantRow>
      <PlantRow name="Half" {...plants[1]} size="half"><span>5 days</span><Button>Button</Button></PlantRow>
    </Example>
  </div>
</main>
{#if screen}
  <Screen label="Example" oncancel={() => (screen = false)}><div class="middle" transition:dissolve|global><Button onclick={() => (screen = false)}>Close</Button></div></Screen>
{/if}
{#if tray}
  <Tray title="Title" onclose={() => (tray = false)}>
    Whatever is needed here.
    {#snippet footer()}<Button size="large" wide onclick={() => (tray = false)}>Button</Button>{/snippet}
  </Tray>
{/if}
<Message text={message} onend={() => (message = undefined)} />

<style>
  .rings {
    width: var(--rings);
  }
  .planets {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-16);
    padding: var(--space-16);
  }
  .planets > div {
    aspect-ratio: 1;
    width: calc(var(--column) - var(--space-16));
  }
  main {
    padding: var(--space-16);
  }
  h1 {
    font: var(--text-24);
    margin-bottom: var(--space-16);
  }
  /* A phone's width for every example, side by side on a computer */
  .examples {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, calc(2 * var(--column))), 1fr));
    gap: 0 var(--space-24);
    align-items: start;
  }
  .swatches {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-12);
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
    font: var(--text-12);
  }
  .swatches span {
    display: block;
    height: var(--touch);
    border: var(--line-thin) solid var(--ink);
  }
  .space {
    display: flex;
    align-items: center;
    gap: var(--space-8);
    font: var(--text-12);
  }
  .space i {
    height: var(--space-16);
    background: var(--ink);
  }
  .motion {
    display: flex;
    align-items: center;
    gap: var(--space-16);
  }
  .box {
    width: var(--column);
    height: var(--touch);
  }
  .block {
    height: 100%;
    background: var(--ink);
  }
  .line {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-16);
  }
  .tight {
    gap: var(--space-4);
  }
  .stretch {
    width: 100%;
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    width: 100%;
  }
  .small {
    font: var(--text-12);
  }
  .panel {
    padding: var(--space-12);
    font: var(--text-12);
  }
  .gap {
    height: var(--space-24);
  }
  .list {
    height: calc(4 * var(--touch));
  }
  .middle {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
  }
</style>
