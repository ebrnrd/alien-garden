Design for growing plants in cases. Builds on [[genetic_system]] and [[plant_generator]].
Prototype: `prototype/cultivation/index.html` (open it in a browser, no build step; it loads `prototype/shared/plant-engine.js`). It has the cases, knobs, happiness, growth, health and death, the daily offer, harvesting, a speed control and skip buttons, a "Show hidden values" debug view, and saves to localStorage. Not in it yet: stress shown on the plant (drooping, flowers closing), the journal, and the "Not used for now" knobs. All numbers are first guesses to tune.

# The loop
1. Pick seeds from the daily offer (or from your own harvest).
2. Plant a seed in a case and set the case's knobs.
3. Leave. The plant grows in real time while you're away.
4. Come back, read its happiness and how it looks, and adjust the knobs.
5. A grown, happy plant gives seeds of its own genome, so you can grow it again with what you learned.

The player never waters or tends anything by hand. Their only tools are the case settings and the choice of seed. Over time they learn to read the genome and predict good settings before planting.

# Cases
A case holds one plant and has one knob per need. Each knob tests exactly one gene feature, so "I turned this knob and happiness moved" teaches the player about one locus.

| Knob | Gene feature | Range (draft) | Bands |
|---|---|---|---|
| Temperature | `CLIMATE.optimum`, `CLIMATE.tolerance` | 0–40 °C, 1 °C steps | 7 bands centred at 5, 10 … 35 °C |
| Water | `WATER.need`, widened by `WATER.storage` | 25–1600 ml/day, log steps | 5 bands at 50, 100, 200, 400, 800 ml |
| Light | `LIGHT.need` | 0–100 %, 5 % steps | 4 bands: shade, partial, bright, harsh |
| Soil additive | `SOIL.mineral` | none, iron, sulfur, copper, crystal | discrete |

Knobs are finer than the bands. A plant is fully happy anywhere inside its band, so the player is looking for a range, not a magic number.

**Not used for now:** `SOIL.pH` and `LIGHT.dayLength`. They stay in the genome but count as a perfect fit (1) in every case, so they behave as silent genes. They can come back later as unlockable knobs.

# Fit per need
For each continuous knob, with `d` = distance from the plant's band centre (in °C, or in doublings of ml for water):

```
fit = 1                                   if |d| <= plateau
fit = 1 - smoothstep(0, falloff, |d| - plateau)   otherwise
```

| Tolerance (from gene) | Temp plateau / falloff | Water plateau / falloff (doublings) | Light plateau / falloff (%) |
|---|---|---|---|
| narrow | ±2 °C / 6 °C | ±0.4 / 1.2 | – |
| medium | ±3 °C / 10 °C | ±0.6 / 1.8 | ±10 / 45 |
| wide | ±5 °C / 15 °C | ±0.9 / 2.5 | – |

`CLIMATE.tolerance` sets the temperature row. `WATER.storage` (low, mid, high) sets the water row. Light uses medium for every plant until a light tolerance feature exists.

Soil additive is a lookup:

| Plant wants \ case has | none | the right mineral | a wrong mineral |
|---|---|---|---|
| none | 1.0 | – | 0.8 |
| a mineral | 0.8 | 1.0 | 0.5 |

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

- **A new plant starts at H = 100 %** (its seed reserves). Every plant gets off to a good start, then drifts to what the case really supports. How fast it falls is a clue in itself.
- `TAU` sets the pace. Draft: `TAU = GROWTH_TIME / 12`, so the player gets several rounds of adjusting before the plant is grown.
- H is shown as a whole percentage.

**Trend arrow:** hidden right after the knobs change. It appears only once the shown percentage has actually changed, and then points in the direction of that change (↑ or ↓). So the player sees the direction only as fast as the number itself moves. Nothing tells them the target before that.

# Growth and health
H drives growth (the generator's 0–1 growth stage) and a hidden health buffer.

| H | Growth | Health |
|---|---|---|
| 40–100 % | grows, at `rate = maxRate * (H - 0.2) / 0.8` | recovers slowly |
| 20–40 % | grows slowly | stays the same |
| below 20 % | stops | drains, faster the lower H is |

Growth speed never jumps: it rises smoothly from 0 at 20 % to full speed at 100 %. At 60 % a plant grows at half speed and takes twice as long to mature; it still gets there. Only below 20 % does growth stop for good.

**A seed that hasn't sprouted can't die.** Below 20 % it just stays dormant ("Dormant seed") until the case suits it better. Health can only drain once the plant has sprouted.

- Health starts at 100 %. **When health reaches 0 the plant dies, permanently.** The dead plant stays in the case as a withered silhouette until the player clears it.
- Draft: at H = 0 % health drains over `1.5 × GROWTH_TIME`, so one bad visit never kills a plant.
- The case shows the growth speed as text ("Growing at 50% speed"), so the player can tell "slow" from "stuck".
- `maxRate = 1 / GROWTH_TIME`, so a plant kept at 100 % grows up in exactly `GROWTH_TIME`.

**The plant shows its own state** (environment expression, see [[plant_generator]]):
- Low H shifts the rest pose: drooping branch and leaf angles, scaled by `1 - H`.
- Flowers open (at growth 55 %) only while H ≥ 50 %, and close again if it drops.
- Fruit set (at growth 80 %) only while H ≥ 60 %.
- Low health drops leaves (reuse the "missing leaf" mechanism, with a higher chance).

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
A plant that reaches full growth while H ≥ 50 % can be harvested for 5 seeds of its own genome (an exact copy, no breeding yet). Plants with fruit drop them from the fruit; plants without fruit get a plain seed pod at the base, so every plant can be grown again.

This lets the player refine one plant: grow it, note what worked, and grow it again with better settings.

Breeding (crossing two plants) is out of scope for now.

# Journal
Each genome the player has grown gets an entry: its glyph string, a picture of the plant at its largest, the best happiness reached, and the knob settings that gave it. This is the seed of the "discovery" idea, local and offline for now.

# Constants to tune
| Constant | Draft |
|---|---|
| `GROWTH_TIME` | 1 day |
| `TAU` | `GROWTH_TIME / 12` |
| Growth speed | 0 at 20 %, full at 100 % |
| Health drains below / recovers above | 20 % / 40 % |
| Blend weights | 0.6 min, 0.4 mean |
| Daily offer | pick 2 of 6, 10 seeds per packet |
| Harvest | 5 seeds, needs H ≥ 50 % at full growth |
| Number of cases | 4 to start |

# Open questions
- How many cases, and can the player get more?
- Is there a limit on seeds kept in the inventory?
- When do `SOIL.pH` and `LIGHT.dayLength` come back, and as unlocks for what?
- Should a plant's needs change with age (seedlings more sensitive)? Not for now.
