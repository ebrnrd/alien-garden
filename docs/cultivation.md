Design for growing plants in cases. Builds on [[genetic_system]] and [[plant_generator]].
Prototype: `prototype/cultivation/index.html` (open it in a browser, no build step; it loads `prototype/shared/plant-engine.js`). It has the cases, knobs, happiness, growth, health and death, the daily offer, harvesting, a speed control and skip buttons, a "Show hidden values" debug view, the Notebook, and saves to localStorage. Not in it yet: stress shown on the plant (drooping, flowers closing), the cross-genome notebook filter, and the "Not used for now" knobs. All numbers are first guesses to tune.

# The loop
1. Pick seeds from the daily offer (or from your own harvest).
2. Plant a seed in a case and set the case's knobs.
3. Leave. The plant grows in real time while you're away.
4. Come back, read its happiness and how it looks, and adjust the knobs.
5. A grown, happy plant gives seeds of its own genome, so you can grow it again with what you learned.

The player never waters or tends anything by hand. Their only tools are the case settings and the choice of seed. Over time they learn to read the genome and predict good settings before planting.

# Cases
A case holds one plant and has one knob per need. Each knob tests exactly one gene feature, so "I turned this knob and happiness moved" teaches the player about one locus.

**Knobs are discrete: one position per gene band.** Fine sliders made guessing harder, so each knob is "pick one of N".

| Knob | Gene feature | Positions |
|---|---|---|
| Temperature | `CLIMATE.optimum` | 7: 5, 10, 15, 20, 25, 30, 35 °C |
| Water | `WATER.need` | 5: 50, 100, 200, 400, 800 ml/day |
| Light | `LIGHT.need` | 4: shade, partial, bright, blazing |
| Soil additive | `SOIL.mineral` | 5: none, iron, sulfur, copper, crystal |

**Not used for now:** `SOIL.pH` and `LIGHT.dayLength`. They stay in the genome but count as a perfect fit (1) in every case, so they behave as silent genes. They can come back later as unlockable knobs.

# Fit per need
Fit depends on how many steps the knob is from the plant's band. The tolerance gene says how much the plant forgives being off:

| Tolerance | Right band | 1 step off | 2 steps off | 3 steps off |
|---|---|---|---|---|
| narrow | 1.0 | 0.2 | 0 | 0 |
| medium | 1.0 | 0.5 | 0.1 | 0 |
| wide | 1.0 | 0.8 | 0.4 | 0.1 |

`CLIMATE.tolerance` sets the temperature row. `WATER.storage` (none, some, succulent) sets the water row. Light uses medium for every plant until a light tolerance feature exists.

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
| 60 % | about halfway: leaves, no flowers |
| 80 % | flowers, just about fruit |
| 90 % and up | fully mature, with fruit |

(`ceiling = (H - 0.3) / 0.6`, clamped to 0–1.)

How big a plant got is the score of an attempt: "this one reached flowers" means the player was close.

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
| all four needs right | all mature and live on |
| temperature 1 step off | none mature; a third (wide tolerance) live on, the rest die after about 3 days, about 60 % grown |
| temperature 2 steps off | all die after about 1.3 days, about 37 % grown |
| wrong mineral only | all die after about 1.8 days, about 44 % grown |
| default knobs, untouched | almost all die after about 1 day, about 34 % grown |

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
- The need loci have small allele spaces (`CLIMATE` 21, `WATER` 15, `LIGHT` 4 used, `SOIL` 5 used), so familiar need genes come back naturally in random offers. Visual loci have hundreds of alleles, so to make familiar looks come back too, about 1 packet per offer shares a few visual alleles with a plant the player has already grown.
- The first day's offer leans toward easy genomes (wide tolerance, no mineral need) so the first plants are forgiving.

## Harvest
A plant that reaches full growth while thriving (H ≥ 80 %) can be harvested for 5 seeds of its own genome (an exact copy, no breeding yet). Plants with fruit drop them from the fruit; plants without fruit get a plain seed pod at the base, so every plant can be grown again.

This lets the player refine one plant: grow it, note what worked, and grow it again with better settings.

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
| Settings | Temperature, water, light, soil: the ones the plant spent the most time on. |
| Growth reached | A stage word (seed, sprout, young, maturing, mature) with the % in small text. |
| Outcome | Died, uprooted, or alive (in case N). |
| Lifespan | How long it lived, or has lived so far. |
| Planted | Game day and time. |
| Note | Free text written by the player. |

- **Settings history.** Knobs can change at any time, so every change is recorded with its time. The row shows the settings the plant spent the most time on, plus a "changed N×" marker that opens the full timeline. Changes made within 10 game minutes of each other are merged, so dragging a knob through several positions counts as one change.
- **Differences are highlighted.** Any setting that differs from the genome's best attempt is marked. Two rows that differ only in temperature then read as a controlled experiment.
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
| Growth ceiling | 0 at 30 % H, full maturity at 90 % H |
| Thriving (health recovers, harvest allowed) | H ≥ 80 % |
| Health drain below thriving | `2.5 × (0.8 - H)` per day |
| Blend weights | 0.6 min, 0.4 mean |
| Daily offer | pick 2 of 6, 10 seeds per packet |
| Harvest | 5 seeds, needs full growth and H ≥ 80 % |
| Number of cases | 4 to start |

# Open questions
- How many cases, and can the player get more?
- Is there a limit on seeds kept in the inventory?
- When do `SOIL.pH` and `LIGHT.dayLength` come back, and as unlocks for what?
- Should a plant's needs change with age (seedlings more sensitive)? Not for now.
