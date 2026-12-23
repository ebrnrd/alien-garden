How the whole game should feel, and the first version to live with. Builds on [[plant_generation]]; replaces the loop, seeds and shop of [[cultivation]].

# The feeling
- **A slow conversation with a plant.** The player looks in about once a day, sees what changed, adjusts something, and leaves.
- Keeping a plant alive is easy. Bringing it to its full potential is the puzzle, for those who want it.
- The question is "how is it doing?" more than "what is it?". The care marks mean the same on every species, so the player learns to read them once.
- **No trading, no money, no currency.**

# Decided so far
- The controls are knobs and stylised buttons, not lamps and heaters.
- The case shows its climate by itself: frost, heat shimmer, droplets, dimming with dither, soil texture.

# To be tested or discussed
- **Watering by hand or by knob.** The fear is that it becomes a chore. The first version has both.
- **Tending** (pruning and so on): kept as an idea, as long as it stays simple.
- **A garden** where finished plants live on without care.
- **Rotating solar systems** with several planets, as the source of seeds.
- **Online:** a catalogue of discovered plants, how many people grew each, the best score, names. It needs the same seed to always grow the same plant, so the generator has to be frozen or versioned before that.

# Steps
1. Three cases to live with (below).
2. The climate on the glass.
3. Finishing a plant: a score, the garden.
4. Planets.
5. Online.

# Step 1: three cases
Built 2026-12-22, not judged by the user yet. Page: `prototype/home/`, logic: `prototype/shared/case.js`. All numbers are first guesses.

- **Three cases, unknown seeds.** Nothing tells how the plant is doing except the plant. Two cases have a water knob, the third is watered by hand. The first seeds are chosen a little: case 1 gets a herb, case 3 a quick plant that likes moderate or moist soil.
- **Time:** ×15 the real world. With perfect care, on average: a herb 5 days, a geophyte 7, a climber 19, a succulent 32, a woody plant 82. What passed while the page was closed is shown as a short time-lapse.
- **Weakening and recovering** take three times longer than that (`FADE`). Without it, a quarter of the plants in danger died within 2 days.
- **A seedling can't weaken** until it is a quarter grown: it lives on its seed. Otherwise a badly placed seed stops before it shows anything.
- **The diary** keeps a picture, the knobs and a note for every day. For plants that are gone it can tell what they wanted.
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

## Watering by hand
- Hold the button to pour. The soil dries about 4 % a day, faster when it is wet, warm or in dry air.
- Dry soil turns pale from the top down, wet soil turns dark and glistens. All cases show it. A word beside the button says how it feels: bone dry, dry, damp, moist, soaked.

## The guide
Built 2026-12-22 as a wireframe, not judged by the user yet: `prototype/home/guide.js`, the "Guide" button.

- One page per problem (too little and too much of each knob): **the same plant healthy and badly kept**, drawn by the plant generator, with the same numbered spots on both and a few words for each. No long texts, no style of its own yet.
- "Easy to confuse with" links to the page that looks alike and says how to tell them apart. Three example plants, young or grown.
- The drawings show a whole life at the far end of a knob, for a plant of medium tolerance.

**What the drawings show about the care marks**

| Problem | How clear |
|---|---|
| Too dark | clear |
| Too dry (water), air too dry, too wet | readable: bare and small; curled leaves; tiny roots under a big plant |
| Too bright, too cold, soil too poor | hard: all three mostly look "smaller" |
| Too hot | hard: slightly stretched, no flowers |
| Too wet and soil too rich | nearly the same |
| Air too damp | looks healthy |

Most marks are differences in size, and a player with an unknown plant has no healthy one to compare with. Next: one unmistakable sign per problem, one you can see without knowing the healthy plant. Drafted on a test page, see "Signs of trouble" in [[plant_generation]].

## First feedback
2026-12-22, from skipping days:
- Without any hint, leaving the knobs in the middle feels like the best strategy (about two thirds survive that way). Idea: a short field note with every seed about where it was found.
- Wants to replay the time-lapse since the last visit.
- Wants to try the same plant again. Idea: packets of 5 seeds of one plant; ripe fruit refills them.
- Can't read the plants without botany: the guide.

## What to find out
- Can you tell from the plant what is wrong?
- Do you want to come back the next day?
- Is watering a pleasure or a chore after a week?
- Is the speed right?
