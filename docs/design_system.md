How the look of the real game (`game/`) is built, and the rules that keep it tidy. Started 2026-12-28. Everything marked **suggested** comes from Claude and awaits the user's verdict.

The look itself comes from the user's Figma file ("Elia Drafts", section "Prototype"). See it all at once in the gallery: `http://localhost:5173/gallery.html` (how to start it: `game/README.md`).

# The four layers
| Layer | Where | What |
|---|---|---|
| Variables | `game/src/design/tokens.css` | Every colour, text size, distance, line and speed, each with a name |
| Components | `game/src/components/` | Buttons, sliders, tags... Each file holds its structure, look and behaviour |
| Pages | `game/src/app/` | Put together from components. The laboratory, the system, the catalogue, the diary, the garden, completing a plant with its name, signing in, the care guide, and the trays |
| The game | `game/src/game/`, `game/src/engine/` | What the player has and the rules of care; the drawing of plants, stars and planets. Knows nothing about the pages |

A layer only uses the ones above it, and the game through its few open doors. So a colour changes in one place, and a server can later take the place of the simulated players.

# Rules
1. **No numbers by hand.** Components and pages use names (`var(--space-8)`), never `8px` or `#000`. A new value first gets a name in `tokens.css`, or the design is asked whether an existing one will do. `npm run check:design` finds every exception.
2. **Every component is in the gallery**, in all its states. The same check finds missing ones.
3. **A component draws with `--ink` on `--paper`**, never with "black" or "warm grey". The page puts it on a surface (`on-grey`, `on-black`, `on-white`), and it turns around by itself.
4. **A dashed edge under something means: this is a button** (user). It is the button's shadow. Buttons that are only an icon don't have it (user).
5. **Never colour alone.** Whatever matters also differs in shape, line, brightness or words: the user is colourblind.
6. **Easy to hit.** What a finger presses reaches about 44 px, even if it looks smaller.
7. **Built for any width.** Sizes come from the space there is, not from a 360 px drawing.
8. Words are never written into a page or component: they are in `content/texts.json`, and code asks for them with `say()`. No text for the game is invented here. Words in the gallery are placeholders.

# Variables
**Colours.** Black and warm grey carry everything. White and dusk are only for the sky of a case. Quiet (less important text) and faint (the empty part of a slider) are mixed from the two, so they fit every surface. Quiet is slightly stronger than the 50 % in Figma, which was hard to read when small.

**Text.** DM Mono, one weight (only the line under the game's name is light instead of medium: user, 2027-01-01), six sizes: 10, 12, 14, 16, 20, 24. On a computer also 32, for the letter in the large rings (measured from the user's drawing), and nothing smaller than 12 (user, 2026-12-29): what is 10 on a phone is 12 there. The font is part of the game, nothing is loaded from Google.

**Text keeps its size.** A phone set to larger text enlarges only the letters, not boxes and gaps, which crams every page (seen on a Galaxy A53, 15 %). So `game/src/design/text.ts` measures how much letters are enlarged and takes it back, before anything is shown. Some people need larger text: a choice in the player's menu that enlarges everything together is still to come.

**Space.** 2, 4, 8, 12, 16, 24. On a computer also 20, as in the drawing.

**Lines and corners.** 2 px, thin ones 1 px. All corners are square, since 2026-12-29 also those of a case (user).

# Motion
All **suggested**; motion is best judged in the gallery.

| Kind | For | Time | How |
|---|---|---|---|
| Feedback | A button goes down onto its shadow, a panel opens | at once, or 0.12 s | In steps |
| Moving | From one case or planet to the next | 0.28 s | Glides to its place |
| Moments | A discovery, the jump to a new star | 0.9 s | Dot by dot |

