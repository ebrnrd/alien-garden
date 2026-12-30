How the whole game should feel, and the first version to live with. The design as a whole, with solar systems, seeds and the catalogue, is in [[game_design]]. Builds on [[plant_generation]]; replaces the loop, seeds and shop of [[cultivation]].

The steps below describe the first prototype (`prototype/home`), where the slow test runs. The game itself is now built in `game/`: [[design_system]].

# The feeling
- **A slow conversation with a plant.** The player looks in about once a day, sees what changed, adjusts something, and leaves.
- Keeping a plant alive is easy. Bringing it to its full potential is the puzzle, for those who want it.
- The question is "how is it doing?" more than "what is it?". The care marks mean the same on every species, so the player learns to read them once.
- **No trading, no money, no currency.**

# Decided so far
- The controls are knobs and stylised buttons, not lamps and heaters.
- The case shows its climate by itself: frost, heat shimmer, droplets, dimming with dither, soil texture.

# To be tested or discussed
- **Watering by hand or by knob.** The fear is that it becomes a chore. The first version had both; since 2026-12-23 all three cases are watered by hand (user). **Decided** 2026-12-26: by hand, without a "Dry the soil" button. Instead the soil is bone dry (0 %) whenever a plant is planted or removed. How fast it dries needs more testing, so that a mistake doesn't take too long to fix. The slow test keeps its button until it ends. **Changed** 2026-12-30 (user): in the game (`game/`) water is a setting like the others, set once with a slider, 0 to 100 %. Nothing dries out any more. The slow test still waters by hand.
- **Tending** (pruning and so on): kept as an idea, as long as it stays simple.
- **Rotating solar systems** with several planets, as the source of seeds: see [[game_design]].
- **Online:** a shared catalogue of discovered plants: see [[game_design]]. It needs the same seed to always grow the same plant, so the generator has to be frozen or versioned before that.

# Steps
1. Three cases to live with (below).
2. The climate on the glass.
3. Finishing a plant: a score, the garden. A first version is built (below).
4. Planets.
5. Online.

# Step 1: three cases
Built 2026-12-22, not judged by the user yet. Page: `prototype/home/`, logic: `prototype/shared/case.js`. All numbers are first guesses.

- **Three cases, unknown seeds.** Nothing tells how the plant is doing except the plant. All three are watered by hand (until 2026-12-23 two had a water knob). The first seeds are chosen a little: case 1 gets a herb, case 3 a quick plant that likes moderate or moist soil.
- **A day in the game takes one real hour** (user, 2026-12-23: waiting a real day was too long; `DAY` in `prototype/home/index.html`). All hours and days in these notes are the game's own, 24 hours to a day. So a night away is 8 to 10 days. To watch: with the very worst care an average herb dies in about 4 days, so in one night.
- **Growing speed:** within those days plants live ×15 faster than real ones, so ×360 in all. With perfect care, on average: a herb 5 days, a geophyte 7, a climber 19, a succulent 32, a woody plant 82. What passed while the page was closed is shown as a short time-lapse.
- **Weakening and recovering** take three times longer than that (`FADE`). Without it, a quarter of the plants in danger died within 2 days.
- **A seedling can't weaken** until it is a quarter grown: it lives on its seed. Otherwise a badly placed seed stops before it shows anything.
- **The diary** keeps a picture, the knobs and a note for every day.
- `?peek` after the address shows the hidden values. "Skip a day" is for testing.

## From knobs to care
| Knob | Range | Middle of the lowest level | One level |
|---|---|---|---|
| Temperature | 0–40 °C | 5 °C | 5 °C |
| Light, humidity | 0–100 % | 12.5 % | 25 % |
| Water (how wet the soil is) | 0–100 % | 10 % | 20 % |
| Soil | gritty, lean, loam, rich, peat | | |

