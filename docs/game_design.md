The design of Cosmic Garden as a whole: what we decided, why, and what is still open. Started 2026-12-23. How the prototype works in detail is in [[game_experience]], how plants are made in [[plant_generation]]. What to settle before the complete prototype is in [[before_the_prototype]].

How sure each point is:
- **Decided:** the user's own decision, or a suggestion they agreed to.
- **Suggested:** proposed in the discussion, not confirmed. Don't build on it without asking.
- **Open:** a question without an answer yet.

Solar systems, seeds, the catalogue and naming are built in the real front end (`game/`, 2026-12-28 and 29), with simulated players. The variety of stars and planets is still a placeholder there. What to do next: [[before_the_prototype]], "What is open now".

> **VERY IMPORTANT, before release** (user, 2026-12-30): find a way to keep old plants as they are when the generator or the numbers change. Every discovered plant can be grown for good, so it must stay the same plant for good. Possible solutions: [Versions of the generator](#versions-of-the-generator).

# Pillars
**Decided** 2026-12-24, from what the user felt while playing the prototype. New ideas are judged by these. They can still change: the slow test is running, and nothing with other players has been tried.

**Core: you care how your plant is doing, and you can do something about it.** When other goals disagree with this one, it wins.

| Pillar | What it rules out |
|---|---|
| **1. The plant answers, not the game.** You look, try something, wait, and read it from the plant | Health bars, "correct!" messages, changes only a calendar tells you about |
| **2. Unsure while it grows, clear at the end** | Showing the right settings; a plant that ends without any sense of how it went |
| **3. In the case it needs you now and then, but it's never a duty.** In the garden it needs nothing | Plants that need nothing once solved; daily chores, streaks, guilt for missing a day |
| **4. A beautiful plant that you grew is the reward** | Money, points, prizes, growing a plant only to fill a list |
| **5. Every plant comes from a real place.** Its looks and its needs make sense there | Rules that exist only for the puzzle; plants from nowhere; a planet that is just a name and a colour |

**Where they come from** (the user, about the prototype)
- Without knobs it would be like watching a video of a plant growing. A sick plant made them sad, and they wanted it to feel better.
- They looked up the signs, followed a hunch, waited, tried another knob, and the plant recovered. They never knew if everything was right, and kind of liked that.
- Once it was well, only watering was left. Some of the interest went, but they were satisfied: it was doing fine and pretty to look at.
- The letter at the end felt good, because it made clear how it went.
- Without a place, plants are just random, without a story. Solar systems give them context.

**What they mean for the ideas below**

| Idea | |
|---|---|
| Plants belong to a planet and a star | Supported (5): the part of solar systems the user cares about most. It also works without the next two |
| Systems that leave | Untested. The wanted fear of missing out could clash with "never a duty" (3) |
| Shared catalogue, playing with others | Untested, and the pillars say nothing about other players yet. Good for showing what people grew; a problem if filling it becomes the reason to grow (4) |
| Needs that change with the seasons | Supported (3, 5), if the change shows on the plant first and not only on a calendar (1) |
| Letters from S to D | The clear ending has to stay (2). Whether letters are the best way is open |

# What the game is
**Decided**
- **A slow conversation with a plant.** The player looks in about once a day, sees what changed, adjusts something, and leaves.
- Keeping a plant alive is easy. Bringing it to its full potential is the puzzle.
- **No trading, no money, no currency.**
- The game never tells what a plant wanted, not even afterwards. Trying again should stay interesting.
- No written descriptions in the game: numbers, icons and short labels. All wording in the prototype is a placeholder.
- **For phone and computer, designed for the phone first** (user, 2026-12-26). Brushing and zooming need a way that works with a finger.
- **A new player gets no special start** (user, 2026-12-26): the first seed grows at the normal pace like any other.

## The loop
A recap from 2026-12-24. The user corrected the parts they disagreed with; those corrections are in the sections below.
1. A solar system is here for a while, with a few planets. Then it leaves and another one comes.
2. The player looks at its planets: labels, numbers, how much is discovered, the plants found so far. They wonder what lives there.
3. They take a seed: of an undiscovered plant, or of a known one from the catalogue.
4. They plant a seed in a case and set the knobs from what they know about the planet. That is a first guess, not the answer.
5. They visit about once a day, see what changed, maybe turn a knob, and leave. Later stages of growth can change what the plant needs.
6. The plant is fully grown. A letter tells how it went, never what it wanted. Whoever discovered it votes on its name.
7. It moves to the garden for good and needs nothing any more, or stays only in the diary if the player prefers that.
8. Again: the same plant, another one, or another planet.

**The pace, decided** (user, 2026-12-26): it depends on the type of plant, but the types aren't far apart. The fastest take 3 to 4 real days, the slowest 6 to 7.

**From the slow test:** on day 1 of the slow test the user was curious about the plants while away, but growing felt like it took forever. The test runs until about 2026-12-31; its speed stays as it is until then. After the first days (user, 2026-12-26): promising, the intended feelings are there, the pace is good and could be "just a tiny bit" faster.

# Why players come back
**Decided**
- **Discovering is the pull of the week:** finding new plants and adding to a shared effort.
- **Collecting is what lasts:** the plants a player grew stay in their personal garden. Picking a plant from a catalogue is a weaker pull alone, and gets stronger because you keep it.
- **What can be missed is the discovery, not the plant** (user, 2026-12-30). While a system is here, its unknown plants can be discovered; once discovered, a plant can be grown by everyone, for good. Before: "Some fear of missing out is wanted. If everyone could grow plants of past systems at any time, the rotation would lose its appeal."
- **Reminders** (user, 2026-12-26): one message when a new solar system arrives, off by default. Nothing about finished plants, thirst or missed days.

**Suggested**
- Keep that pressure on the system leaving, never on a single day: no daily streaks, no daily rewards, no countdowns.

# Solar systems
**Decided**
- One solar system is active at a time, with several planets. It stays **two weeks** (user, 2026-12-26), then it leaves and another one comes. That is time for about two rounds of the slowest plants or four of the fastest.
- **Between two systems, all players travel for one hour** aboard the same spaceship (user, 2026-12-27). No new seeds during that time; everything else goes on. It also moves the hour of the departure by one each time. Screens in [[user_flow]].
- **Every discovered plant can be grown for good** (user, 2026-12-30): its seeds can be taken from the catalogue also after its system has left, by everyone. This replaces "When it leaves, its seeds are gone, for everyone" (user, 2026-12-26).
- **Leaving means only: no more unknown seeds.** What nobody has discovered by then can only still be found from seeds in hand or in a case. The catalogue stays open. An undiscovered seed that finishes later, even after the system has changed, is still added to its place and counts as a discovery.
- Somebody who joins shortly before the end gets no special treatment (user, 2026-12-26).
- Each system has a shared catalogue of its plants, which players fill together.
- Each system needs its own character. Without it there is no reason to care about this one: the plants are random and give nothing, so only filling the catalogue would be left.

**Suggested**
- A system has three planets. The number may vary, from two to four; the user keeps this open (2026-12-27).
- What each level decides:

| Level | Decides |
|---|---|
| Solar system | The family look: colours, one signature trait. One or two rare traits exist only there |
| Planet | Climate, difficulty, which growth types are common |
| Plant | Everything else |


# Choosing a planet
**Decided**
- The player chooses the planet freely.
- To choose, they see the average difficulty of its plants, and how much of the planet is discovered, as numbers with a bar, "6 of 20" (user, 2026-12-27; before that probably a percentage).
- **Difficulty is how picky a planet's plants are** (user, 2026-12-30): how exactly the care has to be right. See "Difficulty" below.

**Suggested**
- Hard planets should fill up more slowly, so towards the end they are where something new can still be found.

## Difficulty
**Decided** (user, 2026-12-30): difficulty, 1 to 5, means how picky the planet's plants are. The rule below was built the same day at the user's wish, for all plants, also those of old stars. Its numbers await a verdict from playing. Before, the number changed nothing for the player's plants and wasn't shown.

**The rule** (`levelTolerance` in `prototype/shared/plant-gen.js`)
- The climate sets the level, with the formula that is there: the further from the middle, the harder. Levels 1 to 5 come up in 2, 27, 34, 25 and 12 % of planets.
- The level sets how many of the four sliders (temperature, light, humidity, water) a plant is picky or tough about; the rest are medium:

| Level | Picky | Tough |
|---|---|---|
| 1 | 0 | 3 |
| 2 | 0 | 2 |
| 3 | 1 | 1 |
| 4 | 2 | 0 |
| 5 | 3 | 0 |

- Up close, a planet shows it as "Difficulty 3 of 5". On the map it isn't shown.
- Simulated players' plants still die more often on harder planets, as before.
- All these numbers can be changed on the Numbers page of the dashboard since 2026-12-30.
- About 2 in 5 plants are one level easier or harder than their planet, so its number is an average.
- The habitat still decides which sliders, but no longer how many ("Tolerance" in [[plant_generation]]).
- Set from the planet's facts and never corrected, about 1 in 5 plants of level 5 slowly weaken, and none of level 1 (simulated).
- A narrow temperature range doesn't make a planet harder, as suggested before: it is a better hint.

**Open:** should every star have an easy planet (1 or 2) and a hard one (4 or 5)? With today's planets 45 % have both.

# Seeds
**Decided**
1. The player chooses a planet.
2. They take **one seed**: either of a plant already discovered, picked from the catalogue, or of a random undiscovered one.
3. A player holds at most three seeds, in any mix of known and unknown. Each is planted once.
4. A seed can be thrown away for another one. There is no daily allowance.
5. **A seed whose plant died is lost** (user, 2026-12-27): it can't be planted again. A known plant can be taken from the catalogue once more; an undiscovered one can't be asked for.
6. A seed shows when its plant has been discovered in the meantime, so the player knows before planting it.

**Single seeds instead of packets of three** (user, 2026-12-27), to be judged by how it feels. While testing, most plants reached full growth, so two seeds were left over each time and thrown away to get something new. The three were meant as three tries, from a time when plants died more easily.

## The four rules of a system
**Decided** (user, 2026-12-26), after a simulation. Two goals behind them, both from the user: a system must be completable while it is here "at all costs", and people who come late should still get to discover something.
1. **Every plant can be found from the first day,** about one plant per active player of the system before.
2. **An unknown seed is of the undiscovered plant of that planet that the fewest people have started.**
3. **When the system leaves, there are no more unknown seeds.** Discovered plants can still be taken (user, 2026-12-30). A plant discovered after the departure still counts, and can be taken from then on like any other.
4. **A name is final four days after its first proposal, always** (user, 2026-12-27; before: when the system leaves, but never earlier than four days after the discovery). While nobody has proposed one, voting stays open.

| Simulated | Plants | Complete in time | Last plant found (typical) |
|---|---|---|---|
| 10 players | 10 | 99 % | day 9 |
| 20 players | 20 | 97 % | day 9 |
| 50 players | 50 | 95 % | day 11 |
| 200 players | 200 | 93 % | day 13 |
| 1,000 players | 750 | 83 % | day 13 to 14 |

- This table was made with packets of three seeds. The simulated players are a guess: three cases, a visit a day, 70 % take unknown packets, 15 % of attempts fail. The planets were treated as one.
- With 1.5 plants per player, about half of the systems with 50 players are completed, and only 10 % with 200.
- The last days can't have unknown plants in a system that is completed in time: every plant takes at least three days.
- Most discoverers finish in time to vote (numbers under "Naming a plant"). The others are still credited.
- **Open:** hundreds of plants need more variety than the generator has, and are a lot to browse. A highest number is needed, or more planets. And the first system needs a guessed number of players.

**With single seeds, 2026-12-27** (`node prototype/wireframe/world-test.js`). The same made-up players as in the next table; in brackets the result with packets of three.

| Players | Plants | Every plant found in time | Discoverers per plant | Found by one person only |
|---|---|---|---|---|
| 5 | 4 (1 per player) | 99 % (75 %) | 2.5 (1.9) | 14 % (41 %) |
| 50 | 34 (0.7 per player) | 100 % of systems (91 %) | 4.6 (2.8) | 2 % (26 %) |
| 50 | 49 (1 per player) | 97 % (76 %) | 3.6 (2.3) | 9 % (40 %) |
| 1,000 | 500 (0.5 per player) | 100 % (92 %) | 6.6 (4.3) | 0 % (10 %) |
| 1,000 | 749 (the limit) | 100 % (83 %) | 5.0 (3.3) | 3 % (22 %) |

- **One plant per player now works,** so the suggestion of 0.7 and 0.5 below is no longer needed.
- The reason: the made-up players used to plant leftover seeds of plants that were already known. Now every empty case gets a new choice.
- Only about 4 % of players discover nothing at a star, before it was one in ten or more. On average a player finds three or four plants.
- The last plant is found around day 11 of 14 (50 players, 1 per player). Systems fill up sooner, so there is less left to discover in the last days.
- For 1,000 players only three worlds were tried.

**Measured before that, with packets of three, on 2026-12-27, with the made-up players of the wireframe** (`node prototype/wireframe/world-test.js`). They are less perfect than the first ones: they visit on about 4 of 5 days, choose between three planets, fail more often on hard planets, and 8 % are replaced at every star. Still a guess. One player of each world does nothing, because that place is yours.

| Players | Plants | Every plant found in time | Plants found in time | Discoverers per plant | Found by one person only |
|---|---|---|---|---|---|
| 5 | 4 | 75 % of systems | 92 % | 1.9 | 41 % |
| 50 | 34 (0.7 per player) | 91 % | nearly 100 % | 2.8 | 26 % |
| 50 | 49 (1 per player) | 76 % | 99 % | 2.3 | 40 % |
| 1,000 | 500 (0.5 per player) | 92 % | nearly 100 % | 4.3 | 10 % |
| 1,000 | 749 (the limit) | 83 % | nearly 100 % | 3.3 | 22 % |

The table is with automatic discoveries (see "Discovering a plant"). Before, when a plant only counted once its player came by, 60 % of systems with 50 players and 42 % of those with 1,000 were completed. For 1,000 players only two worlds with six stars each were tried, so those percentages are rough.

- **One plant per active player is too many to complete a system "at all costs".** Usually only a plant or two is missing. With visits every day it is 83 % instead of 76 % (50 players), so it isn't only a matter of diligence. Suggested then: 0.7 per player in small worlds, 0.5 in large ones. No longer needed with single seeds.
- **Votes are small.** A plant has 2 to 5 discoverers, however many players there are, because the plants grow in number with the players. In a world of 50, four in ten plants have a single discoverer, with nobody to vote with. Fewer plants per player help here too.
- **The words run out.** 73 x 69 words give 5,037 names. With 750 plants per star they are used up after six or seven stars, about three months. With 50 players they last for years.
- **Hiding what others see is hardly needed.** Half of all plants are grown by 5 people or fewer, even with 1,000 players. Only the most popular one reaches 170 or more.
- About one player in ten discovers nothing at a star; on average a player finds two or three plants.

Three cases for now (user, 2026-12-26); the user isn't sure about the number yet.

**Suggested**
- The last day of a system is a choice of which three unknown seeds to take along.

# Discovering a plant
**Decided**
- **A seed counts if it was planted while the plant was still undiscovered** and then grows to full. Everyone who managed that is credited, not only the first.
- Each seed counts for itself. One planted after the discovery doesn't count, even if it was taken before. Losing the race is fine.
- **A plant enters the catalogue by itself, the moment it is fully grown** (user, 2026-12-27), also while its player is away. Nobody loses a discovery because they slept or skipped a day, and systems are completed more often. The price: slightly more plants have a single discoverer, and others may see your plant in the catalogue before you do. Until a discoverer comes back it is called "Unnamed".

**Suggested**
- Any grade counts. A plant that died doesn't.

# The catalogue
**Decided**
- The picture of a plant comes from the player who has grown it best, with a credit of its own.
- Someone who grows it later, when it is already known, can take over the picture. It stays open for good (user, 2026-12-26). Since seeds of past systems can be taken, it never ends by itself any more.
- So there are two credits:

| Credit | Who | Can it change? |
|---|---|---|
| Discovered by | Everyone who planted it while undiscovered and grew it to full | No |
| Picture grown by | Whoever has grown it best so far | Yes, always |

- An entry can be opened to see everyone's versions, with the best one as the cover. They are siblings, not clones (user, 2026-12-24): one species, but every plant has its own shape, and care leaves its marks on top.
- It should not turn into a contest: no scores shown, no message to whoever loses the picture.
- With equal results the first one keeps it. The game compares the finer number behind the letter. Confirmed (user, 2026-12-26), knowing that 100 % isn't rare today: with roughly the right settings and daily watering, 20 of 50 simulated plants reached it, because everything inside the comfort zone counts as perfect.
- **What others see of a plant** (user, 2026-12-26): with few players, the discoverers, everyone's plants and how many people grew it. The more players there are, the more it is reduced to the discoverers. Never a result.
- **It is open from the start** (user, 2026-12-24): everyone can browse the plants and see how far each planet's discovery is. Browsing it is what the user misses most in the game right now.
- The surprise has to come from the planets instead: more than one way of living on each, and recipes that are not too strict. Seeing the known plants then doesn't tell what the next one is.
- Pictures are a hint at what a healthy plant looks like. That is fine. The knob settings are never shown.

## Naming a plant
**Decided** 2026-12-24. Only in the catalogue mock-up.
- **A name has two parts, both chosen from lists of words** (user, after the interviews in Pokemon). Nothing is typed, so nothing has to be moderated.
- **Everyone who discovered the plant votes on its name** (user: sharing the name strengthens the sense of community).
- **The plant always has a name.** The first to finish proposes one, and the plant is called that at once, with a mark that it is still being voted on.
- Everyone after that sees the proposals with their votes, and backs one or builds another.
- The name with the most votes is the plant's name at any moment. A vote can be changed.
- With equal votes the name that was proposed earliest wins.
- **A name is final four days after its first proposal,** whatever the system does (user, 2026-12-27). In the simulation 72 % of the discoverers come in time to vote with 50 players, 60 % with 1,000. The others are credited all the same.
- A name is used only once. It is reserved while it is proposed, and free again if it loses. While choosing, words that would make a used name turn grey (user: "build it"); choosing one says which plant has that name.
- **Two players propose the same name at the same moment** (user, 2026-12-27): the first to arrive gets it. The other is told it was just taken, and by which plant, and chooses again with their words still selected.
- **Losing names are free again only when the plant's name is final** (user, 2026-12-27). Votes can change until then, so any proposal could still win.
- **One open proposal per player per plant** (user, 2026-12-27). Proposing another name frees the old one, if nobody else voted for it.
- The code stays visible, so a plant can be found after its name changed. It is star, planet, plant, such as 1-B-2: the planets have letters, the nearest to its star first (user, 2026-12-30; before, 3-07 without the star).
- With many players only the leading proposals are shown.

**Open**
- **Which words?** The user's main doubt: the lists have to give enough choice. First ideas, only examples: look, mood, weather and time, character for the first part; body, objects, animals, people for the second. Surprising words, not only botanical ones. The user writes or approves them.

**Usernames, decided** (user, 2026-12-26): typed freely. They are the only typed text in the game. Suggested: a limit on length and characters, a word filter, a report button, and a way to reset a name.

**Mock-up:** `prototype/catalogue/` (opens with a double-click), built 2026-12-24, not judged by the user yet.
- Three views: the solar system, a planet (labels, numbers, difficulty, percentage, its plants), a plant (who discovered it, who grew the picture, everyone's versions).
- The planets are fog, rain and wind from the recipes page. The plants are real, every sixth follows no recipe. Every player's plant is a sibling: same body shape, leaf, colours, flower and kind of roots; its own branches, leaf places and root paths. The generator could do this already (its "shape gene"), so nothing in it was changed.
- Every plant has a name with proposals and votes, and a builder with 2 × 60 trial words (`words.js`, easy to edit). Anyone can vote on any plant there, to try it out.
- Packets can be taken and put back, three at most. Planting doesn't work. Players, discoveries, difficulty and all names are made up (the players' names too).

# Look of the site
**Settled since 2026-12-28:** the final look is the user's Figma design, built in `game/` and explained in [[design_system]]. What follows is history.

**Suggested** A high-fidelity mock-up from 2026-12-25, built from the user's first draft in Figma ("visual identity"); `prototype/site/` (opens with a double-click). User, 2026-12-26: "just a silly experiment", the look of the platform is still open. The user designs it with their own tools; Claude gives feedback on flaws and user flow.
- From the draft: DM Mono with DM Sans, black and white with dither, the title in large capitals with pale plants on black, the outlined control modules, the panel below the case or beside it.
- Added in the mock-up: space is black and the player's own rooms are white. Soil is where white turns into black, so controls and labels stand in the earth. Only plants have colour, apart from the climate on the glass. Pages change between black and white through a dither.
- Pages: title, laboratory, one case close up, garden, solar system, planet, plant. Knobs, watering, evaluating, packets, planting and replay work; nothing is saved. The guide and building a new name are not in it.

# The generator
**Decided**
- It can't deliver enough meaningful variety yet, so it has to expand.

**Suggested**
- What it needs most is stronger contrast between systems: outlines and colours recognised at a glance.
- It doesn't have to be finished first. New traits can arrive with new systems, as long as old plants keep being drawn by the old rules (see [Versions of the generator](#versions-of-the-generator)).
- A first test: one page with five systems and twelve plants of each. Can you tell the systems apart without labels? Built 2026-12-24, with a poor first result (below): `prototype/systems/` (opens with a double-click).
  - Each system is held together by five body shapes, one family of leaf colours and one trait. Each of the three can be switched off; with all off it is any plants, as today.
  - "Five others" rolls new systems by rule, nothing is chosen by hand: it tests whether systems could make themselves. Different climates per planet are not in it.
  - "Test me" shows ten plants that are not on the page and asks which system each is from. Guessing gets about 2.
  - First impression (Claude): the colours do most of the work. Without them the systems are hard to tell apart, so shapes and traits need to show more.
  - First result (user, 2026-12-24): 3 of 10 with all three on, hardly better than guessing. The user is colorblind, so systems must also differ without hue: by outline, size, brightness or pattern.

# Planets from recipes
Discussed 2026-12-24, after the first result of the five-systems test.

**Decided** (user, 2026-12-29)
- **Planets are made by rule:** climate and labels are rolled, and the looks follow from them.
- **Plant recipes are written by hand.** Making them by rule in a creative way would get too complicated.
- **The goal now is the system, not the first planets:** how it all works, and how the user makes the game's content with it. Labels are only test cases for now.
- **The climate keeps nudging the plants by itself,** as the generator already does. It adds emergence and leaves less to write in each recipe. Temperature and the like are scales, unlike labels such as "Low gravity".
- **A recipe beats the climate:** it can override whatever the generator decides.
- **About two plants in three follow a recipe,** the others only the climate. A starting point, set at the top of the dashboard's Recipes page. The old stars of the game had five in six.

**Suggested** 2026-12-29
- Labels bring recipes, the climate brings nudges. Whatever a recipe leaves open is chosen by the climate. Where a recipe allows several values, the climate weighs those too. The old stars chose evenly; the tool and new stars weigh (`weigh` in `recipes.js`).
- A recipe belongs to a label, so a planet gets the recipes of all its labels. A recipe can also name labels it needs or can't go with: Streamer needs low gravity.
- Any label that is switched on can be rolled, with or without recipes (user, 2026-12-30; before: only those with recipes).

- **A label can give all plants of its planet something in common** (user: "it can happen, sure"). It is a possibility, not something every label does. See "Shared recipes" below.

**How it fits together** (suggested 2026-12-29, except what is decided above)

| Part | What it holds |
|---|---|
| Planet | A climate, one to three labels, a look. All rolled by rule |
| Climate | Nudges every choice nobody else made, also in plants without a recipe |
| Label | Its recipes, some of them shared: at most one per planet, for every plant on it |
| Recipe | A name, an idea, the labels it belongs to, conditions ("only when cold"), and a short list of settings, each with a strength |

- Strengths: must (always or never), usually (about six in seven), nudge (more or less likely, on top of the climate).
- What makes a body what it is can't be overridden; the tool should say so.
- A recipe changes looks, never care.

**The dashboard, step 1** (built 2026-12-29, awaits verdict): `npm run dev` in `game/`, then http://localhost:5173/dashboard.html. Code in `game/tools/dashboard`.
- **Recipes:** where a recipe grows (labels, only with, never with, climate) and what it fixes. Its plants stand in up to four climates; plants below each other share a seed, so what differs is the climate.
- **Planets:** random planets by rule, twelve plants each, with the recipe each one follows (can be hidden). Extreme climates are likelier than for plants, so that planets differ.
- Every change is saved to `content/recipes.json`, which belongs into git. If something else changed the file meanwhile, the tool says so and doesn't overwrite it.
- The thirteen recipes were moved in: rain and fog under their label, Anchor and Creeper under Extreme winds, Kite, Streamer and Bridge under Low gravity, only together with Extreme winds.
- The game uses the file since 2026-12-30 (below). `prototype/planets` stays as it was, with its own copy of the recipes.
- A nudge makes a value about four times likelier or rarer. Where the generator's odds aren't known (such as how many leaves, the colours of stems, flowers and fruit), three in ten of the other plants change instead.
- **Settings corrected** (2026-12-29): the user found "none" under Leaf size instead of How many leaves; all 34 were checked and measured. No leaves is now one of "How many leaves"; "Leans" is "Leaves blown", under Leaves; several names are clearer. The tool only offers what works with the chosen body and leaves, and says why the rest doesn't. What each body ignores was measured by growing plants and stands in `game/tools/dashboard/settings.ts`: **measure again when a body is added or changed.**
- Bodies with a bulb keep it whatever the root setting; disc, fan and star make the leaf one blade; "few" or "many" leaves also gives leaves to bodies that usually have none.
- Left as it is: twiner, tendril and root climber grow the same stems.
- Seen while testing: about 8 % of the planets have no recipe that fits, all with Low gravity alone. Net leaves so much open that a frigid climate can make it unrecognisable.
- **Flowers and colours** (step 2, first part, built 2026-12-29, awaits verdict):
  - How many flowers (none, one, two or three, some, many), their size (up to a new "huge") and their shape (all twenty). The climate still ties number to size: large ones are few, tiny ones many. A recipe can take the two apart, as in "one huge flower". Big hanging flowers low on a plant are held sideways, or they would reach into the soil.
  - Colours: leaves (hue, strength, how the two colours relate), stems, flowers, fruit. Leaves and stems can be grey, flowers white; stems can take the colour of the leaves. Roots follow the stem. A recipe's colours stand above the planet's.
- **Overview of the labels** (step 2, second part, built 2026-12-30, awaits verdict): a third page, "Labels".
  - All 40 labels with the climate each asks for and its recipes. It says where a label has recipes, but none that grows when it is the only label, and how many planets have no recipe that fits.
  - An idea can be jotted down beside any label, as "Name: how it lives". It becomes a recipe that is switched off.
  - A click on a label shows planets with it, also when it has no recipes yet.
- **New and duplicated recipes start switched off** (2026-12-30), because the game uses the file now and a half-finished recipe would reach the next star.
- The tool warns when a recipe that is switched on fixes nothing, and when it needs a label that planets don't get yet. The list of recipes can be searched by name, idea and label.
- **Fruit** (step 2, third part, built 2026-12-30, awaits verdict):
  - How many (none, one, two or three, some, as many as fit), size (up to a new "huge") and shape (all twenty).
  - Fruit grows where flowers were. A recipe that wants more fruit than there are flowers gets more flowers, unless it has a rule against them; the tool doesn't offer what can't be.
  - Fruits never sit on top of each other, so size gives way to number: many large ones come out smaller. Small plants stay below "many", and their huge fruit is smaller too.
  - The tool shows plants "In flower" or "In fruit", and switches by itself when a setting is chosen that only shows in one of them.
  - Not in the tool: skin, how they open, ripening together or over time.
- **Colours from the planet and by colour-wheel rules** (asked for by the user, built 2026-12-30, awaits verdict):
  - Leaves count from the planet's main colour, flowers and fruit from the leaves. Each can be the same, close (up to 25 degrees off), next to it, a quarter turn, a third (triad), almost opposite (split), opposite (complementary), or any of these rules by chance.
  - Without such a setting nothing changed: leaves are free, flowers and fruit follow a random rule counted from the stem.
  - Main colour: the hue of what covers most of the planet, leaving out clouds, ice and plants. Measured against 40 pictures: 36 fit. Ember and river planets can be off, when two colours cover about the same.
  - Both leaf colours stay with the hue the rule gives, unless the recipe says otherwise under "Two leaf colours". Without leaves, or with grey ones, flowers and fruit count from the stem. A colour that must be a certain one beats the rule.
  - The planet's main colour is saved with its star. Planets saved before have none, but their recipes don't ask for it.
  - In the tool each climate row stands for one planet, with its colour named; "Other plants" takes other planets.
- **Several rules for one setting** (asked for by the user, built 2026-12-31, awaits verdict): "and…" beside a rule adds another one for the same setting, and all of them hold at once.
  - Must be and must not be always hold. The others work inside what these leave: "must not be oval" and "is usually disc" gives mostly discs and never an oval.
  - Before a plant grows, its rules for a setting become one. Is usually counts for about six plants in seven, more likely for three in ten, less likely for three in four. So next to other rules, more likely is a little different from when it stands alone, where it counts from the odds of the climate.
  - The tool says when a rule changes nothing, or contradicts another. Of two that contradict each other the lower one is ignored; a strict one always wins.
  - A shared recipe settles its rules once for the whole planet.
- **The list of bodies** (asked for by the user, 2026-12-31): in five groups by type, each body with a description when the pointer rests on it.
- **Coats** (approved and built 2026-12-30): three settings, the kind, how thick (light or heavy) and the colour (paler than the stem, or as the stem). Without a recipe about 1 plant in 20 has one ("By chance", below). A coat without the other two settings is light or heavy by chance, and paler. No effect on the leaf rosette, which has almost no stem.
- **Glowing flowers** (approved and built 2026-12-31): "Glowing flowers", under Flowers: no, faint, medium or strong. Works in any light, also where it never comes by chance.
- **Shut stems** (approved and built 2026-12-30): "How the stems stand", under Body and stems: open, closed together or curled up. Without a recipe about 1 plant in 30 has it ("By chance", below).
- **Shared recipes** (last part of step 2; how they work was decided by the user on 2026-12-30 after the test page `prototype/shared-traits/`; built and approved the same day). In the dashboard and the game.
  - A recipe can be switched to "Shared: for all plants of a planet". It belongs to labels and has conditions like any other, but every plant of the planet gets it, also those without a recipe.
  - **A planet has one shared recipe at most** (user). Each has a chance of its own, and what is left over is the chance of none (user): with 40 and 20 %, four planets in ten have none. If they add up to more than 100 %, all get less in proportion and there is always one. So 100 % is only certain while no other shared recipe fits the planet; the tool says on how many planets it really ends up.
  - From several values the planet draws one, for all its plants. "Never" and "less likely" stay as they are.
  - A plant's own recipe wins where both settle the same setting. A nudge in it doesn't, nor a "never" that leaves room for the shared value.
  - A label that only has a shared recipe can turn up on planets too.
  - Looks only, never care. The game doesn't say what is shared.
  - Best kept to one or two settings. The recipe and the values drawn are saved with the star; stars made before have none.
  - The tool: the Recipes page shows four planets with what each drew, the page Planet Preview (called Planets until 2026-12-31) the picked one with all chances and both kinds of recipes together. There you can choose several labels that every planet should have; only those that go together can be added (asked for by the user, 2026-12-31). The test page is older and still gives every planet of a label its trait.

**Recipes in the game** (built 2026-12-30, awaits verdict; keeping a copy of the recipes was decided by the user). Code in `game/src/game/planets.ts` and `making.ts`, which the tool shares.
- **A plant is seed + climate + recipe + drawing code.** The seed alone isn't enough: it is a fixed set of dice rolls, the recipe says what they mean.
- When the ship leaves for a star, that star is made once and saved: each planet's seed, labels, climate, light, and a copy of the recipes that fit. After that recipes can be changed, added or deleted freely; only later stars change with them.
- **Planets can get any label that isn't switched off, also without recipes** (user, 2026-12-30): a label can be only background and fantasy. The three planets of a star each start with a different label.
- Temperature range and distance follow from the climate. So does difficulty: the further the climate is from the middle, the harder ("Difficulty" under "Choosing a planet").
- Games saved before this keep their old stars as they were; their next star is the first one made by rule. "Start again" makes all of them by rule.
- The recipes are built into the finished game. While developing, the game has a changed recipe the next time its page is loaded.
- **Still open:** the drawing code isn't protected by the copy. A change to `recipes.js` or `shared/` may not change plants that exist, see [Versions of the generator](#versions-of-the-generator). With a server, the saved stars belong there, as all players share them.

**Test on paper** (2026-12-29, five ideas by Claude: Barrel, False stone, Old coat, Sunflag, One key). Barrel and False stone can be written now. Missing:

| Missing | Where |
|---|---|
| Traits shared by a whole planet: the side the sun is on, one flower for all | Label |
| Leaves that all face one way | Generator |
| Dead parts that stay; could be mistaken for a sick plant | Generator |

**From the user**
- The question that describes the game well: "I wonder what plants would look like in a planet like this."
- The focus is the conditions that rule how the plants look. The planet, its distance and the brightness of its star are worked out backwards from them.
- A mild planet overrun by succulents gets interesting when they take over the roles of the other plants.
- The most interesting planets are the ones with weather, like "Never rain, always fog", but only if the plants make you say "that makes sense" or at least "that's interesting". Animals are fine too.
- An author should be able to combine many settings until the plants match the description, without constantly adding content.

**Suggested**
- A planet is a sentence, a climate and three to five recipes. A recipe is one way of living there; each plant follows one, plus a few oddities. Set for the whole planet at once, the settings would mix at random and no plant would make sense.
- A recipe fixes a few settings as always, mostly or never. Everything else stays chance.
- The planet tells the fact, never what the plants do about it.
- Start from the sentence, and let it decide which new plant parts are worth drawing. What is missing so far: see "New features for the generator" below.

**The test page:** `prototype/planets/` (opens with a double-click). The user finds the method and the tool very interesting (2026-12-24); the single recipes are not judged yet. Mixed together, the plants of the wind planet look like they come from the same place (user).

| Part | What it does |
|---|---|
| Sentence and climate | What the player would know, and the habitat of the plants. Whatever is left on "chance" is rolled |
| Recipes | Each setting is *always*, *mostly* (about six plants in seven) or *never* one of the chosen values. Settings that aren't listed stay chance |
| Colours (the user's idea) | A list of possible colours; each plant picks one and may shift a little around it. Flowers and fruit pick from the same list, unless they are set free. Without a list, colours are random as today |
| Contrast (the user's idea) | A lowest and a highest level of brightness difference; each plant gets its own in between, or random as today |
| "No recipe" row | What today's rules make of the same climate, without the planet's colours |
| Hide and mix | All plants in one crowd: do they fit the sentence? |
| Copy as text | The whole planet, to keep or share. Changes are saved in the browser only; the first versions are in `recipes.js` |

The generator itself is unchanged. It rolls a plant as always, and the page replaces what breaks a rule. What can't be replaced, like how closely a net is woven, is found by trying other seeds.

**The planets so far**

| Planet | Recipes |
|---|---|
| Never rain, always fog | Comb (large, finely divided leaves over wide, shallow roots), Curtain (long hanging roots, almost none in the soil), Net (stems woven into a mesh) |
| Scorching hot, and it never stops raining | Gutter (long drip tips), Sieve (leaves full of holes), Snorkel (roots that come up for air), Stilts (a trunk on tall roots), Umbrella (giant leaves as roofs) |
| Low gravity, extreme winds | Kite (a few giant leaves on a thread of a stem), Streamer (long ribbons on a hair-thin leaning trunk), Bridge (arches that land far away and root again), Anchor (a tiny top over huge roots), Creeper (a flat mat with large leaves) |

**First impressions (Claude)**
- Most recipes can be recognised by outline or structure, without colour. Net is the weakest: it often looks like a knotted shrub. Gutter is subtle.
- Every part already existed. The rain planet only needed more settings on the page.
- Ideas in the leaves need many settings (eight to eleven) and calm plants: few, big leaves without a pattern. Ideas in the body or the roots need far fewer; Stilts has three.
- On the rain planet the rain shows more than the heat. The heat may need a recipe of its own.
- The wind planet is the first with two labels that disagree, and the recipes are different answers to that: use the low gravity (Kite, Streamer, Bridge) or hide from the wind (Anchor, Creeper).
- Leaning needed a new setting on the page. In Kite, Streamer, Bridge and Creeper the leaves sit to the right, so the wind seems to come from one side. It is found by trying seeds; the generator has no wind.
- A narrow range of colours and contrast should give a planet more character than a wide one.

**Open**
- Conditions the case can't recreate, like wind: do they change only the looks?

# The dashboard
Discussed 2026-12-30. All its pages are built and await the user's verdict.

**Decided**
- One dashboard to control the content of the game (user). It grew out of the recipe tool and took the name "dashboard" on 2026-12-31.
- It must be possible to add new planet labels there (user).
- Planets are still made by rule, but the user can step in on single stars that are still to come.

**Suggested**
- The first tool, for recipes only, gets more pages, instead of a new program.
- Pages: Labels, Names (stars, planets, words for plants), Stars (types), Coming up (the next stars as the game would make them), Texts, Numbers. Order: Labels, Names, Coming up, then the rest. The tabs, by the user (2026-12-30): Stars, Planet Labels, Recipes, Planets, Names, Coming up. Numbers and Texts were added after them.
- A label can be switched off, not deleted, because recipes and saved stars refer to it. A new label combines looks that exist; a new kind of ground or cloud has to be drawn first.
- Stepping in: make a star or one planet again, or set its labels, climate or name by hand. Only what was changed is saved; the rest stays by rule. Not possible once the ship has arrived.
- **All games have the same stars** (built 2026-12-30): they follow from `seed` in `content/stars.json`, and another number gives a whole new list. The simulated players still differ from game to game. For testing, the game's menu has "Start again with other stars". Beginning at star 3 is only for testing, so there is something to find already (`FIRST` in `game.svelte.ts`). **The real game begins at star 1** (user, 2026-12-30), with one calendar shared by all players, which comes with the server.
- A star nobody touched can still change until the ship arrives, when recipes or labels change. "Keep it like this" would fix it.

**The Signs page** (asked for by the user and built 2027-01-02, awaits verdict; `SignsView.svelte`, `signs.ts`, drafts in `content/signs.json`)
- For balancing which problem shows which signs on a plant. The user's goals (2027-01-02): every problem has several signs, and every sign several problems. As an experiment: a sign on each part (leaves, stem, roots, whole plant) for every problem, as plausible as possible.
- Works on drafts only and **changes nothing in the game**. What the game does now comes from the engine (`Signs.causes`); it can only be looked at and copied. Drafts don't mark what differs from it (user, 2027-01-02).
- A table by sign (click links on and off, drag signs to another part, add, rename, remove) and one by problem (drag a sign to another problem). Each sign says on which plants it can show: broad leaves, thin leaves, woody, cactus. The page can count for one of them only.
- It warns about: signs with fewer than 2 or more than 4 causes, parts without a sign, fewer than 2 signs, problems that can't be told apart or share more than half of their signs, and problems with twice as many signs as others. These limits are **suggested** (`signs.ts`).
- Two drafts to start with, both suggested: "Draft" (no new drawings) and "A sign on every part" (four signs still to draw: stem turns pale, upper roots wither, leaves point upwards, sags apart).
- A draft the user likes still needs a test page with real plants before it goes into the game.
- **Balancing v1** is the user's own draft (2027-01-02), worked out sign by sign. Each of its 21 signs has three causes; the whole plant has no signs for now.
- **Its five new signs are drawn on a test page**, `prototype/new-signs/` (2027-01-02, awaits verdict): dark veins, drops on leaves, stem tips die back, roots grow from the stem, sap runs down the stem. Each stands beside the healthy plant or beside a sign it could be mistaken for. Dead stem tips lose their leaves, flowers and fruit. The signs wrap the real ones from outside (`new-signs.js`); the only thing they needed in the shared drawing code is `C.shed` in `flower-plan.js`, which does nothing until a sign uses it, so the game's plants haven't changed.

**The Planet Labels page** (built 2026-12-30, awaits verdict; in the dashboard, `game/tools/dashboard`)
- The labels are in `content/labels.json`. The game, its planet pictures and the tool all read them there. Moving them changed no planet: 12,000 looks compared. The prototype pages keep their own older set in `rules.js`.
- A label has a name, a group, the climate it allows, labels it can't share a planet with, and how it shows. What isn't settled is left to the climate and to chance. The table with all labels also shows, and lets you change, which labels each can't share a planet with (asked for by the user, 2026-12-31); below, in grey, those its climate rules out anyway.
- Six planets that have only this label show what it brings, in pictures and in words.
- A label needs no recipe. Only its switch decides whether new planets can get it. It can only be deleted while no recipe names it.
- **Consequence, measured with 60 stars:** with 6 of 40 labels having recipes, 88 % of planets have no recipe that fits, and one star in three has any planet with one. There the climate alone decides about the plants. No rule gives recipes a better chance (user, 2026-12-30): it solves itself as more recipes get written.
- Tooltips explain the tool: rest the pointer on something for a moment (asked for by the user). They are written as `data-tip`, shown by `Tips.svelte`.
- Changes to a label also show on planets that were already visited, because stars only keep their labels by name, not a copy of them. New climate limits don't change the climate or the plants there.

**The Names page** (built 2026-12-30, awaits verdict)
- **Decided** (user, 2026-12-30): planets have names of their own, not the star's name with a number.
- `content/names.json` holds sets of a star and four planets, and the two lists of words for plant names. The words were moved there unchanged; the prototypes keep their own copy.
- New stars take the next set from the top. When none is left, the game invents one (`game/src/game/naming.ts`). The user chooses the sets; the list starts empty.
- The invented names of one star share a few sounds. No sound comes twice in a name, and real names and unpleasant words are avoided, but only by a short list.
- **A star can have up to four planets, to change things up** (user, 2026-12-30). The Names page doesn't decide how many (user): it only has enough names ready, and a star with fewer leaves the last ones unused. The number belongs to the rules for stars (suggested: how often each number comes up on the Stars page, and changed for a single star under Coming up).
- Names are saved with the star, so changing the list never renames a place. Games saved before got names for their stars too.
- The page warns of a name that is missing, used twice, or longer than 10 letters.
- With simulated players, the names that others gave to plants can change with the words, because they are worked out again each time.

**The Stars page** (first part built 2026-12-30, awaits verdict)
- How often a star has two, three or four planets: `content/stars.json`, now 25, 50 and 25 % (Claude's first guess). Decided when the ship arrives and kept from then on. Stars that were there before keep three.
- The number of plants of a star stays the same, about one per active player, so with four planets each has fewer. Simulated with 50 players: 98 % of stars with three planets are completed in time, 96 % with two, 97 % with four.
- On a phone four planets are drawn smaller, so they fit without scrolling at 360 x 800. On lower screens the map scrolls.
- **Kinds of stars** (built 2026-12-30): name, colour (any, from a colour picker), brightness from and to, how often, and which surfaces, borders and border lengths it can have. They no longer take turns. The four there are keep their names and colours, equally often; the brightness ranges around the old values are Claude's guess.
- A star's kind, brightness and looks are saved with it. Its brightness decides how far away its planets are, not how bright it is on them.
- Under Coming up, the kind, surface, border and border length of a single star can be chosen. A kind chosen there can't be deleted.

**The Coming up page** (built 2026-12-30, awaits verdict)
- Lists the stars from star 1, because that is where the real game begins, as the game will make them: planets, names, labels, climate, difficulty and plants. Compared for 30 stars: the tool and the game show the same.
- By hand: the star's name and number of planets; each planet's name, labels and climate; or the star or one planet made again. All that isn't chosen stays by rule. Only labels that go together can be added, and only climates that the labels allow.
- **"Keep it like this"** fixes a star with its names, planets and plants, whatever happens to labels, recipes, names and chances afterwards. Only what a label is called and looks like still follows the label.
- Choices are saved in `content/coming.json`, by the number of the star. The rules are in `game/src/game/stars.ts`, for the game and the tool alike.
- A planet keeps its name when a choice moves it nearer or further. A name changed by hand doesn't shift the list of names for the other stars.
- A label that was chosen for or kept with a star can't be deleted, only switched off.
- Games started with "other stars" ignore the choices. A running game keeps the stars it has reached.

**The Numbers page** (built 2026-12-30, awaits verdict)
- The numbers that shape how the game feels, in `content/numbers.json`: how long the ship stays and travels, votes, plants per player, seeds in hand, days to grow, how exact care has to be, difficulty, suffering and dying, grades. The page says what follows from them, such as after how many days a plant dies.
- They began exactly as they were. Plants, care, grades and the simulated world were compared with the version before: no difference. A button brings each number back to that.
- `prototype/` is untouched, because the slow test runs on it: `game/scripts/engine-plugin.ts` puts the numbers in while the game is loaded, and stops with an error if it can't find their place.
- How long the ship stays and travels, votes and the number of plants are saved with each game, so they need a new game. The rest counts at once, also for plants that are growing.

**The Plants Generator page** (built 2026-12-31; the user found the first part, bodies to leaves, fine to use; the rest awaits verdict)

> **Whenever the generator changes, this page has to change with it** (user, 2026-12-31). A new body, trait or value, a renamed or removed one, or new odds: add it to `PARTS` in `game/tools/dashboard/GeneratorView.svelte`, measure it in `shares.worker.ts`, and let the user's say (`PlantGen.liked`) reach the place where it is rolled. New bodies and new values of traits that are already there appear by themselves; check them anyway.

- How likely everything is on plants without a recipe, in `content/generator.json`: how strange plants are, bodies, stems, leaves, colours, flowers, fruit, roots. Only what differs from the generator is saved. Empty, every plant is as it was (compared with the generator from before).
- Each slider makes a value likelier or rarer, from never to ten times. The bar beside it shows how often it really comes, measured on 1,600 to 4,000 plants of the coming planets, because climate and body have a say too. A click on a name shows only plants that have it.
- **No category for "rare looks"** (user, 2026-12-31): coats, shut stems, turned plants and floats are not special. They left the Numbers page and stand among the other stems and leaves; a float is one of the things a leaf can be made of. By chance a plant still has at most one of the four.
- Only the odds are on the page. How the climate changes them, and how things are drawn, stay in the code.
- A warning on the page says that changes also reach older plants (user, 2026-12-31).
- The slow test ignores the page: its plants stay as they are.
- A trait set to never can still show up where nothing else is possible. A leaf has only one or two striking features, so one that has them already keeps a smooth edge and no holes.
- Clicking a name shows only plants that have it. Recipes can't ask for some traits, such as veins or petal patterns; for these, other seeds are tried until the plant has it (`TRAITS` in `plants.svelte.ts`).

**The Texts page** (built 2026-12-30, awaits verdict)
- All words players read, in `content/texts.json`: 265 texts, sorted by where they are met, each with a note on where it stands. They were moved there word for word. Code asks for them with `say()` (`game/src/texts.ts`).
- `{count}` and the like stand for values of the game. The page warns of values the game doesn't know and of empty texts. Some texts have a second version for exactly one.
- Not in there: labels, kinds of stars and names (pages of their own), and the testing menu.
- Longer texts may not fit on a phone; the page can't tell.

# Planet labels
Discussed 2026-12-24.

**Decided**
- A planet is described by short, factual labels ("Constant earthquakes"), not by sentences ("The ground never stops shaking").
- Labels can be combined on one planet.
- They could be shown as a bullet list under the planet's name in the eventual UI.
- **Labels and care** (user: "fine like that i think"): every label is true for the looks, and some also matter for care ("Perennial fog": humid air; "Low gravity": nothing). The game doesn't say which. A label never contradicts what the plants want. The numbers (temperature range, distance, luminosity) stay beside them.

**The first 40** (ideas, only Perennial fog, Constant rain, Low gravity and Extreme winds have been tried)
- **Light:** Tidally locked, Months-long nights, Two suns, Glowing ground, Permanent eclipse, Frequent solar flares
- **Water:** Constant rain, Acid rain, One rainfall a year, Extreme tides, Daily hailstorms, Salt flats, Permanent snow
- **Air:** Perennial fog, Extreme winds, Dense atmosphere, Thin atmosphere, Constant sandstorms, Constant lightning, Permanent dust clouds
- **Ground:** Volcanic with frequent ashfall, Scorching ground, Bare rock without soil, Shifting dunes, Constant earthquakes, Toxic soil, Life only in caves, Geyser fields
- **Gravity:** Low gravity, High gravity, Strong lunar pull
- **Heat and time:** Boiling days and freezing nights, Forty-year winters, One-hour days, Yearly wildfires
- **Life:** Unidentified herbivore, Single pollinator species, Succulents only, Climbing plants only, Epiphytes only

**Suggested**
- One to three labels per planet.
- Each label sets a part of the climate; what no label sets stays chance. Labels that contradict each other can't be combined.
- The recipes are written for the combination, not for each label alone. Replaced by a newer suggestion on 2026-12-29: they belong to a label (see "Planets from recipes").
- The last three Life labels give away how the plants look, so the player shouldn't see them.

# How planets look
Started from scratch 2026-12-26; the planets in the mock-ups say nothing about the direction.

**Decided** (user, 2026-12-26)
- Planets are generated by algorithms from separate elements, such as the texture. Never from generated images.
- The labels should more or less show in the planet, but it doesn't have to be obvious.
- Colour is tried first; greyscale is not a given.

**Dithering:** on large areas the regular grid looks too regular (user), so the dither is an even noise.

**First study** (`prototype/planet-style/first-study.html`), judged 2026-12-26: "very far from what I had in mind". It looked like a 3D ball with a texture slapped on, and as if it had normal maps. Craters, agate, rivers and continents were the most plausible textures. Clouds are a good touch and should move and change shape smoothly.

**The art direction** (`prototype/planet-style/`, opens with a double-click). User, 2026-12-26: "Keep the art direction as it is right now, it is really good."
- Flat zones of plain colour like a map, no lighting and no relief; the shade is a drawn crescent. Noise grain only where colours meet.
- Clouds stick out past the edge of the planet, drift, grow, join and dissolve.
- More kinds of ground, at the user's request, from pictures of the real planets. Each is an algorithm with its own range of brightness. User: "they all work really well":
  - The first four: continents, rivers, craters, agate.
  - Giants, without ice or craters: banded, calm, hazy, stormy.
  - Solid: glowing veins, dust and canyons, grey stone, pale basin, cracked ice, volcanoes.
- More clouds, asked for by the user, who likes their "thick feel"; not judged yet: ten kinds, each with amount, thickness (flat, thick, towering with a darker underside), colour (white, tinted, dark) and a second layer above.
- The atmosphere first looked "too still and almost pasted behind the planet" (user). Redone, not judged yet: it veils the ground and, less, the clouds near the edge, fades out into space, is denser on the bright side, and swells and wanders slowly.
- Clouds evolve (user, 2026-12-26: the texture "seems to be staying the same throughout", most of all the whirlwinds). They used to blend between two fixed noises; now the noises themselves move, so after about 30 seconds the sky is a new one. Whirlwinds wind up, and gain and lose strength. User: "perfect good job".
- Moons have surfaces of their own, at the user's request (2026-12-26): lifeless, mostly craters, some with dark plains or cracked ice, in muted colours. Shapes are few and large, because a moon is only 8 to 40 pixels wide. They always turn the same side to the planet. User: "perfect".
- Rings: the user hated the first ones, hard flat bands. Redone 2026-12-26: loose dithered pieces that let the planet show through and drift slowly around it, the inner ones faster. The user asked twice for more haze and found the stripes too visible, so the edges fade out wide, the gaps are shallow, and a mist in one colour lies over the whole ring. User: "perfect".
- Open: harsh colour combinations.

**From properties to planets** (`prototype/planet-style/rules.html`, opens with a double-click). Built 2026-12-26. User, 2026-12-29, after many random planets: the looks "match pretty well their description". Set climate and labels, get three planets; under each is a list of what can be seen and which property caused it.

From the user:
- No giants for now.
- Added: lightning, vegetation, dunes, burn scars, and spin speed with a limit. Planets must not spin very fast (now: one turn a minute at most).
- Colour could transmit something too: blue for cold, red for hot, green for toxic. It can get complicated if every colour needs a meaning.

Suggested, and how the page works:
- Climate sets the amounts (sea, ice, clouds, vegetation), labels set the features, chance does the rest. Anything can also be set by hand.
- If two labels want different clouds, the second goes in a layer above. If they want different grounds, the first one chosen wins and the page says so.
- Labels that contradict each other can't be combined: their climates don't overlap, or both decide the same thing, like the spin.
- Seven labels don't show in the planet, or only by what is missing: solar flares, the five about life, and life only in caves (no vegetation).
- **Colour:** only a few things claim one: cold (blue), hot (burnt orange), toxic soil and acid rain (yellow-green), sand and dust. Each claims the ground or the clouds, never the whole planet. All other colours mean nothing. Three settings to compare: never, a hint (two planets in three, loosely), always. Apart from toxic soil, every claim comes with a sign that isn't a colour.
- Vegetation keeps away from the ground's colour, so it stays readable; its colour can be set to that of the planet's plants.
- Extra signs, not asked for: the coast floods and dries (Extreme tides), frost on the night side (Boiling days and freezing nights), ice on the dark side (Tidally locked).

**Stars** (`prototype/planet-style/star.html`, opens with a double-click). Built 2026-12-28, not judged yet.

From the user:
- The same art style as the planets, with a much simpler generator.
- Mainly white, because text is printed on it.
- What matters is the texture and decorations around the edge, like the classic sun flares and patterns.

How it works:
- Four choices: surface (quiet, grains, threads, spots, contours, marble), border (only glow, flames, loops, streamers, jets, plumes, bubbles, clumps, falling gas, rings), length of the border, colour (white, yellow, orange, red, blue).
- The surface has three pale tints and one stronger one, which is kept for the edge and a few small spots. The strong colours are outside the edge.
- It can be drawn whole or as only an edge, as at the top of the solar system screen. A huge star gets more pattern, not a larger one.
- Everything moves slowly: the surface turns and changes, flames lick, loops rise and tear.
- Not in the wireframe yet. There, long borders come close to the first planet.

**New borders for the stars.** Approved and in the game and the dashboard 2026-12-30.
- The user found classic sun, fine rays, petals and beads too fake. The new ones should be more lifelike: they don't have to exist, but should be believable.
- Chosen from eight: streamers, jets, plumes, bubbles, clumps, falling gas. Turned down: arches and needles.
- What makes them believable: nothing repeats at an even distance, sizes differ a lot, some of the edge stays calm, and things rise, tear and fade.

# New features for the generator
**Decided** (user, 2026-12-30)
- The first version gets the first six features of the list below: Hidden looks, Coat, Turned one way, Dead parts, Shut, Floats. The other nine are not in it.
- **The user approves each one before it goes into the actual generator.** Very important to them. Until then a feature lives on a test page of its own, and nothing in `prototype/shared`, `prototype/planets/recipes.js`, the dashboard or the game uses it.

| Feature | State |
|---|---|
| Hidden looks | approved 2026-12-30 (nine of ten), in the generator and the dashboard |
| Coat | **approved and in the generator** 2026-12-30: wool, hairs, crystals, crust |
| Turned one way | approved 2026-12-30, in the generator and the dashboard |
| Dead parts | skipped for now (user, 2026-12-30) |
| Shut | **approved and in the generator** 2026-12-30: closed together, curled up |
| Floats | approved 2026-12-30, in the generator and the dashboard |
| One leaf ("one" in "How many leaves"; asked for on 2026-12-31, not one of the six) | approved 2026-12-31, in the generator and the dashboard. Only by recipe; whether it also comes by chance is open |

**Coat: the user's verdict on the first draft** (2026-12-30)
- **Decided:** on the stems only, in general. Dust is out for now: hard to read, and easily mistaken for a problem of the plant. It was meant for Permanent dust clouds, Constant sandstorms and Volcanic with frequent ashfall.
- Wool: liked very much; should feel soft to the touch. Hairs: loved; shorter, a different length on each plant, and they should react to the cursor. Crystals: fine, but too many, too big on thin stems, and they flickered. Crust: not liked, too close to crystals and cluttered.

**Floats, as approved by the user** (2026-12-30, page `prototype/floats/`). In the generator and the dashboard. See-through bladders full of gas, a leaf type and nothing else: a plant has either leaves or floats.
- Look (user): see-through skin only, no curved highlight, 12 smooth rounded shapes, four skins (plain, ribs, rings, specks). One shape and one skin per plant.
- They take the place, size and two colours of the leaves, and grow, move, wilt, show signs of trouble, fall and die like them.
- They always stand upright, to suggest that they float (user), and thin branches rise a little, the opposite of fruit.
- They make room for each other and bump softly when touched, near the cursor only (user).
- Crowded plants have a few less, big ones stay big (user).
- Two settings under "Leaves": "Floats instead of leaves" and "Skin of the floats". Without a recipe about 1 plant in 80 has them ("By chance", below). Asking for floats also gives leaves to a plant that would have none, unless the recipe says so.
- With floats, the settings for the shape, edge, tip, holes, pattern and thickness of leaves do nothing, nor does "Leaves blown".
- Dropped on the way: floats at the tips, along the stems and on threads beside the leaves; a solid skin.

**Glowing flowers by chance** (user, 2026-12-31: rare; basically impossible in strong light, a bit more common but still rare in deep shade). The numbers are Claude's and await the user's verdict.
- Of the plants with flowers: deep shade 1 in 25, partial light 1 in 150, bright 1 in 2000, blazing never. Over the coming planets about 1 in 125.
- Of those that glow, a third is faint, half medium, a sixth strong.
- The colour of the light is always the flower's main colour (user), made paler so that it shows.
- The light in the player's case decides how well it shows: least in full light. It fades as the flowers turn into fruit; fruit doesn't glow.

**By chance, without a recipe** (approved and built 2026-12-30, page `prototype/chance/`). Coats, turned plants, shut stems and floats don't only come from recipes: they also turn up on their own.
- How often, over all climates (user): coats 1 in 20, turned one way 1 in 25, shut 1 in 30, floats 1 in 80. Any of them: about 1 in 7.
- The climate makes them likelier or rarer, never more than 2.5 times likelier. Coats: cold or dry. Turned: shade, then mostly toward the light. Shut: dry or cold. Floats: wet, humid air; almost never in dry air.
- By chance a plant has at most one of them; only a recipe can combine them. Bodies that can't have one never roll it.
- Coats by chance only come where they show: not on plants with large leaves, tiny plants or bulbs, nor small plants with medium leaves. Hairs by chance are always the thick kind. Still 1 in 20 overall. Measured: 12 of 90 coats are faint (less than 5 % of the plant changes), before 17 of 40.
- A recipe's rules win: if it gives a plant one of the four, chance adds no other. "More likely" and "less likely" work from the climate's own odds.
- It holds for every plant on a planet made by rule, those in a test game too, so some of them look different now. Before release, existing plants needn't be protected if that makes things more complicated (user).

**Hidden looks, as approved by the user** (2026-12-30, page `prototype/hidden/`). In the generator and the dashboard. Looks plants already have by chance, that a recipe can now ask for. Nothing new is drawn.
- Nine settings: stem surface, stem outline, rhythm of growth (under "Body and stems"); kind of leaf pattern, how leaves bend, fleshy leaf shape (under "Leaves"); where flowers sit; fruit skin, how the fruit opens.
- **Left out by the user:** how fleshy leaves are formed. Only the shading changed.
- **Added 2026-12-31, asked for by the user:** "Leaf stalk" (under "Leaves"; also on the Plants Generator page): none, short, or very long. Leaves in several parts always have a stalk, so a recipe that wants none gets leaves of one blade. A short stalk that a recipe asks for is never too short to see (at least 15% of the leaf). Without a rule plants are as before.
- Unlike coats, shut stems, turning and floats, plants without a rule still get these by chance, exactly as before.
- Limits, all said in the tool: clusters, wings, cages and lumpy fruit are always smooth; only simple fruits open; not every body has every place for flowers; a rhythm only shows while the plant grows. A recipe that must have a skin or an opening gets a fruit shape that can have it, unless it fixes the shape.
- Stem surface and outline show best on thick stems.

**Turned one way, as approved by the user** (2026-12-30, page `prototype/turned/`). In the generator and the dashboard. It changes only the angle of the leaves and the angle at which the branches point; the trunk and the main stems never move (user). For good, not a movement. Four ways:
- To one side: branches and leaves point left or right, as if blown by a wind. Up: a narrow, upright crown. Down: the branches weep outwards.
- Toward the light (asked for by the user): the upper left corner, where the light of the case comes from. Every leaf and branch aims at that one spot, so the angle follows from where it sits: low leaves point steeply up, high ones more to the side.
- The planet decides left or right, from its climate and main colour, so all its plants agree. It isn't shown or set anywhere yet; labels may decide it later.
- Two settings under "Body and stems": "Turned one way" and "What turns" (leaves and branches, or only the leaves). Without a recipe about 1 plant in 25 is turned ("By chance", above).
- With shut stems only the leaves turn. "Leaves blown" does nothing on a turned plant; whether to remove that setting is open.
- Toward the light looks almost like a plant that gets too little light (the sign "lean"). The real sign also makes leaves pale, which hardly shows on some plants. Accepted, as with shut stems.
- Dropped by the user: the whole plant leaning.

**Shut, as approved by the user** (2026-12-30) and built into the generator. Drawn by `prototype/shared/shut.js`, judged on `prototype/shut/`. It changes only the stems and with them the silhouette, never the leaves (user). Two ways, always shut, not a movement:
- Closed together: stems and branches draw in around the middle, like a closed umbrella. The stems take up about half the width they had.
- Whole plant curled up: the stems wind in. Thick trunks and stems that carry branches stand, and the branches curl. A stem that would hit the soil or the glass winds tighter at its tip, like a fern.
- Leaves keep their shape and their angle to the stem. They only turn away (rarely: get shorter) where they would end up in the soil or the glass. Flowers turn with their stem and keep clear of the soil.
- No effect on stilt, ladder, globe, pads, balloon stack and leaf rosette; often little on nets and on the pinned stems of climbers.
- Known and accepted by the user: a shut plant can be mistaken for one that is not doing well ("it could be a cheeky addition").
- Dropped by the user: balls, buds and rolls (they looked like other kinds of leaves), then leaves folding around their shoot (only the stems should change).

**Coat, as approved by the user** (2026-12-30, all four kinds) and built into the generator. Drawn by `prototype/shared/coat.js`, judged on `prototype/coat/`
- Wool: every tuft is a small spring. It gives way to the cursor and comes back slowly, but never leaves the stem (user: in the second draft the tufts floated in the air for a moment). Made a little less responsive once more at the user's request.
- Hairs: one length per plant, 2.5 to 8.5 pixels (at 3 to a plant pixel), mostly on the short side; the cursor combs them over.
- Crystals: as big as the stem allows, 3 to 13 pixels, and fewer. Their light side and what hides them are worked out once on the resting plant, so they can't flicker.
- Crust: a thin cracked shell that hugs the stem, broken off in places. The user liked it much better than the first, but straight cracks still looked like crystals and it stopped short of round stem ends. Now the cracks are jagged, like dry rock, and it covers the ends. It makes the stem stiffer (the user's idea, for springs above all): a touched stem moves a bit more than half as far under a light crust, about a third under a heavy one. Leaves and flowers move as always.
- Plants made of leaves only (rosettes) show almost no coat. Drawing takes about 1.5 times as long with wool, 1.2 with the others.

All 40 labels gone through on 2026-12-30 (Claude), replacing a first list of eight from 2026-12-24. It is a judgement from the settings that exist; only the labels with recipes have been tried.

| # | Feature | What it is | Labels | Work | First version |
|---|---|---|---|---|---|
| 1 | **Hidden looks** | Settings for looks that exist but no recipe can ask for: bark and stem surface, stem outline (knotty, warty, ringed), kind of leaf pattern, how leaves bend (cupped, folded, rolled), fleshy leaf shapes, fruit skin (thorns, hairs) and how it opens, where flowers sit, rhythm of growth | 7 | small | yes |
| 2 | **Coat** | Coat: wool, hairs, crystals or crust along the stems | 15 | medium | yes |
| 3 | **Turned one way** | Turned one way: leaves face and branches point to one side, up, down or toward the light; the trunk stays | 5 | medium | yes |
| 4 | **Shut** | Shut: stems drawn in around the middle, or curled up; the leaves stay as they are. Always shut, without movement | 8 | medium | yes |
| 5 | **Dead parts** | Dead parts that stay: a skirt of old leaves, dry crusts, bare tips. Has to look different from a sick plant | 8 | medium | yes |
| 6 | **Floats** | Floats: bladders filled with gas on stems or leaves | 4 | medium | yes |
| 7 | **Cups** | Cups: leaves that hold water | 5 | medium | no |
| 8 | **Half buried** | Half buried: sand, ash or snow piled up, only the top comes out | 4 | medium | no |
| 9 | **Roots above ground** | Roots above the ground, gripping it | 4 | medium | no |
| 10 | **Webs** | Webs: skin stretched between stems, like a sail or a net | 5 | large | no |
| 11 | **Scars** | Scars: broken tips, burnt bark, bites. Close to the signs of a sick plant | 5 | small | no |
| 12 | **Climber stems** | Climber stems: twiner, tendril and root climber that differ | 1 | small | no |
| 13 | **Glow** | Glow: flowers that give off light. On `prototype/glow/` since 2026-12-31. Chosen by the user: a lamp for flowers with a mouth, a halo for all others, very soft, very blurred, in clear dots; the smaller the flower, the weaker its light, and bunches add up. **Approved and in the generator** 2026-12-31 | 4 | medium | no |
| 14 | **From the ceiling** | Growing from the ceiling: turns case, soil, roots and care upside down | 1 | large | no |
| 15 | **Host and guests** | Host and guests: two plants in one case | 1 | large | no |

- New features should show in the outline first. Patterns and colours alone don't make a planet recognisable.
- They should only appear when a recipe asks for them. Then plants that exist stay as they are, without versions of the generator.
- Not for the generator: traits shared by a whole planet (one flower for all, one direction of the sun or wind). They are shared recipes now, in the dashboard.

**Label by label.** "Works now": can recipes make plants that fit it with what exists?

| Group | Label | Works now | With what | Would gain from |
|---|---|---|---|---|
| Light | Tidally locked | hardly | Bare on one side only by luck | Turned one way |
| Light | Months-long nights | partly | Bulbs and thick roots as a store, dark leaves | Shut, Glow |
| Light | Two suns | partly | Upright needles, pale leaves | Turned one way, Coat, Webs |
| Light | Glowing ground | partly | Drooping leaves, low bodies | Turned one way, Glow |
| Light | Permanent eclipse | partly | Huge, thin, almost black leaves | Coat, Glow |
| Light | Frequent solar flares | hardly | Fleshy, low bodies | Shut, Coat, Scars |
| Water | Constant rain | yes | Five recipes written | Cups |
| Water | Acid rain | hardly | Few, small, thick leaves | Coat, Dead parts |
| Water | One rainfall a year | yes | Barrel is written; stores, spines, deep roots | Dead parts, Shut, Cups |
| Water | Extreme tides | partly | Ribbons, wide roots | Floats, Roots above ground |
| Water | Daily hailstorms | yes | Slots and ragged leaves, or small hard ones | Scars, Hidden looks |
| Water | Salt flats | partly | Fleshy leaves, pale colours | Coat |
| Water | Permanent snow | partly | Cushions, drooping branches | Coat, Shut, Half buried |
| Air | Perennial fog | yes | Three recipes written | Coat, Cups, Webs |
| Air | Extreme winds | yes | Two recipes written, three more with low gravity; only leaves lean | Turned one way, Webs |
| Air | Dense atmosphere | hardly | Huge leaves on thin stems | Floats, Webs |
| Air | Thin atmosphere | partly | Cushions, rosettes | Coat, Shut |
| Air | Constant sandstorms | partly | Low bodies, deep roots | Half buried, Coat, Dead parts |
| Air | Constant lightning | hardly | Tall bare columns, or very low bodies | Scars |
| Air | Permanent dust clouds | partly | Steep, narrow leaves that shed dust | Coat, Webs |
| Ground | Volcanic with frequent ashfall | partly | Stilts, tall bare trunks | Dead parts, Half buried, Coat |
| Ground | Scorching ground | yes | Stilts, leaves high up | Hidden looks |
| Ground | Bare rock without soil | partly | Stone shapes, hardly any roots below | Roots above ground |
| Ground | Shifting dunes | partly | Rhizomes, creeping bodies | Half buried, Dead parts |
| Ground | Constant earthquakes | yes | Springs, arches, many feet | Roots above ground |
| Ground | Toxic soil | yes | Hanging roots, shallow roots, warts | Hidden looks |
| Ground | Life only in caves | hardly | Pale colours, thin stems | From the ceiling, Glow, Turned one way |
| Ground | Geyser fields | hardly | Fleshy cushions | Cups, Coat, Shut |
| Gravity | Low gravity | yes | Three recipes, all need Extreme winds too | Floats |
| Gravity | High gravity | yes | Flat, stout, creeping, drooping | Roots above ground |
| Gravity | Strong lunar pull | partly | Tall, thin, steep; storage underground | Floats |
| Heat and time | Boiling days and freezing nights | partly | Thick leaves, stores | Shut, Coat, Dead parts |
| Heat and time | Forty-year winters | partly | Bulbs, tubers | Shut, Coat, Dead parts |
| Heat and time | One-hour days | hardly | Spirals and coils, at most | Hidden looks |
| Heat and time | Yearly wildfires | partly | Bulbs, high crowns | Dead parts, Scars, Hidden looks |
| Life | Unidentified herbivore | yes | Spines, stone shapes, leaves out of reach | Scars, Hidden looks |
| Life | Single pollinator species | yes | One flower shape in every recipe | Hidden looks |
| Life | Succulents only | yes | Eight bodies to choose from | Coat |
| Life | Climbing plants only | partly | Seven bodies, but three look alike | Climber stems |
| Life | Epiphytes only | partly | Trailing bodies, hanging roots | Host and guests, Cups |

# Versions of the generator
Discussed 2026-12-24. Not built.

**The problem:** a saved plant is its seed and its care, and its look is grown again from the seed. In a trial, one new herbaceous body shape changed 11% of 5,000 old plants; most of those jumped to a different old shape, because a new option shifts the odds of the others.

**It matters more since 2026-12-30,** because every discovered plant can be grown for good. What a past star's plants depend on today:
- **Kept with the star:** seeds, climate, light, main colour and a copy of the recipes. Changing recipes, or which labels a planet can get, never touches them.
- **Not kept, so a change reaches old plants too:** the drawing code; the Plants Generator page's odds; the Numbers page's difficulty, tolerance and days to grow; what a label is called and how its planet looks.

**The user's idea:** the generator comes in versions, and each plant knows which one it belongs to.

**Suggested**
- One generator that knows its history, not a full copy for every version. Every option is marked with the version it arrived in, and older plants don't see it. Old odds are kept for old versions.
- A changed drawing is added as a new shape beside the old one. A version number alone doesn't protect against it.
- A set of old plants from each version is compared automatically after every change.
- A solar system can arrive with a new version, but doesn't have to: recipes made of existing parts change no old plants.
- All plants of today are version 1. To be built after the slow test, before the generator gets new shapes.

**VERY IMPORTANT, to look into before release** (user, 2026-12-30). Nothing is chosen yet. Possible solutions:
- **Save the numbers with each star,** as the recipes are. Small, but covers only the Numbers page.
- **One generator that knows its history,** as suggested above. Covers the generator; every change needs care.
- **A full copy of the generator for each version.** Simple and safe, but the game grows with each copy, and a bug has to be fixed in all of them.
- **Save each species as it was made** (its finished shape and what it wants) instead of growing it again from its seed. To find out: how large that is, and how siblings, which are grown from the species, would work.
- Whichever it is: compare a set of old plants automatically after every change.
- Until release nothing is needed: test plants may change.

**Open**
- Which version does a plant bred from two versions get?

# How many plants, how many players
The suggestions here and in the next section: the user finds them interesting and stored them for later (2026-12-23).

**Decided**
- One catalogue for the whole world.
- The number of plants in a system follows the number of players. Every new system is a chance to adjust it.
- Normally every plant of a system should be discovered before it leaves, not half of them.

**Suggested**
- Random unknown seeds only draw from what is still undiscovered, so towards the end everyone works on the last ones. That helps to complete a system.

# When everything is discovered
**Open**, suggested so far:
- A planet that is complete is marked so, and its known plants can still be grown. The system stays until its time is up; the next one never comes early.
- When the whole system is complete, one last plant appears, with the system's signature trait at its strongest. Anyone can try it until the system leaves.

# A new challenge with every system
**Open**, being discussed. The problem, raised by the user: a new plant is frustrating, because you start almost blind. Once you have found its settings it is trivial, and only collecting is left. A family look alone may not be enough to tell systems apart in the long run.

**The direction (user: "a step in the right direction")**
- Plants get more complex needs. Instead of finding a combination and leaving it there, the player understands how a plant behaves and responds to that.
- Solar systems can be designed by hand to some degree. Not everything is left to chance, so complex rules can be authored (user).
- **Needs change with the phase of the plant's life** (the user's idea for the basic rule): for example lots of water at first, and after the first stem almost none, but high air humidity.
- **The needs could come from the seasons of the planet, or of the region the plant is from** (the user's idea, not settled): a planet with an extremely cold season after a very hot and humid one; a plant born in the cold season needs cold at the start of its life. This guides the player's decisions.

**Where it stands since 2026-12-24 (user):** growth is divided into stages, and a plant's care can change when it goes from one stage to the next.
- The stages are checkpoints the player can recognise, so a change there is easier to accept.
- The changes differ from plant to plant. That is just how a plant is; the reason is left to the player's imagination.
- It is systematic, so not everything has to be authored.
- A new stage usually changes one need or none, in rare cases two.
- **Harder plants change more often** (user, 2026-12-26): easy ones never, hard ones up to two or three times in their life. Parked for later at the user's wish (2026-12-26): not built now, but not dropped.
- This takes the place of the seasons idea above and of the suggestions about seasons below.

Suggested for the stages, not confirmed:
- Four stages, each announced by the plant itself: seedling (small first leaves), growing (they wither, the real leaves come), flowering (buds), fruit. Plants without flowers or fruit have fewer.
- The changes belong to the species, so all its seeds have the same ones: what the first try teaches helps with the next.
- More changes make a harder plant. The soil never changes, and needs stay within what the planet allows.
- A change comes slowly, after the new stage can be seen, so a mild sign comes long before any harm.

**The user's doubts**
- Letting the system decide when needs change, the planet what and the plant how much: not logical, felt like a gimmick. Dropped.
- It could become a game of only reacting: nobody would guess that a plant needs less light on Wednesdays.
- People writing guides for alien plants sounds fun, but maybe only in theory.

**Suggested**
- Phases the player can see: seedling, growing, flowering, fruit. The change hangs on the phase, never on the calendar.
- One or two knobs change at a time. Easy plants change once, hard ones twice or more. The soil stays the same for life.
- The changes should make sense as a story, not be random numbers: first it drinks from the soil, then from the air; shade when young, sun when grown; cool until it flowers, warm for the fruit.
- The change comes gradually, so the first mild sign is a warning.
- The planet's temperature range then gets a meaning: the young plant may want the cold end and the older one the warm end.
- **With seasons:** a plant's life follows the year of its home. It sprouts in one season and flowers in another, so its phases and the seasons go together. The case has to give it the year it would have had.
- The planet's seasons are shown from the start, as numbers and icons, not as text. Hidden: in which season the plant sprouts, and its exact values.
- Difficulty is how far apart the seasons are. A planet with hardly any seasons is easy.
- Regions (coast, heights, near the pole) give plants of one planet different years. A second step, after the seasons alone work.
- Missing it costs flowers or fruit, not the plant's life.
- Plants of one planet want similar things, so only the first one is a mystery.
- It has to be fun alone. Guides by players are a bonus, never needed.
- **Conflict to solve:** needs that change only work if a plant lives through several visits. At the present speed a herb is grown in about 5 real hours, between two visits. Solved by the pace of 2026-12-26: 3 to 7 real days per plant.

**Special rules, kept for later** (names are only for these notes). The user doubts that they fit the structure we have; perhaps for a rare system

| Rule | What you see | What it needs |
|---|---|---|
| The rest | It stops growing and folds its leaves, as if it were dying | To be left alone, dry and cool, until it wakes |
| Feast and drought | The stem swells after water, then creases | To dry out fully before the next watering |
| Open and closed | The leaves open and close in phases | Light while open, dark while closed |
| The helper | Flowers stand open | To be brushed with the cursor, or no fruit comes |
| Hates change | It droops after a knob is turned far | Small steps |
| Company | It leans toward or away from the next case | A certain kind of neighbour, or none |

**Looked at and set aside**
- Changes in care that come from planet labels ("One rainfall a year", "Forty-year winters"): clunky, and such long times don't fit the time a plant lives in the game (user, 2026-12-24).
- Signs that mean something else in each system: clunky, a sign has to make sense by itself. Why would cracks in a stem mean anything other than too little water or humidity?
- The same sign being normal in one system and bad in another: still felt weird to the user.
- Very alien signs that remind of nothing (the user's idea): would make the start even blinder.

# Money
Discussed 2026-12-24, for the version with other players. It is about paying for the project; inside the game there is still no money.

**Decided**
- It is a niche, weird shared experiment, not a business meant to support a team. It should at least pay for itself.

**Suggested**
- Free to play, with a one-time supporter purchase (case styles, garden backgrounds) that never touches discovering. No ads, paid packets, extra cases or subscription.
- Before building the online part: one small solar system with 5 to 10 friends.
- A first season with a planned end, instead of a promise to run forever. The user: feels safer, but they wonder if the generator could give enough variety to go on indefinitely (open).

# Open questions
- **How many plants per planet?** With three cases, two weeks and 3 to 7 days per plant, one player can finish about 6 to 12 plants per system.
- **Few players:** is it still fun for five people, or alone?
- **The clear ending:** the letters S to D are a stand-in. Only the player who grew the plant sees them (user, 2026-12-26). A better idea than marks is wanted.
- **Do single seeds feel right?** Being tried since 2026-12-27, also that a dead plant's seed is lost.
- **More information about planets:** to be worked out later. Now: temperature range, distance to the star, luminosity.
- **No plant wants it below 0° (for later, user, 2026-12-30).** The temperature slider reaches −20°, but the coldest-loving plants want about 1°, so everything below is too cold for all of them. The coldest planets go from −8 to 10° (`RANGE` in `game/src/game/planets.ts`), and what a plant wants is kept between 1 and 39° (`prototype/wireframe/kinds.js`). Plants for real frost need both to be colder. It changes how plants are made, so first on a test page.
- **Tending** (pruning and so on): kept as an idea, as long as it stays simple.

# Decided against
| Idea | Why |
|---|---|
| Trading, money, currency, a seed shop | Not this game |
| Planets that open one after the other as players discover plants | The planet should be the player's choice |
| Small expeditions, each with its own catalogue | Would undermine the feeling of everyone exploring together |
| Seeds handed out every day | They pile up, and visiting becomes a duty |
| Packets with several seeds of one plant | Most plants reach full growth, so the other seeds were left over (user, 2026-12-27) |
| Planting a seed again after its plant died | The user said no (2026-12-27) |
| Keeping it secret that the plant of your seed has been discovered | The player has to know before planting it |
| Hiding a planet's pictures, or showing only outlines, until the player has planted something from it | A forced limit just to solve one problem, not elegant |
| Showing in the catalogue that someone is growing an undiscovered plant right now | The user said no; the percentage is enough |
| Free text for plant names | Somebody would have to moderate it |
| Hiding a discovered plant in the catalogue until it has a name | Weird edge cases, too complicated (user, 2026-12-27). It is shown as "Unnamed"; in the simulation half are named within a day |
| Latin names made by the game, with the discoverer's username in them | Usernames need moderation too, and combining words is more fun |
| Giving out an unknown plant for only two days, or opening a few unknown plants per day | The last ones open too late: systems were hardly ever completed in time (simulated) |
| Written field notes about a seed | Too specific, and no generated text in the game |
| Showing what a plant wanted, or a picture of the perfect plant | Takes away the reason to try again |
