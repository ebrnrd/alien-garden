> The game's direction has changed: see [[game_experience]]. No shop and no seed currency any more, and new rules for care and death. This page stays for its ideas and numbers.

Design for growing plants in cases. Builds on [[genetic_system]] and [[plant_generator]].
Prototype: `prototype/cultivation/index.html` (open it in a browser, no build step; it loads `prototype/shared/plant-engine.js`). It has the cases, knobs, happiness, growth, health and death, the daily offer, harvesting with regrowth, the Shop (cases and seeds, paid in seeds), a speed control and skip buttons, a "Show hidden values" debug view, the Notebook, and saves to localStorage. Not in it yet: stress shown on the plant (drooping, flowers closing), the cross-genome notebook filter, and the "Not used for now" knobs. All numbers are first guesses to tune.

# The loop
1. Pick seeds from the daily offer (or from your own harvest).
2. Plant a seed in a case and set the case's knobs.
3. Leave. The plant grows in real time while you're away.
4. Come back, read its happiness and how it looks, and adjust the knobs.
5. A grown, happy plant gives seeds of its own genome, so you can grow it again with what you learned.

The player never waters or tends anything by hand. Their only tools are the case settings and the choice of seed. Over time they learn to read the genome and predict good settings before planting.

# Cases
A case holds one plant and has one knob per need. Cases can be rearranged by dragging them by their header; the plant and knobs move with the case, and cases are numbered by position. Each knob tests exactly one gene feature, so "I turned this knob and happiness moved" teaches the player about one locus.

**Temperature, water and light are fine sliders; soil is a pick.** Each plant has one exact best setting per slider. Knowing the plant's band gets you close (around 92–96 % growth), and finding the exact value gets it to 100 %.

> History: an earlier version had one knob position per gene band ("pick one of N"), because fine sliders made guessing harder. That turned out too trivial: once you knew the band there was nothing left to find. Exact optima (below) give the fine slider something to discover without growing the gene's allele space.

| Knob | Gene features (need · tolerance) | Slider | Band centres |
|---|---|---|---|
| Temperature | `CLIMATE.optimum` · `CLIMATE.tolerance` | 0–40 °C, 1 °C steps | 5, 10, 15, 20, 25, 30, 35 °C |
| Water | `WATER.need` · `WATER.storage` | 35–1130 ml/day, 12 steps per doubling (about 6 % each) | 50, 100, 200, 400, 800 ml |
| Light | `LIGHT.need` · `LIGHT.tolerance` | 0–100 %, 1 % steps | shade 12.5, partial 37.5, bright 62.5, blazing 87.5 % |
| Soil additive | `SOIL.mineral` | 5 choices | none, iron, sulfur, copper, crystal |

The slider ranges reach half a band past the outermost centres, so a plant whose optimum sits at the low or high end can still be matched exactly. Water works in doublings: going from 50 to 56 ml matters as much as from 400 to 450 ml.

**Not used for now:** `SOIL.pH`. It stays in the genome but counts as a perfect fit (1) in every case, so it behaves as a silent gene. It can come back later as an unlockable knob. (`LIGHT.dayLength` was replaced by `LIGHT.tolerance`, which has the same 3 levels, so the allele count and existing genome codes are unchanged.)

## Exact optimum
The gene stores a band (e.g. `CLIMATE.optimum` = mild), not a number. The exact optimum is **band + allele flavour**, the same flavour the plant generator uses for visual genes ([[plant_generator]], "Three layers of variation"): a fixed offset of up to ±0.25 of a band, hashed from the allele. It's then rounded to the slider step, so every optimum can be set exactly.