- The best value is the middle of the plant's level, up to a quarter of a level aside, rolled from the seed.
- **Comfort zone:** within 40 % of its tolerance everything counts as perfect. For temperature: 1.2 °C for a picky plant, 2.4 °C for a medium one, 4 °C for a tough one. From there it rises to the edge of the tolerance; past that it is the scale of [[plant_generation]].
- A soil one step away is half as wrong as it gets, two steps away fully wrong.
- **The case follows its knobs over some hours** (3 h for temperature and humidity, 6 h for water). Leaves react within seconds, so otherwise a player could sweep a knob and read off the answer.

## Planet of origin
Built 2026-12-23, the starting guess for every seed, not judged by the user yet. Three facts in real units, no texts:

| Shown | Example |
|---|---|
| Temperature, coldest to warmest | 14 to 36 °C |
| Distance to the star | 1.40 AU |
| Star luminosity | 0.60 L☉ (1 = the Sun) |

- **The light is not told.** The player works it out: light = 50 % × luminosity / distance². The Sun at 1 AU is the middle of the knob, twice as far is a quarter of the light. The game never explains this.
- **The temperature range** is 10 to 30 °C wide: up to 30 on mild planets (around 20 °C), tighter the more extreme the planet is, about 10 on the coldest and hottest. It can go below 0 °C. The plant wants something in the middle 70 % of it, so a wide range is a vaguer hint.
- **Hints, not answers.** The light is up to 25 % away from what the plant wants.
- Humidity, water and soil stay unknown: the plant tells those.
- With the knobs left in the middle about 32 % of plants end up in danger; with the middle of the temperature range and the right light, 15 %.
- For now every seed gets a planet and a star (0.3 to 3 L☉) that fit it. In step 4 the planet comes first and shapes its plants, and more kinds of planet info can come in. A far planet can be hot (think of a thick atmosphere).
- Decided against: written field notes (too specific, and no generated text in the game), and light as a plain percentage.

## Watering by hand
Only in the slow test. In the game water is a slider since 2026-12-30 (user).

- Hold the button to pour. The soil dries about 4 % a day, faster when it is wet, warm or in dry air.
- Dry soil turns pale from the top down, wet soil turns dark and glistens. All cases show it. A word beside the button says how it feels: bone dry, dry, damp, moist, soaked.

## Climate on the glass
In the real front end since 2026-12-29, adapted: [[design_system]], "The laboratory".

Built 2026-12-23, not judged by the user yet: `prototype/shared/climate.js`. Each case shows what its knobs are set to; in the middle of a knob nothing shows.