- **Nothing fades.** Things appear and vanish dot by dot, in the same dither as the plants (`dissolve` in `design/motion.ts`).
- **What replaces something dissolves in over it**, so there is never an empty moment.
- **One page dissolves into the next** in 0.28 s (user). The old one waits below, and meanwhile nothing on either page moves by itself (`turnPage` and `dither` in `design/motion.ts`). The bottom bar changes at once.
- What follows a finger follows it at once.
- **Touching a plant: tap and hold** (user), everywhere a plant can be touched: laboratory, garden, diary, catalogue. After 0.3 s the phone buzzes briefly and what lies under the finger shivers; from then on the finger touches the plant until it is lifted. Everything quicker is a swipe, a scroll or a tap, also on the plant (`design/hold.ts`). iPhones can't buzz from a web page, so there only the shiver shows it. A mouse touches by passing over the plant.
- **Looking closer** (laboratory, and since 2026-12-29 a plant's page in the catalogue and diary, and the garden, user): a double tap or two fingers moving apart show the plant twice as large, drawn again with twice as many dots. Since 2027-01-02 the same again shows it four times as large (user; three times was tried first). A drag moves the view. Two fingers coming together lead one step back; a double tap at four times leads to the whole plant. In the corner stand three buttons (user, icons from Figma, node 438:2): x4, x2, and the one back to the whole plant; the level it is at is filled, warm grey on black with a warm grey outline (`app/CloserButtons.svelte`). Until the finer picture is ready, a label says "Loading...", black with a warm grey outline, at the bottom in the middle, level with the last button; it comes and goes dot by dot (user; the middle of the view was too invasive). Meanwhile the plant can't be touched and nothing is swiped (`app/closer.svelte.ts`). In the diary the days can still be played; the finer picture comes back when the plant stands still.
- Whoever asks their device for less motion gets none: all times become 0 and everything still works.

# On a computer
Drawn by the user on 2026-12-29 (Figma, section "Desktop", node 430:2, at 1440 × 900): the bar, the laboratory, the two sidebars, the catalogue, the diary and a plant's page there. It starts at a width of 1024 px (`desktop.current` in `design/desktop.ts`); between a phone and this, the pages keep the layout they had. Built the same day, awaits the user's verdict.

| Part | How it is |
|---|---|
| Bar | One bar at the top (`DesktopBar`) instead of two: seeds, the five places, the player. The bottom bar is gone |
| Sidebars | The seeds open at the left, the player's menu at the right, both below the bar. The page beside them stays usable. They close with the cross, their button, Escape or by going to another page |
| Laboratory | All three cases, always. The guide's button stands above the last one, at its right edge |
| Catalogue | The star and its planets stand in a column at the left, the chosen one black. The plants are always in rows, three beside each other. A tap on the star opens the list of stars in the same column (**suggested**) |
| Diary | The headings stand at the left, two plants beside each other. The search is at the bottom of that column (**suggested**, not drawn) |
| A plant's page, in the diary | Plant at the left, words at the right: a black part of 185 px, below it rings and settings, the button at the bottom |
| A plant's page, in the catalogue | Laid out like the one in the diary (user). Who discovered it stands where the diary has the line of days |
| Completing a plant | The same page as in the diary, so it looks the same |

**After the user's first look (2026-12-29):** in the catalogue's column a 2 px line stands between all planets, and between all stars in their list. With a planet up close, "← System" stands at the left of its name. Its panel is there at once, and the panels only slide when going on to the next planet (on a phone too).

**Between phone and computer:** from 720 px a plant's page in the catalogue and diary has two halves, and its button stands at the bottom of the right one, as on a computer (user, 2026-12-29). The words scroll above it.

**Not drawn, so suggested:** the system page only lost its own bar, and the garden keeps its star's name in a row below the bar. A visitor has a bar with one button, to sign in. With "All planets" each row also names its planet. Other trays (more about a plant, who discovered it) still come up from the bottom.

**On a low window** the rings get smaller, then the right half scrolls by itself, above the button.

# Plants and the edges of their pictures
A plant used to be grown inside a case of 160 plant pixels, and branches that reached its side were cut short there, also where the page was wider (noticed by the user, 2026-12-29). In the game a plant's canvas now has 40 more on each side (`ROOM` in `scripts/engine-plugin.ts`, `reach()` in `engine/pictures.ts`). About one plant in three met a side: it is the same plant, but its branches grow on. All others are as they were, and so are all plants of the slow test. Where a picture is as narrow as a case (rows, phones), a wide plant ends at the edge of the picture.

# Components
| Name | What it is | Drawn in Figma |
|---|---|---|
| Icon | An icon in the colour of the text, three sizes | yes; since 2026-12-29 also the cross that closes things, the flower and the skull |
| Button | Solid with its shadow, outline (2 px, like all lines around buttons), or text; normal, medium (on a computer) or large | yes; the disabled look is suggested |
| SquareButton | An icon in a square, with a number if needed | yes; no shadow, as it is only an icon (user). `plain`: without its outline, for the cross that closes the guide (user). `solid`: filled, for the guide on a low screen (user). `chosen`: filled with a light outline, for the active zoom level (user) |
| Rings | A plant's life, a ring for each day | the list yes; at one of its days suggested |
| Shadow | The dashed shadow, only used inside buttons | yes |
| Tag | Filled: a measured number. Outlined: a property in words | yes |
| ProgressBar | Thick for done, thin for left | yes |
| Slider | A setting to drag | yes |
| SettingTile | A setting at a glance | yes |
| SectionLabel | The heading of a part of a list, from side to side. It stays below the top bar until the next one pushes it away. Black only for "Growing now" | changed by the user after the drawing |
| Tabs | A few parts of one page, one of them open and filled | no, **suggested** |
| SearchField | A search in the top bar | yes; 16 px text instead of 12, or iPhones zoom in |
| Fold | A bar that opens a panel | yes |
| TopBar, BottomBar | The bars of every page on a phone. A 2 px line stands above the bottom one, which merges with a dark page (user, 2026-12-29) | yes; the mark for news is suggested |
| DesktopBar | The one bar of a computer | yes |
| Grid, PlantCell | Plants side by side | yes; the dark edge around the letters is suggested, for light roots, and the sprout on plants you have grown |
| PlantRow | A plant in a list | yes |
| PlantPicture | A real plant, drawn at exactly the size it gets | |
| PlanetPicture, StarPicture | A living planet or star: turning, with moving clouds and flames. Appears dot by dot once it is drawn | yes, as still pictures |
| Tray | Comes up from the bottom over the page, for a choice or details. Closes with the cross, a tap outside or Escape (`design/modal.ts`, for every page that lies over everything). With `side` it is a sidebar on a computer | the sidebars yes, the rest suggested |
| Screen | Covers everything, bars too, for a moment that wants all the attention | no, suggested |
| Proposal | A name to vote for, with its share of the votes | no, suggested |
| WordList | Words to choose one from | no, suggested |
| Pencil | Beside a plant's name: it can still be voted on | no, suggested |
| Fact | A line with a name and its value | no, suggested |
| Message | A short note that goes away by itself | no, suggested |
| TextField | A line to type in, see "Signing in" | no, suggested |
| Switch | Something to turn on or off | no, suggested |

# The laboratory
In `game/src/app/laboratory/`. Its parts are only used there, so they are not in the gallery.

| Part | What it does |
|---|---|
| Laboratory | Places the three cases and lets you swipe between them |
| Case | One case: the glass with its two corner labels, and under it the name and settings or a button |
| Glass | Sky, soil and the living plant; brushing it, looking closer |
| Soil | Bare soil, and soil beside the plant |
| CaseLabel, CaseSettings | Name and planet; what is known about the planet opens in it; the five settings, one of them open |
| CaseMenu | The menu of a growing plant, over its whole case |
| SmallCase | The small picture of a case at the top |

**Fitting the screen.** On a low screen (360 × 640) the small cases move into the top bar and the guide's button becomes a black square, as large as the ones beside it; the small cases stay in the middle of the screen (user). Their outlines are 2 px, solid for the one in front and dashed for the others (user). On a computer all three cases stand side by side, see "On a computer".

**The corners of the glass** (user, 2026-12-29). The day stands at the top right, black on warm grey, so it can be read in any light, with a black outline (user, 2027-01-02). "Fully grown" or "Dead" stands at the top left, warm grey on black, with a flower or a skull before it (icons from Figma, node 438:2). The 2 px outlines of both lie on the one of the case, so the words have as much black on all sides (user). The small case of such a plant at the top of a phone is all black, with only that icon in the middle (user). Both are attached to the outline, without space between (user).

**The planet's facts** can be hidden, because they are mostly needed at the start (user, 2026-12-29). How was suggested, then changed by the user: pressing the planet's name, with an arrow beside it, opens all of them (temperature, star, distance, labels) below it. In a case it no longer leads to the catalogue (user). It is 14, smaller than the plant's name with 16 (**suggested**). The name moves up over the soil, while the case and its settings keep their size and place. They are open from the moment a seed lies in a case until the plant's first day is over, then closed. Once the player has opened or closed them, they stay like that for this plant (`showsFacts` in `game/game.svelte.ts`).

**The menu of a growing plant** (three dots) opens inside its case and lies over everything in it, the settings too (user, 2026-12-29). It looks like the other trays: it comes up from the bottom edge of the case, and the rest of the case gets covered with dots. It has three buttons (user, 2026-12-29): "View in your diary", "View in the catalogue" and "Discard this plant", which asks once more. As long as nobody has discovered the plant, the catalogue's button is grey, and pressing it says "This plant isn't discovered yet". Its cross, a press beside it or Escape closes it.

**The climate on the glass** (`game/src/engine/climate.ts`), brought over from the first prototype on 2026-12-29 after the user missed it. It shows what is set, at once, never what the plant wants. In the middle of a setting nothing shows.

| Setting | Low | High |
|---|---|---|
| Temperature (−20° to 40° since 2026-12-30, user) | Below 11°: frost grows in from the edges, also over the soil. It keeps growing down to −20° (user, 2026-12-30) | Above 29°: the plant shimmers, thin streaks rise behind it (the streaks are new and **suggested**: without a plant, heat couldn't be seen) |
| Humidity | Below 40%: dust hangs in the air | Above 60%: drops on the glass, now and then one runs down |
| Light | The sky gets darker | White spreads from the top left |
| Water | Dry soil is pale | Wet soil is dark and glistens |
| Soil | Nothing shows which soil it is. Never designed | |

- Looking closer enlarges all of it, drawn again with finer dots. When it freezes, the drops go.
- Its colours (`--frost`, `--drop`, `--dust`) also differ from the sky in brightness, not only in hue. Before a dark sky, dust is darker and the streaks are light.
- Only the case in front moves. In a mild climate nothing runs. With less motion wanted, everything is there but stands still.

**What moves.** Drawn in Figma: nothing yet, so all of this is **suggested**.

| Moment | Motion |
|---|---|
| Changing case | The cases glide; while swiping they follow the finger. Swiping works everywhere, also on the plant (user) |
| Opening a setting | Its slider takes the place of the five settings |
| Changing the light | The sky changes with the slider, dot by dot |
| Changing the water | The soil darkens or gets paler with the slider |
| Planting | The seed falls from the button into the soil, the button dissolves |
| Completing, clearing, removing | The plant dissolves and leaves bare soil |
| Looking closer | Glides to twice, then four times the size around the finger |
| Opening the planet's facts | The name slides up in 0.28 s and uncovers them, they stay still (`unfold`) |
| Trays | Come up from the bottom, the page behind gets covered with dots |

# The system
In `game/src/app/system/`.

| Part | What it does |
|---|---|
| System | The star, its planets and the way between them; decides which of the scenes below is shown |
| plan.ts | Where everything stands, for any size of screen |
| PlanetSummary | What is discovered, the numbers and the labels; small on the map, large up close |
| PlanetPanel | Below a planet up close: the summary and the two ways to get a seed |
| Welcome | The facts about a new star, before its system is seen |
| Journey | The hour between two stars, with the two short moments around it |
| flight.ts | A star coming closer or going away: drawn in several sizes that dissolve into each other, so none is ever a small picture made large |
| space.ts | The stars the ship flies through, also as lines during the jump |
| Countdown | The time until departure or arrival |

**Scenes.** Map, planet up close, travelling, welcome. Drawn in Figma: the map and the planet up close. The rest is **suggested**, in the same look, and behaves as in the wireframe.

**Planets and stars.** They come from the generator in `prototype/planet-style`: a planet's look follows its climate and labels, a star's colour its kind. Star 3 is the star from the drawing. Which look belongs to which planet is **suggested**.

**Buttons say why.** If there is no seed to get, the button says so instead: all discovered, three seeds in hand, or none left to take. The one for known plants says "None discovered yet" (user, 2027-01-01; the words are **suggested**).

**Difficulty** is five small squares, as many filled as the level, in a row of its own before the labels (user, 2027-01-01).

**Back to all planets:** the button, or a tap on the star (user, 2027-01-01). On a computer each planet's facts have their own button, which moves along with them.

**Made in advance** (user). The star and its planets are drawn in the background soon after the game opens, for exactly the size they will have, and the finer pictures of planets up close once the map is there (`prepare` in `engine/heavens.ts`). The next star is prepared during the journey.

**Fitting the screen.** On a low screen all moves closer together. Between one planet with its facts and the next there are always at least 24 px; if they don't fit, the planets can be scrolled and pass behind the star. Two planets stand closer together, around the middle (user, 2026-12-30). On a phone planets never touch: they get up to 15 % smaller, and if that isn't enough the page scrolls (user, 2027-01-01). On a computer a planet up close is up to 30 % larger than before, where the window is high enough (user, 2027-01-01). From 720 px on, the planets stand side by side with their facts below (**suggested**).

| Moment | Motion (all **suggested**) |
|---|---|
| Always | Planets turn and stars glow, slowly, about 14 pictures per second. The dashed orbits turn slowly too (user), the outer ones slower (**suggested**) |
| Tapping a planet | It grows and comes to the middle, the star moves up, the others go to the edges |
| Next planet | Planets and their facts follow the finger, then glide. A mouse wheel or trackpad goes on by one planet at a time (user) |
| Getting a seed | It flies from the planet into the seed button. Whoever came from an empty case then returns there, with the seed ready |
| Departure, if somebody watches | The star shrinks into the distance (2.6 s), each size dissolving into the next (user) |
| Travelling | The ship flies through an endless field of stars that come towards it and pass by (user). The next star is at the top, the words in the middle, the old star at the bottom (user). The old one gets smaller and the new one larger during the whole hour |
| Arrival, if somebody watches | The ship gets faster, the new star comes to the middle and the stars stretch into lines from there (user). Then it rises to its place, without darkness or shaking |
| Entering the system | The star moves up, the planets appear dot by dot |

With less motion, planets and stars stand still and the two short moments are left out.

# The catalogue
In `game/src/app/catalogue/`. What everybody knows about a plant comes from `game/src/game/catalogue.svelte.ts`.

| Part | What it does |
|---|---|
| Catalogue | The list: all plants of a star in a grid, or one planet's plants in rows |
| PlanetChoice | The planets side by side, in the bar that opens |
| PlanetColumn | On a computer: the star and its planets, in the column at the left |
| StarChoice | The star's name in a row of its own, with its icon at the left, at the normal size (user; on a phone the planet has the same), which opens the StarList. On a phone below the top bar (user, 2027-01-01), on a computer at the top of the column |
| StarList | Choosing a star: the current one and all that were left |
| Finder | On a phone: the plants found while something is typed |
| PlantPage | One species: the best plant anybody has grown, who discovered it, everybody's plants of it, its seed |
| HomeOf (in `app/`) | A plant's star › planet below its name, each with its icon and leading to its own page in the catalogue. The arrow says that the planet belongs to the star; it is quiet and never underlined, because it is no button. The same in the garden and the diary (user, 2026-12-30) |
| LivePlant (in `app/`) | A finished plant, large and alive. The diary uses it too, at any moment of its life. On a plant's page in both it can be looked at from closer |

**Searching** goes through the discovered plants of all stars, by the start of any word in a name, or by code, such as "1-B-2". On a phone the field is always in the top bar (user, 2027-01-01), on a computer at the bottom of the column, like the diary's (user, 2026-12-29). What is found shows its star › planet, as links (user, 2027-01-01). A plant opened from what was found leads back to it.

**Whose plant is seen large** stands in the bottom right corner of its picture: "Grown by …" (user, 2026-12-29). A tap on one of the small pictures shows that plant large instead; its name then stands on black, the others on warm grey, all with a 2 px outline around the whole card (user). Whoever opens the page again sees the best one first (user). The player's own plants work the same way, and "you" in the corner leads to the plant's page in the diary (**suggested**; before, the small picture led there). The credit goes while the plant is looked at from closer.

**The best plant** has a small icon, a framed picture, beside its grower's name: in the corner of the large picture and among everybody's plants, so it is quick to find (user, 2027-01-01; `wall_art` in Figma, `best` in the code).

**On a phone** the large picture leaves room for the start of everybody's plants below it, so it is clear that the page goes on (user, 2027-01-01).

**Drawn in Figma:** the grid, the planet choice and the rows. **Suggested**, with the wireframe's behaviour: the choice of a star, the end of the list with the codes still missing, and a plant's own page.

**From the bar every page opens as if for the first time** (user), so nobody has to remember where they were: the laboratory at the first case, the system with all planets, the catalogue with all plants of the current star, the diary at the top of its list, the garden at its newest plant. Links between pages still open what they name, and a new seed still leads back to the case it is for. A second tap on its icon leads from a plant to the list, then to the top.

**Getting a seed** of a known plant works as on the system page. The button is missing where there are no seeds any more.

**Fitting the screen.** On a wide page as many columns as fit; a plant's page has its picture at the left and the words at the right. For a computer see "On a computer". On a low screen the plant gets smaller, so its name stays in view.

| Moment | Motion (all **suggested**) |
|---|---|
| Opening a plant | Its picture grows out of the list to its large place, and back into the list afterwards. Meanwhile the page and the list dissolve into each other |
| Its page | After a moment the plant is alive: a finger moving sideways or a tap passes through it |
| Another planet or star | The new list appears dot by dot |
| Another player's plant | The one before goes dot by dot while it comes; on a phone the page glides up to it |
| Getting a seed | It flies from the plant into the seed button |

# The diary
In `game/src/app/diary/`. Which plants there are, and their tries, comes from `game/src/game/diary.svelte.ts`.

| Part | What it does |
|---|---|
| Diary | The list: plants in their cases first, then star by star. A plant with several tries unfolds them. The search finds the start of any word in a name, or a star |
| DiaryPage | One plant: swiping sideways brings its other tries |
| Tries | Which try is open, at the top right of the picture. On a phone small squares; on a wide page one with its number for each try, to press, and an arrow at both ends |
| TryPage | One try: the plant, the line to move through its life, its rings, the settings of the day |
| DaySettings | The settings of one day. One that was changed opens and lists when |
| Rings (in `components/`) | One ring for each day, thicker the better it went. Drawn as in the wireframe, uneven like a tree |

**Drawn in Figma:** the list, closed and with tries. Changed by the user since: the labels go from side to side, only "Growing now" is black, and they stay below the top bar. **Suggested**, with the wireframe's behaviour: a plant's page, the wide layout, all motion.

**While a plant is in its case nothing tells how it is doing:** its rings are all alike, and there is no letter, also when it is fully grown or dead. That comes when it leaves the case.

**Its page** always leads back to the list, with the last try in view. Starting a search closes it too. All tries show the same day, so they can be compared. They go from the first at the left to the newest at the right, like their numbers; the list has the newest first (user, 2027-01-02). The small squares at the top right show how many there are. Next to the name stands which one it is, "#2", as large as the name, on a light ground (user, 2026-12-29); the list calls it the same, there light on black (user, 2027-01-02); a plant with one try has no number. On a wide page the button moves along with its try when swiping (user).

**Days on which a setting was changed** have a small square on the line (user, 2027-01-02).

**On a computer, a plant that shows its tries** leaves the ones beside it as high as they were, each with its own line below; under them is only free space (user, 2027-01-02).

**Ways in:** the bar, "View in your diary" behind the three dots in the laboratory, and "Grown by you" on a species' page in the catalogue. **Ways out:** the names of the star and the planet, and "Open in the catalogue".

**A new game starts with invented plants in the diary** (`game/src/game/example.ts`), only for the prototype.

| Moment | Motion (all **suggested**) |
|---|---|
| Opening a plant | Its picture grows out of the list, and back into the try that was looked at last |
| Unfolding tries | They appear dot by dot |
| Playing its life | About one second for each day |
| Another try | Follows the finger and glides on, as the cases do |

# Completing a plant and naming it
In `game/src/app/finish/`. The rules of names and votes are in `game/src/game/names.svelte.ts`. Nothing of it is drawn: all looks and motion are **suggested**, except what is marked as the user's; the behaviour is the wireframe's.

**The order** (user, 2027-01-01): discovery, name, life, garden. The plant therefore grows twice, the second time with its rings; kept for now (user). Before, the life and the choice of the garden came first, so the player chose before knowing that it was a discovery.

| Part | What it does |
|---|---|
| Discovery | For a plant nobody knew. It grows from its seed in about four seconds and fills the screen; a tap skips that. Once it is grown, "New Discovery!" comes up above it in one line, its letters floating gently one after the other (still with less motion), confetti flies from both sides, and "Continue" appears (all user, 2027-01-01) |
| Confetti | Once, from both sides: black squares of different sizes and dither. Light as paper: the air stops them soon, and as soon as they sink they vanish dot by dot; all are gone after about two seconds (user). None with less motion |
| Finish | Holds all of it together. The plant's life plays, its rings are drawn day by day, then its letter appears. A tap skips to the end. Then: garden, or only the diary. The same page as in the diary (`TryPage`). A plant that is no discovery starts here |
| Naming | The proposals, a tap votes, another tap changes the vote. The last row opens two lists of words to propose another name; without any proposal they are open at once. Left out when the name is final already (user, 2026-12-29) Whoever proposes the first name goes straight on: there is nothing to vote on yet, and the pencil leads back (user, 2027-01-01) |
| NamingScreen | The same, opened by the pencil |

**The day and the line to move through the life** are there from the start and can be used at once (user). A tap anywhere else skips to the end.

**While the life plays, the page fills the whole height** (user's choice). When the buttons come up, they push everything up, and the plant shrinks to the room that is left. If a screen is too low for all of it, the sky is cut off, never the rings. On a wide page the buttons come below the words and nothing moves.

**The plant leaves its case at the moment "Complete" is pressed**, so it is safe in the diary whatever happens afterwards. If it goes into the garden, the garden opens at its place afterwards; whoever leaves before choosing finds it there too.

**A pencil** stands beside each name the player can still vote on: in the diary, on a plant's page there, in the catalogue and on a species' page. It goes away when the name is final.

**While somebody votes, the rows stay where they are.** Only the numbers change; the order is made anew at the next visit. A used name says which plant has it, at the right above the lists, so nothing moves while somebody chooses. The title stands 8 px above the lower edge of its black part (user).

| Moment | Motion |
|---|---|
| Complete | The page appears dot by dot over the laboratory: the discovery, or for other plants the seed in the soil (user: nothing more than that). Then the plant lives its life, about a second for each day |
| The end, or a tap | The letter appears dot by dot inside the rings, and the two buttons slide in from the bottom edge, pushing the page up at the same pace (`rise` and `push` in `design/motion.ts`). Until then nothing shows that they will come (user) |
| A discovery | The plant grows. Then the words appear dot by dot (0.9 s) while they move up 24 px (`lift` in `design/motion.ts`), the button does the same faster |
| From the discovery to its name | The plant glides to its smaller place, the rest appears dot by dot |
| Less motion wanted | The end is there at once |

# The garden
In `game/src/app/garden/`. Which plants stand in it comes from `game/src/game/garden.svelte.ts`. Not drawn; the behaviour is the one agreed for the wireframe (`docs/user_flow.md`), the look was approved on 2027-01-01.

| Part | What it does |
|---|---|
| Garden | One long path with all completed plants in the order in which they were placed, whatever star they come from: the oldest at the left, the newest at the right end, where it opens (user, 2026-12-30). No letters, no rings |
| plan.ts | Where each plant and piece of soil is |
| Soil | One piece of soil under up to 40 plants. The next piece goes on without a step |
| Finder | Behind "Search the garden" at the top: the stars, each opens and shows its plants from the garden, or plants by name or star while something is typed. The first tap already opens the keyboard (user, 2026-12-30) |

**The plants stand still, the player walks** (user). Only the plant in the middle can be touched, and its name stands above, with its star and its planet under it, each with its icon and leading to its own page in the catalogue (user, 2026-12-30). Nothing marks where a plant comes from on the path (user, 2026-12-30; before, a dashed line stood between stars).

**Several plants at once** (user, 2027-01-01): they are about four fifths as large as the page allows, so the neighbours are seen too. Half and two thirds were too small (user). They stand a little closer together than they used to. Looking closer still shows a plant twice as large as the page allows, so it enlarges two and a half times (`CLOSER` in plan.ts).

**The chosen plant always stands in the middle,** on a computer too, although half the page is then empty beside the newest one. A path that ended there, with plants chosen beside the middle, was tried and didn't work (user, 2027-01-01).

**The name is a title in the sky** (user, 2027-01-01): large and black, aligned to the left, with star, planet and code below it and the three dots at the right edge. On a phone this goes from edge to edge, on a wider screen it is a column in the middle, as wide as a tray, right above the plant (user). A narrower one broke long names into two lines. No black block under the plants: the ground goes down to the edge of the page. This fills the empty sky and makes the garden look unlike the other pages with plants. Plants stand in front of the words, as on the title screen (user), so the path passes taps on to the buttons behind it. The words go while looking closer.

**The three dots** open the same menu as in the laboratory (`app/PlantMenu.svelte`), with the diary and the catalogue (user, 2027-01-01; before, a large button led to the catalogue). Here it hangs from the top, where the dots are.

**An empty garden** says so in the middle of its sky, with a button to the cases (user, 2027-01-01; the words are suggested).

**With a finger,** a swipe always walks, and holding the plant touches it (see Motion). **With a mouse,** passing over the plant brushes it, dragging or the wheel walks. The arrow keys walk too. Tapping another plant walks there.

**Looking closer** works as everywhere else (see Motion), and Escape leads back too. The plants around dissolve, so only the one in the middle is left with its soil, and come back on the way out (user, 2026-12-29): with neighbours in view, it seemed as if one could drag on to them. The view moves as far as the plant's own branches can reach. Meanwhile nobody walks.

**What stands in it is chosen once,** when a plant is completed: "Add to the garden" or "Only keep it in the diary". After that there is no button to take it out or put it in (user, 2026-12-29).

**Kept light:** the plants are pictures, only those nearby are loaded, and only the one in the middle comes alive. Pictures nobody waits for any more are left out, so walking far doesn't have to wait for everything on the way (`engine/pictures.ts`).

| Moment | Motion |
|---|---|
| Walking | The browser's own scrolling, which stops at a plant |
| Choosing a plant | The path moves there |
| Mouse over the words, only on a computer | The other plants thin out to 5 of 16 dots, and come back when it leaves (user, 2027-01-01; `thin` in motion.ts) |
| Looking closer | Glides closer around the finger, while the neighbours dissolve |
| After completing a plant | The garden is already behind the screen when that dissolves, with the plant in the middle |

# Signing in
In `game/src/app/account/`. Who is playing is kept in `game/src/game/account.svelte.ts`. Not drawn; look and texts are **suggested**, that it comes first and that visitors get the catalogue is the user's.

**Only pretended so far** (2026-12-29): no email is sent, "Open the link" stands in for the link in the email, and the address stays in the browser. The page says so. There is one game per browser, whichever address is used. A server later takes the place of `sendLink`, `openLink` and `isTaken`.

| Step | What it does |
|---|---|
| Title screen | Two buttons: into the garden, or looking around without an account. Whoever comes from the catalogue to sign in skips it |
| Sign in | An email address, no password |
| The link is sent | Where it was sent, in one line if it fits, without a heading (user, 2027-01-01). Another address, or send it again |
| Choose a username | Only the first time. 3 to 14 letters a to z, numbers, dots, underscores; not one that is taken. A word filter comes with the server |

**A visitor has only the catalogue:** no bar with places, no seeds, no pencil; one button at the bottom leads to signing in. Whoever signs in from a plant's page is still there afterwards. A visitor never reads "You".

**It is also the title screen** (user, 2026-12-29, 2027-01-01): the game's name is huge, in two lines at the left: from edge to edge on a phone, over the left half of a computer. It stands behind one plant, which covers a part of it.

**What the game is about** in one line: "a shared botanical journey", without a capital (user, 2027-01-01), in the light weight, as wide as the name on a computer and as the buttons on a phone (user, 2027-01-01). Its size follows from how many letters it has (`--text-line`), so another text fits too. On a computer it stands right under the name, without stars over it, because they look like dots and commas between small letters. On a phone it stands over the two buttons in the black, 36 px above them (user, 2027-01-01), because the plant would cover it under the name; it goes when the form opens. Approved by the user on 2027-01-01.

**The plant** (`titlePlant.ts`) is another one each time the page is opened, never the same twice in a row, out of a fixed selection of 23 in `titlePlants.json` (user, 2027-01-02; it used to search through everything discovered, which took long and found few). They were chosen by eye: high, with leaves, mostly in flower, never with fruit, and light enough that the name stays readable. Plants that glow (their light would be cut off), have hundreds of stems or take long to prepare are left out. Each is kept with everything it is made from, so it is the same in every game; a change to the generator can still change it, and then its `size` and `soil` have to be measured again. **The ground is there at once**, because its surface is kept with each plant, and **the finished plant appears on it dot by dot** in 0.9 seconds as soon as it is ready (user, 2027-01-02). Letting it grow on the page was tried the same day and taken out: too much work, above all for a phone. It answers the mouse and a finger **at once**, without holding first (`handy` in `LivePlant`), and only the patches where its stems moved are drawn again (`quick` in the engine). Dots twice as large for big plants were tried and looked too pixelated (user, 2027-01-01).

**The page is warm grey with black text** (user, 2027-01-01; black was tried). **Behind everything a starry sky** (`NightSky`): black dots of four sizes, never lines, which turn warm grey where they pass over the black name (user, 2027-01-01), turning slowly around the bottom centre of the page, under the ground. Still for less motion. The ground runs across the whole page and is all black, without grey (`black` in `LivePlant`), only here; the roots stay visible. A ground in front of the roots was tried and rejected (user, 2027-01-01).

**On a computer** the words stand right under the name and are as wide as it, and from 1200 px on a form's button stands beside its field instead of under it (a form of at most 480 px was tried and rejected); with the form open the two together are in the middle between the top of the page and the ground. The name never moves: with only the two buttons it already stands there, and they are in the middle of the room that the open form takes (user, 2027-01-01). Name and words always take the left half of the page, the plant stays in the right half (user, 2027-01-01; a name across the whole page, in one line or two, was tried and rejected). On a low page the ground begins lower, and on a very low one everything is made higher and scrolls. **On a phone and an upright tablet** the plant is in the middle, before the name, and the words stand under the ground, where the soil turns black dot by dot: where the words begin, or earlier, where the soil of a small plant ends. The two buttons stand in the middle of the black, however high that is, with at least 48 px above them; the note of the test version is at the very bottom and doesn't count (user, 2027-01-01). The form is higher and has less room around it, or it would hide the plant. When the keyboard of a phone makes the page lower, everything stays as it is and the page scrolls. Approved by the user on 2027-01-01.

**TextField** (in `components/`): label, line, hint. What is wrong takes the place of the hint, with a mark in front and a thicker line, never only a colour.

| Moment | Motion |
|---|---|
| Next step | The words appear dot by dot, the plant stays |
| Signed in | The page dissolves into the game (0.9 s) |
| Signed out | The title screen appears dot by dot over the page |

**The player's menu** (`PlayerTray`) opens with the player button: username, email, the one reminder (off by default), privacy, deleting the account, signing out. Contents agreed, look and texts **suggested**. Its three parts are equally high, so nothing jumps. Deleting asks once more, with keeping the account as the main button; a new game then begins. The reminder is only remembered so far, no email is sent. "For testing" opens the buttons for testing and goes away with the test version.

**Open, for the server:** what happens to the discoveries, names and catalogue plants of somebody who deletes their account; whether a username can be changed.

# The care guide
In `game/src/app/guide/`, opened by the button in the laboratory. What it says comes from `game/src/game/guide.ts`. Not drawn; the behaviour is the one agreed for the wireframe (`docs/user_flow.md`), the look is **suggested**.

| Part | What it does |
|---|---|
| Guide | "What's wrong with my plant?" (user), at the left, one size smaller on very narrow screens. Five parts as tabs, up to nine pictures each. On a wide page all nine fit; on a phone more than six scroll, and a piece of the next row shows that there is more. Swiping or the arrow keys bring the next part. Always opens on the leaves |
| SignPage | A healthy plant beside the same plant with the sign, and everything it could be. It never says which one is right |
| SignPicture | One picture. Drawn ahead in the background: all pictures of the wall while the player is in the laboratory (`GuideAhead`), those of a sign's page while its part is open |

- **It covers everything,** the bottom bar too, and never shows the player's own plant. The cross leads back to the same case; Escape goes back one step.
- **Real plants, not drawings.** The painter grows a plant, gives it one sign and looks at it from close by (`game/src/engine/guide.ts`). Three plants stand for all others, taken from the slow test's guide.
- **The healthy one is the same plant at the same place,** so only the sign differs.
- **The causes of a sign come from the engine** (`Signs.causes`), so the guide can't disagree with the game. Only the causes of growth marks and of a dying plant are written by hand, as in the slow test.
- **Name of the sign: light on black,** healthy: dark on grey. So the two differ without colour.
- The pictures never scroll. The list of causes does, only on very low screens.
- On a wide page three pictures stand beside each other instead of two.

# When a new screen comes
1. Look which components it already has. Build only what is missing, with its states in the gallery.
2. If a size or colour in the drawing has no name yet, say so to the user before adding one.
3. Think about its motion at the same time: what appears, what moves, what reacts to the finger.
4. Look at it at 360 × 640, 390 × 844, and on a computer at 1440 × 900 and 1366 × 650.
5. Run the three checks in `game/README.md`, and update the table above.