- A mild plant wants 19, 20 or 21 °C; which one depends on its `CLIMATE` allele and is the same every time that allele shows up.
- So there are two layers to learn: the band gets you close, the allele gets you to 100 %. The allele count doesn't change (`CLIMATE` stays at 21), so familiar need genes keep coming back in offers.
- Individual noise (the generator's third layer) is **not** used: siblings want exactly the same settings. A per-seed offset may come later.

## Fit per need
Distance `d` is measured in bands (temperature: °C / 5; water: doublings; light: % / 25). The tolerance gene sets `T`, the distance at which the plant starts taking damage:

| Tolerance | `T` in bands | Temperature | Water | Light |
|---|---|---|---|---|
| narrow | 0.6 | 3 °C | ×1.5 | 15 % |
| medium | 1.2 | 6 °C | ×2.3 | 30 % |
| wide | 2.0 | 10 °C | ×4 | 50 % |

`CLIMATE.tolerance` sets temperature, `WATER.storage` (none, some, succulent) sets water, `LIGHT.tolerance` sets light.

The fit falls in a straight line from 1 at the optimum to `F_T = 5/7 ≈ 0.71` at `T`, then twice as steeply to 0 at `2T`:

```
d ≤ T:       fit = 1 - (1 - F_T) * d / T
T < d ≤ 2T:  fit = F_T * (2 - d / T)
d > 2T:      fit = 0
```

`F_T` is chosen so that **one knob exactly at `T`, with everything else perfect, puts the plant right on the thriving line** (H = 80 %). Inside `T` the plant lives but can't grow fully. Past `T` it slowly dies. Several knobs off at once add up, so they cross the line sooner. That's on purpose for now; the system is lenient enough.

Examples, medium tolerance temperature, everything else perfect:

| Off by | Fit | Target H | Grows to |
|---|---|---|---|
| 0 °C | 1.00 | 100 % | 100 % |
| 1 °C | 0.95 | 97 % | 96 % |
| 2 °C | 0.90 | 93 % | 91 % |
| 4 °C | 0.81 | 87 % | 82 % |
| 6 °C (T) | 0.71 | 80 % | 72 %, thriving line |
| 9 °C | 0.36 | 55 % | 36 %, dies |

Soil additive is a lookup:

| Plant wants \ case has | none | the right mineral | a wrong mineral |
|---|---|---|---|
| none | 1.0 | – | 0.6 |
| a mineral | 0.7 | 1.0 | 0.3 |

# Happiness
**Target** from the fits:

```
target = 0.6 * min(fits) + 0.4 * mean(fits)
```

The worst need dominates, but every knob moves the number a little, so each experiment tells the player something.

**Displayed happiness H** eases toward the target slowly:

```
H += (target - H) * (1 - exp(-dt / TAU))
```

- **Seed reserves:** a new plant's H stays at 100 % until it reaches 25 % growth (about 6 hours). Every seed sprouts into a small plant, so every attempt gives something to look at and compare. Then H drifts to what the case really supports. How fast it falls is a clue in itself.
- `TAU` sets the pace. Draft: `TAU = GROWTH_TIME / 12`, so the player gets several rounds of adjusting before the plant is grown.
- H is shown as a whole percentage.

**Hidden from the player:** the case does not show H, the arrow or a growth bar. The player reads the plant itself (how far it grew, whether it dies). The prototype shows them only with "Show hidden values" on.

**Trend arrow (debug view only):** hidden right after the knobs change. It appears only once the shown percentage has actually changed, and then points in the direction of that change (↑ or ↓). So the player sees the direction only as fast as the number itself moves. Nothing tells them the target before that.

# Growth and health
Each attempt should feel like a failure that gets a bit better than the last, until one plant is healthy and stays alive for good. So happiness sets **how far** a plant can grow, and only a thriving plant survives.

**Growth ceiling.** The plant grows at full speed (`1 / GROWTH_TIME`) up to a ceiling set by its current H, then stops. It never shrinks.

| H | Plant can grow up to |
|---|---|
| 30 % or less | stays a sprout |
| 60 % | 43 %: leaves, no flowers |
| 80 % | 72 %: flowers, no fruit yet |
| 90 % | 87 %: fruit |
| 92 % | 90 %: **fully grown**, can be harvested |
| 95 % | 94 % |
| 99 % and up | 100 %: **perfect growth** |

(`ceiling = (H - 0.3) / 0.69`, clamped to 0–1.) A plant is **fully grown** from 90 % growth: it can be harvested. **Perfect growth** (100 %) needs H ≥ 99 %, not exactly 100 %: H only approaches its target, it never quite reaches it, so a perfect case still has to count as perfect.

How big a plant got is the score of an attempt: "this one reached flowers" means the player was close, "this one reached 96 %" means one knob is a degree or two off.

**Health.** At or above 80 % H the plant is **thriving**: health recovers and it can live forever. Below 80 %, health drains, faster the further below: `2.5 × (0.8 - H)` per day.

| H | Dies after about |
|---|---|
| 70 % | 4 days |
| 60 % | 2 days |
| 40 % | 1 day |
| 0 % | half a day |

- Health starts at 100 %. **When health reaches 0 the plant dies, permanently.** The dead plant stays in the case as a greyed-out silhouette until the player clears it.
- Knobs can be changed at any time with no cost, for now. If players keep one plant alive by endless tweaking, change shock (each knob change costs health) is the planned fix.

Results of a simulation of 1,500 random genomes over 6 game days:

| Case settings | Result |
|---|---|
| all four needs exact | all reach perfect growth and live on |
| temperature 1 °C off | all live and are fully grown, but none perfect: they stop at about 96 % |
| temperature 2 °C off | all live; they stop at about 90 % |
| temperature 5 °C off (one band) | two thirds live (medium and wide tolerance), stopping at about 82 %; narrow ones die after about 1.6 days, about 39 % grown |
| temperature 10 °C off | a third live (wide tolerance, right on the thriving line), stopping at about 73 %; the rest die after about 1.4 days |
| temperature, water, light at their band centres | all live, about 94 % grown; only 1 % happen to be exact on all three |
| temperature, water, light each one step off (1 °C, one water step, 3 %) | all live, about 94 % grown |
| wrong mineral only | all die after about 2.5 days, about 45 % grown |
| default knobs, untouched | 15 % live (about 69 % grown); the rest die after about 1.4 days, about 36 % grown |

A third of plants have their exact temperature optimum on the band centre; the rest are 1 °C off it.

**The plant shows its own state** (built: `setStress` in the plant engine). Stress signs are things no gene produces, or show as a change over time, so a sick plant never looks like a healthy plant of a droopy species.
- **Slump (happiness):** below 80 % H, stems bend towards the ground (more towards the tips, less for thick stems) and leaves turn down. Full slump at 20 %. Reversible.
- **Fallen leaves (health):** each leaf has a fixed health threshold, lowest (oldest) leaves first, with some per-individual randomness. Leaves first dither, then fall and lie on the ground under where they grew. Thresholds run from 90 % down to 10 % health.
- **Dithered dieback (health):** dying parts are drawn as a black/white checkerboard (1 plant unit cells). Below 70 % health, stems die back from the tips inward, branches faster than main stems, with their knots and thorns. The bulb dies last. A dead plant is fully dithered (also in the Notebook pictures).
- **Flowers and fruit need health:** the share of flowers shown runs from none at 75 % health to all at 100 %; for fruit from none at 90 % to all at 100 %. Each flower and fruit has its own fixed threshold, so the same ones go first and come back last as the plant recovers.
- Still to do: per-need symptoms (e.g. water → slump, temperature → leaf curl), and fallen fruit.

So an experienced player can read a plant's state from its look, without the number.

# Time
- Real-time clock. On return, the game catches up on the time that passed. The knobs can only change while the player is there, so the time away has constant settings: H has a closed form (`H(t) = target + (H0 - target) * e^(-t/TAU)`) and growth and health can be integrated in fixed steps cheaply.
- Every duration is derived from one constant, `GROWTH_TIME`. First guess: 1 day. The prototype gets a speed slider (1 day ↔ 5 minutes) so this can be decided by playing.

# Seeds (proposal)
Two sources, both simple.

## Daily offer
Every day the player is shown a few seed packets (draft: 6) and picks some of them (draft: 2). Packets they don't pick are gone the next day.

- **Each packet shows its genome** as a glyph string before it's picked. This is where pattern recognition pays off: a player who has learned that a certain `CLIMATE` glyph means "likes the cold" can pick a seed they already know how to grow, or one with a look gene they're curious about.
- **Each packet holds 10 seeds of the same genome.** Plenty to fail with while learning, and two cases with the same plant and one knob changed is a controlled experiment. That's the most direct way to learn by trial and error.
- The need loci have small allele spaces (`CLIMATE` 21, `WATER` 15, `LIGHT` 12, `SOIL` 5 used), so familiar need genes come back naturally in random offers. Visual loci have hundreds of alleles, so to make familiar looks come back too, about 1 packet per offer shares a few visual alleles with a plant the player has already grown.
- The first day's offer leans toward easy genomes (wide temperature, water and light tolerance, no mineral need) so the first plants are forgiving.

## Harvest
A fully grown plant (90 % growth or more) that is thriving (H ≥ 80 %) can be harvested for seeds of its own genome (an exact copy, no breeding yet). The number of seeds depends on its growth at the moment of harvest: 2 from 90 %, 3 from about 93 %, 4 from about 97 %, and always 5 at perfect growth. The button doesn't say how many; the player finds out. So harvesting early is a choice: fewer seeds now, or wait and tune for perfect. Plants with fruit drop them from the fruit; plants without fruit get a plain seed pod at the base, so every plant can be grown again (the pod is not drawn yet).

This lets the player refine one plant: grow it, note what worked, and grow it again with better settings.

**Regrowth.** Harvesting picks all the flowers and fruit. They grow back over the plant's **regrow time**, but only while it is thriving: flowers come back over the first half, fruit over the second, in a fixed order per organ (the same order used when health hides them). When everything is back the plant can be harvested again, so a healthy plant is a steady seed source. The case says "harvested, growing back" meanwhile; how far along it is shows only on the plant (and in the debug view).

Regrow time is a hidden trait of the `FRUIT` allele (hashed, like the allele flavour): **fast** (`GROWTH_TIME / 4`), **normal** (`/ 2`) or **slow** (`GROWTH_TIME`), a third each. It is the same every time that allele shows up, so the player can learn it. It isn't its own feature, so existing genome codes don't change; it could become a real `FRUIT` feature later.

## Inventory
One packet per genome: seeds of a genome the player already holds (from an offer, a harvest or the shop) join its packet. Packets don't record where the seeds came from.

# Shop
Seeds are the currency. In the Shop tab the player picks what to buy, then **chooses which of their seeds pay for it**: a count per packet (with a "Fill" button that pays from the biggest packets first). The Buy button unlocks when the chosen seeds add up exactly to the price.

- **Cases.** A new case costs 20 seeds, and each one after costs 1.5× the last (rounded to 5): 20, 30, 45, 70, 100…
- **Seeds.** Any genome the player has ever owned (taken from an offer, harvested or bought) can be bought back for **10 seeds per seed**, of any other genome. The player sets the quantity. Seeds of the genome being bought can't pay for it.

Seeds are deliberately expensive to rebuy: harvesting a healthy plant is the cheap way to get more, the shop is how a lost genome comes back.

Breeding (crossing two plants) is out of scope for now.

# Notebook
The place where the player gathers what they've learned. **Every planted seed is recorded**, failures included: "at 10 °C it got to young, at 15 °C it got to maturing" is what tells the player which way to turn a knob. Keeping only the best attempt would throw that away. A record is tiny (genome, a few numbers, settings), and the plant picture is redrawn from the genome, so nothing heavy is stored.

## Layout
- **One entry per genome** (one per seed packet): the genome code, a picture of the best plant so far, the number of attempts and the best result.
- **Opening an entry** lists all its attempts, best first.
- It's a separate view (a "Notebook" tab next to the cases). It replaces the earlier "journal" idea.

## One attempt
| Field | Notes |
|---|---|
| Picture | The plant at the largest size it reached. Greyed out if it died. |
| Settings | Temperature, water, light, soil: for each one separately, the value the plant spent the most time near (within 1 °C, one water step, 3 % light). |
| Growth reached | A stage word (seed, sprout, young, maturing, grown, perfect) with the % in small text. |
| Outcome | Died, uprooted, or alive (in case N). |
| Lifespan | How long it lived, or has lived so far. |
| Planted | Game day and time. |
| Note | Free text written by the player. |

- **Settings history.** Knobs can change at any time, so every change is recorded with its time. The row shows the settings the plant spent the most time on, plus a collapsible timeline ("changed N×"): one step chart per knob, time across, the knob's range up the side with the band centres as reference lines. Changes made within 10 game minutes of each other are merged, so dragging a knob through several positions counts as one change.
- **Differences are highlighted.** Any setting that differs from the genome's best attempt by more than the grouping range above is marked. Two rows that differ only in temperature then read as a controlled experiment.
- **Live rows.** An attempt is added at planting and updates while the plant lives. It's closed when the plant dies or is uprooted.
- **Growth reached** is shown here (and not on the case) because it's a record of a finished or ongoing attempt, not a live gauge to tune against.

## Later: across genomes
A filter by gene: click one locus value (say a `CLIMATE` code) and see every attempt of every genome that shares it. If all of them did well at 10 °C, the player has decoded that gene. Designed for, not built yet.

# Constants to tune
| Constant | Draft |
|---|---|
| `GROWTH_TIME` | 1 day |
| `TAU` | `GROWTH_TIME / 12` |
| Seed reserves | H held at 100 % until 25 % growth |
| Growth ceiling | 0 at 30 % H, perfect growth at 99 % H |
| Fully grown | 90 % growth |
| Tolerance `T` (bands) | narrow 0.6, medium 1.2, wide 2.0 |
| Fit at `T` | 5/7, so one knob at `T` gives H = 80 % |
| Optimum flavour | ±0.25 band, rounded to the slider step |
| Thriving (health recovers, harvest allowed) | H ≥ 80 % |
| Health drain below thriving | `2.5 × (0.8 - H)` per day |
| Blend weights | 0.6 min, 0.4 mean |
| Daily offer | pick 2 of 6, 10 seeds per packet |
| Harvest | 2–4 seeds from 90 % growth, 5 at perfect; needs H ≥ 80 % |
| Regrow time after harvest | `GROWTH_TIME` × ¼, ½ or 1 (from the `FRUIT` allele); only while thriving |
| Number of cases | 4 to start |
| New case | 20 seeds, ×1.5 each time |
| Rebuying a seed | 10 seeds each |

# Open questions
- How many cases should a player end up with? (Bought in the Shop, the price rises 1.5× each time.)
- Is there a limit on seeds kept in the inventory?
- When does `SOIL.pH` come back, and as an unlock for what?
- Should a plant's needs change with age (seedlings more sensitive)? Not for now.