| Knob | Low | High |
|---|---|---|
| Temperature | below 11 °C a thin frost along the edges, also over the soil, with zigzag lines all around: a few that merge into one, no two alike (user) | above 29 °C the air shimmers, and the plant in it (not the soil: tried, it didn't look like shimmer) |
| Light | below 45 % a dither dims the air behind the plant, least at the top left | above 60 % the top left corner glows, also behind the plant |
| Humidity | below 40 % dust hangs in the air (user) | above 60 % drops on the glass; now and then one runs down |

- **Dimming and glow lie behind the plant only** (user): in front they made it hard to read.
- **The light comes from the top left** (user). Plants that are too dark lean there; before, they leaned to the right.
- First feedback (2026-12-23): fern-like frost was too prominent and cluttered; drops and dust were too big. All three toned down; drops stop at the soil. Dust then got lost in low light: a bit larger again, drawn over the dimming and darker there.
- It follows the knobs at once, not the slower air inside: it shows what the player did, never what the plant wants.
- All effects stay visible while zooming and get larger with the plant (user): drawn again at that size, the dither still 1 px. Replays show the climate too; pictures in the diary and the garden don't.
- With reduced motion switched on in the system, nothing moves.

## The replay
Built 2026-12-23, not judged by the user yet: `prototype/home/replay.js`, the "Replay" button.

- Shows all three cases from the last visit to now: it plays by itself (5 to 12 seconds), and a slider goes to any moment, forwards or back. The knobs show how they stood then and can't be turned; "Back to now" or Esc ends it.
- **A new visit** starts when more than an hour of the game (2.5 real minutes) has passed with the page closed or hidden. "Skip a day" counts as one too.
- **Nothing is filmed.** The page keeps the cases as they were when the player left (about 2 KB) and lives the same hours again, on copies. So it also works after a reload, and for plants removed or replaced since. The real plants are not touched.
- Not built: a replay of a plant's whole life in the diary.

## The guide
Rebuilt 2026-12-23 at the user's request; not judged yet. `prototype/home/guide.js`, the "Guide" button. It used to be sorted by knob, one page per problem, which gave the answer away.

- **It starts from what the player sees.** A wall of close-ups asks "What do you see on your plant?", sorted by where to look: leaves, whole plant, stem, roots, how it has grown.
- **Each page** has a healthy plant beside one that shows the sign, and a plain list, "It could be", of the problems behind it. Nothing else: hints, links to other signs and look-alikes were tried and removed (user, 2026-12-23: too crowded).
- **It never says which problem it is.** Most signs belong to several (see "Signs of trouble" in [[plant_generation]]), so the player compares.
- **Marks of growth** (long thin stems, stunted, few flowers, few roots) have pages too. So does a dying plant.
- Which problem shows what comes from the same table as the game, so the two can't disagree.
- Still a wireframe: no style of its own, few words.

## Zoom
Built 2026-12-23 from the user's idea, not judged yet: `prototype/home/zoom.js`, the "Touch / Zoom" switch at the top and in the garden.

- **One switch for the whole page:** the cursor either brushes the plants or zooms into the one it is over. The choice is remembered.
- **Twice as large, and really finer:** the plant is not enlarged but drawn again at double size. The dither stays 1 px, so there is more of it, and veins and patterns too small for the normal size appear.
- It works on the living plants, during a replay and in the garden.

## Finishing a plant
Built 2026-12-23 from the user's idea, not judged yet. `prototype/shared/grade.js` (the letters), `prototype/home/garden.js` (the rest).

- **Fully grown** means grown and, on plants that bear fruit, the fruit ripe (user, 2026-12-23). Before, it came just as the flowers were closing, the plainest moment. For fruiting plants that adds about 4 days on average. The day line says it in bold, and "Evaluate" appears. "Died on day..." is bold too.
- **Evaluating is final:** the plant moves to the garden and the case is free. If it could be repeated, a player could turn a knob, ask again, and read off the answer.
- **Letters: S, A, B, C, D** (user's idea). Two smaller ones say how it grew and how it is now. Dead plants get none.
- **60 % how it is now:** its strength, times how little is wrong. What it still shows counts, so fixing the knobs just before doesn't help.
- **40 % how it grew.** The first days count least, because the beginning is trial and error (user). An S also needs an S for how it grew.
- **It never tells what the plant wanted,** and there is no picture of the perfect plant (user): trying again should stay interesting. The diary's "What did it want?" is gone for the same reason.
- **The same seed again:** any plant from before, dead ones too, as often as you like. It keeps its name and is counted ("Pinky, try 2"). Later the packets of a planet could decide how many seeds there are.
- **The garden:** all finished plants side by side on one strip of ground, as they looked that day; the cursor brushes them. A click opens the diary. Letters unlock nothing.

Checked with 60 plants and simulated players:

| Player | S | A | B | C | D | dead |
|---|---|---|---|---|---|---|
| Perfect care | 60 | | | | | |
| Second try: right soil, the rest nearly right | 47 | 13 | | | | |
| Fixes the worst problem often | 16 | 38 | 6 | | | |
| Fixes the worst problem now and then | 3 | 32 | 13 | 8 | 4 | |
| Follows the planet, then never touches it | 1 | 2 | 8 | 13 | 25 | 11 |
| The same, but sets everything right at the last hour | 1 | 2 | 9 | 14 | 23 | 11 |

The simulated players always know which problem is the worst, so real ones will do less well.

## The slow test
Set up 2026-12-24. Open `prototype/slow/index.html` with a double-click; no server needed. Code: `prototype/home/visits.js` and `?slow` on the home page.

**Why:** the fun was watching plants grow, not knowing how the next day would be, and having grown them. But after a while the urge to check on them faded. That can come from skipping days, from too little to see per visit, or from novelty wearing off. Only living with it can tell.

- A day in the case is a real day, and no day can be skipped. What plants show and how fast they react was first made for this pace.
- Every plant, whatever its type, takes 3.5 to 6 days with decent care, up to about 8 when mostly left alone (48 simulated plants; 2 of the 16 neglected ones died). In the normal version a woody plant would take 82 such days.
- The seeds planted at the same time are of different types.
- On returning after three hours or more, two questions come before the plants: did you want to open this, and what do you hope to see. Both can be left empty. "Visits" lists the answers to copy.
- "Dry the soil" under each case takes all water out at once (user, 2026-12-24); the diary notes it. Only here.
- **Soil dries three times faster** than in the normal version, about 12 % a day (user, 2026-12-24). Before, soaked soil took ten days to get down to half, longer than these plants live; now about 3.4. Simulated on 24 plants with everything else perfect: watered every day they are outside their tolerance 1 % of the time, every second day 9 %, every third 24 %; none died. At four times it was 3, 19 and 35 %. The normal version keeps the slow drying: a night away is many of its days.
- It has its own plants, diary and garden. The normal version is unchanged.
- **To judge after about a week:** is there still curiosity on day four? What was hoped for, and did it come?

### Result
2026-12-31, from the user's visits and the test data ("Copy test data" on the page), replayed day by day. The replay matches the times of the visits.
- **User:** the pace felt a bit too slow. All three plants got a D, for growth and for the end, which surprised them: they acted on the signs and saw improvement. They often changed most of the settings the guide suggested.
- 12 visits: 8 wanted "Yes", 4 "A little", none "No"; the last two "A little".
- **Left (bulb):** its shoot came out after about 4 days, about 2 with perfect care. Temperature and soil were right on day 2 and moved away again on day 3, while the old signs were still fading (2 to 3 days). Light stayed wrong all along.
- **Middle (succulent):** four to six signs at once from day 2, each with two or three possible causes. Humidity was moved the wrong way, soil was wrong until day 5.
- **Right (woody):** from day 3 everything was right except water. With water right it would have been an A, the other two a C.
- Changes after day 1, net per day: 6 helped, 3 hurt, 4 made no difference.

**Suggested** (Claude, nothing decided): show only the worst one or two problems at a time; let signs fade faster once a setting is right; a shoot within the first day for every plant; 3 to 5 days instead of 3 to 7, and mistakes slow growth less. Water no longer dries by itself in the game.

## The second slow test
Built 2026-12-31 at the user's request: the real game (`game/`) with the changes suggested above, as a private artifact to open on the phone. Awaits the user's verdict; the game itself keeps its rules until then.
- **Decided** (user): no way to skip time; it starts as the ship arrives at a star with three planets, with the simulated players.
- **Only the worst one or two problems show.** The next comes once one of them is solved and has mostly faded. Only a problem that is much worse pushes another aside.
- **Signs come and go within a day** (24 hours at most to come, 20 to go; before up to 72).
- **Every shoot is out within about 15 hours,** whatever its type and care. The rest of the growth takes the rest of the days, and the grown plant is the same.
- **3 to 5 days** instead of 3 to 7. Mistakes slow a plant to three quarters at most, before to half.
- The grades and the difficulty are as they were.
- "Copy test data" in the player's menu copies the plants, every change, and what they showed at each visit.
- Simulated on 60 plants, old and new rules: shoot after at most 86 hours, now 15; all settings right from hour 36, no sign left after 34 hours, now 18; with only the planet's hints 6.1 days, now 4.1. About half of those still get a D: the plants are not easier, only clearer.

## First feedback
2026-12-22, from skipping days:
- Without any hint, leaving the knobs in the middle feels like the best strategy (about two thirds survive that way). Now the planet of origin (above).
- Wants to replay the time-lapse since the last visit: built (above).
- Wants to try the same plant again: built, without a limit (above). Idea for later: packets of 5 seeds of one plant; ripe fruit refills them.
- Can't read the plants without botany: the guide.

## What to find out
- Can you tell from the plant what is wrong?
- Do you want to come back the next day?
- Is watering a pleasure or a chore after a week?
- Is the speed right?
- Does a letter make you want to try the same seed again?
