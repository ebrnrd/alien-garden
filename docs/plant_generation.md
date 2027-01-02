Design for the new plant generation system. Replaces the generation logic of [[plant_generator]]; the original notes are in [[plant_system_rework]]. Design only: nothing here is implemented yet.

From [[plant_generator]] we keep the 2D front view, plants on a white background, touch physics, and two proven ideas:
- **Keyed randomness:** every random choice is a hash of what it belongs to, never a shared random stream, so changing one trait doesn't reshuffle the rest of the plant.
- **Few, clearly different levels per trait,** so players can learn what a trait does.

The old genome (loci, allele codes, permutations) is not kept; the new genome will be designed later.

# Art direction
The style is **digital-organic**: organic shapes and generative patterns, drawn in crisp, hard pixels.
- **Shapes come from math, the drawing is hard pixels.** No stored sprites, no soft edges, no half-transparent marks. Pixels are fine: 1 screen pixel. Bigger pixels read as "pixel art", which isn't the look.
- **Every plant needs two leaf colours: one dark and one light.** Leaves can't be drawn without both. There are no tones in between: every shade is a dither, a mix of dark and light pixels. So a colour choice is always a **pair**, and the two must be far enough apart in brightness for patterns and shading to show.
- **The dither grid is fixed to the screen.** When a leaf sways, its shape moves and turns but the dots stay where they are. This is a deliberate part of the look.
- **Leaves:** no white outline. The only line is a thin edge in the dark colour. See [How a leaf is drawn](#how-a-leaf-is-drawn).
- **Stems:** the same look as leaves: two colours, a pattern on some, dithered shading, a thin edge in the dark colour. Woody stems have their own colours, mostly dark. See [Drawing stems](#drawing-stems).
- **Line width never changes** with the size of the part.
- Prototypes: `prototype/plant-lab/` (the whole generator from the habitat, with the new leaves, stems, flowers, fruit and roots, growing and touchable), `prototype/leaf-style/` (the leaf look, on the real leaf renderer `prototype/shared/leaf-render.js`), `prototype/leaf-shapes/` (the leaf sheet), `prototype/leafy-stems/` (new leaves on real stems: how big, how many, where), `prototype/stem-style/` (the stem look, on `prototype/shared/stem-render.js`), `prototype/flower-style/` (the flower study, see [Flowers](#flowers)), `prototype/fruit-style/` (the fruit study, see [Fruit](#fruit)), `prototype/root-style/` (the root study, see [Roots](#roots)). The plant lab and leafy-stems draw whole plants with `prototype/shared/plant-view.js`.

Flowers take their hue from the stem (see [Colour](#colour)). Fruit uses the same rule, rolled on its own (see [Fruit](#fruit)).

# Goals
- **Every plant is alien.** There is no split between Earth plants and alien plants, in the design or in the code. Some plants look close to Earth plants because chance made them so, others look strange. "Alien" is a feeling the player gets, never a category the generator picks.
- **Hard-code as little as possible.** Chance and nudges decide; the only fixed rules are the ones that define a type.
- Plants still follow a logic the player can recognise: leaves, stems, flowers, branches growing from a main stem, habitats shaping looks the way real botany does. That shared logic is what makes strange plants readable.
- **Randomness stays essential.** Influences change the odds, they never decide the result. Two plants from the same habitat should still look clearly different.
- Players can **apply real-world plant knowledge** to plants they've never seen: a plant whose traits resemble a cactus probably wants what a cactus wants.

## Coherence rule
- **Wild plants** (made by the generator) are mostly coherent: their looks match their habitat. Weird wild plants still appear, just more rarely. Every step of the pipeline keeps a minimum chance for unlikely options.
- **Bred plants** mix their parents' traits freely and may be incoherent (for example a needle-leaved plant that wants hot, humid air). This is fine: the player's cases can recreate any habitat.
- So for the player: **a wild plant's looks are a reliable hint about its needs; a hybrid's might not be.**
- Care needs always come from the habitat genes, never from the looks.

# Pipeline
```
(Planet) → Habitat → Growth type → Body plan → Organs → Details
 later      care +     woody, herb,   size, stems,   leaves,    flowers,
            context    climber,       branching      roots,     fruit,
            variables  succulent,                    stems      motion
                       geophyte
```
- Each step can be influenced by any earlier step, never by a later one.
- Every influence is a **weight**, not a rule. The only hard rules are the ones that define a type (see [Hard rules](#hard-rules)).
- **Habitat is part of the genome**, so it's inherited when plants are bred.
- **Habitat generation is its own module**, called first by the plant generator:
  ```
  Habitat generator: constraints (optional) → habitat genes
  Plant generator:   habitat → type, body, organs…
  ```
  Today the constraints are empty and the habitat generator uses its default weights. It can be tested alone (generate thousands of habitats, check the mix). Later a planet passes in ranges and biases without changing anything downstream. The plant generator doesn't care where a habitat came from: rolled, inherited, hand-made, or from a planet. A first trial of planets, with recipes and colours laid over the generator from outside, is in `prototype/planets/` (see [[game_design]], "Planets from recipes").

## How influences combine
Used at every step, not only for types:
1. Each option has a **base weight**.
2. Every influencing variable **multiplies** the weights (1 = no opinion).
3. The product (base weight included) is softened with the **rule strength** exponent: `weight ^ 0.5` by default. Without it, many multipliers in a row produce extremes.
4. Every option keeps a **floor** (2% for types) after normalizing, so rare oddities stay possible.

Because the base weight is softened too, a base weight needs to be about squared to have the effect it would have alone (base 4 against 1 gives 2 against 1).

Rule strength and the floor are the two **weirdness dials**. Planets will later be able to change them (an extreme world loosens the rules).

# Habitat
Two kinds of variable:
- **Care variables:** each is a knob on the case. The player must match them, and they also shape the plant's look.
- **Context variables:** they only shape the look and the type. No knob.

## Care variables
Each has an **optimum** (a band, plus an exact value inside the band, as in [[cultivation]]) and a **tolerance** (narrow, medium, wide).

| Variable | Levels | Meaning |
|---|---|---|
| **Temperature** | frigid, cold, cool, mild, warm, hot, scorching | Air temperature |
| **Water** | arid, dry, moderate, moist, waterlogged | How wet the soil stays |
| **Humidity** | dry air, moderate, humid, saturated | Moisture in the air, separate from soil water |
| **Light** | deep shade, partial, bright, blazing | Light intensity |
| **Soil** | gritty, lean, loam, rich, peat | Soil texture: drainage and nutrients |

The case has five knobs, one per care variable. Humidity is new compared with [[cultivation]].

Changes from the old system:
- **Soil is texture instead of minerals.** Most real-world care knowledge lives here (cactus mix, bark for orchids, peat for bog plants), and it ties directly to roots. Minerals and pH can come back with planets.
- **Day length is dropped** for now. Its real role (triggering flowering) overlaps with seasonality; it fits the planet layer better (for example tidally locked worlds).

## Context variables
| Variable | Levels |
|---|---|
| **Seasonality** | none, dry rest, cold rest |
| **Niche** | open ground, understory, rocky, wetland, perched |

**Niche:**
- **open ground:** sun and wind, nothing to climb on.
- **understory:** under a canopy, little light, sheltered.
- **rocky:** cliffs and crevices, windy, poor soil.
- **wetland:** marsh, shore, shallow water.
- **perched:** living on other plants (epiphytes: orchids, bromeliads).

Niche replaces a separate wind/exposure variable. Its care effects already go through light, water and soil, so it needs no knob.

## Seasonality
Kept lenient on purpose, since it risks complicating the game loop.

- **Each plant has its own clock.** There is no global season or calendar. A seasonal plant cycles: grow → flower → rest → regrow, starting when it's planted.
- **Resting is automatic.** The plant shows its rest (see each type's rest behaviour) and comes back by itself, even if the player does nothing.
- **Reward, don't punish.** The player can optionally recreate the rest conditions for a bonus (more flowers, more seeds, a stronger plant):
  - **dry rest:** lower the water;
  - **cold rest:** lower the temperature.
  Real examples: tulips need a cold spell to flower, cacti a dry winter.
- **The only penalty** is mild and real: lots of water during rest slowly rots bulbs and tubers.
- In the case this needs a way to say "it's the rest season now", for example a second set of knob values used while the plant rests. It can be unlocked later; the basic cycle works without it.
- A non-seasonal plant never rests.

If this still feels too complex in a prototype, seasonality can fall back to a purely visual cycle (die back, regrow) with no player action.

Seasonality also gives four survival strategies, which show up in the type templates:

| Strategy | How it survives the bad season | Type |
|---|---|---|
| Hide underground | Dies back to a bulb or tuber | Geophyte |
| Store water | Stays green, slows down, shrivels a bit | Succulent |
| Drop leaves | Bare branches, then new leaves | Woody (deciduous) |
| Die and leave seeds | Annual | Herbaceous (parked, see [Parked](#parked)) |

## Generation chain
Rolling each variable independently would make impossible habitats (waterlogged soil, rocky niche, desert heat). So the habitat is generated in order, each step biased by the earlier ones:

```
Temperature → Seasonality → Water → Humidity → Niche → Light → Soil
```

Examples of biases (all weights, not rules):
- Cold rest is likely only when temperature is cool or colder; dry rest when warm and dry.
- Humidity follows water and temperature: hot and moist is probably humid.
- Wetland needs moist or waterlogged soil; perched wants humid air.
- Light follows niche: understory pulls toward shade, open and rocky toward bright.
- Soil follows water and niche: arid or rocky pulls toward gritty, wetland toward peat.

Odd habitats keep a small chance and produce odd but wild plants. A descriptive name can be derived afterwards for the notebook ("humid understory", "cold rocky slope").

### Chain weights
Every step uses the [combine rule](#how-influences-combine) with **rule strength 0.7** and a **1 % floor**. The habitat chain is stricter than the later steps (0.5): at 0.5, 18 % of habitats had a contradiction (dry soil in a wetland, say), too many for "rarely". At 0.7 about 1 habitat in 10 has one; those are the odd but wild habitats. The floor barely matters here: the softening is what keeps odd pairings possible.

In the tables, rows are levels of an earlier variable and columns are the options being picked. A level that isn't listed has no opinion (all 1).

**Temperature** comes first and has no influences (planets will add them later):

| frigid | cold | cool | mild | warm | hot | scorching |
|---|---|---|---|---|---|---|
| 0.25 | 0.8 | 1.6 | 2.4 | 2.2 | 1.2 | 0.35 |

**Seasonality**, base none 1.8, dry rest 0.6, cold rest 0.6:

| Temperature | none | dry rest | cold rest |
|---|---|---|---|
| frigid | 0.3 | 0.1 | 4 |
| cold | 0.4 | 0.2 | 3.5 |
| cool | 0.7 | 0.4 | 2.5 |
| mild | 1.2 | 1 | 0.8 |
| warm | 1.3 | 1.6 | 0.2 |
| hot | 1 | 2.2 | 0.08 |
| scorching | 0.8 | 2.5 | 0.05 |

**Water**, base arid 0.35, dry 0.9, moderate 2, moist 1.7, waterlogged 0.6:

| | arid | dry | moderate | moist | waterlogged | Reason |
|---|---|---|---|---|---|---|
| **Temp:** frigid | 1.3 | 1.2 | 1 | 0.9 | 1 | Polar deserts, but also tundra bogs |
| cold | 1 | 1 | 1 | 1.1 | 1.2 | |
| cool | 0.6 | 0.9 | 1 | 1.2 | 1.2 | |
| mild | 0.7 | 0.9 | 1.1 | 1.1 | 1 | |
| hot | 1.8 | 1.4 | 0.9 | 0.9 | 0.8 | |
| scorching | 4 | 2 | 0.6 | 0.4 | 0.3 | |
| **Season:** none | 0.7 | 0.8 | 1 | 1.4 | 1.2 | Rainforests |
| dry rest | 2.5 | 2.2 | 1 | 0.4 | 0.3 | |
| cold rest | 1 | 1 | 1.1 | 1.1 | 1 | |

**Humidity**, base dry air 0.7, moderate 1.8, humid 1.4, saturated 0.6:

| | dry air | moderate | humid | saturated | Reason |
|---|---|---|---|---|---|
| **Water:** arid | 5 | 1 | 0.2 | 0.05 | |
| dry | 2.5 | 1.2 | 0.5 | 0.15 | |
| moderate | 1 | 1.2 | 1 | 0.5 | |
| moist | 0.4 | 1 | 1.8 | 2 | |
| waterlogged | 0.3 | 0.9 | 1.8 | 2.2 | |
| **Temp:** frigid | 1.5 | 1.1 | 0.7 | 0.5 | Cold air holds little water |
| cold | 1.2 | 1.1 | 0.9 | 0.7 | |
| warm | 0.9 | 0.9 | 1.1 | 1.3 | |
| hot | 0.9 | 0.8 | 1.1 | 1.6 | Hot and wet is steamy |
| scorching | 1.8 | 1 | 0.6 | 0.5 | |
| **Season:** dry rest | 1.4 | 1 | 0.8 | 0.6 | |

**Niche**, base open 1.4, understory 1.4, rocky 0.7, wetland 0.7, perched 0.7:

| | open | understory | rocky | wetland | perched | Reason |
|---|---|---|---|---|---|---|
| **Water:** arid | 1.2 | 0.2 | 1.8 | 0.02 | 0.3 | No forest, no marsh |
| dry | 1.2 | 0.5 | 1.5 | 0.05 | 0.5 | |
| moderate | 1 | 1 | 1 | 0.3 | 1 | |
| moist | 0.8 | 1.4 | 0.7 | 1.5 | 1.2 | |
| waterlogged | 0.5 | 0.8 | 0.3 | 6 | 0.6 | |
| **Humidity:** dry air | 1.2 | 0.6 | 1.3 | 0.8 | 0.2 | Epiphytes need moist air |
| moderate | 1 | 1 | 1 | 1 | 0.7 | |
| humid | 0.9 | 1.3 | 0.8 | 1.1 | 1.8 | |
| saturated | 0.7 | 1.6 | 0.6 | 1.1 | 3 | Cloud forests |
| **Temp:** frigid | 1.4 | 0.3 | 1.8 | 1 | 0.1 | Above the tree line |
| cold | 1.2 | 0.6 | 1.5 | 1 | 0.3 | |
| cool | 1 | 1 | 1 | 1 | 0.7 | |
| warm | 1 | 1.1 | 0.9 | 1 | 1.3 | |
| hot | 1 | 1 | 1 | 1 | 1.3 | |
| scorching | 1.2 | 0.5 | 1.5 | 0.6 | 0.4 | |

**Light**, base deep shade 0.6, partial 1.2, bright 1.4, blazing 0.7:

| | deep shade | partial | bright | blazing | Reason |
|---|---|---|---|---|---|
| **Niche:** open | 0.1 | 0.6 | 1.4 | 2.2 | |
| understory | 4 | 2 | 0.3 | 0.03 | Under a canopy |
| rocky | 0.2 | 0.7 | 1.3 | 2 | |
| wetland | 0.3 | 0.9 | 1.4 | 1.3 | |
| perched | 0.5 | 2 | 1.2 | 0.4 | Dappled light in the branches |
| **Humidity:** dry air | 0.6 | 0.8 | 1.1 | 1.8 | Clear skies |
| humid | 1.1 | 1.1 | 1 | 0.8 | |
| saturated | 1.4 | 1.2 | 0.9 | 0.6 | Clouds and fog |
| **Temp:** hot | 0.8 | 0.9 | 1 | 1.4 | |
| scorching | 0.5 | 0.7 | 1 | 2 | |

**Soil**, base gritty 0.8, lean 1, loam 1.4, rich 1, peat 0.5:

| | gritty | lean | loam | rich | peat | Reason |
|---|---|---|---|---|---|---|
| **Water:** arid | 4 | 1.8 | 0.6 | 0.2 | 0.02 | |
| dry | 2 | 1.6 | 0.9 | 0.5 | 0.05 | |
| moderate | 0.8 | 1 | 1.2 | 1 | 0.4 | |
| moist | 0.4 | 0.7 | 1 | 1.6 | 1.4 | |
| waterlogged | 0.2 | 0.4 | 0.6 | 1.2 | 5 | Nothing rots, so peat builds up |
| **Niche:** open | 1 | 1.1 | 1.2 | 0.9 | 0.8 | |
| understory | 0.4 | 0.7 | 1 | 2 | 1.2 | Leaf litter |
| rocky | 4 | 2 | 0.5 | 0.3 | 0.3 | |
| wetland | 0.2 | 0.4 | 0.7 | 1.2 | 4 | |
| perched | 2.5 | 1.5 | 0.4 | 0.5 | 1.2 | Bark and moss: airy, fast-draining (orchid mix) |
| **Temp:** frigid | 0.9 | 1.2 | 0.8 | 0.4 | 2 | Slow decay |
| cold | 0.9 | 1.1 | 0.9 | 0.6 | 1.6 | |
| cool | 1 | 1 | 1 | 1 | 1.2 | |
| warm | 1 | 1.1 | 1 | 0.9 | 0.7 | Tropical soils are often poor |
| hot | 1.1 | 1.1 | 1 | 0.8 | 0.5 | |
| scorching | 1.5 | 1.2 | 0.8 | 0.4 | 0.2 | |

### Resulting mix
Simulated over 100,000 habitats:

| Variable | Mix |
|---|---|
| Temperature | frigid 5 %, cold 11 %, cool 18 %, mild 23 %, warm 22 %, hot 14 %, scorching 6 % |
| Seasonality | none 49 %, dry rest 26 %, cold rest 25 % |
| Water | arid 11 %, dry 20 %, moderate 30 %, moist 28 %, waterlogged 12 % |
| Humidity | dry air 24 %, moderate 35 %, humid 28 %, saturated 13 % |
| Niche | open 29 %, understory 24 %, rocky 20 %, wetland 14 %, perched 13 % |
| Light | deep shade 14 %, partial 30 %, bright 32 %, blazing 24 % |
| Soil | gritty 23 %, lean 23 %, loam 21 %, rich 18 %, peat 15 % |

- Mild to warm habitats are the most common, so most plants are easy to start with; frigid and scorching are rare.
- All 175 combinations of temperature, water and niche occur.
- About 10 % of habitats have at least one odd pairing. Each kind stays around 1 %: dry soil in a wetland 0.6 %, waterlogged rocks 0.7 %, arid soil with humid air 1 %, open or rocky ground in deep shade 1.9 %, a hot place with a cold rest 0.8 %, a perched plant in blazing light 1.3 %.

Sample habitats (temperature, seasonality, water, humidity, niche, light, soil), with their type odds:

| Habitat | Likeliest types |
|---|---|
| mild, dry rest, dry, dry air, rocky, blazing, gritty | succulent 60 %, geophyte 20 % |
| hot, none, waterlogged, moderate, wetland, bright, peat | herbaceous 49 % |
| mild, none, moderate, moderate, understory, bright, rich | climber 32 %, herbaceous 28 %, woody 26 % |
| cold, cold rest, moist, saturated, perched, partial, lean | herbaceous 52 % |
| mild, none, moderate, humid, perched, blazing, rich | herbaceous 35 %; odd (perched in blazing light) |

The weights live in `prototype/habitat-sim/sim.js`; run it with Node to print the mix, the odd pairings and the type mix after a change.

### Tolerance
After the chain, each care variable except soil rolls its **tolerance** (narrow, medium, wide; base 1, 2, 1) with the same rule. A habitat that makes it narrower multiplies narrow by 2 and wide by 0.6; one that makes it wider does the opposite.

| Tolerance of | Narrower when | Wider when |
|---|---|---|
| **Temperature** | no rest (tropical plants never meet a cold spell) | cold or dry rest (they live through big swings) |
| **Water** | waterlogged (bog plants need constant wet) | dry rest |
| **Humidity** | saturated, perched | dry air |
| **Light** | deep shade, understory (shade plants scorch) | open ground |

**In the game the planet's difficulty decides how many** (since 2026-12-30): from none narrow and three wide at level 1 to three narrow and none wide at level 5. The table above then only says which ones are likelier. `PlantGen.levelTolerance`, see "Difficulty" in [[game_design]].

The generator rolls it in `PlantGen.genTolerance`; what it does to the plant is in [How care shapes a plant](#how-care-shapes-a-plant).

Soil is a pick, not a slider, so it has no tolerance roll. How wrong a soil is goes by its distance along gritty → lean → loam → rich → peat; first numbers in [[game_experience]].

### Exact optimum
As in [[cultivation]], each slider variable's exact optimum is its band centre plus an offset of up to ±0.25 of a band, rolled from the seed with the variable's key and rounded to the slider step. The band gets the player close; the exact value gets them to 100 %. The scales of the knobs and the comfort zone around the best value are in [[game_experience]].

# Growth types
Five types, by growth form:

| Type | Definition |
|---|---|
| **Woody** | Permanent woody stems that persist above ground year-round |
| **Herbaceous** | Soft, non-woody stems, growing from fibrous roots or seed |
| **Climber** | Very long, thin stems that need support |
| **Succulent** | Stores water in thick leaves, stems or roots |
| **Geophyte** | Survives the bad season underground as a storage organ |

## Habitat → type weights
**Base weights:**

| Woody | Herbaceous | Climber | Succulent | Geophyte |
|---|---|---|---|---|
| 2.2 | 1.4 | 0.9 | 0.6 | 0.45 |

Tuned against the [habitat chain](#generation-chain): the first guesses (1.0, 1.2, 0.8, 0.8, 0.8) gave woody 13.5 % and geophyte 24 %, because many habitats are seasonal and few favour woody plants.

**Multipliers** (W woody, H herbaceous, C climber, S succulent, G geophyte):

| Variable | Level | W | H | C | S | G | Reason |
|---|---|---|---|---|---|---|---|
| **Temperature** | frigid | 0.3 | 1.5 | 0.2 | 0.4 | 1.3 | Too cold for tall woody growth |
| | cold | 0.7 | 1.4 | 0.4 | 0.5 | 1.4 | |
| | cool | 1.2 | 1.2 | 0.7 | 0.6 | 1.2 | Temperate forests |
| | mild | 1 | 1 | 1 | 1 | 1 | |
| | warm | 1 | 1 | 1.3 | 1.2 | 0.9 | |
| | hot | 0.9 | 0.8 | 1.3 | 1.6 | 1 | |
| | scorching | 0.5 | 0.5 | 0.6 | 2.5 | 1.2 | Only water-storing plants cope |
| **Water** | arid | 0.4 | 0.4 | 0.3 | 4 | 1.8 | Storage is the answer to drought |
| | dry | 0.8 | 0.7 | 0.6 | 2.2 | 1.5 | |
| | moderate | 1 | 1 | 1 | 1 | 1 | |
| | moist | 1.1 | 1.2 | 1.3 | 0.3 | 0.9 | |
| | waterlogged | 0.5 | 1.5 | 0.6 | 0.1 | 1.6 | Reeds and rhizomes |
| **Humidity** | dry air | 1 | 0.8 | 0.6 | 1.5 | 1 | |
| | moderate | 1 | 1 | 1 | 1 | 1 | |
| | humid | 1 | 1.1 | 1.4 | 0.6 | 1 | |
| | saturated | 0.9 | 1.2 | 1.6 | 0.4 | 1 | Jungles are full of vines |
| **Light** | deep shade | 0.6 | 1.3 | 1.6 | 0.3 | 0.7 | Climbers escape the shade |
| | partial | 1.1 | 1.2 | 1.3 | 0.6 | 1 | |
| | bright | 1 | 1 | 1 | 1.2 | 1 | |
| | blazing | 0.7 | 0.8 | 0.6 | 2 | 1.2 | |
| **Soil** | gritty | 0.7 | 0.7 | 0.6 | 2 | 1.3 | Drains fast, holds little |
| | lean | 1.1 | 1 | 1 | 1.3 | 1.1 | |
| | loam | 1 | 1 | 1 | 1 | 1 | |
| | rich | 1.1 | 1.3 | 1.3 | 0.5 | 1 | Lush, fast growers |
| | peat | 0.8 | 1.4 | 0.6 | 0.2 | 1.1 | Bogs |
| **Seasonality** | none | 1.1 | 1 | 1.2 | 1 | 0.4 | Geophytes need a bad season |
| | dry rest | 0.9 | 1 | 0.7 | 1.6 | 2.2 | |
| | cold rest | 1.2 | 1.2 | 0.6 | 0.4 | 2 | Deciduous trees, spring bulbs |
| **Niche** | open ground | 1 | 1.4 | 0.5 | 1 | 1.2 | Nothing to climb on |
| | understory | 0.8 | 1.3 | 2.2 | 0.4 | 1 | Home of climbers |
| | rocky | 0.7 | 1 | 0.6 | 2 | 1.2 | Cushions, succulents |
| | wetland | 0.6 | 1.6 | 0.5 | 0.15 | 1.6 | |
| | perched | 0.3 | 1.4 | 0.8 | 1.6 | 0.3 | Orchids, bromeliads, epiphytic cacti |

Seasonality and niche have the strongest multipliers on purpose: with no knob, this is where they matter most.

Rule strength 0.5, floor 2%. Worked examples:

| Habitat | W | H | C | S | G |
|---|---|---|---|---|---|
| **Desert:** hot, arid, dry air, blazing, gritty, dry rest, rocky | 4% | 4% | 2% | **74%** | 16% |
| **Jungle floor:** warm, moist, saturated, deep shade, rich, no rest, understory | 15% | 29% | **50%** | 2% | 4% |
| **Cold meadow:** cold, moderate water and air, bright, loam, cold rest, open | 27% | **35%** | 6% | 7% | 24% |

Target mix: roughly herbaceous 30%, woody 20%, geophyte 18%, succulent 17%, climber 15%. Over 100,000 habitats from the [generation chain](#generation-chain) it comes out at herbaceous 29.7 %, woody 20.1 %, geophyte 16.7 %, succulent 17.9 %, climber 15.6 %. The multipliers are still first guesses.

## Type templates
The type has a big influence on the look: it decides which builders run and which features are possible. Every template defines:

| Part | What it decides |
|---|---|
| **Sub-forms** | Body plans inside the type, with weights the habitat can shift |
| **Stem rules** | Woody or soft, thickness, length relative to thickness, branching levels |
| **Leaf rules** | Where leaves grow, size range, favoured shapes |
| **Root system** | Default architecture (see [Roots](#roots)) |
| **Rest behaviour** | The look during rest, if the habitat is seasonal |
| **Hard rule** | What every plant of the type must have (some types only) |
| **Cross-traits** | Traits borrowed from other types, at lower odds |

### Woody
- **Stem:** persistent, tapering, thickens with age; up to 3 branching levels.
- **Sub-forms:** tree (single trunk with a crown), shrub (many stems from the base), palm-like (unbranched trunk with a leaf crown on top), creeping (woody stems flat on the ground; favoured by cold, windy, rocky).
- **Leaves:** along branches or clustered at the tips; palm-like only at the top.
- **Roots:** deep taproot in dry habitats, shallow and wide in wet ones.
- **Rest:** deciduous (bare branches, then new leaves). Cold evergreens lean toward needles.
- **Cross-trait:** swollen storage trunk (bottle tree, baobab), likely when dry.

### Herbaceous
- **Stem:** soft, flexible; 0–2 branching levels (2 uncommon).
- **Sub-forms:** rosette, upright, tuft (grass-like), cushion (dense low dome; favoured by cold and rocky), mat (ground cover).
- **Leaves:** any shape, widest size range. Most leaf variety lives here.
- **Roots:** fibrous.
- **Rest:** dies back to a crown at ground level, then regrows.
- **Cross-trait:** woody base (subshrub, like lavender).

### Climber
- **Stem:** very long for its thickness, few branches. Woodiness does not define climbers: many are woody (wisteria, grape, ivy).
- **Sub-forms**, by how they hold on: twiner, tendril climber, scrambler (hooks, thorns), root climber (aerial rootlets, like ivy), trailing (hangs down instead of climbing; likeliest when perched).
- **Leaves:** spaced along the stem; heart shapes favoured, as on real vines.
- **Roots:** thin, fibrous; aerial rootlets for root climbers.
- **Rest:** dies back to the base.
- **Cross-traits:** woody (liana, like wisteria); tuberous root (like sweet potato; likely with dry rest); succulent (like string of pearls; likely dry or perched).
- **How climbers climb:** see [Climbers in the case](#climbers-in-the-case).

### Succulent
- **Hard rule:** must store water.
- **Sub-forms**, by where water is stored: stem succulent (column, globe, paddles or segments, candelabra; leaves reduced to spines), leaf succulent (rosette of fat leaves like echeveria and aloe, or strings of bead-like leaves), caudex (swollen base with thin stems on top).
- **Leaves:** thick and fleshy, or none; wax, hair or spines common.
- **Roots:** shallow and wide.
- **Rest:** stays green, shrivels slightly.
- **Cross-traits:** woody (succulent tree), climbing (trailing succulent).

### Geophyte
- **Hard rule:** must have an underground storage organ.
- **Organ**, picked by habitat: bulb (cold or dry rest), corm (dry rest), tuber (moist), rhizome (wetland, spreading forms).
- **Above ground:** leaves from the base (straps for bulbs, broader for tubers); a leafless flower stalk rising above the leaves; rhizome plants grow fans of leaves.
- **Roots:** the organ, with fibrous roots below.
- **Rest:** dies back completely to the organ. The case or notebook must make clear the plant is resting, not dead.
- **Cross-trait:** climbing (tuberous vine, like yam).

### Summary
| | Woody | Herbaceous | Climber | Succulent | Geophyte |
|---|---|---|---|---|---|
| **Stem** | Thick, persistent, tapering | Soft, flexible | Very long, thin | Swollen or none | Short or none; flower stalk |
| **Branching levels** | up to 3 | 0–2 | 0–1 | 0–2 | 0 |
| **Leaves** | Along branches or tips | Anywhere | Spaced along stem | Fleshy, spines or none | From the base |
| **Roots** | Taproot or spreading | Fibrous | Thin, aerial | Shallow, wide | Storage organ |
| **Rest** | Deciduous | Dies back to crown | Dies back to base | Shrivels slightly | Dies back to organ |
| **Hard rule** | — | — | Long, thin stem | Water storage | Storage organ |

### Hard rules
The only rules that are never broken, because breaking them would contradict the type's definition:
- a succulent stores water;
- a geophyte has a storage organ;
- a climber has a stem that is long and thin for its height.

Everything else is a weight.

### Cross-traits
Each type has a small base chance (5–15%) to borrow a trait from another type: woodiness, storage (swollen trunk, tuberous roots, fleshy parts) or climbing. The habitat shifts it: a dry rest raises storage, an understory raises woody climbers. Cross-traits are a main source of plausible-but-surprising plants. Chances: see [Cross-trait chances](#cross-trait-chances).

## Picking the sub-form
Right after the type, the plant picks one of its type's sub-forms with the [combine rule](#how-influences-combine), **rule strength 0.5** and a **3 % floor** (so every sub-form stays possible in every habitat). The habitat is the only influence for now.

| Type | Sub-forms |
|---|---|
| Woody | tree, shrub, palm-like, creeping, arch, stilt, woody spring |
| Herbaceous | rosette, upright, tuft, cushion, mat, fountain, tentacle, soft spring |
| Climber | twiner, tendril (climber), scrambler, root climber, trailing: how it holds on (see [Climbers in the case](#climbers-in-the-case)); net, ladder |
| Succulent | column, candelabra, globe, pads, leaf rosette, strings, caudex, balloon stack, spring |
| Geophyte | bulb, corm, tuber, rhizome: the storage organ, which also sets the look above ground; lantern, periscope |

Climbers and geophytes are split by what matters most for them (the grip, the organ) instead of by shape. Their shape comes from the [stem sub-forms](#sub-forms) (one long pinned stem; basal leaves and a flower stalk, or leaf fans on a rhizome).

Blank cells have no opinion (1). The last sub-forms of each type are the [new body plans](#new-body-plans).

**Woody**, base tree 2.6, shrub 1.5, palm-like 0.5, creeping 0.4, arch 0.35, stilt 0.3, woody spring 0.25:

| | tree | shrub | palm-like | creeping | arch | stilt | woody spring |
|---|---|---|---|---|---|---|---|
| **Temp:** frigid | 0.3 | 1.2 | 0.05 | 4 |  |  | 1.3 |
| cold | 0.7 | 1.2 | 0.1 | 2.5 |  |  | 1.3 |
| cool | 1.1 |  | 0.3 |  |  |  |  |
| warm |  |  | 1.6 | 0.6 |  |  |  |
| hot |  |  | 2.2 | 0.5 |  |  |  |
| scorching | 0.6 | 1.2 | 1.8 | 0.6 |  |  |  |
| **Season:** none |  |  | 1.5 | 0.8 |  |  |  |
| dry rest |  | 1.2 | 0.8 |  |  |  |  |
| cold rest | 1.2 |  | 0.2 | 1.2 |  |  |  |
| **Water:** arid | 0.3 | 1.5 |  | 1.2 |  | 0.2 |  |
| dry | 0.7 | 1.3 |  |  | 1.2 | 0.4 |  |
| moist | 1.2 |  |  | 0.8 |  | 1.3 |  |
| waterlogged | 1.2 |  | 1.5 | 0.5 |  | 4 |  |
| **Niche:** open | 0.8 | 1.2 | 1.2 | 1.3 | 1.3 | 0.7 | 1.4 |
| understory | 1.4 | 1.4 |  | 0.4 | 0.6 |  | 0.6 |
| rocky | 0.5 | 1.2 | 0.5 | 3 | 1.8 | 0.4 | 1.8 |
| wetland | 1.3 | 1.2 | 1.4 | 0.4 | 0.5 | 4 | 0.5 |
| perched | 0.2 | 2 | 0.1 | 2 | 0.2 | 0.1 |  |
| **Soil:** gritty | 0.8 | 1.2 |  |  | 1.3 |  |  |
| lean |  | 1.2 |  |  | 1.5 |  |  |
| rich | 1.2 |  |  |  | 0.7 |  |  |
| peat |  |  |  |  |  | 1.5 |  |

**Herbaceous**, base rosette 1.2, upright 1.6, tuft 1.2, cushion 0.5, mat 0.8, fountain 0.4, tentacle 0.35, soft spring 0.3:

| | rosette | upright | tuft | cushion | mat | fountain | tentacle | soft spring |
|---|---|---|---|---|---|---|---|---|
| **Temp:** frigid | 1.3 | 0.5 | 1.2 | 4 | 1.5 |  |  |  |
| cold | 1.2 | 0.7 | 1.2 | 2.5 | 1.3 |  |  |  |
| warm |  | 1.1 |  | 0.4 |  |  |  |  |
| hot |  |  | 1.3 | 0.3 | 0.8 |  |  |  |
| scorching | 1.2 | 0.7 | 1.5 | 0.4 | 0.6 |  |  |  |
| **Season:** dry rest | 1.2 |  | 1.3 |  | 0.8 |  |  |  |
| cold rest | 1.2 |  |  | 1.3 |  |  |  |  |
| **Water:** arid | 1.3 | 0.5 | 1.3 | 1.5 | 0.6 | 0.4 |  |  |
| dry | 1.2 | 0.8 | 1.3 | 1.2 | 0.8 |  |  |  |
| moist |  | 1.2 |  | 0.7 | 1.3 | 1.3 |  |  |
| waterlogged | 0.7 | 1.5 | 2 | 0.3 |  |  |  |  |
| **Humidity:** dry air |  |  |  |  |  | 0.5 | 0.5 | 1.2 |
| humid |  |  |  |  |  | 1.5 | 1.5 |  |
| saturated |  |  |  |  |  | 2.5 | 1.8 |  |
| **Niche:** open |  | 1.2 | 1.6 | 0.8 |  |  | 0.5 | 1.3 |
| understory | 1.3 | 1.3 | 0.6 | 0.2 | 1.5 |  | 1.3 |  |
| rocky | 1.4 | 0.6 |  | 3 | 1.2 |  |  | 1.5 |
| wetland | 0.7 | 1.6 | 2 | 0.3 | 1.2 |  |  |  |
| perched | 2.5 | 0.5 | 1.2 | 0.3 |  |  | 2.5 | 1.3 |
| **Light:** deep shade | 1.3 | 1.2 | 0.5 | 0.3 | 1.5 |  | 1.5 |  |
| partial |  |  |  |  |  | 1.2 | 1.2 |  |
| blazing |  | 0.8 | 1.3 | 1.5 | 0.8 |  | 0.5 |  |

**Climber**, base twiner 1.4, tendril 1.2, scrambler 0.8, root climber 0.8, trailing 0.5, net 0.4, ladder 0.35:

| | twiner | tendril | scrambler | root climber | trailing | net | ladder |
|---|---|---|---|---|---|---|---|
| **Water:** arid |  |  | 1.5 | 0.4 | 1.3 |  |  |
| dry |  |  | 1.3 | 0.6 | 1.2 |  |  |
| **Humidity:** dry air |  |  | 1.3 | 0.5 |  | 0.6 |  |
| humid |  |  |  | 1.5 |  | 1.3 |  |
| saturated |  |  |  | 2 | 1.3 | 1.8 |  |
| **Niche:** open | 0.8 |  | 2 | 0.3 | 0.8 | 0.5 | 0.6 |
| understory | 1.2 | 1.2 |  | 1.6 | 0.6 | 1.6 | 1.5 |
| rocky | 0.7 | 0.8 | 1.5 | 1.4 | 2 |  |  |
| wetland | 1.2 |  |  | 0.6 | 0.8 |  | 1.2 |
| perched | 0.5 | 0.6 | 0.4 | 1.2 | 4 | 0.5 | 0.4 |
| **Light:** deep shade | 1.2 |  | 0.7 | 1.4 |  |  | 1.3 |
| partial |  |  |  |  |  |  | 1.2 |
| blazing |  |  | 1.3 | 0.7 |  |  |  |

**Succulent**, base column 1, candelabra 0.7, globe 1, pads 0.8, leaf rosette 1.6, strings 0.5, caudex 0.6, balloon stack 0.5, spring 0.45:

| | column | candelabra | globe | pads | leaf rosette | strings | caudex | balloon stack | spring |
|---|---|---|---|---|---|---|---|---|---|
| **Temp:** frigid | 0.4 | 0.2 | 1.3 |  | 2 | 0.5 | 0.5 |  |  |
| cold | 0.5 | 0.3 | 1.3 |  | 2 | 0.6 | 0.6 |  |  |
| hot | 1.4 | 1.6 | 1.2 | 1.3 | 0.9 |  | 1.3 |  |  |
| scorching | 1.5 | 1.8 | 1.2 | 1.3 | 0.8 |  | 1.4 |  |  |
| **Season:** dry rest |  |  |  |  |  |  | 2 | 1.8 |  |
| **Water:** arid | 1.5 | 1.4 | 1.5 | 1.1 | 0.8 | 0.5 | 1.3 | 1.6 | 1.2 |
| dry |  |  |  |  |  |  |  | 1.2 | 1.3 |
| moderate |  |  | 0.7 |  | 1.3 | 1.3 |  |  |  |
| moist |  |  | 0.6 |  | 1.3 | 1.6 |  | 0.5 |  |
| **Humidity:** humid | 0.7 |  | 0.7 |  | 1.2 | 1.6 |  |  |  |
| saturated | 0.6 |  | 0.6 |  | 1.2 | 2 |  |  |  |
| **Niche:** open | 1.3 | 1.5 | 0.8 | 1.3 |  |  |  | 1.2 | 1.5 |
| understory |  | 0.5 |  | 1.2 | 1.3 | 1.5 |  |  | 0.5 |
| rocky | 0.8 | 0.6 | 2 |  | 1.6 |  | 1.5 |  | 2 |
| perched | 0.3 | 0.1 | 0.3 | 0.8 | 1.5 | 4 | 0.5 |  | 0.3 |
| **Light:** deep shade | 0.7 |  |  |  | 1.3 | 1.5 |  |  |  |
| partial |  |  |  |  | 1.2 | 1.3 |  |  |  |
| blazing | 1.3 | 1.3 | 1.3 |  |  |  |  |  |  |

**Geophyte**, base bulb 1.2, corm 0.8, tuber 1, rhizome 1, lantern 0.35, periscope 0.35:

| | bulb | corm | tuber | rhizome | lantern | periscope |
|---|---|---|---|---|---|---|
| **Season:** none | 0.4 | 0.4 | 1.2 | 1.8 |  |  |
| dry rest | 1.5 | 2.5 | 1.2 | 0.6 |  |  |
| cold rest | 2.5 |  | 1 | 1.2 |  |  |
| **Water:** arid | 1.3 | 1.5 |  | 0.3 | 0.3 | 0.5 |
| dry |  |  |  |  | 0.6 |  |
| moist | 0.8 | 0.7 | 1.5 | 1.5 | 1.3 | 1.3 |
| waterlogged | 0.4 | 0.3 | 1.2 | 4 | 3 |  |
| **Niche:** open | 1.3 | 1.3 |  |  |  | 0.5 |
| understory |  |  | 1.5 | 1.3 |  | 2 |
| rocky | 1.4 | 1.2 |  | 0.6 | 0.5 |  |
| wetland |  |  |  | 3 | 2.5 |  |
| perched | 0.3 | 0.3 | 2 | 1.5 |  |  |
| **Light:** deep shade |  |  |  |  |  | 3 |
| partial |  |  |  |  |  | 1.3 |
| blazing |  |  |  |  |  | 0.3 |
| **Soil:** gritty | 1.3 | 1.3 |  | 0.6 |  |  |
| rich |  |  | 1.3 |  |  |  |
| peat |  |  |  | 1.8 |  |  |

### Resulting mix
Over 100,000 plants, within each type:

| Type | Mix |
|---|---|
| Woody | tree 24 %, shrub 27 %, palm-like 11 %, creeping 10 %, arch 10 %, stilt 9 %, woody spring 9 % |
| Herbaceous | rosette 18 %, upright 17 %, tuft 19 %, cushion 7 %, mat 13 %, fountain 10 %, tentacle 9 %, soft spring 8 % |
| Climber | twiner 18 %, tendril 16 %, scrambler 15 %, root climber 16 %, trailing 14 %, net 10 %, ladder 10 % |
| Succulent | column 11 %, candelabra 9 %, globe 12 %, pads 11 %, leaf rosette 17 %, strings 10 %, caudex 11 %, balloon stack 10 %, spring 9 % |
| Geophyte | bulb 22 %, corm 17 %, tuber 20 %, rhizome 22 %, lantern 10 %, periscope 9 % |

The new body plans together make up about **24 % of all plants**: about one plant in five has a body plan with no Earth match. The rarest sub-form overall (ladder climbers, about 1.5 % of all plants) still shows up about once in 65 plants. The weights live in `prototype/habitat-sim/sim.js` with the habitat chain; it prints these mixes too.

In the three worked habitats:
- **Desert:** woody plants are mostly shrubs (39 %), arches (18 %) or creeping (17 %); herbs are tufts and rosettes; climbers scramble (28 %); succulents lean to globes (19 %) and caudices (15 %); geophytes are corms and bulbs (70 %).
- **Jungle floor:** woody plants are trees (38 %), palm-like (18 %) or stilts (10 %); herbs include fountains and tentacles (29 % together); climbers are root climbers (24 %) and nets (14 %); succulents are leaf rosettes and strings (46 %); geophytes are tubers, rhizomes and periscopes (75 %).
- **Cold meadow:** creeping woody plants (23 %), cushions (16 %), bulbs (32 %); palm-likes almost gone (3 %).

## Cross-trait chances
After the sub-form, the plant may borrow **one** trait from another type. Each cross-trait has a base chance, multiplied by the habitat (softened with `^0.5`, capped at 40 %), and only applies to the listed sub-forms, where it makes sense. A plant gets at most one.

| Type | Cross-trait | Base | Only on | Raised by | Lowered by |
|---|---|---|---|---|---|
| Woody | storage trunk (bottle tree, baobab) | 6 % | tree, shrub, palm-like | dry rest ×3, arid or dry ×2 | moist ×0.4, waterlogged ×0.3, cold rest ×0.5 |
| Herbaceous | woody base (subshrub, like lavender) | 8 % | upright, cushion, mat | arid or dry ×2, dry rest ×1.8, open or rocky ×1.5 | moist ×0.6, waterlogged ×0.3, wetland ×0.4 |
| | storage roots (like dahlia) | 5 % | rosette, upright, tuft, mat | dry rest ×2.5, cold rest ×2 | no rest ×0.4 |
| Climber | woody (liana, like wisteria) | 15 % | all but trailing | understory ×2, no rest ×1.5 | frigid ×0.3, cold ×0.5, cold rest ×0.6, perched ×0.5 |
| | tuberous root (like sweet potato) | 6 % | all but root climber | dry rest ×3, cold rest ×1.5 | no rest ×0.4 |
| | succulent (like string of pearls) | 5 % | twiner, trailing, root climber | arid or dry ×3, perched ×2 | moist ×0.3, waterlogged ×0.1 |
| Succulent | woody (succulent tree) | 6 % | column, candelabra, pads, leaf rosette | open ×1.5, hot or scorching ×1.3 | perched ×0.3, rocky ×0.7, frigid ×0.3, cold ×0.5 |
| | climbing (like dragon fruit) | 5 % | column, strings | understory ×3, perched ×2, humid ×1.5, saturated ×1.8 | open ×0.4, dry air ×0.5 |
| Geophyte | climbing (tuberous vine, like yam) | 6 % | tuber | understory ×2.5, humid or saturated ×1.3 | open or wetland ×0.5 |

Result over 100,000 plants: **6.4 % of plants carry a cross-trait** (the new body plans take none for now). Lianas are the commonest (12 % of climbers, as in real forests); the rest stay between 1 and 5 % of their type. Climbing succulents and climbing geophytes are the rarest (about 1.5 % of their type), because they only apply to one or two sub-forms.

## New body plans
The older sub-forms are all shapes found on Earth. Each type has two more with no Earth match but a clear logic, so some plants are strange at the root, not only in their details. They are ordinary sub-forms: base weights and habitat nudges in the [sub-form weights](#picking-the-sub-form), the same floor, the same stem parameters. Each has its own builder in `prototype/shared/stem-engine.js`.

| Type | Body plan | What it looks like | Logic (likely when) |
|---|---|---|---|
| Woody | **Arch** | Stems arc over and root where their tips touch the soil, then arc again: a chain of loops | Spreading over poor ground without a big trunk (open, rocky, lean soil) |
| | **Stilt** | A trunk lifted on a cage of prop roots, standing above the soil | Keeping the trunk out of water (wetland, waterlogged) |
| Herbaceous | **Fountain** | One stem rises, then breaks into many thin threads arching back down | Shedding water and catching light from every side (humid, saturated) |
| | **Tentacle** | A few thick, soft stems with no clear top, tips curling and searching | Feeling for support or prey (perched, humid, shade) |
| Climber | **Net** | Stems cross and fuse where they touch, weaving a net on the back wall | Holding a wide area of a support (understory, saturated) |
| | **Ladder** | Two parallel stems joined by rungs of fused tendrils | Climbing in pairs for strength (understory, tall habitats) |
| Succulent | **Balloon stack** | Round inflated bodies stacked on each other, each smaller than the last | Storing water in bladders (arid, dry rest) |
| | **Spring** | A stem coiled like a spring: standing, leaning or lying on the soil. Also woody (**woody spring**) and soft-stemmed (**soft spring**) | Giving in the wind and springing back (rocky, open; the fleshy one also dry) |
| Geophyte | **Lantern** | The storage organ grows above the soil on a short neck, roots hanging down into the soil | Keeping the organ out of wet soil (waterlogged, wetland) |
| | **Periscope** | A single leafless stalk from the organ, topped by one huge leaf | Reaching past the shade with one big leaf (deep shade, moist) |

How each one is built, and which stem parameters it uses:
- **Arch:** 2–4 arches in a chain, each about 80 % of the one before; a second arch may leave the other way. Short upright shoots rise from the rising half of each arch. Uses size, stoutness, branching, depth, placement, curve (straight, zig-zag, kinked, S-wave, lean), taper, leaves, armature.
- **Stilt:** a thin first stem rises from the soil and stays thin. Above a hub, about a quarter of the plant's height up, it thickens into a trunk that branches like a tree. From there 4–9 stilt roots grow out one after another, arch down into the soil and take the weight. So a young stilt plant never floats.
- **Fountain:** a short, thick stem, then 5–9 thin threads leaving its top on every side and falling back down; some end in a flower bud. Leaves along the threads.
- **Tentacle:** 3–5 thick soft stems that thin to the tip, swaying, with curled tips; leaves only at the foot.
- **Net:** 3–4 vines climb the back wall, wandering widely; where two pass within a few pixels, they fuse (a knot and a short bridge).
- **Ladder:** two vines climb side by side, wandering alike, joined by a rung every 2–3 nodes; leaves grow on the outer sides, so the rungs stay visible.
- **Balloon stack:** 3–5 round bodies, each about 74 % of the one below, stacked with a small lean; now and then a small bud balloon on the side. Curve sets the lean (straight, lean, zig-zag).
- **Spring:** a stem coiled into 2–5 loops (a prolate cycloid), its tip rising at the end. The **growth direction** setting chooses the coil's axis: *up* is a standing spring (it sways when touched), *sideways then up* lies on the soil and roots where its loops touch down (it stays put), *down then up* leans to one side. The succulent spring mostly lies down; woody and soft springs mostly stand. A leaning coil bulges away from the soil. Every coil starts exactly at the soil line and is sized to fit the case. **No two loops match:** each has its own size, spacing and roundness, blended smoothly into the next, while the whole coil swells or tapers and its axis wanders. Spacing is kept tighter than loop size, so loops only now and then open into a wave. The tip turns up gradually. Each loop is drawn over the one before, so the crossings show.
- **Lantern:** a short neck, the storage organ on top, 3–9 roots growing from the organ down into the soil, and a rosette of leaves with a flower stalk on top. Roots and leaves are placed on the outline of the organ, whatever its shape, so they never float beside it. The hanging roots carry no armature.
- **Periscope:** one tall leafless stalk (rarely a second, shorter one) topped by a single leaf about twice the plant's normal leaf size. Leaf shape still rolls.

### Body genes
Every builder (old and new) rolls a handful of **body genes**: continuous values that set proportion and gesture, so two plants of the same sub-form and the same stem settings still look different. They come from the shape-gene seed, so siblings share them, and the lab lists them under the plant.

| Sub-form | Body genes |
|---|---|
| Tree | trunks (1, or 2–3 in about one tree in six), bare trunk share, crown spread, height, lean |
| Shrub, upright | stems, spread, ragged (uneven stem lengths), outer stems taller or shorter, height, how far stems bow out |
| Palm-like | trunks (a clump in one in four), height, lean, crown leaf size |
| Creeping | left and right run lengths, rise, shoot density |
| Rosette, tuft, bulb, leaf rosette | leaves, flower stalk height, extra flower stalks, leaf size |
| Mat | runners (2–4), runner length |
| Climbers | vines (1–3), wander, wander frequency, height |
| Caudex | stems (1–5), spread |
| Arch | arches (2–5), arch size, tightness (tall and narrow or low and wide), how much each arch shrinks, start position, shoot density and length |
| Stilt | prop roots (4–9), hub height, root spread, height, bare trunk, crown spread |
| Fountain | stem height, threads (4–14), thread length, ragged, droop, fan width, tiers (1–3 nodes that throw threads), outer threads longer or shorter, lopsided |
| Tentacle | tentacles (2–7), length, ragged, curl, sway and its frequency, splay, thickness, leafy foot |
| Net | vines (2–6), wander, spread, fuse distance, height |
| Ladder | gap, rail freedom (how much the rails wander apart), rung step, rung skew, rung sag, crossed rungs, missing rungs, height |
| Balloon stack | balloons (2–7), base size, shrink, wobble, side buds, off-centre stacking |
| Spring | loop size, turns, pitch, loop variety (how much loop sizes differ), spacing variety, swell (loops grow or shrink along the coil), wander (not when lying), how far the last loop goes, tip length, tilt (when leaning) |
| Lantern | neck, organ size, hanging roots (3–9), leaves, stalk height, leaf size |
| Periscope | stalks (1–3), height, leaf size, leaf tilt, nod (how far the top bends over), lean |

Column, candelabra, globe and pads already had their own shape genes (see [Drawing stems](#drawing-stems)).

### Anchoring and roots
- Wherever a plant meets the soil it has [roots](#roots): the main ones at the plant's real base (not the middle of the case), plus a small system at every other contact (an arch touching down, a second trunk standing apart, each loop of a lying spring).
- **Anchored** parts stay put once grown, like a climber pinned to the wall: arches (held at both ends), a stilt's first stem, a lying spring's loops, a lantern's neck and organ. What grows from them still sways.
- **The case:** any stem that would leave the case through a side wall or the top stops at the glass. Before this, many climbers and mats (and most arches) grew out of view.

Not done yet: cross-traits on the new body plans. Their habitat tells are in [What the skeleton tells the player](#what-the-skeleton-tells-the-player).

## Climbers in the case
Climbers cling to the **back wall** of the case, the surface the player looks at.

- **Physics:** the main stem is pinned at **attachment points** and doesn't move when touched. Side branches, leaves, flowers and fruit keep normal touch physics. Brushing a climber makes its leaves flutter around a stem that stays still, so it reads as attached.
- **Growth:** the main stem wanders up the wall (zig-zags, leans) instead of growing straight, since it follows a surface. Attachment points are added as it grows; only the young tip is free and sways.
- **Visible attachment** differs per sub-form:

| Sub-form | Drawn at attachment points |
|---|---|
| Root climber | Short rootlets or pads |
| Tendril climber | Small coiled tendrils |
| Scrambler | Hooks or thorns |
| Twiner | No grips; the stem coils into loops and spirals |
| Trailing | Doesn't climb: grows up a little, then arches and hangs |

Trailing will look better with a raised mount or hanging pot (likely a perched-plant feature, later).

# Roots
Roots are generated and **visible** to the player in a soil window below the ground line.

The user approved the roots on whole plants (2026-12-22: "they look very good"). Prototypes: `prototype/root-style/` (random root systems, not tied to a plant), `prototype/plant-lab/` (on whole plants, with locks). Code: `prototype/shared/root-gen.js` (what roots are and how they grow), `root-render.js` (drawing), `root-plan.js` (which roots a plant gets, and how they join it).

## How a root grows
**Roots are grown, never bent into place.** A root starts with a direction and moves on in small steps. At each step it turns a little toward the direction it seeks (straight down, or an angle it holds for a while before sinking), wanders, sometimes goes round a stone, and gives way to the walls of the case. Every curve comes from this one rule, above the soil too: a stilt root is pushed out of the trunk, sinks under its own weight, enters the soil wherever it lands, and branches there.

## Forms
| Form | Shape |
|---|---|
| **Taproot** | One main root down, thin or fat (carrot, turnip), with smaller side roots |
| **Fibrous mop** | Many similar thin roots |
| **Spreading** | A few long roots near the surface, dropping sinkers |
| **Heart** | A few strong roots fanning out in every direction |
| **Forking** | Every root splits in two, again and again |
| **Tiers** | A main root with rings of side roots at a few depths |
| **Winding** | Roots that snake down in tight bends |
| **Curtain** | Runners just under the surface, with a row of roots hanging from them |
| **Swollen fingers** | A bunch of fat storage roots (dahlia, sweet potato) |
| **Bulb** | A layered, scaly, ribbed or plain body, sometimes with small bulbs at its side; roots from its base |
| **Stacked corms** | Flat ringed bodies, one under the other |
| **Tubers** | One big swelling, or several at the ends of thin runners, with eyes |
| **Rhizome** | Thick joints lying in the soil, with knobs, a tip turning up and roots below |

The last four belong to geophytes. Above the soil: see [Special roots](#special-roots).

## Parameters
| Parameter | Levels |
|---|---|
| **Depth** | shallow, medium, deep |
| **Spread** | narrow, normal, wide |
| **Density** | sparse, normal, dense |
| **Thickness** | fine, medium, thick (thick stores, fine absorbs) |
| **Storage** | none, swellings (like dahlia), organ |

## Special roots
Rare and highly visual. Most show above ground, so they change the silhouette too.

| Special | Look | Likely when |
|---|---|---|
| **Hanging (aerial) roots** | Thin roots let down from high stems; some reach the soil and go on in it | Humid or saturated, perched, climbers. Trees, shrubs and arches can have them too |
| **Stilt roots** | Roots arching from the lower trunk into the soil | Always and only on the stilt sub-form |
| **Buttress roots** | Wide flaring fins at the trunk base, in the trunk's bark | Trees and palm-likes with one woody trunk; humid understory |
| **Breathing roots** | Spikes or knobs growing up out of the soil | Waterlogged, wetland; very rare elsewhere |

In the best habitat a special root form stays below about 40 %, so it remains a find. Hanging roots come on top of the normal ones and **swing when touched**, unless they have reached the soil.

## Influences
The type sets the odds of each form, the habitat multiplies them (all its multipliers together to the power 0.8), and no form falls below 1 %. Nothing is ruled out.

**Type → form** (weights before the habitat):

| Type | Likeliest | Less likely |
|---|---|---|
| Woody | taproot 3, spreading 2.6, heart 2.2 | tiers 1.1, forking 0.8, winding 0.6, fibrous 0.5, curtain 0.5, fingers 0.1 |
| Herbaceous | fibrous 4, taproot 1.6 | heart 0.8, forking 0.7, curtain 0.6, winding 0.5, spreading 0.5, tiers 0.4, fingers 0.3 |
| Climber | fibrous 3.2 | winding 1, taproot 1, spreading 0.8, forking 0.8, curtain 0.7, heart 0.7, fingers 0.4, tiers 0.3 |
| Succulent | spreading 4 | taproot 1.2, fibrous 1, curtain 0.9, forking 0.7, fingers 0.7, heart 0.5, winding 0.4, tiers 0.3 |
| Geophyte | its own organ: bulb, corm, tuber or rhizome | a periscope gets one that suits its habitat |

**Storage cross-traits:** *storage roots* always gives swollen fingers; *tuberous root* gives a tuber (3 in 4) or fingers.

**Habitat → form and gestures:**
- **Water:** arid makes spreading roots likelier, wide, thick and sparse; shallow for most plants, but woody ones often dive deep with a taproot. Moist: denser, more fibrous. Waterlogged: very shallow (no oxygen deep) and thick, more curtains, few taproots, few root hairs.
- **Soil:** gritty and lean give longer, thinner, far-reaching roots; rich gives compact and dense; peat gives shallow and fine. Lean soil also brings brush clusters and nodules, peat brings coral tips: the helpers real roots use in poor ground.
- **Niche:** open ground deeper (anchoring); understory more spreading and heart; rocky shallower, winding or forking, with kinks where a root goes round a stone; wetland shallow; perched a small soil system.
- **Seasonality:** a dry rest makes swollen fingers three times as likely and roots thicker; a cold rest a little less so.
- **Temperature:** frigid and cold keep roots near the surface.

**Crown → roots** (biases, not copies):
- spread mirrors the crown's spread;
- density mirrors the crown's branching;
- overall root mass scales with plant size.

**Stem → roots:** stout stems and a storage trunk lean to thicker roots, slender stems to thinner ones. A wide stem narrows smoothly into its roots.

## Growth
- **Roots come first:** the seed sends a root down before the shoot appears.
- Roots spread fast while young, then thicken (woody taproots a lot, fibrous mops get denser), within their depth and spread levels.
- Roots and storage organs **stay visible during rest**: the clearest sign a plant is resting, not dead.

## Case and frame
- The case has a **fixed soil window**, about the bottom third of the picture. Roots don't rescale to fit.
- A root that reaches the bottom **turns sideways and runs along it**, like a pot-bound plant. It tells the player this plant would like a deeper case (possible case upgrade later).
- A root heading for a side wall ends before it. Where the plant stands right at the wall, that root goes down instead.
- Roots in soil don't react to touch, and neither do stilt roots and fins, which are stiff. Hanging roots swing.
- The plant lab shows the whole soil window: 72 of 216 plant pixels.

## Drawing
- **Soil:** see [Ground](#ground).
- **Two shades of one hue**, taken from the more colourful of the stem's two colours: a pale main shade, and a darker one for shadows, folds and marks. All roots lean bright and pale, whatever the stem. This replaces the earlier "white with a black outline".
- **Shape first.** Each plant's roots have one relief that changes their outline: smooth, ringed, wrinkled, beaded, lumpy, jointed, swelling and thinning, ridged lengthwise, twisted like rope.
- **Marks are rarer than on stems** (about 3 plants in 10, fewer when the relief is strong): mostly bands, spiral stripes, long stripes and dashes; seldom spots, scales or a maze.
- **Extras** on about four plants in ten: root hairs, nodules, brush clusters, coral tips.
- **Soil coat** (asked for by the user 2026-12-22, who found the first roots too bright and cluttered): under the ground every root is evenly darkened with its own shading colour, never with a new one. The amount differs per plant (56–78 %) and a little per root: more at the back, less on storage organs, which stay the brightest thing in the soil. A twig is never brighter than the root it grows from.
- **In the soil** only the shadow side has an edge line, and a root in front leaves a thin gap of soil around it. The finest roots are solid lines, never broken; those at the back use the darker shade.
- **From stem to root:** roots start in the stem's colours and pass to their own gradually, dot by dot. Roots that leave the stem in the air change on their way down to the soil. All others change below the ground line, over the first 16–34 plant pixels along the root (a bit less on storage organs), so there is never a hard line between stem and root. The soil coat comes in together with the root colours.
- **Above the soil** roots have an edge all round, to stand out from the white. Buttress roots are trunk: they wear the bark. Breathing roots come from below, so they keep the root colours.
- The **seed** is pale too, so the first root matches it from the first frame.

## Ground
Draft (2026-12-22), awaiting a verdict; a temporary look until the soil gets its own design. Code: `prototype/shared/ground.js`. The ground is **its own layer**: it knows where a plant stands, but changes nothing on it.
- **Colour:** a very dark grey (#343434) at the top that turns black toward the bottom, in the plants' own 1 px dither. It starts darkening right at the surface, with no band of solid grey (asked for by the user), and goes on evenly. The change follows the surface and wavers a little, so it shows no straight bands.
- **Surface:** uneven, with long swells, small humps and clods, different for each plant, and the same 1 px dark edge line as the plants. It is worked out from the grown plant and doesn't move while it grows.
- **It fits the plant:** soil heaps up a little around a foot, less around a wide one; a stem that lies on the soil stays on top; no dip lays a root bare.
- **Buried roots darken with the soil:** the dither that turns the soil black goes on over everything buried, so roots sink into the dark the deeper they go. The roots themselves, their colours and their coat don't change. They follow the soil 75 % of the way (slider *Dark roots* in the plant lab), or the deepest ones would vanish. This dither sits one pixel aside from the plants' own, so it takes a root's bright pixels first; in step with it, bright beads were left over. Tried before and rejected by the user: hatching, cross-hatching and clods over the roots.
- **Wide feet:** the soil hides the flat underside of a trunk, except where a root goes on below it.
- Leaves, flowers and fruit stand in front of the soil.

## What roots tell the player
| Seen | Suggests |
|---|---|
| Shallow, wide, fine roots | Gritty soil, little water but often |
| Deep taproot | Drought tolerant, wants deep soil |
| Dense fibrous mop | Moist, rich soil |
| Thick, fleshy roots | Stores water: don't overwater |
| Bulb, corm or tuber | Has a rest season |
| Aerial roots | Wants humid air |
| Stilt or breathing roots | Wants waterlogged soil |

Roots are also a natural place for stress feedback (root rot from overwatering), to be designed with the feedback system.

# Leaves
Approved 2026-12-21, and used in the plant lab. The leaf's own traits come first, then how leaves move, then how the plant and the habitat choose them.

- **Pure chance:** pattern, veins, shading and colours.
- **Nudged by the plant and its habitat:** [size and count](#leaf-size-and-count), then shape ([from the plant](#leaf-shape-from-the-plant), [from the habitat](#leaf-shape-from-the-habitat)).
- **From the stem:** where leaves grow (alternate, opposite, whorled, rosette) and their angle (upright, spreading, drooping), see [Nodes and internodes](#nodes-and-internodes).
- **Same plant, same leaves:** every leaf's details come from the plant's seed and the leaf's number, so no two leaves match, but a plant always looks the same.

## Shape and size
On the leaf sheet, `prototype/leaf-shapes/` (generator: `prototype/shared/leaf-shape.js`). **Variation, surprise and beauty come first; Earth leaves are only a reference.** The shares below are the generator's own odds, before the plant and the habitat nudge them.

A leaf is a **structure** made of **blades**. Everything is a continuous value, no stored shapes.
- **Structure:** one blade (54%); pair, trio, feather, fan, double feather, triple trio (simplified from the botanical compound leaves); and wheel, chain and forking, which are mostly our own.
- **Outline:** needle, ribbon, lance, oval, wide; or spreading from the stalk: disc, fan, star. Fleshy (20%): bead, finger, paddle, drop, claw, plank.
- **Base:** plain, heart, arrow. **Tip:** plain, tail, notched, forked.
- **Edge:** smooth, wavy, scalloped, saw, spiky, ragged, fringed.
- **Cuts:** one depth from shallow to nearly separate, replacing the four botanical names.
- **Holes:** long holes between veins, scattered, lace, one big hole. Every leaf of a plant places its own. **The smaller the holes, the freer their position:** one big hole only drifts a little around the widest part and changes size slightly (it always keeps a closed rim); long holes keep their rows but shift along them; scattered holes and lace land anywhere. Nothing cut loose is left hanging in the air.
- **Per leaf:** besides holes, the wobble of the outline also differs from leaf to leaf.
- **Gesture:** curve, snaking, waist, lopsided halves, and a slight wobble on every outline so nothing looks regular.
- **Budget for loud features:** cuts, holes, strong edges, forks and structures other than one blade share a small budget, so a leaf has one or two of them. One plant in ten ignores it.
- **Size** (length in plant pixels; share on the leaf sheet, real plants choose theirs in [Leaf size and count](#leaf-size-and-count)): tiny 5–8 (11%), small 8–14 (21%), medium 14–24 (31%), large 24–40 (23%), huge 40–65 (10%), giant 65–100 (4%). Bigger than before, so patterns have room; the bigger the leaves, the fewer.
- **Small leaves** simplify: double structures become single, then a trio; edges go smooth, then cuts disappear.

## Veins
On the same leaf sheet (`prototype/shared/leaf-veins.js`). Veins are a trait of their own, separate from decoration, so any pattern can sit under them. They are lines grown over each blade, not a pattern laid on top: they end at the edge or a little before it, and every leaf's are slightly different.
- **Layout:** no veins (about a fifth of flat leaves), midrib only, feather, curved (sweeping up with the edge), parallel, fan, forking, lightning, wandering, ribs (bands with no midrib), web (round leaves only).
- **Line style:** fine, tapered, bold, double, dashed, dotted, soft (a blurred dithered band instead of a line).
- **Also varying:** how many, their slant (rarely backwards), bend, side by side or alternating, small side branches, how close they come to the edge, wobble.
- **They follow the shape:** one vein runs into each lobe of a cut or star leaf, and on leaves with long holes the veins pass between them. That is why cut leaves and leaves with long holes mostly get feather or fan veins.
- **Fleshy leaves** mostly have none; sometimes a midrib or parallel lines. Needles have none.
- **Colour:** always the leaf's other colour, with a thin clear band around the line and lighter shading under it.
- **Puffy leaves** now bulge between their real veins, so a leaf with no veins can't be puffy.
- **Small leaves:** under 24 screen pixels only the midrib is left, under 13 nothing.

## Decoration
On the same leaf sheet (`prototype/shared/leaf-deco.js`). Every pattern is made from maths, never from images, and drawn in the leaf's other colour. About three leaves in four get one; plain leaves are welcome too.
- **Painted:** painted areas (centre, edge, dipped tip, base, one half), blotches.
- **Grown:** maze, grown spots, worms, sponge (the same growth process with different settings).
- **Waves:** stripes, marble, ripples, contour lines, crossing waves, echo (repeats the veins, or the outline when there are none).
- **Cells:** net, cracks, scales, filled cells.
- **Scattered:** dots, eyes, stars, splashes.
- **Digital:** shell triangles, loops, signs, checks, and halftone dots or symbols (these two print the shading itself with bigger marks).

Each pattern combines with:
- **Where:** everywhere, centre, edge, tip, base, one half, patches; with a clean or ragged border.
- **Direction:** straight across, along the leaf (bending with it), or spreading from the base; plus a turn and a stretch.
- **With the veins:** under them, away from them, or growing from them.
- **Scale and cover:** fine to bold, sparse to full. Marks never get smaller than a few pixels.

Rules:
- **One star per leaf:** a pattern and many veins drown each other. When both come up, usually the veins shrink to a midrib or disappear; otherwise the pattern goes.
- **Every leaf is its own cut of the pattern:** same pattern and settings on the whole plant, but the marks fall differently on each leaf.
- **Small blades** (under 26 screen pixels, or very narrow) get one simple mark instead: a light tip, one half, a stripe, a dot or a rim. Under 8, nothing.
- **Busy shapes** (lace, scattered holes, double feathers) mostly stay plain or painted. Needles get only stripes or paint.
- Shading is lighter under a pattern, so the marks stay readable.

## Shading
On the same leaf sheet (`prototype/shared/leaf-shade.js`). Shading shows how a leaf bends in space, only by dithering. One form per plant. The coat stays a separate second layer.

| Form | What it looks like |
|---|---|
| **Flat** | no shading, one solid colour; a few leaves only |
| **Dark crease**, **light crease** | sunken or raised along the middle |
| **Folded** | one half lit, the other in shadow |
| **Fading** | darker toward the base or the tip |
| **Cupped** | a shallow bowl or dome |
| **Wavy** | the edges ripple up and down |
| **Twisted** | the blade turns over along its length; a swirl on round leaves |
| **Rolled edges** | the rim curls into a tube, on both sides or one |
| **Pleated** | folded like a paper fan |
| **Puffy** | swells between the leaf's real veins |
| **Blistered** | covered in small bumps |
| **Crumpled** | creased into flat facets |
| **Round** (fleshy) | light middle, dark rim: the most common on fleshy leaves |
| **Lit from the side**, **ridged**, **grooved**, **segmented**, **glowing tip** (fleshy) | other ways to be thick |

- **Light** comes from the top left of the screen, for the folded, cupped, blistered, crumpled, side-lit and ridged forms. So the same form looks different on leaves that point different ways. It is worked out for the leaf at rest and does not change while the plant sways.
- **Shape matters:** narrow leaves twist and fold more, round ones cup and pleat more, leaves with many holes stay simple.
- **One star per leaf:** wavy, pleated, puffy, blistered and crumpled are strong looks, so they are rare on leaves that have a pattern; pleated, blistered and crumpled are also rarer on leaves with many veins.
- **Every leaf differs a little** in where its waves, bumps and folds fall.
- **Dark or light leaf** is rolled per plant, half and half for now.
- **Small blades** (under 28 screen pixels) use a simpler form; under 13 flat ones have no shading and fleshy ones stay round.

## Leaf colours
On the same leaf sheet (`prototype/shared/leaf-color.js`). Every plant rolls one **pair**, a dark and a light colour, always chosen together. **Leaves stay mostly calm, because flowers and fruit are the main source of colour on most plants.** The backbone comes from the visual references: colours that sit next to each other, like deep green with lime or red with yellow.

| Pair | What it is | How often |
|---|---|---|
| **Neighbours** | the light colour slides along the colour wheel, mostly toward yellow | 44% |
| **Same hue** | a dark and a light version of one colour | 16% |
| **Near-black** | almost black with one real colour | 16% |
| **Opposites** | two colours far apart on the wheel | 13% |
| **Near-white** | a darker colour with a very pale one | 11% |

- **Main hue:** green is the most common (about 44% of plants have some green), every other hue can appear. A few plants ignore the usual hues completely.
- **Strength:** calm (64%), medium (26%) or vivid (10%). Vivid leaves are a rare find.
- **Always far enough apart:** a pair whose colours are too close in brightness is pushed apart, so patterns, veins and shading always show.
- **Softer on light leaves and stems** (user, 2027-01-01): where the light colour covers most, a near-black one made the details look cluttered. There the dark colour is at most 0.4 darker in brightness (0 to 1). A darker one is lifted and gets a little colour so that it doesn't turn grey. About 40% of light leaf pairs change, mostly the near-black ones.
  - Mainly dark leaves and stems keep their near-black. Fleshy leaves count as light, as most of their surface is. Wood never needs it: its two colours are always close.
  - It only changes how a plant is drawn (`LeafColor.soften`, used by `PlantView.create`). The odds stay the same, and flowers, roots and recipe rules still count from the colours as rolled.
  - Compared on `prototype/contrast`.
- Which of the two covers most of the leaf is the separate dark leaf or light leaf roll.
- All leaves of a plant use the same pair; the coat makes single leaves darker or lighter.

## Stalks
Part of the leaf's shape, always in the plant's dark colour.
- **Length:** a bit under half of the simple leaves have none; most others are 5% to 35% of the leaf's length. About 8% of plants get **very long stalks** (70% to 170% of the leaf, at most 100% on the biggest leaves), which change the whole silhouette.
- **Thickness** follows the leaf's weight: big, wide and fleshy leaves get stouter stalks. The middle stalk of a feather leaf does too.
- They bend and hang, see [Leaf physics](#leaf-physics).

## Differences within one plant
On the same leaf sheet (`prototype/shared/leaf-vary.js`). Every leaf has a fixed **place**, from the bottom of the plant (oldest) to the top (youngest), and the plant decides what changes along the way. The place never changes, so a leaf keeps its look for life and is prepared only once.

**Always, a little:**
- **Size:** smaller toward the top (most common), biggest in the middle, bigger toward the top, or one size; plus some unevenness from leaf to leaf.
- **Tone:** on about half of the plants leaves get gradually lighter toward the top, sometimes darker. It adds to the coat.
- **Angle:** leaves near the top sit closer to the stem, lower ones open wider.

**Showy changes** (a bit over half of the plants have one, a few have two):

| Change | What happens | How often |
|---|---|---|
| **Simpler toward one end** | cuts get shallower, holes disappear, compound leaves lose leaflets until one blade is left | 22% |
| **Pattern spreads** | from plain to fully patterned, growing from the middle or the base of the leaf | 18% |
| **Odd ones out** | one to three leaves in ten have the dark and light colours swapped, or no pattern | 8% |
| **Narrower toward one end** | wide leaves slim down | 7% |
| **Swapped colours on top** | the youngest leaves swap dark and light | 5% |

The simple end is the top on half of the plants and the bottom on the other half. All of these keep the plant's shape, pattern and colours, so its leaves still read as one plant.

## Leaf physics
On the same leaf sheet: brush the plant with the cursor (`prototype/shared/leaf-move.js`, drawing in `leaf-render.js`). **Plants stay still until touched.** At rest nothing is redrawn.

**A leaf can move in four ways:** turn at its base, bend its stalk, bend its blade, and tilt around its length (it looks narrower and catches the light, so it gets a little lighter or darker). Each one springs back and settles.

**How it moves comes from what it is:**

| Leaf | Effect |
|---|---|
| **Thin or thick** | thin leaves bend, tilt and swing far; leathery ones less; fleshy ones barely move and stop quickly |
| **Small or big** | small leaves tremble fast, big ones swing slowly |
| **Folded, pleated, rolled** | stiffer, as folded paper is; needles too |
| **Long stalk** | the stalk takes most of the movement: the leaf hangs from it in an arc and swings |

- **Weight:** leaves hang a little toward the ground, more when they are thin and big or on a long stalk.
- **Touch** follows the real outline of the leaf and the whole path of the cursor. The faster the brush, the harder the push, up to a limit.
- **Stems carry leaves along:** when a stem moves, its leaves lag behind and swing after it.
- **Unusual natures:** on flat leaves limp (10%), springy (8%) or rigid (4%); on fleshy leaves jelly-like (10%), which wobbles for a long time, or rigid (4%).
- Compound leaves bend as a whole; their leaflets don't move separately yet.
- Leaves don't push each other.
- **Cost:** under 4 ms per frame for the heaviest plant tested, only while something moves.

## Whole plants that move
Approved by the user 2026-12-21. In `prototype/leafy-stems/`: brush any plant. Stems move as in `prototype/shared/stem-engine.js` (`step`), leaves as in [Leaf physics](#leaf-physics); a moving stem carries its leaves, which lag and swing after it. The plant lab and the stem page use the same stems.

| Stem | Moves |
|---|---|
| **Woody** | hardly: thin twigs shiver and stop at once, a trunk stands still. Tips move about 7% of the plant's height when brushed (it was 40 to 50%) |
| **Soft (herbaceous)** | sways, about half the plant's height, rests after about a second |
| **Fleshy** | gives a little and doesn't swing, about 7% |

- **Thick stems give less** than thin ones of the same kind.
- The push counts the cursor's whole way, so a fast brush misses nothing, and the speed no longer depends on the screen.
- Leaves hang by their own weight, but at rest not into the soil or through the case walls. While they swing they can briefly pass both.
- **Cost:** up to about 7 ms a frame for the heaviest plants tested; only plants that move are worked out.
- Not included: pushing a leaf doesn't pull on its stem yet.

**Rules that keep the parts together:**
- **A branch starts no wider than the stem it grows from**, then swells to its own width. A fat branch on a thin stem looks like a drop or a club, not like something stuck on. Its foot is round and hidden inside the parent.
- **Stems that would sag into the soil lie along it**, and at a wall of the case they turn up. Only what is meant to root goes under.
- **Leaf thickness** in the plant's data is the thickness that is drawn. The old *Leaf shape* setting (needle, strap, lance…) no longer does anything: the leaf generator decides, so it can't be a signature trait.

## Leaf size and count
Approved 2026-12-21 in `prototype/leafy-stems/` (rules: `prototype/shared/leaf-plan.js`). The skeleton offers a place for a leaf at every node: 30 on a typical plant, up to about 1,900. The plan picks which places are used. It never changes the skeleton.

1. **Size:** the generator's leaf size (type, stoutness, habitat), on the new scale (tiny 5 to giant 100 plant pixels). Many plants then go one size up (45% of tiny and small, 35% of medium, 20% of large), because the new leaves need room to show their shape and pattern. Giant comes from huge (28%) or large (3%). (Enlarged 2026-12-21: the user found leaves a bit small.)
2. **It has to suit the plant:** a leaf longer than about nine tenths of the plant is pulled back. One plant in eight ignores this, so a small plant with an enormous leaf still turns up.
3. **Allowance:** total leaf area = the room around the stems × **fullness**. The real outline counts, so a plant can carry many needles or a few discs.
4. **Fullness:** airy by default, so the stems stay in view. 10% of plants are far fuller and 8% nearly bare, wherever they live. Arid, dry, lean and frigid places give fewer leaves; moist and rich ones more. Rosettes, tufts, bulbs and palm crowns get more, because their leaves overlap by nature.
5. **Limit:** 90 leaves, rising to 240 for tiny ones, which crowd less.
6. **Habit:** where the leaves sit, rolled per plant: at the shoot ends, spread evenly, in clumps (some shoots leafy, others bare), mostly at the top, mostly on one side, mostly low. Pairs and whorls are kept or dropped together, old thick wood is mostly bare, and each new leaf keeps away from those already there. Plants whose leaves come from one point have no habit.
7. **Two sizes:** 8% of plants carry a few leaves about twice as big as the rest.
8. **Fitting in:** a leaf that would cross the case or the soil turns away, and only then gets shorter.

**Fixed rules:** rosettes, tufts, bulbs and the other plants that are mostly leaf are never leafless; rosettes keep at least 5 leaves and tufts 4; leaf rosettes and strings always have fleshy leaves.

On 2,000 random plants: 8% leafless (mostly succulents), typically 14 leaves (10% have 2 or fewer, 10% have 61 or more), 5% at the limit. The usual leaf is 15 plant pixels long.

| Leaf size | Plants | Typical count |
|---|---|---|
| tiny | 7% | 36 |
| small | 27% | 22 |
| medium | 32% | 12 |
| large | 25% | 10 |
| huge | 7% | 6 |
| giant | 2% | 6 |

## Leaf shape from the plant
Accepted 2026-12-21, in `prototype/leafy-stems/` (weights: `prototype/shared/leaf-lean.js`). The plant multiplies the leaf generator's own odds; it never bans a shape, so nearly every kind of leaf can turn up on every body plan. Pattern, veins, shading and colours stay pure chance.

**Body plan** (strongest leans; the full list is in the code):

| Plants | Lean toward |
|---|---|
| Tree, shrub | oval and lance blades, feathers |
| Palm-like | feathers and fans (about 6 in 10), ribbons, deep cuts |
| Tuft, bulb, corm | ribbons and needles (a third of tufts and bulbs have ribbons), one blade; corms also lances |
| Rosette, leaf rosette | one blade, hardly any stalk |
| Mat | discs, trios, hearts |
| Climbers | heart and arrow bases (4 in 10, twice the usual), wide and star blades, stalks; pairs on tendril climbers and ladders |
| Tuber | hearts, arrows, wide blades, very long stalks |
| Rhizome | feathers, lances, discs |
| Succulents | fleshy: fingers on columns, paddles on pads, beads on strings, claws on springs |
| Fountain, tentacle, net, periscope | ribbons and needles; discs and forks; stars and forks; one big disc, star, fan or wheel |

**Fleshy leaves:** about 85% on succulents (always on leaf rosettes and strings, 30% on caudices), 35% on tentacles, 5–10% on most others.

**The stem:** crowded or whorled leaves lean narrow, widely spaced ones broad; stout stems carry more divided and cut leaves; drooping leaves more often have a tail tip.

**Echo:** what is odd about the stem tends to come back in the leaf. Forking stems → forking leaves; coils and spirals → curled ones; S-waves → snaking ones; beaded and segmented stems → chains and beads; lobed stems → cut leaves; thorns and spines → spiky edges. It ties a strange plant together without copying any Earth plant.

## Leaf shape from the habitat
Accepted 2026-12-21, in `prototype/leafy-stems/` (a row per habitat, and a guessing game with the habitat hidden). The habitat multiplies the same odds, on top of the plant type and the stem, at the skeleton's strength (each nudge to the power 0.8). Nothing is banned. Pattern, veins and colour say nothing about the habitat.

Counted on 30,000 random plants. **Likelier:** how many times more often a plant from that habitat shows it than one from elsewhere. **Same body plan:** the same, comparing a tree with other trees.

| Seen | Suggests | Shown by | Likelier | Same body plan |
|---|---|---|---|---|
| Broad leaves (wide, disc, heart) | shade | 24% | ×3.0 | ×2.3 |
| Very long stalks | shade | 11% | ×3.5 | ×3.2 |
| Narrow leaves (needle, ribbon) | bright or blazing light | 22% | ×1.7 | ×1.7 |
| Double divided | bright light in open or hot places | 5% | ×1.5 | ×1.8 |
| Fleshy leaves | arid or dry soil | 28% | ×3.2 | ×1.9 |
| Tail tip | humid air | 11% | ×3.2 | ×2.7 |
| Holes | understory or humid air | 8% | ×2.0 | ×1.8 |
| Saw edge | cool or colder | 10% | ×3.3 | ×3.0 |
| Ribbons, arrows, discs | wetland or waterlogged | 24% | ×2.5 | ×2.0 |

- **Guessing game:** four habitats to choose from, one right. A simple counting program that sees the main leaf and stem traits is right 54% of the time (luck: 25%). Hot desert (84%) and dark undergrowth (71%) are the clearest, a rich, mild garden (35%) the hardest, as it should be: it has no extreme to show.
- Broad leaves in wetlands (discs) and in shade overlap on purpose: one clue is a hint, two or three together are an answer.
- Saw edges can't be seen on leaves shorter than about 7 plant pixels.
- Not included yet: a link between the habitat and how limp or stiff leaves feel when touched.

Signature leaf traits and calmer patterns on plants with many leaves are set aside: the user isn't sure they are wanted (2026-12-21).

## How a leaf is drawn
A leaf = **shape × decoration × shading × coat**, in the plant's dark and light colour.

- **Ground:** a leaf is either a **dark leaf** (dark colour, marks and shading dots in the light one) or a **light leaf** (the opposite). Same for the whole plant.
- **Line marks** keep a thin clear band of ground around them, and shading is lighter under a decoration, so patterns stay readable.
- **Coat:** makes a whole leaf evenly darker or lighter, by a different amount on each leaf, so crowded leaves stay apart. Ground, marks and shading all fade together.
  - Five steps, from lightest to darkest. Each leaf takes a step unlike the leaves it overlaps (pure chance often gave touching leaves the same tone). Leaves at the back lean darker, front ones a little lighter.
  - A leaf that is already all dark spends its steps on getting lighter, and the other way round.
  - Fleshy leaves take only about a third of it.
  - The heaviest coat is 0.65 of the way to a solid colour. Stronger separates leaves better, but weakens the plant's dark or light character.
- **Speed:** each leaf's darkness map is worked out once; every frame only turns the map and dithers it. Finished pixels are never stored, because the dots must not move with the leaf. In the leaf test, 150 leaves take about 2 ms per frame and 700 about 4 ms (16 ms is the budget). Preparing leaves costs about 0.4 s for 700, once, so it needs spreading out or sharing prepared leaves. The coat is applied while drawing, so shared leaves can still differ.
- **Clutter:** bold patterns (maze above all) on crowded plants still run together a little, so they should be rarer on leafy plants.

## Ideas not used yet
Kept for later.
- **Edge extras:** hairs (dry, bright or cold places), coloured rims, beads. Skipped for now.
- **Special leaves,** rare: traps (mostly on peat), tendrils at the tip of a leaf, tank rosettes that hold water (perched), scales (cold).
- **Changes as a leaf grows:** spots and holes appear in steps.

# Stems and body plan
The body plan is the skeleton every organ hangs on: size, stems, nodes and branching. It's where a plant feels most familiar or most strange.

## No alien levels
Every parameter has **one list of levels**. Levels that would look unusual on Earth (a coiling stem, a club-shaped trunk, a crown on one side) are ordinary levels with lower base weights, and the habitat nudges them like any other:
- coils on perched plants and in humid air (holding on);
- kinked and spiral stems in windy, rocky and cold places;
- jointed (segmented) stems in wetlands, like giant horsetails;
- beaded stems (a swelling at every node) on perched and dry plants, like orchid pseudobulbs;
- club-shaped and swollen stems where water must be stored;
- hooked tips in shade (searching);
- crowns on one side in open and rocky places (wind-shaped, like flag trees);
- branches that curl back down in humid air and on perched plants.

So a strange plant is still a clue to its home. A plant looks strange because of chance and because of how its parts **combine**, never because the generator flagged it. The code keeps no list of "alien" or "extreme" levels.

**Earth logic, alien magnitude** stays the guide for writing weights: start from what real botany does, then let rarer shapes carry the same logic further. It's not an Earth plant generator; Earth botany is the logic underneath, not the look on top.

## Signature traits
A plant should read as **a plant with one striking thing**, not as four mild oddities. So parameters are rolled in two passes:
1. **Usual levels first:** every parameter rolls from its base weights, its sub-form and the habitat (see [Rolling the skeleton](#rolling-the-skeleton)).
2. **Then 1–3 signatures:** a few parameters are pushed to a level that was **unlikely for this plant**. The new level is drawn from the plant's own odds, flattened (`odds ^ 0.5 × (1 − odds)`): rare levels get a real chance, the likely ones lose out, and levels the habitat favours stay likelier than the rest. There is no list of extreme levels. For the branch parameters (see [Trunk and branches](#trunk-and-branches)) a signature means branches unlike the trunk.

- A **weirdness** dial (default 30%) sets how many signatures a plant gets. On the dashboard's page Plants Generator it is called strangeness.
- Parameters that define the type (stem kind, and the sub-form's fixed ones) never become signatures.
- Each parameter has a signature weight: curve, branch kind and branch curve are picked most often; size, fork arms and stem kind least.
- Only parameters the sub-form uses can become signatures (see [Parameters a sub-form ignores](#parameters-a-sub-form-ignores)). The candidates are re-checked after each pick, because one signature (depth 0, say) can switch others off.
- In the lab a signature is marked with ★ in the panel and listed under the plant.
- **Known gap:** a signature can still change nothing visible (a branch signature on a plant that grew no branches, "straight" on an already straight stem). It should be re-rolled or skipped when it can't show.

## Nodes and internodes
- A stem is a chain of **nodes** (where leaves attach) and **internodes** (the bare stretches between them). Leaves, branches and flowers all grow from nodes: branches and flowers from the **axil**, the angle between leaf and stem.
- So **branches copy the leaf arrangement:** opposite leaves give opposite branches (maple, lilac), alternate leaves give alternate branches.
- The leaf **arrangement** (see [Leaves](#leaves)) is not rolled on its own. It comes from two stem settings:

  | Arrangement | Leaves per node | Internodes |
  |---|---|---|
  | Alternate | 1 | normal |
  | Opposite | 2 | normal |
  | Whorled | 3+ | normal |
  | Basal rosette | any | squashed to nothing at the base |
  | Tip clusters | any | squashed at the end of each shoot (rhododendron, aeonium, palm crown) |

- **Bolting:** a rosette stretches its internodes again to raise a flower stalk, as lettuce and dandelions do.
- **Front view:** opposite pairs rotate a quarter turn at each node (decussate), so pairs alternate between pointing sideways and facing the viewer (foreshortened). Alternate leaves spiral; in front view they alternate sides, now and then one in front of or behind the stem.

## Stoutness
One setting ties stem thickness, branching and leaf size together, after **Corner's rules** (1949): the thicker the stems, the bigger the leaves and the fewer the branches.

| Level | Stems | Branching | Leaves | Examples |
|---|---|---|---|---|
| **Slender** | thin twigs | many | many, small | heather, birch, most shrubs |
| **Medium** | | | | |
| **Stout** | few, thick | little or none | few, huge | papaya, cycads, palms, tree ferns, giant groundsels |

Stoutness biases stem thickness, branch depth and leaf size against leaf count (see [Leaf size and count](#leaf-size-and-count)). It's a weight: a stout plant with tiny leaves is rare, not impossible.

## Branching
**Pattern:**

| Pattern | How it grows | Silhouette | Examples |
|---|---|---|---|
| **Leader** (monopodial) | The main tip keeps growing; side branches stay smaller | Cone or spire | Fir, spruce |
| **Relay** (sympodial) | The tip stops (often in a flower); a side bud takes over | Zig-zag stems, rounded or spreading crown | Oak, most shrubs and herbs |
| **Fork** (dichotomous) | The tip splits into two equal arms | Candelabra, umbrella | Dragon tree, quiver tree |

**Other parameters:**

| Parameter | Levels |
|---|---|
| **Depth** | 0–3, capped by type |
| **Angle** | steep (fastigiate), spreading, flat (tiered), drooping (weeping), curl back (down, then up) |
| **Placement** | low, even, high, one side |
| **Fork** | 2 arms, 3 arms |

**Stem budget:** total stems are capped (the old engine used 36); branch counts scale down to fit. Without the cap, bushy plants turn into a blob where every level looks the same (lesson from [[plant_generator]]).

## Stem shape
| Parameter | Levels |
|---|---|
| **Curve** | straight, lean, arching, zig-zag, S-wave, spiral, coil, hooked tip, kinked |
| **Taper** | thick base, even, club (thicker toward the tip), swollen middle, beaded (a swelling at every node), segmented (pinched at every other node), lobed (many lumps along the body) |
| **Internode length** | short, normal, long |
| **Internode rhythm** | even, long-short alternating, lengthening toward the tip, shortening toward the tip |
| **Growth direction** | up, sideways then up, down then curling up |
| **Leaves per node** | 1, 2, 3, 6 (star-shaped whorls) |

- Curve is one of the strongest levers on how familiar or strange a plant looks. Zig-zag comes naturally from relay branching.
- Every stem also has a small personal wobble (a lean and a soft bend, kept under the "lean" level), as in [[plant_generator]], so even straight plants aren't ruler-straight.

## Trunk and branches
Branches don't have to copy the trunk. Five branch parameters each default to **same** (copy the trunk) and are mostly set by [signatures](#signature-traits):

| Branch parameter | Levels | Example |
|---|---|---|
| **Stem kind** | same, woody, herbaceous, fleshy | a fleshy trunk with woody twigs (bottle tree), a woody trunk with soft green shoots |
| **Branching** | same, leader, relay, fork | a leader trunk whose branches fork |
| **Curve** | same, any curve level | a straight trunk with coiling branches |
| **Stoutness** | same, slender, medium, stout | a slender trunk with stout arms |
| **Taper** | same, any taper level | an even trunk with club-shaped branches |

The branch rules apply where a branch leaves the **trunk**; deeper branches inherit from their parent branch.

**A branch of another kind** grows to its own kind's girth: it doesn't take the parent's fixed width or its shape gene. On a fat fleshy parent it starts at the parent's edge, not inside the body. A herbaceous branch on a leafless plant (a succulent, say) gets small leaves: green colour alone doesn't make a stem read as soft.

**Inherited drift:** every branch gets a slightly changed copy of its parent's traits (branch angle, curve strength, length, girth, uprightness), and passes that copy on. Changes add up down a lineage, so one limb can be visibly longer, lazier or more curved than its neighbour, as on real trees. The weirdness dial scales the drift.

**Bud sports:** rarely a branch mutates, and all its own branches inherit the mutation. A sport is meant to feel special: about one branched plant in ten carries one at the default weirdness (about 4% at none, 20% at full), and never more than one limb per plant. Like a real sport it isn't passed on by seed, so siblings differ: one may have it, the others not.

| Sport | What changes |
|---|---|
| **Broom** | short internodes, two extra levels of dense twigs (a witches' broom) |
| **Fleshy** | the limb turns fleshy |
| **Spiral** | the limb spirals or coils |
| **Giant** | longer and thicker |
| **Weeping** | the limb arches over and hangs |

Sports are listed under the plant in the lab. They are a natural hook for breeding later: cuttings from a sported limb could carry the sport.

**Fleshy girth:** a fleshy stem thickens with the number of branches it carries much more weakly than a woody one (load^0.3 instead of Leonardo's square root), and is capped, so a branched fleshy plant doesn't turn into one huge cone.

## Stem kinds
Every kind uses the same node model: all of them carry leaves at nodes and branch from axils.

| | Woody | Herbaceous | Fleshy |
|---|---|---|---|
| **Touch** | stiff | soft, springy; can droop under its own weight | stiff, heavy |
| **Thickens with age** | yes | no | swells with stored water |
| **During rest** | stays (deciduous ones drop their leaves) | dies back to the crown | stays, shrivels slightly |
| **Drawn** | its own two colours, mostly dark | mostly the leaf colours | leaf colours or a calm pair of its own, mostly light (see [Drawing stems](#drawing-stems)) |

- Herbaceous stems branch like woody ones (tomato, basil, sunflower), only less deep.
- Fleshy stems belong to succulents and storage cross-traits. Succulence shows through shape: globes, columns, pads, beads, a swollen base or trunk.

## Armature
| Level | What it is | Where |
|---|---|---|
| **None** | | |
| **Prickles** | Outgrowths of the skin (rose) | Scattered along the stem |
| **Thorns** | Modified branches (hawthorn) | At the axils |
| **Spines** | Modified leaves (cactus) | At the nodes; on cacti in rows along the ribs |
| **Hooks** | Claws that curl right back | Along the stem; climbers in the understory |

Favoured by arid, hot and open habitats. Drawn as filled sharp shapes at the stem's edge, never on top of the stem shape (see [Drawing stems](#drawing-stems)). For the player: an armed plant probably comes from somewhere dry or exposed.

## Size
**Levels:** tiny, small, medium, large, huge, relative to the case.

Habitat first, type second:
- **Habitat:** shade pushes toward tall and reaching; open and rocky toward low; rich soil toward big; lean soil and cold toward small; arid toward small or a stout storage body.
- **Type:** trees and climbers lean big; cushions and rosettes small.

A plant that reaches the **case ceiling** bends over and grows along it, like roots turning sideways at the bottom. It tells the player the plant wants a taller case.

## Branching depth by type
| Woody | Herbaceous | Climber | Succulent | Geophyte |
|---|---|---|---|---|
| up to 3 | 0–2 (2 uncommon) | 0–1 | 0–2 | 0 |

## Sub-forms
| Type | Sub-form | Stems | Branching | Internodes, leaves |
|---|---|---|---|---|
| **Woody** | Tree | One trunk, crown | Leader or relay, depth 2–3 | normal |
| | Shrub | Many stems from the base | Relay, depth 1–2 | normal |
| | Palm-like | One stout trunk, ring scars | None; rarely forks (dragon tree) | tip cluster |
| | Creeping | Run along the ground, tips turn up | Relay, depth 1–2 | short |
| **Herbaceous** | Rosette | Hidden | None until it bolts | squashed at the base |
| | Upright | 1–3 stems | Relay at the top, depth 0–2 | normal |
| | Tuft | Many unbranched shoots from the base | None | almost all leaf |
| | Cushion | A dome covered in tiny leaves; branches implied, not built | | |
| | Mat | Runners along the soil, rooting at the nodes | Short upright shoots | normal |
| **Climber** | All | One long main stem pinned to the back wall (see [Climbers in the case](#climbers-in-the-case)) | Few side branches | long; tendrils at the nodes (as on grape) |
| **Succulent** | Column, globe, candelabra | Ribbed, fleshy | None, or candelabra arms curving up | spines along the ribs |
| | Pads | A chain of flat segments, 1–3 new pads at each tip (prickly pear) | | |
| | Rosette | Hidden, or a stem with rosettes at the tips (aeonium) | | squashed |
| | Strings | Trailing thin stems | | beads |
| | Caudex | Swollen base, thin stems on top | | |
| **Geophyte** | All | Almost none above ground; a leafless flower stalk | None | basal leaves |
| | Rhizome | A horizontal stem in the soil window, leaf fans along it | | |
| | Tuber | Rarely a leafy upright stem (potato) | | |

## Succulent bodies
### Shape genes
Columns, candelabras, globes, pads and caudices get a **shape gene**, rolled once per plant. Every pad, globe or stem gets a slightly jittered copy, so a plant's bodies look related but never identical.

| Gene | What it sets | Driven by |
|---|---|---|
| **Widest point** | low (bottle), middle (spindle) or high (club) | taper |
| **Fullness** | full and boxy, or pointed at the ends | taper (swollen middle and beaded are full) |
| **Width ratio** | width against length (globes: against height) | stoutness |
| **Lumps** | slow swellings along the body; many and strong when lobed | taper |
| **Waist** | a pinch in the middle (pads), or every other node (stems) | taper: segmented |
| **Lopsidedness** | one side fuller than the other | random |
| **Bend** | how the body's centreline arches, waves or hooks | curve |
| **Tip** | round (most), pointed, flat (cut off) or notched (heart-shaped); the same on every body of the plant and its siblings | random; notched is likelier when lobed |
| **Profile strength** | how strongly a stem follows its width profile | taper (even is weaker) |

Pads and globes are randomized blobs built from these genes. Columns and candelabras use them as a width profile along the stem, plus lumps and the tip shape.

### Body plan → pads
Pads don't have nodes like other stems, so the body-plan parameters map onto them:

| Parameter | On pads |
|---|---|
| **Stoutness** | how fat the pads are |
| **Taper** | where each pad is widest |
| **Curve** | how pads bend; zig-zag flips the bend on every other pad |
| **Branching** | leader: a new pad at each rim spot; relay: one pad at a time, zig-zagging; fork: equal pads at the tip |
| **Depth** | how many pads high the plant gets (up to 4) |
| **Leaves per node** | how many pads grow from one pad |
| **Placement** | where on the rim new pads grow: low, along the sides, near the tip, or one side only |
| **Branch angle** | how new pads point: steep, spreading, flat, drooping, curling back |
| **Internode rhythm** | how pad size changes up the plant: shrinking (default), growing, or alternating big and small |
| **Growth direction** | the first pad leans sideways or down |

### Leaves on fat bodies
Leaves on a thin stem sit at the nodes. On a fat body, nodes lie on the centreline, so leaves growing only there look wrong, especially on wide plants. Leafy columns, candelabras, pads and globes spread their leaves over the body instead, in a **leaf-spot style** rolled per plant:

| Style | Where the leaves grow |
|---|---|
| **Edges** | along both silhouettes, pointing out |
| **Scatter** | all over the face |
| **Crown** | only near the top of each stem; on pads, only on the youngest pads (as prickly pears leaf on new growth) |
| **Mixed** | one at each node, the rest on the edges and the face |

- Edge leaves grow from behind the silhouette, so their base is hidden. Face leaves sit on top of the body.
- A leaf too big for the face goes to an edge: big leaves stacked down the middle read as a green stripe.
- The count follows the body's size (at most 4 per stem segment, 3 per pad or globe), and a per-plant density varies it.
- On pads and globes leaves stay on the upper part, away from the soil.
- Thin branches of another kind on a fat body keep ordinary node leaves.

## Parameters a sub-form ignores
Some parameters do nothing on some sub-forms. The lab dims them in the panel, and they can't become [signatures](#signature-traits).

| Sub-form | Ignores |
|---|---|
| Tree, climber | — |
| Shrub, upright, creeping | growth direction |
| Palm-like | branch angle, placement |
| Rosette, tuft, bulb | branch angle, placement, squashed internodes |
| Leaf rosette | the same, and stem kind |
| Mat | growth direction, branching, depth, branch angle, placement, squashed internodes |
| Column, candelabra | growth direction |
| Globe | stem kind, branching, depth, branch angle, placement, internode rhythm, growth direction, leaves per node, squashed internodes |
| Pads | stem kind, squashed internodes |
| Caudex | stem kind, growth direction |

Also, in every sub-form:
- Fork arms are ignored unless the branching is fork.
- Leaf shape, angle and thickness are ignored when there are no leaves.
- Depth is ignored on palm-likes and rosette forms unless they fork.
- The branch parameters are ignored on plants without branches: depth 0, globes, pads, mats, rosette forms, and palm-likes that don't fork.

## Siblings
A plant's **shape gene has its own seed**, separate from the plant's seed. Rolling a new seed with the same parameters (the lab's **New seed** button) keeps the shape gene, so the result is a **sibling**: the same body shape, with different branching, leaf positions, small per-pad variation and details. This is the base for seeds from one parent plant later; breeding will decide when the shape gene itself changes.

## Habitat influences
All weights:
- **Light:** shade gives long internodes, thin stems, few branches, leader growth reaching up. Bright gives compact, short internodes, bushy.
- **Niche:** open and rocky (wind) give low, stout or prostrate, cushions and creepers. Wetland gives upright, unbranched, jointed stems (reeds, horsetail). Perched gives small, hanging stems and **pseudobulbs** (swollen stem segments, as on orchids). Understory gives tall and reaching, or climbing.
- **Temperature:** cold gives leader trees with a cone shape (they shed snow), low and compact plants. Hot and dry gives flat-topped umbrella crowns (acacia) and armature.
- **Water:** arid gives thick storage stems, few leaves, green photosynthetic stems, armature. Moist gives lush, long, more branched.
- **Humidity:** humid or saturated gives long internodes and hanging stems.
- **Soil:** rich gives bigger and more branched; lean gives wiry and small.
- **Seasonality:** dry rest gives swollen stems; cold rest favours deciduous woody plants.

### Rolling the skeleton
After the [sub-form](#picking-the-sub-form) and any [cross-trait](#cross-trait-chances), the plant rolls its **skeleton**: the stem settings plus the leaf settings that depend on the stem (leaf size, count and arrangement). **Leaf details** (shape, margin, surface, thickness, angle) come after, in their own step: they mostly follow the habitat, not the stem. Until that step is designed, leaf shape, angle and thickness are rolled from simple placeholder weights.

Roll order (each parameter can be pulled by the ones before it):

```
size → stoutness → stem kind → internode length → branching → depth → branch angle → placement → fork arms
→ curve → taper → internode rhythm → growth direction → leaves per node → squashed internodes → armature → leaf size
→ cross-trait changes → signatures
```

Each level's weight:

```
weight = (sub-form weight × earlier traits) ^ 1.2  ×  (habitat nudges) ^ 0.8
```

- **Every level is in the same list.** There are no Earth and alien levels: a coil or a club-shaped stem is a level with a lower base weight, nudged by the habitat like any other (see [No alien levels](#no-alien-levels)).
- **Base weight:** the parameter's default weights (table below).
- **Sub-form weight:** the sub-form's own preferences. They are **nudges, not limits**: a level the sub-form doesn't list keeps 0.15 × its base weight, so a tree can still, rarely, coil. Only the parameters that define the type or the sub-form are limited to the listed levels: stem kind always, plus squashed internodes on rosette forms and palm-likes, leaf thickness on leaf rosettes and strings, depth on mats.
- **Earlier traits:** Corner's rules (stout pulls leaf size up and depth down, slender pulls leaf size down) and plant size (tiny plants rarely get large leaves).
- **Habitat nudges:** the tables below.
- Every allowed level keeps a **0.3 % floor**. The floor is kept low on purpose: when it was 1 %, rare levels sat on the floor and the habitat nudges couldn't show through.
- [Signatures](#signature-traits) are rolled last, from the plant's own odds.

Changes from the stem lab, found by simulating:
- **The sub-form's sharpening drops from ^1.6 to ^1.2, and habitat is softened less (^0.8 instead of ^0.5).** With the old values the sub-form drowned the habitat out: large leaves were no more common in shade than in sun.
- **Corner's rule on slender stems is weaker** (small leaves ×1.8, large ×0.6, instead of ×2.5 and ×0.3). Shade makes stems slender, and the old rule then cancelled shade's big leaves. Real shade plants have both.
- **Sub-form weights became nudges** (see above), and the formerly "alien" levels got real base weights and habitat nudges.

New parameter: **internode length** (short, normal, long), so shade can show as long, stretched stems and bright light as compact ones. Leaf size gets a rare **none** level outside succulents (leafless green stems, like broom or ephedra), mostly in arid habitats.

The prototype is `prototype/plant-lab/`: it grows plants from a habitat through every step so far, with locks for any habitat variable, the type and the sub-form, and each parameter's odds on hover. *New look* keeps the skeleton and rolls another leaf, colours and stem surface; a *sibling* keeps the leaf and colours and grows another skeleton. Three buttons over the plant set what the cursor does: *Touch* brushes it, *Zoom* enlarges the finished picture (same pixels, never more detail), *Inspect* opens a clicked leaf or flower in a window, built again at large size with all its detail (`prototype/shared/close-up.js`). The generator is `prototype/shared/plant-gen.js`, the skeletons are in `prototype/shared/stem-engine.js`, the drawing in `prototype/shared/plant-view.js`. Sub-forms the engine can't draw yet borrow the closest builder (cushion → shrub, strings → creeping, climber grips → climber, corm, tuber and rhizome → bulb).

### Habitat nudges
Blank cells have no opinion (1). Stem kind and squashed internodes have no table: the sub-form, cross-traits and signatures set them.

**Size:**

| | tiny | small | medium | large | huge |
|---|---|---|---|---|---|
| **Light:** deep shade | 0.7 |  |  | 1.5 | 1.5 |
| blazing | 1.3 | 1.3 |  | 0.8 | 0.6 |
| **Niche:** open | 1.3 | 1.3 |  | 0.7 | 0.5 |
| understory | 0.7 |  |  | 1.4 | 1.4 |
| rocky | 1.8 | 1.5 |  | 0.5 | 0.3 |
| wetland | 0.6 |  | 1.3 | 1.5 |  |
| perched | 1.5 | 1.6 |  | 0.5 | 0.3 |
| **Soil:** gritty | 1.4 | 1.2 |  | 0.8 | 0.6 |
| lean | 1.3 | 1.2 |  |  | 0.7 |
| rich | 0.7 |  |  | 1.4 | 1.4 |
| peat |  | 1.2 |  |  | 0.7 |
| **Temp:** frigid | 2.5 | 1.5 |  | 0.4 | 0.2 |
| cold | 1.6 | 1.3 |  | 0.7 | 0.4 |
| warm |  |  |  | 1.2 |  |
| **Water:** arid | 1.4 | 1.3 |  | 0.7 | 0.5 |
| dry | 1.2 |  |  |  | 0.8 |
| moist |  |  |  | 1.3 | 1.3 |

**Stoutness:**

| | slender | medium | stout |
|---|---|---|---|
| **Light:** deep shade | 2 |  | 0.6 |
| partial | 1.3 |  |  |
| blazing |  |  | 1.3 |
| **Water:** arid | 0.5 |  | 2.5 |
| dry | 0.7 |  | 1.6 |
| moist | 1.2 |  |  |
| **Niche:** open |  |  | 1.3 |
| understory | 1.5 |  | 0.8 |
| rocky | 0.8 |  | 1.6 |
| wetland | 1.5 |  |  |
| **Soil:** gritty | 1.2 |  |  |
| lean | 1.4 |  |  |
| rich |  |  | 1.2 |
| **Temp:** frigid |  |  | 1.8 |
| cold |  |  | 1.3 |
| **Season:** dry rest | 0.7 |  | 1.8 |

**Internode length:**

| | short | normal | long |
|---|---|---|---|
| **Light:** deep shade | 0.5 |  | 3 |
| partial |  |  | 1.4 |
| bright | 1.3 |  |  |
| blazing | 1.8 |  | 0.5 |
| **Humidity:** humid |  |  | 1.3 |
| saturated |  |  | 1.6 |
| **Niche:** open | 1.4 |  |  |
| understory |  |  | 1.6 |
| rocky | 1.8 |  | 0.6 |
| wetland |  |  | 1.3 |
| **Temp:** frigid | 2 |  |  |
| cold | 1.5 |  |  |
| **Water:** arid | 1.6 |  |  |
| moist |  |  | 1.3 |
| **Soil:** lean | 1.2 |  |  |
| rich |  |  | 1.3 |

**Branching:**

| | leader | relay | fork |
|---|---|---|---|
| **Light:** deep shade | 2 |  |  |
| bright |  | 1.3 |  |
| blazing |  | 1.3 | 1.3 |
| **Temp:** frigid | 3.5 |  |  |
| cold | 3 |  |  |
| cool | 1.6 |  |  |
| warm | 0.8 |  |  |
| hot | 0.6 |  | 1.5 |
| scorching | 0.5 |  | 2 |
| **Water:** arid | 0.7 |  | 2 |
| dry |  |  | 1.5 |
| **Niche:** understory | 1.5 |  |  |

**Depth:**

| | 0 | 1 | 2 | 3 |
|---|---|---|---|---|
| **Light:** deep shade | 1.8 | 1.3 | 0.7 | 0.4 |
| bright |  |  | 1.2 | 1.3 |
| blazing |  |  | 1.2 | 1.2 |
| **Water:** arid | 1.3 |  |  | 0.6 |
| moist |  |  | 1.2 | 1.3 |
| **Soil:** lean |  |  |  | 0.7 |
| rich |  |  | 1.3 | 1.4 |
| **Niche:** wetland | 4 |  | 0.4 | 0.2 |

**Branch angle:**

| | steep | spreading | flat | drooping | curl back |
|---|---|---|---|---|---|
| **Temp:** frigid |  |  |  | 2.5 |  |
| cold |  |  |  | 2 |  |
| cool |  |  |  | 1.3 |  |
| warm |  |  | 1.2 |  |  |
| hot |  |  | 1.8 |  |  |
| scorching |  |  | 2.2 |  |  |
| **Water:** arid |  |  | 2.5 | 0.6 |  |
| dry |  |  | 1.8 | 0.8 |  |
| **Light:** deep shade | 0.6 |  |  |  |  |
| blazing | 1.3 |  |  |  |  |
| **Humidity:** humid |  |  |  | 1.6 | 1.6 |
| saturated |  |  |  | 2.2 | 2.2 |
| **Niche:** open | 1.2 |  |  |  |  |
| perched |  |  |  | 2.5 | 2 |

**Placement:**

| | low | even | high | one side |
|---|---|---|---|---|
| **Light:** deep shade |  |  | 1.8 |  |
| partial |  |  | 1.2 |  |
| **Water:** arid |  |  | 1.5 |  |
| dry |  |  | 1.3 |  |
| **Temp:** hot |  |  | 1.3 |  |
| scorching |  |  | 1.5 |  |
| **Niche:** open | 1.3 |  |  | 3 |
| understory |  |  | 1.5 | 0.5 |
| rocky |  |  |  | 4 |
| wetland |  |  |  | 0.6 |

**Fork arms:**

| | 2 | 3 |
|---|---|---|
| **Water:** arid |  | 1.6 |
| **Temp:** scorching |  | 1.4 |

**Curve:**

| | straight | lean | arching | zig-zag | S-wave | spiral | coil | hooked tip | kinked |
|---|---|---|---|---|---|---|---|---|---|
| **Niche:** open |  | 1.5 |  |  |  | 2.5 | 0.5 |  |  |
| understory |  |  |  |  | 2.5 |  |  |  | 0.6 |
| rocky |  | 1.6 | 1.3 | 1.2 |  | 2.5 | 0.5 |  | 4 |
| wetland | 3 | 0.6 |  |  | 2 |  | 0.5 |  | 0.5 |
| perched |  |  |  |  |  |  | 5 | 2 | 0.6 |
| **Light:** deep shade |  | 1.4 | 1.6 |  | 1.6 |  |  | 4 |  |
| partial |  |  |  |  |  |  |  | 1.5 |  |
| bright |  |  |  |  |  |  |  | 0.5 |  |
| blazing |  |  |  |  |  |  |  | 0.3 |  |
| **Humidity:** dry air |  |  |  |  |  |  | 0.5 |  |  |
| humid |  |  |  |  |  |  | 1.8 |  |  |
| saturated |  |  | 1.4 |  |  |  | 2.5 |  |  |
| **Temp:** frigid |  | 1.4 |  |  |  | 2.5 |  |  | 1.5 |
| cold |  |  |  |  |  | 1.6 |  |  | 1.4 |
| hot |  |  |  |  |  | 0.7 |  |  |  |
| scorching |  |  |  |  |  | 0.7 |  |  |  |

**Taper:**

| | thick base | even | club | swollen middle | beaded | segmented | lobed |
|---|---|---|---|---|---|---|---|
| **Water:** arid | 1.6 |  | 3 | 3 | 2 | 0.3 | 2.5 |
| dry |  |  | 2 | 2 | 2 | 0.5 |  |
| moist |  |  | 0.5 | 0.5 |  |  | 0.5 |
| waterlogged |  |  | 0.3 | 0.3 | 0.5 | 3 | 0.3 |
| **Season:** dry rest | 1.6 |  | 1.8 | 2.2 | 1.5 |  |  |
| **Niche:** understory |  |  | 0.6 |  |  |  | 0.6 |
| rocky |  |  |  |  |  |  | 2 |
| wetland |  | 1.5 |  |  |  | 5 |  |
| perched |  |  |  | 1.5 | 5 |  |  |
| **Temp:** scorching |  |  |  |  |  |  | 1.5 |

**Internode rhythm:**

| | even | long-short | lengthening | shortening |
|---|---|---|---|---|
| **Season:** dry rest |  | 1.8 |  |  |
| cold rest |  | 1.8 |  |  |
| **Light:** deep shade |  |  | 2 |  |
| blazing |  |  |  | 1.5 |
| **Temp:** frigid |  |  |  | 1.8 |
| cold |  |  |  | 1.4 |

**Growth direction:**

| | up | sideways then up | down then up |
|---|---|---|---|
| **Niche:** open |  | 1.8 |  |
| rocky |  | 1.8 | 1.5 |
| perched |  |  | 3 |
| **Temp:** frigid |  | 1.6 |  |

**Leaves per node:**

| | 1 | 2 | 3 | 6 |
|---|---|---|---|---|
| **Niche:** wetland |  |  | 2 | 2.5 |
| **Light:** deep shade |  |  |  | 1.5 |

**Armature:**

| | none | prickles | thorns | spines | hooks |
|---|---|---|---|---|---|
| **Water:** arid | 0.4 | 1.5 | 3 | 4 |  |
| dry | 0.7 | 1.4 | 2.2 | 2 |  |
| moist | 1.3 |  |  |  |  |
| waterlogged | 1.5 |  |  |  |  |
| **Temp:** frigid | 1.3 |  |  |  |  |
| cold | 1.3 |  |  |  |  |
| hot |  |  | 1.5 | 1.5 |  |
| scorching |  |  | 1.8 | 2 |  |
| **Niche:** open |  | 1.3 | 1.6 | 1.3 |  |
| understory | 1.4 |  |  |  | 2 |
| rocky |  |  | 1.3 | 1.6 |  |
| perched | 1.5 |  |  |  |  |
| **Light:** blazing |  |  | 1.3 | 1.3 |  |
| **Humidity:** humid |  |  |  |  | 1.4 |

**Leaf size:**

| | none | tiny | small | medium | large | huge |
|---|---|---|---|---|---|---|
| **Light:** deep shade |  | 0.3 | 0.5 |  | 3 | 3 |
| partial |  | 0.7 |  | 1.2 | 1.6 | 1.4 |
| bright |  | 1.2 | 1.3 |  | 0.8 |  |
| blazing |  | 2 | 1.6 |  | 0.5 | 0.3 |
| **Water:** arid | 5 | 2 | 1.4 |  | 0.5 | 0.3 |
| dry | 2 | 1.5 | 1.3 |  | 0.7 | 0.5 |
| moist |  |  |  |  | 1.4 | 1.4 |
| waterlogged |  |  |  |  | 1.2 |  |
| **Humidity:** dry air |  | 1.4 | 1.3 |  |  | 0.6 |
| humid |  |  |  |  | 1.3 |  |
| saturated |  |  |  |  | 1.5 | 1.6 |
| **Temp:** frigid |  | 2.5 | 1.5 |  | 0.4 | 0.2 |
| cold |  | 1.6 | 1.3 |  | 0.6 | 0.4 |
| hot |  | 1.2 | 1.2 |  |  |  |
| scorching |  | 1.6 | 1.3 |  |  | 0.5 |
| **Soil:** gritty |  | 1.3 | 1.3 |  |  |  |
| lean |  |  | 1.3 |  |  |  |
| rich |  |  |  |  | 1.3 | 1.3 |
| peat |  |  | 1.4 |  | 0.8 |  |

**Base weights** (before the sub-form and the habitat):

| Parameter | Base weights |
|---|---|
| Size | tiny 0.5, small 1, medium 1.5, large 1, huge 0.5 |
| Stoutness | slender 1, medium 1.5, stout 0.6 |
| Stem kind | woody 1 |
| Internode length | short 0.6, normal 2, long 0.6 |
| Branching | leader 1, relay 1.5, fork 0.3 |
| Depth | 0 1, 1 1, 2 1, 3 0.4 |
| Branch angle | steep 1, spreading 2, flat 0.7, drooping 0.6, curl back 0.2 |
| Placement | low 0.6, even 2, high 1, one side 0.15 |
| Fork arms | 2 1, 3 0.25 |
| Curve | straight 2, lean 1.5, arching 0.6, zig-zag 0.6, S-wave 0.3, spiral 0.2, coil 0.15, hooked tip 0.2, kinked 0.2 |
| Taper | thick base 2, even 1, club 0.2, swollen middle 0.25, beaded 0.2, segmented 0.2, lobed 0.15 |
| Internode rhythm | even 2, long-short 0.12, lengthening 0.15, shortening 0.15 |
| Growth direction | up 2, sideways then up 0.15, down then up 0.06 |
| Leaves per node | 1 2, 2 1.5, 3 0.4, 6 0.06 |
| Squashed internodes | none 1 |
| Armature | none 6, prickles 0.5, thorns 0.5, spines 0.3, hooks 0.08 |
| Leaf size | none 0.05, tiny 0.6, small 1.5, medium 1.5, large 0.8, huge 0.3 |
| Leaf shape | needle 0.3, strap 0.4, lance 1.5, oval 1.5, round 0.6, heart 0.8 |
| Leaf angle | upright 1, spreading 2, drooping 0.6 |
| Leaf thickness | flat 1 |

### Cross-traits on the skeleton
Applied after the roll:

| Cross-trait | Skeleton change |
|---|---|
| Woody: storage trunk | Fleshy trunk with woody branches; taper thick base or swollen middle; at least medium stoutness |
| Herbaceous: woody base | Woody main stem, soft herbaceous branches |
| Climber: woody | Woody stem (liana) |
| Climber: succulent | Fleshy stem and leaves |
| Succulent: woody | Woody trunk with fleshy branches; a leaf rosette becomes rosettes at the tips of a woody stem (like aeonium) |
| Succulent: climbing | Climbs the back wall like a climber |
| Geophyte: climbing | A climbing stem from the tuber |
| Storage roots, tuberous root | Roots only |

### What the skeleton tells the player
Simulated over 200,000 wild plants at the default weirdness, signatures included. **Reliability:** of the plants that show the tell, how many come from that habitat. **Likelier:** how many times more often the tell appears in that habitat than outside it. **Same sub-form:** the same, comparing only plants of the same sub-form (a tree against other trees), which is how a player compares.

| Tell | Shown by | Habitat | Reliability | Share of all plants from that habitat | Likelier | Same sub-form |
|---|---|---|---|---|---|---|
| Long internodes | 22.6% | shade (deep or partial) | 63% | 44% | ×2.1 | ×2.0 |
| Short internodes and bushy (depth 2+) | 5.0% | bright or blazing light | 70% | 56% | ×1.8 | ×1.7 |
| Low and stout, creeping, cushion or mat | 19.1% | open, rocky or cold | 68% | 55% | ×1.7 | ×1.3 |
| Thick fleshy stem | 14.8% | arid or dry soil | 63% | 31% | ×3.9 | ×1.1 |
| Armature | 32.9% | dry soil, open or rocky | 71% | 56% | ×1.9 | ×1.4 |
| Reed-like: soft, upright, unbranched, straight, medium+ | 1.0% | wetland | 54% | 14% | ×7.1 | ×3.2 |
| Hanging (drooping or curling-back branches, trailing, strings) | 22.5% | perched or humid air | 59% | 46% | ×1.7 | ×1.5 |
| Cone tree (leader, flat or drooping branches) | 0.6% | cool or colder | 44% | 33% | ×1.6 | ×1.4 |
| Umbrella crown (tree, branches high and flat) | 0.6% | warm or hotter and dry | 14% | 17% | ×0.8 | ×1.7 |
| Leafless | 7.4% | arid or dry soil | 67% | 31% | ×4.5 | ×1.3 |
| Huge or large leaves | 25.1% | shade (deep or partial) | 53% | 44% | ×1.4 | ×1.4 |
| Segmented (jointed) stems | 6.3% | wetland or waterlogged | 48% | 20% | ×3.7 | ×3.3 |
| Beaded stems | 6.5% | perched, dry, or dry rest | 63% | 52% | ×1.6 | ×1.7 |
| Club or swollen stems | 11.2% | dry soil or dry rest | 56% | 43% | ×1.7 | ×1.7 |
| Coiling stems | 2.5% | perched or humid air | 66% | 46% | ×2.3 | ×2.3 |
| Kinked or spiral stems | 6.5% | open, rocky or cold | 72% | 55% | ×2.1 | ×1.8 |
| Crown on one side (flag) | 3.7% | open or rocky | 74% | 49% | ×2.9 | ×2.9 |
| Hooked tip | 2.8% | shade (deep or partial) | 63% | 44% | ×2.1 | ×2.2 |
| Body plan: arch | 2.0% | open or rocky | 66% | 49% | ×2.0 | — |
| Body plan: stilt | 1.8% | wetland or waterlogged | 41% | 20% | ×2.8 | — |
| Body plan: fountain | 2.9% | humid or saturated air | 59% | 41% | ×2.0 | — |
| Body plan: tentacle | 2.7% | perched or humid air | 67% | 46% | ×2.3 | — |
| Body plan: net | 1.6% | understory or saturated air | 62% | 33% | ×3.3 | — |
| Body plan: ladder | 1.6% | understory or wetland | 63% | 38% | ×2.8 | — |
| Body plan: balloon stack | 1.8% | dry soil or dry rest | 80% | 43% | ×5.2 | — |
| Body plan: spring (any kind) | 5.6% | open or rocky | 59% | 49% | ×1.5 | — |
| Body plan: lantern | 1.7% | wetland or waterlogged | 35% | 20% | ×2.1 | — |
| Body plan: periscope | 1.5% | shade (deep or partial) | 54% | 44% | ×1.5 | — |

- The new body plans are tells too: a balloon stack is about five times likelier in its home, a net or a stilt about three times. Springs (all three kinds) and periscopes are the weakest (×1.5): woody and soft springs lean only gently to open, rocky ground, and periscopes are strongly tied to deep shade while the tell counts partial shade too.
- Every tell points the right way when comparing like with like, the unusual shapes included: a coiling stem is about twice as likely on a perched or humid-air plant, a jointed stem more than three times as likely in a wetland.
- Thick fleshy stems and leaflessness barely vary inside a sub-form (a column is always fleshy). Their message comes from the type, and it's strong (×3.7, ×4.6).
- The umbrella crown is a good clue among trees (×1.8), but few trees grow in hot, dry places, so across all plants it looks neutral.
- Weakest: large leaves (×1.4). [Leaf shape](#leaf-shape-from-the-habitat) carries most of the shade message.
- Unusual shapes are common enough to matter: unusual curves (S-wave, spiral, coil, hooked tip, kinked) on about 15 % of plants, unusual tapers (club, swollen middle, beaded, segmented, lobed) on about 26 %.
- Not covered yet: deciduous behaviour (with seasonality).

The check lives in `prototype/habitat-sim/stems.js` (`node prototype/habitat-sim/stems.js [weirdness]`).

## Drawing stems
Approved for now, on the stem page (`prototype/stem-style/`, drawn by `prototype/shared/stem-render.js`). Stems follow the leaves' rules: crisp 1 px pixels, two colours, a dither grid fixed to the screen. A stem = **body × outline × skin × shading × coat**. The body is the skeleton described above; the rest is rolled once per plant for each stem kind, so soft shoots on a woody trunk get their own look.

| Part | What it does | Options |
|---|---|---|
| **Outline** | what the edge does | smooth, knotty, rough, ringed, warty, sinewy |
| **Skin** | a pattern wrapped around the stem as on a cylinder; it bends with the stem | bark (cracked, wood grain, dashes, rings, peeling), scales, leaf scars, banded nodes, ribs, spiral stripes, maze, worms, spots, dots, net, eyes, contour lines, shell triangles, halftone |
| **Shading** | how round the stem is | lit from the side, round, angular, twisted, stepped at the nodes, glowing edges, flat |
| **Coat** | a whole branch a bit darker or lighter | back branches lean darker, front ones lighter |

- **Patterns grow on wide stems** (approved by the user 2027-01-01, page `prototype/wide/`): the least distance between two marks grows with the stem's width (`least` in `stem-render.js`), because very fine marks on a boulder look like noise. Thin stems and patterns that are large already stay as they are. Buttress roots take the distance of their trunk.
- **Skins are less common than on leaves:** about 55% of woody, 50% of fleshy and 40% of soft stems have one (leaves: about 75%). They can cover the whole stem, only the older parts, or patches.
- **Odds follow the kind:** bark patterns and rough or knotty edges mostly on wood, ribs mostly on fleshy stems, soft stems mostly smooth. Nothing is ruled out.
- **Flare:** many trunks widen at the soil, and branches thicken where they join.
- **Light** comes from the top left, as on leaves. Knots, rings and beads catch it too. On about half of the plants, young parts are lighter than old ones.

### Stem colours
- **Wood always has its own pair.**
  - Every hue is equally likely; brown is not favoured. Colours are never vivid.
  - About two in three woody plants are dark, one in five medium, one in eight bright.
  - The two colours are close to each other, so bark reads as a quiet texture. This is the exception to the rule that a pair must be far apart.
  - The pair is chosen to stand apart from both leaf colours. The generator tries up to 16 and keeps the first that is far enough, or else the best.
- **Soft stems** mostly use the leaf pair.
- **Fleshy stems** use the leaf pair, the leaves' dark colour with a pale one of their own, or a calm pair of their own.
- **Main colour:** wood is mostly the darker colour with light marks (75%), fleshy stems mostly the lighter one (78%), soft stems half and half.

### Joints, crossings and thin stems
- Every branch is its own smooth body, drawn after the one it grows from. At its base the tones melt into the parent and the edge line disappears, so it grows out of it. Main stems of a clump melt together the same way.
- Brother branches are layered in a random order, fixed per plant.
- Where stems cross, a stem that is mainly dark gets a light rim and a mainly light one drops a small shadow.
- **Thin stems** lose detail in steps: first the skin thins out, then the shading, and the finest twigs are solid dark lines. Twigs are never broken lines.
- The base of a stem rising from the soil is rounded and cut at the ground line.

### Armature shapes
All in the stem's dark colour, starting inside the body so they always meet the edge.
- **Prickles** (rose): a wide base, short, the point hooked back down toward the soil.
- **Thorns** (hawthorn): longer, tapering, pointing out and up from the node.
- **Hooks:** a claw that curls right back.
- **Spines** (cactus): needles one pixel wide, one to three together, fanned out, with uneven lengths and angles.

### Speed
On 400 random plants the stems took about 1 ms per frame, under 5 ms on 95% of them, and 13 ms on the worst. Leaves come on top, and the budget is 16 ms. The skin is worked out once per point and kept with the stem; only the dither is redone each frame.

**Stems that stand still are not drawn again** (2027-01-01, asked for by the user): while only leaves, flowers, fruit or wool move, `PlantView` uses the last picture of the stems. Very thick stems don't react to touch at all (`FIRM` in `stem-engine.js`: fleshy ones from about 40 plant pixels wide, soft 28, wood 11, thinner under a crust), because they moved about a pixel at most. A touched bare boulder went from 9–19 ms per frame to about 1, one in heavy wool from 14–25 to 6–7. As soon as any stem of the plant moves, all of them are drawn again.

## Growth and rendering
Vector geometry, not sprites: stems must bend when touched and grow smoothly.

1. **Build once:** generate the fully grown plant as a skeleton (nodes, internodes, branches, leaves). Every part gets a **birth time**.
2. **Grow by revealing:** at growth stage *t*, each part's size is a function of its age (*t − birth*). See [How stems grow](#how-stems-grow).
3. **Thickness** follows **Leonardo's rule**: a parent stem's cross-section equals the sum of its children's. Every kind of stem thickens as its branches grow.
4. **Pose each frame:** every segment is a damped angular spring, as in [[plant_generator]]. Herbaceous stems are springy, woody and fleshy stems stiff, climbers pinned.
5. **Draw** stems as strips of cross-sections and leaves from their prepared maps, both dithered each frame (see [Drawing stems](#drawing-stems) and [How a leaf is drawn](#how-a-leaf-is-drawn)).

### Coats
Wool, hairs, crystals or a crust on the stems (approved by the user 2026-12-30). Not to be confused with the *coat* above, which only makes a branch darker or lighter. Drawn by `prototype/shared/coat.js` right after the stems, for plants with `p.coat`; from a recipe or by chance ("Features by chance").

- Many small pieces, each stuck to a place on a stem. How far out the edge is, what other stems hide and which side of a crystal is lit is worked out once for each moment of growth, so nothing flickers.
- **Pieces grow with their stem** once it is more than 12 plant pixels wide (approved by the user 2027-01-01, page `prototype/wide/`): wool and hairs most, crystals and crust less. So a boulder has far fewer pieces, looks calmer and is faster to draw (heavy wool on a large one: about 6,400 tufts before, 2,100 now).
- Wool gives way to the cursor but never leaves its stem; hairs are combed over; crystals and crust are hard. A crusted stem bends about a third as far (heavy) or a bit more than half (light).
- Signs of trouble are drawn over the coat, so they stay visible. The coat loses its colour with a weak plant and dries with its stem.
- Siblings share it.

### Shut stems
A plant can hold its stems in for good (approved by the user 2026-12-30): `p.shut` is `together` (drawn in around the middle) or `curled` (wound in). Worked out by `prototype/shared/shut.js` once the plant is finished; from a recipe or by chance ("Features by chance").

- The skeleton gets new angles. Leaves keep their shape and their angle to the stem, and only turn away from the soil and the glass. Flowers turn with their stem.
- Thick trunks and stems that carry branches stand. A stem that would hit the soil or the glass winds tighter at its tip.
- Growth, touch, care, signs of trouble and siblings work as on any plant.

### Plants turned one way
Leaves can all face, and branches all point, the same way for good (approved by the user 2026-12-30): `p.turned` is `{ kind, side, only }`, kind `side`, `up`, `down` or `light`. Worked out by `prototype/shared/turned.js` once the plant is finished, after shut stems; from a recipe or by chance ("Features by chance").

- A branch turns three quarters of the way, where it starts. Leaves turn at their foot nearly all the way. The trunk and the main stems (`order` 0) stay. Shapes and sizes stay; a branch that would hit the soil or the glass turns less.
- `light` aims at one spot just outside the upper left corner of the case. `side` (1 right, -1 left) comes from the planet (`Turned.sideOf`: its climate and main colour), so it needs nothing new in saved games.
- `only`: just the leaves. Always so on shut stems, and in effect on bodies without branches.
- Growth, touch, care, signs of trouble and siblings work as on any plant.

### Features by chance

Coats, turned plants, shut stems and floats also come without a recipe (approved by the user 2026-12-30). Code: `prototype/shared/chance.js`, asked by `prototype/planets/recipes.js` wherever the climate has a say (`planet.weigh`).

- `ODDS`: coat 1 in 20, turned 1 in 25, shut 1 in 30, floats 1 in 80, over all climates. `CLIMATE` makes each likelier or rarer, at most 2.5 times likelier (`MOST`); `MEAN` keeps the overall odds true. After a change to `CLIMATE`, `NOT` or `bareEnough`, measure `MEAN` again with `average()`.
- The user's say from the dashboard's page Plants Generator comes on top (`PlantGen.tune`, `content/generator.json`): there these four are ordinary traits of stems and leaves.
- At most one per plant (`pick`). None if the recipe already gives the plant one of the four.
- `NOT`: bodies that can't have a feature. Coats also stay off plants that would hide them (`bareEnough`): large leaves, tiny plants, bulbs, small plants with medium leaves. Hairs by chance are always thick.
- `odds(k, g)` gives recipes the real odds of each value, for "more likely" and "less likely".

### Floats
Leaves can be see-through bladders filled with gas (approved by the user 2026-12-30): `p.floats` is `{ shape, skin }`. Code: `prototype/shared/floats.js`, given to the plant after shut stems and turning; from a recipe or by chance ("Features by chance").

- A float is a leaf whose map is a bladder: `LeafShape`, `LeafShade`, `LeafGrow`, `LeafMove` and `LeafRender` hand over to `Floats` when they meet one. Everything else (place, colours, coats, care, signs, falling, picking) is the leaves' own.
- Drawn in two passes, the dark dots and the skin; what neither covers shows what is behind. Over something else the skin is denser.
- The stalk leaves the stem at the leaf's angle and bends up in an even curve, always on the side it has at rest, or a hard push would flip the float over. A drooping float rolls back so that it rests on the soil.
- Pull: `FruitMove.bend` with a weight below zero, worked out once per picture (`Floats.attach`, called last by `FlowerPlan.attach`) and growing with the floats. It pulls less where something would leave the case. Fruit and floats add up.
- Collisions only between floats of the same layer, in front of the stems or behind, each float standing for one to three circles. At rest they turn aside until they overlap less, without counting the fruit. After a touch, floats that press closer than at rest push each other; the push halves with every float it passes, is limited per float, and fades within a second or two.
- Crowding: the most covered floats are left out, at most a third; crowded ones shrink by 7 %.
- Siblings share shape, skin and size, and grow from the plant as it was before (`Floats.before`).

### Looks a recipe can ask for
Nine looks that every plant rolls can be fixed by a recipe (approved by the user 2026-12-30). Code: `prototype/planets/recipes.js`; the drawing code is unchanged. Without a rule a plant is exactly as before.

| Key | What it fixes | How |
|---|---|---|
| `surface`, `sedge` | skin and outline of the stems | set on each kind of stem the plant has; a skin makes a twisted stem lit from the side |
| `pattern`, `bend` | leaf pattern and shading | rolled again with the leaf's own numbers (`worn`), so a busy pattern calms the veins; shape and colours stay |
| `fat` | shape of fleshy leaves | the odds of the other shapes become 0; "must be" also makes the leaves fleshy, unless a rule about tips, holes, edges or outlines makes them flat |
| `fspot` | where flowers sit | only places the plant has; a certain rule also leaves out a second place |
| `uskin`, `uopen` | fruit skin, how it opens | if the rolled form can't have it, another form is drawn from the climate's odds |
| `rhythm` | the twist in its growth | `Rhythm.roll` with a fixed twist |

Siblings get the stems, the leaf, the fruit and the place for flowers of their plant, and the rhythm if a recipe fixed it.

### A single leaf
"One" as a value of "How many leaves" (approved by the user 2026-12-31, page `prototype/one-leaf/`). Code: `only` in `prototype/shared/leaf-plan.js`. Plants without this rule are exactly as before.

- The leaf takes the place the plant's habit wants most; of a pair, a ring or a rosette the biggest one stays. Every body can have it, rosettes too.
- It isn't shrunk to suit a small body: it gets the size that was asked for, as far as the case has room.
- It opens early, usually at 16 % of growth, and the growing tip carries it up to its place while it gets its size. Plants that grow bare on purpose stay bare. A leaf on a side shoot that comes late still comes late.
- It is the plant's only leaf, so bad care alone doesn't take it, the branch it grows on always grows, and as a sign of trouble it falls only when things are really bad (0.7 of the sign). These three are Claude's choice, not judged yet.
- If a body has no room for it, other seeds are tried. Siblings have one leaf as well.
- Leaves in several parts look like several leaves; the dashboard says so.

## How stems grow
Drafted 2026-12-22, step 1 of the [growth plan](#growth-plan), waiting for the user's verdict. Code: `schedule` and `pose` in `prototype/shared/stem-engine.js`.

- **The tip moves at a steady pace.** A long internode takes longer than a short one. Only the stretch just behind the tip is still lengthening; a piece that has left it never stretches again.
- **Longer stems have faster tips,** but not in full proportion, so short stems finish earlier.
- **Branches wait as buds** until the node they sit on is done, each for a slightly different time. Several stems from one foot don't all start at once.
- **Rosettes make their leaves first,** then the flower stalk rises.
- **Thickness comes slowly.** A new piece is thin and fills out long after it stopped stretching: wood and fleshy stems until the plant is grown, soft stems sooner. No stem ever gets thinner.
- **Pads and globes swell from a bud.** Thorns and spines grow out of the stem; a rung reaches across, then thickens.
- **The skin keeps its scale** from the start, so its pattern doesn't change while the stem thickens.
- **The grown plant doesn't depend on the clock:** changing how a plant grows never changes how it ends up.

**Check** on 60 plants: the biggest single jump (the most stem pixels changed in one of 200 steps, as a share of all of them) went from 35 % to 5 % at worst, usually under 2 %.

## How leaves grow
Approved by the user 2026-12-22, step 2 of the [growth plan](#growth-plan). Code: `prototype/shared/leaf-grow.js`, used by `plant-view.js`; the plant lab can fix the way of unfolding.

**A leaf's life:** a small closed bud → it lengthens while still closed → it opens → it firms up and settles. The young leaf is the grown leaf itself, folded, so nothing changes when it is done.

**One way of unfolding per plant.** The leaf's shape decides what is likeliest; most flat leaves can surprise.

| Way | Looks like | Likeliest on |
|---|---|---|
| **Book** | two halves folded along the rib, one opening a little ahead | wide leaves, compound leaves |
| **Scroll** | both edges rolled in, the tip letting go first | wide leaves |
| **Curl** | a coil at the tip, like a fern | feathered and forking leaves |
| **Fan** | closed pleats spreading around the stalk | round, fan and wheel leaves |
| **Swell** | a bead that grows long, then full | fleshy leaves |
| **Slide** | the tip comes out first, full size, the rest follows from the base | needles; narrow leaves of rosettes and tufts |

- **Angle:** a young leaf stands along its stem and leans out as it opens; less on fat bodies, and only as far as the whole swing stays clear of the soil and the walls. Leaves that lie on the soil when grown don't swing.
- **Firmness:** stiff in the bud, limp just after opening, then firm.
- **Colour:** young leaves are paler, with the same two inks.
- **First leaves:** up to eight small, plain leaves on the lower main stems, only at nodes where the grown plant has none. They keep a young plant from standing bare, and fold, droop and shrink away before it is grown.
- **Touch:** a leaf feels the cursor from the first bud on, by its folded shape as drawn, not by the leaf it will become.
- **Minimum thickness:** while a leaf is small or folded, its stalks and tips are never drawn thinner than about a pixel, so no part floats loose. This fades out by the time it is grown.
- **Leaves made of several leaflets** don't unroll or slide out, and only fan if their leaflets start at one point; otherwise they open like a book.
- **Cost:** 4 to 5 ms a frame on average, up to 9 ms on the heaviest plants tested, single frames up to 18 ms.

## How seedlings, flowers and fruit grow
Drafted 2026-12-22, step 3 of the [growth plan](#growth-plan), waiting for the user's verdict. Code: `crook` in `stem-engine.js`, `seedLeaves` in `leaf-grow.js`, `flower-plan.js`, `flower-render.js`, `fruit-render.js`.

**Seedling.** The root comes first. Then the shoot pushes up bent over, and straightens in the light. Its foot stays upright; only what is above it hangs.
- **Straight from the start:** bulbs and other geophytes, bodies such as globes and rosettes, creeping stems.
- **Seed leaves:** plain, small, rounder than the plant's own, low on the young stem. Two on most plants, now and then three, one where leaves slide out from the base (as in grass). None on geophytes, on bodies, or where the first stem comes late. They wither early.

**Flower.** A small green bud → it swells → its colour shows → it opens from the middle → full size.
- Buds appear well before the flowers, as soon as there is a stem to carry them, so the player sees flowers coming.
- Flowers seen from the front are a closed ball of folded petals; flowers seen from the side are shut to a point, and stamens come out only as they open.
- Every flower is open when the plant is grown, as before.

**Fruit.** The petals close and shrink, a tiny green fruit swells in their place, then takes its colour. It is the same fruit drawn smaller, so no detail jumps on or off.

**For all three:** they feel touch at every stage, have no loose bits while they grow, and change size in small steps.

**Checked:** 60 grown plants are identical to before. With Fruiting at the end, only fruit that is meant to be unripe still (plants that ripen over time) looks slightly different. The average cost rose from 3.9 to 4.1 ms a frame; the heaviest plant tested has single frames of about 60 ms, and had them before (53 ms).

## How roots grow with the plant
Drafted 2026-12-22, added to the [growth plan](#growth-plan) when the user asked about roots; approved by the user the same day. Code: `order` in `root-gen.js`, `tie`, `pace` and `clockOf` in `root-plan.js`, `root-render.js`.

- **One root first:** the one that goes down deepest starts alone, the others follow one after another. Side roots leave a root only after its tip has passed.
- **Roots go ahead, the plant follows:** the roots' clock is worked out from how the plant above the soil grows. They are a little ahead of it and grow in four pushes with rests between them. A different [rhythm](#growth-rhythms) above ground changes the roots by itself.
- **Stores fill up late:** bulbs, corms, tubers and swollen roots stay thin for about a third of their life, then swell. Roots that sit on a bulb move along with it.
- **Roots wait for their stem:** hanging roots start once the stem they hang from is grown; where a creeping stem roots, once it has landed, also when a new stem rises from that spot.

**Where stems and roots meet** (errors reported by the user 2026-12-22):
- Stems side by side go on below the ground, bend in and meet in one crown a little deeper down.
- Where roots are wider than the stem, they start deeper and a neck widens smoothly from the stem to them. Wide bodies narrow into their roots the same way.
- Bulbs and corms never stick out from under a thin stem with a flat top.
- Under a wide stem the crown is a shallow bowl, without the pattern of the roots.
- So the grown roots of these plants did change: they start up to 9 plant pixels deeper, and some have a thinner crown.

**Checked:** 300 grown plants, no stem without its root (before: 10 in 250). While growing, 130 plants show no jumps; on 7 of them specks hang loose for a moment.

## Growth rhythms
Drafted 2026-12-22, step 4 of the [growth plan](#growth-plan); approved by the user the same day. Code: `prototype/shared/rhythm.js`.

Stems, stem thickness, leaves and flowers each have their own clock. A rhythm bends these clocks: they all start and end together and never run backward, so a rhythm changes how a plant grows, never the grown plant. Roots follow the stems by themselves.

| Type | Rhythm |
|---|---|
| Woody | 3 to 5 bursts with rests between them; the trunk thickens during the rests too |
| Herb | quick and nearly even |
| Climber | races up on thin stems, then fills out with leaves and thickness |
| Geophyte | waits underground with only a small nose showing, then shoots up |
| Succulent | slow, in gulps: it lengthens and swells by turns |

Each plant has its own number of bursts or length of wait. A dry or cold rest in its habitat makes the pauses longer.

**Alien twists**, on about one plant in twelve:

| Twist | What happens | Likelier with |
|---|---|---|
| Breathes | swells and sinks as it grows, and its leaves move with it | succulents, waterlogged ground |
| Opens all its leaves at once | stands with closed buds until its stems are grown | a dry rest |
| Opens its leaves in a wave | the same, but from the top down | deep shade, perched plants |
| Flowers first, leaves after | bare stems bloom, then the leaves come; without flowers it just stands bare for long | a cold rest |

In the plant lab, "Rhythm" fixes either one to explore it.

**Checked:** 117 of 120 grown plants are the same to the pixel as before, the other 3 differ in at most 26 pixels of their roots. No sudden jumps in 72 plants, though big single leaves open quickly. Leaves and hanging roots react to touch while growing.

## How care shapes a plant
Drafted 2026-12-22, step 5 of the [growth plan](#growth-plan); the marks and the tolerance are approved by the user for now. Code: `prototype/shared/care.js` (all effects are in its `EFFECTS` table).

A plant keeps a **diary of its care**: for every moment of its growth, how far each slider was from what the plant wants, from -1 (far too little) over 0 (just right) to 1 (far too much).

- **Each piece adds up its own days.** A stem piece, a leaf or a root is shaped by the care it got while it was growing. Old marks stay, new growth recovers.
- **Moving a slider never changes what has already grown,** so nothing jumps.
- **Nothing is rolled again.** Care changes size, thickness, paleness, number, and whether a bud survives.
- **Perfect care changes nothing:** none of this code runs, and the plant is the approved one.

| Slider | Too little | Too much |
|---|---|---|
| **Light** | long, thin, pale stretches; fewer branches; hardly any flowers | short and compact; small, darker leaves |
| **Water** | small leaves and short pieces; old leaves fall; fleshy stems and stores shrink; few side roots; leaves hang | limp leaves; short, poor roots; little fruit |
| **Temperature** | stunted and small, few flowers | longer, thinner growth; buds dry up before they open |
| **Humidity** | narrow, curled leaves; buds dry up; short hanging roots | limp leaves, a little less fruit |
| **Soil** | thinner and smaller, fewer flowers | bigger leaves, but few flowers |

### Tolerance and care
The diary keeps how far off a slider was. The plant's [tolerance](#tolerance) decides how much that hurts, with the same curve as the fit in [[cultivation]]:

- Inside its tolerance the marks stay faint (up to 2/7 of the full effect).
- Past it they get strong quickly, and are complete at twice the tolerance.

| Tolerance | Marks get strong past | Full marks at |
|---|---|---|
| narrow | 3 °C, 15 % light or humidity, 1.5× water | 6 °C, 30 %, 2.3× |
| medium | 6 °C, 30 %, 2.3× | 12 °C, 60 %, 5.3× |
| wide | 10 °C, 50 %, 4× | 20 °C, 100 %, 16× |

The ends of the lab sliders are 12 °C, 60 % and 5.3× away, so a wide plant never gets its full marks there. Counted on 24 plants with one slider 6 °C (or 30 %) off, averaged over all sliders but soil: a picky plant keeps 44 % of its flowers and 24 % of its fruit, a medium one 94 % and 87 %, a tough one 96 % and 94 %. Humidity uses the same bands as light (25 %). Soil has no tolerance: its marks follow the slider directly.

**What it gives up, in order:** fruit, flowers, new branches, then old leaves. Leaves get smaller all along. Small mistakes cost mostly some fruit; at full marks it loses most flowers and nearly all fruit, and with some sliders branches and leaves too.

**Right now:** thirsty, overwatered or overheated plants also let their leaves hang. This passes within seconds once care is better. (In the lab only. In the game hanging means thirst or a weak plant, see [Signs of trouble](#signs-of-trouble).)

**Limits**
- Weak light only stretches a plant as far as the case has room. The tallest plants show it by being thin and pale instead.
- Pieces that others stand on (arches that touch down, stilts, lanterns) keep their length and always grow.

**In the plant lab,** "Care" has the five sliders with a strip each that shows the diary. "A careless gardener" makes a random bad stretch, and "Next to" shows the same plant beside it, with perfect care or as a picky or tough plant with the same care. The green bar under a slider is what the plant tolerates; the menu beside it fixes another tolerance. A slider counts from now on.

**Checked:** no jumps when a slider moves while the plant grows; touched leaves always react; at most small specks hang loose.

**Still open**
- The lab sliders show the distance from what the plant wants, in real units. The three cases of [[game_experience]] turn real settings into that distance (first draft).
- How this fits with happiness, health and death in [[cultivation]]. There, an unhappy plant stops growing at a certain size; here, it grows on, but poorer.
- An idea, not built: a few species that react in reverse, such as flowering more when thirsty.

## How long a plant takes
Built 2026-12-22, times approved by the user the same day. ×1 is the real world: `Life.times` in `prototype/shared/life.js` gives each plant its own times in days. The game then only needs one multiplier for everything. A wild oak needs decades, so the reference is a plant that fills its pot.

| Type | From seed to grown | From flower to ripe fruit | Dies with the worst care in | Dies just past the line in |
|---|---|---|---|---|
| Herb | 3 months | 5 weeks | 3 weeks | 15 weeks |
| Geophyte | 4 months | 5 weeks | 6 weeks | 7 months |
| Climber | 6 months | 6 weeks | 4 weeks | 5 months |
| Succulent | 18 months | 2 months | 4 months | 20 months |
| Woody | 3 years | 3 months | 2 months | 10 months |

- These are rough estimates for a medium plant.
- **Size** changes the growing time: tiny ×0.5, small ×0.75, medium ×1, large ×1.35, huge ×1.9. The dying time changes with the square root of that.
- Each plant varies by up to 12 % on top.
- **Death** is hard to bring about, but then goes about as fast as real neglect (the user's rule).

**Care changes the growing speed.** Perfect care gives the times above, the fastest there is. Every bit of harm slows the plant, in a straight line down to half speed at a sum of 2.5. Beyond that it weakens, and growth stops with its strength. The harm already includes the tolerance, so the same mistake slows a picky plant more than a tough one. Fruit ripens at the same speed.

**In the plant lab,** the top bar has one pause button and one speed for everything, from ×1 to a month a second, and shows the plant's age. The sliders always count from now on. "Grow from seed" starts the plant again under the care the sliders show. "New life" makes it as if it had always been treated well. The plant shown next to it keeps its own time, so with perfect care it gets ahead.

**Checked:** at ×1 a second is a second. A herb raised at 70 % speed took 104 days including its fruit, 103 expected. The worst care halved a plant's strength in half its dying time.

**Open:** the game's multiplier. The first playable version tries ×15 within its own days, and since 2026-12-23 such a day takes one real hour (×360 in all), with weakening three times slower than that ([[game_experience]]). Around ×100 a herb takes about a day and a tree about 11 days, but a herb with the worst care then dies in about 5 hours.

## How a plant dies
Plan agreed and built 2026-12-22, approved by the user the same day. Code: `prototype/shared/life.js`. Goal, from the user: killing a plant is about as hard as making it perfect. In between lies a wide range where it simply grows, but poorer. A plant dies slowly, and only if its habitat is very wrong on many values, or extremely wrong on one it is picky about.

**When it is in danger.** Each slider already gives a harm from 0 (just right) to 1 (full marks), after the plant's tolerance. Add up all five. Up to **2.5** the plant lives forever, only poorer. Above it, the plant slowly loses strength. So with medium and wide tolerances, at least three sliders have to be badly wrong, and one or two never kill.

**One extreme kills a picky plant** (the user's rule, 2026-12-22). Where the tolerance is narrow, the harm keeps rising past 1: it is 1 at twice the tolerance and 3 at four times. This counts only for the danger; the marks on the plant stay as they are. Alone, such a slider becomes deadly at 3.5 times the tolerance: about 10.5 °C, 50 % light or humidity, or 4.3× the water away. Soil has no tolerance, so it never kills alone. The total counts up to 5 at most.

**How fast.** Each plant has its own dying time: how long it lasts with the worst care ([How long a plant takes](#how-long-a-plant-takes)). Strength is lost at (sum - 2.5) / 2.5 per dying time.

| Sum of harms | Dies after |
|---|---|
| 2.5 or less | never |
| 3 | 5 dying times |
| 3.5 | 2.5 |
| 4 | 1.7 |
| 5 (everything as wrong as it gets) | 1 |

When the sum is 2.5 or less again, strength comes back: from empty to full in 0.8 dying times with perfect care, slower the closer the sum is to 2.5. A dead plant never comes back.

**What it looks like**

| Strength | Stage | What happens |
|---|---|---|
| full | living, well or poorly | only the marks of care |
| below 100 % | fading | growth slows and stops at 85 %, colours dull, leaves hang, flowers and fruit drop |
| below 60 % | dying back | leaves dry and fall, oldest first; branches dry from the tips inward |
| below 25 % | last reserve | the main stems and then the roots dry too; it can still be saved |
| 0 | dead | it stays standing, dry and grey, until the player clears it |

**What comes back.** Leaves and flowers grow again in their old places. Fallen fruit doesn't. About 60 % of the branches that dried stay dry for good, as scars; the others, and all main stems, turn green again. At least one stem or branch with leaves always comes back, so a saved plant is never bare for good. A plant that was still growing goes on, except on its scars.

A few leaves never fall and stay on the dead plant, more on plants that are all leaves. Fallen leaves and fruit lie on the soil for some seconds, then crumble.

**In the plant lab,** "Life" shows the harm of all sliders with the line at 2.5, the strength, and how long it has left. 

**Checked:** at full strength 38 of 38 plants are the same to the pixel as before. No sudden changes while dying except single big leaves that fall. After being saved from 10 % strength, plants without scars look whole again.

**Later:** each type dies its own way (a succulent shrivels, a climber loses its hold, a geophyte withdraws into its bulb), and the look tells what was wrong (dry and curled, dark and soft from the roots up, and so on). A resting plant must never look like a dying one.

**Test of the numbers** (4,000 habitats, real slider ranges, soil counted as half a harm per step):

| Settings | In danger |
|---|---|
| every slider right at the edge of its tolerance | 0 % |
| one slider at random, the rest right | 7 % (28 % if it is a narrow one, 0 % if not) |
| two at random, the rest right | 17 % |
| three at random, the rest right | 30 % |
| every slider one level off | 8 % |
| all sliders left in the middle | 35 % |
| all sliders at random | 64 % |
| every slider two levels off | 99 % |

## Signs of trouble
What a plant shows when something is wrong right now. The user's own list, approved 2026-12-23 ("it works"), and **in the game** since then. Code: `prototype/shared/signs.js`, test page: `prototype/signs/`. It replaces the first version, which had one sign per problem. The marks of care on growth (`care.js`) stay as they are.

**Why:** with one sign per problem the game became trivial: see something odd, open the guide, fix it. Now most signs belong to several problems, as in real life, and the player weighs several clues.

Since 2027-01-02 the game uses the user's own balance, **Balancing v1**, put together in the dashboard's Signs page: 21 signs, each with three possible problems. The game's table is `FROM_WHAT` in `signs.js`; changing the draft doesn't change the game.

| Where | Sign | Could be |
|---|---|---|
| Leaves | Leaves hang | cold, little water, much water |
| | Cracked leaf edges | hot, little water, dry air |
| | Dark leaf tips | hot, damp air, rich soil |
| | Dark patches on leaves | hot, much water, damp air |
| | Dull, pattern fades | dark, dry air, poor soil |
| | Pale patches | dark, bright, rich soil |
| | Dark veins (new) | bright, much water, poor soil |
| | Lower leaves fall | cold, dark, dry air |
| | Drops on leaves (new) | bright, damp air, rich soil |
| Stem | Dark patches | dark, damp air, poor soil |
| | Dark at the foot | cold, much water, rich soil |
| | Cracks | hot, bright, dry air |
| | Thin and creased (cacti) | hot, little water, dry air |
| | Small round spots (cacti) | bright, little water, rich soil |
| | Grey mould | dark, much water, damp air |
| | Stem tips die back (new) | cold, bright, dry air |
| | Roots grow from the stem (new) | little water, damp air, poor soil |
| | Sap runs down the stem (new) | cold, hot, rich soil |
| Roots | Dark patches | cold, much water, poor soil |
| | Dead tips | hot, little water, rich soil |
| | Thin, bare roots | cold, little water, poor soil |

- **A plant only gets signs its body can show** (`ABLE`), worked out from the grown plant, so they are the same at every size of the picture and every age. Dark veins need leaves wide enough, drops some leaf, sap and roots enough stem that isn't hidden behind leaves. Otherwise another sign of the same problem is taken.
- **Dead stem tips** carry no leaves, flowers or fruit. The flowers come back when the stem recovers; fallen fruit stays gone, as on weak plants (user, 2027-01-02).
- **No longer shown:** rolled leaves, leaning, older parts turning pale. They can still be drawn, for later drafts.
- The notes below on single signs are from the first list (2026-12-23); where they differ, the table counts.

- **Every plant has its own one to three signs per problem,** always the same ones, rolled from its seed.
- **They come one by one.** With two signs the second starts at 40 %; with three, at 35 % and 65 %. The one that says least comes first.
- **Something always shows above the soil,** and what is seen never fits more than three problems. Where the body allows it, no more than two at the worst.
- **Thirst always shows as wilting** (or creases, on a cactus), because that sign answers to water within minutes.
- **Added to the user's list, approved by them:** rolled leaves for too bright; falling leaves and thin roots for poor soil; thin roots for thirst; fading from the base on cacti.
- **Mould is subtle** (user, 2026-12-23: the thick mass was too prominent): fewer, smaller places, drawn dot by dot, so the plant shows through. Damp air also got signs from other problems, because mould alone gave it away.
- **Given up:** blue tips, leaves pressed to the stem, salt crystals, and three rules (roots only tell about water and soil; cracks mean dry air; hanging means thirst).
- Thin needle leaves can't crack.

**Balancing v1, checked** 2027-01-02 on 60 to 100 random plants:
- Every problem has two or three signs on every plant, at least one above the soil. Without problems all plants look the same to the pixel as before.
- The first sign alone always leaves two or more problems. At the worst, 25 % still could be two, most often too hot and too much water.
- Young plants show less, because there is less to see. At about a third of their growth 24 of 300 problems are hardly visible (36 with the first list), at 60 % and later none or nearly none. Smaller seedlings aren't counted yet.
- Hardest to see: sap on thin, dark stems (set aside by the user).

**The first list, checked** on 60 grown plants with their own signs, each problem alone (600 cases):
- No errors, also on the same plants when young. Without problems all 60 look the same to the pixel as before.
- The first sign alone could mean another problem in 72 % of cases. At the worst, 21 % still could.
- Hardest to tell: air too dry (54 of 60 plants) and too hot (38 of 60). Their signs all belong to other problems too, so the player has to notice what is missing, such as healthy roots.
- After damp air got its shared signs, counted again on 40 plants (400 cases): the first sign is unclear in 81 %, at the worst still 21 %. For damp air alone, the first sign is unclear on 37 of 40.
- Hardly visible at the worst: too bright and air too dry, on the same very thin plant. At a third of the strength: 14 of 600.

- **Colours come from the plant's own** wherever they can (user's wish). Signs combine; opposites (dark and bright, dry and wet...) never happen together.
- **Postures stay inside the case** and out of the soil. Light comes first, then wilting.

**In the game.** `Case.trouble` works out how far each problem shows; `Signs` decides with which signs. First values, to be tuned by playing:
- **How far:** nothing in the plant's comfort zone, about a third where its tolerance ends, fully at twice that.
- **How fast**, in hours of the game (24 of them take one real hour, see [[game_experience]]), to show fully / to pass:

| Problem | Comes | Goes |
|---|---|---|
| Too dry | 8 | 4 minutes for hanging leaves and creases, once the soil is wet; 40 for cracked edges and thin roots |
| Too cold | 8 | 12 |
| Too dark | 16 | 12 |
| Air too dry | 12 | 12 |
| Too hot | 16 | 60 |
| Too bright | 24 | 60 |
| Too wet | 30 | 40 |
| Air too damp | 48 | 48 |
| Too rich | 60 | 72 |
| Too poor | 72 | 72 |

- **After the right fix** nothing spreads any more: marks shrink from then on, and the signs that came last go first. Everything heals; fallen leaves grow again in their places.
- **From one mistake to its opposite,** the old signs go four times as fast, and only then the new ones come.
- **A dying plant** hangs its leaves too, and loses its signs in its last 15 % of strength.

**Still open:** how it plays; the strengths and hours above; damage that stays.

### Note for later: young plants are more delicate
The user's idea: the younger a plant, the narrower its tolerances; they widen as it grows. As in real life, a seedling is harder to keep than an adult. The doubt: it turns the difficulty curve around, hardest at the start. To come back to; not decided.

## Growth plan
Agreed with the user 2026-12-22. A plant is a diary: **genes decide what it wants to be, care decides how much of it comes true.** Each piece keeps the marks of the days when it grew.

1. Stems (drafted, see above).
2. Leaves (approved, see above).
3. Seedling, flowers and fruit on the same clock (drafted, see above), and roots in step with the plant (approved, see above).
4. A rhythm per type, plus rare alien twists (approved, see above).
5. Care (approved for now, see above): each slider leaves its own mark. Care changes size, number and whether a bud survives, and never re-rolls the plant. Old marks stay, new growth recovers. A struggling plant gives up fruit, then flowers, new branches, leaf size, old leaves.

## What stems tell the player
| Seen | Suggests |
|---|---|
| Long internodes, thin, reaching | Shade |
| Compact, bushy | Bright light |
| Low, stout, creeping, cushion | Wind, cold or rocky ground |
| Thick fleshy stem | Stores water: don't overwater |
| Armature | Dry or exposed |
| Jointed, unbranched, upright | Wetland |
| Pseudobulbs, hanging stems | Perched, humid |
| Cone-shaped tree | Cold |
| Umbrella crown | Hot and dry |

# Flowers
Flowers are where the plant's colour goes: leaves and stems are pale, flowers are vivid. Pretty first, then intriguing about the world they come from. All flowers are 2D and flat: there is no 3D model behind them (tried and dropped: a turned 3D flower looked out of place on the flat plant and made everything harder).

Prototype: `prototype/flower-style/` (a sheet of random flowers, the chosen one big, at every size and on a generated plant you can brush). Code: `prototype/shared/flower-gen.js` (what a flower is), `flower-habitat.js` (how the habitat nudges it), `flower-render.js` (drawing), `flower-move.js` (touch physics), `flower-plan.js` (whether a plant flowers, where, how grouped, how many; drawn in the plant lab).

Status: approved by the user 2026-12-22: shapes, colours, places on the plant, what the habitat changes, and physics.

## Two kinds of flower
- **Front view:** seen face-on, petals around a middle. Looks: open petals, joined star, joined round, many rays, pinwheel, spiral pompon, floating ring, layered, spider, lipped, deep cup.
- **Side view:** seen in profile, for flowers whose shape is their profile. Looks: trumpet, long tube, bell, tulip, urn, swept back, two lips, lantern, tassel. About a third of flowers are side view.

A side-view flower is always **one shape**, never separate shapes pasted on top of each other (two lips is one outline that opens into a hood and a lip).

## Keep it simple
Flowers are almost always small on the plant, so they must read at a glance.
- **One standout detail per flower**, as with leaves: a bold pattern, a special petal edge (deep notches, fringe, a spur), a detailed heart, or extra parts (sepals, a cup, a second ring). Everything else stays plain or mild.
- **Smaller means simpler:** under a size, busy patterns turn into bold ones (stripes become a band, dots go), small parts drop out (beads, fringes, holes), and shading calms down.

## Parts
- **Patterns:** regular only, never irregular, never veins. Tips or base in a second colour, lengthwise stripes, a band, a rim, rings, an eye, arrows, half and half, every other petal, rows of dots, flames. Weirder patterns come later.
- **Heart** (front view): a seed disc, a ball, stamens, a brush, a knob or a star.
- **Floating ring:** the ring is always held: thin spokes from the middle, or each petal running on inward under the heart in the ring's own colour and pattern.
- **Stalk** (side view): every side flower sits on a short, softly bending stalk that swells into a rounded green base where the flower starts. The stalk is drawn over the petals, except on swept-back flowers, whose petals fold back over it.

## Colour
- **The main hue comes from the stem's hue** by a colour-wheel rule: complementary, split complementary, triad, square or neighbour, plus a small nudge. Never a random hue: a random one looks unrelated to its plant. The stem's hue is the one that covers most of the plant's length.
- **Strength:** mostly electric, sometimes rich, rarely soft. The second colour (for patterns) and the heart's colour are picked from the main one (near, opposite, pale or a triad).
- **Shading as on leaves**, dithered, but each colour has **its own shadow: the same colour made darker**, never near-black, so contrast stays soft. A shaded pixel takes the shadow of the colour it sits on.
- **A thin outline in that shadow colour, always on:** without it the flower's shape gets lost.
- **Green parts** (stalk, base, sepals) take the light and dark colours of the stem they grow from.

## On the plant
Approved 2026-12-22, in the plant lab: three choices, each a bias from the type, the body and the habitat, never a rule. Each can be fixed by hand in the lab.

**Some plants never flower.** They spread by spores under the leaves, small cones or buds that drop off and root (only named for now, not drawn). About 10 % of plants, more in deep shade, the understory, wetlands and perched spots (ferns), and among cold woody plants (conifers); rare among geophytes, whose whole point is their flower. Between 2 % and 40 %.

**Spot: where flowers sit.** One main spot per plant, so a player learns to read it ("this one flowers from its armpits"); one plant in seven also uses a second spot for a few more.
| Spot | | Leans to |
|---|---|---|
| Stem tips | the stem ends in a flower; the spent tips of zig-zag (relay) stems count | herbaceous, succulents |
| Leaf armpits | where a leaf meets the stem, the flower leaning between them | climbers, woody |
| Flower stalks | the stalks the body grew for flowers (rosettes, bulbs, fountain threads) | geophytes; any plant that has them, strongly |
| The old wood | straight out of the trunk or thick stems | rare; twice as likely in the shade and understory |
| The soil | at the foot of the plant | very rare |

Places higher on the plant are likelier. A climber's pinned main stem can flower, but its loose branches are likelier.

**Group: how flowers bunch at a spot.** Alone; spike (up a short stalk, smaller towards the top, opening from the bottom); umbrella (rays from one point, opening from the edge in); spray (a looser bunch on longer stalks). The hanging chain (a spike that bends down into a hang) is set aside for now: it has problems to solve later. A plant with few places and many flowers bunches them up instead of leaving them alone. **A group needs enough flowers to read as one:** at least 5 for a spike, 3 for an umbrella or a spray; with fewer, the flowers stand alone. In a spike they sit close together, left and right in turn. **Stalks are never ruler-straight:** each picks its own bend once (and a slight S) and keeps it; the short stalks of single flowers bow a little too.

**Budget: how many.** Big flowers come in few, small ones in many: *few and big* (1–3), *middle* (4–12), *many and tiny* (12–40). Woody plants lean to many, herbaceous and climbers to middle, succulents and geophytes to few. Open and bright places push towards many, shade towards few and big, dry and rocky places towards few. Taller plants carry more; flowers also grow a little with the plant's leaves, so they are never lost among huge ones. Cold keeps flower stalks short and close; dry and rocky places hold them clear.

**One flower design per plant.** Flower stalks take the plant's soft (herbaceous) stem colours.
- **Depth:** some flowers in the middle of the crown sit behind the front leaves; flowers held above all leaves are always in front.
- **Side flowers point the way they are held**, starting from their stem's direction: tulips follow it up, two-lipped flowers lean out to the side, bells and urns droop most of the way down. Each flower picks its side once and keeps it, so it never flips over when its stem sways. **Nothing ever snaps to its mirror image:** a flower or a hanging chain turns only from where it was, even when its stem swings past straight up.

## What the habitat changes in a flower
Approved 2026-12-22, in the plant lab. The habitat also nudges which flower a plant gets. The levels multiply each other, softened (`product ^ 0.7`) and capped between 0.2 and 5, so every look stays possible everywhere. Levels not listed, and soil, have no opinion.

| Habitat | Favours | Avoids | Idea |
|---|---|---|---|
| Frigid, cold | tulip, deep cup, bell, joined round; rounded petals | spider, tassel, thready petals | closed cups keep warmth in |
| Hot, scorching | long tube, tassel, spider; straps and points | deep cup, layered | little surface to dry out |
| Cold rest | tulip, deep cup, joined star | | simple early flowers |
| Dry rest | trumpet, joined star | | funnels that open fast after rain |
| Arid, dry | long tube, trumpet, many rays; narrow petals | layered, deep cup, lipped | closed tubes save water |
| Waterlogged | deep cup, layered, floating ring; oval petals | long tube | like water lilies |
| Dry air | urn, long tube | layered | mouths nearly shut |
| Humid, saturated | lipped, spider, lantern; long tails. Saturated also: bell, swept back, held hanging | tulip | the mist runs off hanging flowers |
| Open ground | many rays, open petals, pinwheel, layered | lipped | wide and flat, seen from far away |
| Understory | lipped, floating ring, lantern, bell | many rays, pompon | odd shapes for a visitor close by |
| Rocky | joined star, swept back, joined round, tassel | layered, spider, tails and threads | compact, holds up in the wind |
| Wetland | deep cup, layered, two lips | | |
| Perched | lipped, spider, two lips, swept back; held hanging | many rays, tulip | orchid-like, hanging in the air |
| Deep shade, partial | deep cup, bell, lantern, joined round and star; near-white second colour. Deep shade also: marked rims, bases and eyes | many rays, pompon, layered | pale marks show in the dark |
| Bright | many rays, open petals, layered | | |
| Blazing | many rays, pompon, pinwheel; eyes, rings and tips; opposite colours | deep cup, bell, lantern, near-white | suns and targets |

- **The main colour is left alone:** its hue comes from the stem and it stays vivid in every habitat. Only the second colour (patterns) is nudged.
- **Front or side view follows from the looks:** a habitat that favours tubes and bells gets more side-view flowers.
- The plant lab shows the likeliest looks for the current plant's habitat under its flowers.

## Glowing flowers
Flowers can give off light (approved by the user 2026-12-31, page `prototype/glow/`): `p.glow` is `faint`, `medium` or `strong`. Code: `prototype/shared/glow.js`, attached by `FlowerPlan.attach`; from a recipe or by chance (`Chance.glow`, by the light of the climate, apart from the four of "Features by chance": a glowing plant can have one of those too).

- Flowers with a mouth seen from the side shine out of it like a lamp, all others have a halo. Clear dots, the dither of the plants with 64 steps instead of 16. Air behind the plant and nearby leaves and stems are lit; soil and roots are not.
- The smaller a flower, the weaker its light; lights add up to a limit (`KINDS`: `power`, `most`).
- The colour is the petals' main colour, paler until it stands out by brightness, not only by hue.
- The light comes from the coloured part of each flower as it is drawn: none from a bud, less and less as it turns into fruit.
- `C.dark` (0 to 1) says how dark the case is; the game sets it from the light setting. Pictures without a case (catalogue, diary, garden) are drawn as if the case were half dark. The plant's own strength stays: a faint glow is faint in every picture of that plant (user, 2026-12-31).
- Worked out on a coarse grid, and only when a flower has moved.
- Siblings share it. The slow test has none by chance.

## Flower physics
Like the leaves: nothing moves on its own; a brush pushes a flower, and when its stem moves the flower lags behind, then swings after it. Two springs:
- **Swing:** the flower turns where it is attached.
- **Wobble:** quicker and smaller. A side flower nods its head on the stalk; a front flower spins a little and rocks on a short neck.

How it moves follows from what it is: **hanging** flowers sway back once or twice and are nearly still after one or two seconds, like the leaves and the fruit (changed at the user's request 2026-12-22, they used to sway for over ten); **upright** ones are stiff and spring back fast; flowers held **out to the side** sit between. Full, closed shapes (bell, lantern, urn) are heavier and swing further; airy ones (spider, rays, tassel) wobble more; bigger flowers move slower.

Ideas not used yet: petals that flutter on their own, hanging flowers spinning on their stalk after a hard push, pollen falling when touched.

# Fruit
Approved by the user 2026-12-22: shapes, skins, colours, placement, physics, and what the [habitat and the flower](#what-the-habitat-and-the-flower-change-in-a-fruit) change. Fruit here means **whatever holds the seeds**: berries, gourds, pods, husks, winged seeds. That covers the vegetables that are really fruit (peppers, cucumbers, pumpkins, beans); roots and bulbs belong to [Roots](#roots).

Prototype: `prototype/fruit-style/` (a sheet of random fruits big and at plant size, the three colour versions side by side, eight fruits of one plant, growing and ripening, and the chosen fruit on a plant you can brush). Code: `prototype/shared/fruit-gen.js` (what a fruit is), `fruit-render.js` (drawing).

## What was taken from real fruit
| On Earth | In the generator |
|---|---|
| Fleshy, one body: berry, plum, apple, melon | round, squat, egg, heart, pear, long, spindle, gourd, horn |
| Many small fruits grown together: raspberry, pineapple | cluster; cobbled and scaly skins |
| Dry pods that show their seeds: pea, bean, sophora | pod, beads, coil |
| Fruits that open to let the seeds go: poppy, magnolia, pomegranate | the openings: split along the side, opened at the end, windows |
| Seeds that fly: maple, ash | winged |
| Leftovers of the flower: a tomato's sepals, a pomegranate's crown, an acorn's cup | stalk end and far end |
| Marks spread evenly in spirals: pineapple, sunflower | how every skin texture is laid out |

Forms with no close Earth match (ring, stack, cage, fingers, lumpy) are ordinary forms with their own weight, not an alien category.

## Parts
- **Form:** 20 of them, each with its own ranges of proportions.
- **Skin:** smooth, pores, bumps, cobbled, scales, netted, cracked, maze, ribs, ridges, rings, wrinkled, thorns, soft horns, hairs, fuzzy. **A texture is real relief, not a painted pattern:** bumps and grooves are raised on the fruit and only show because the light catches them. They follow its roundness and roughen its outline.
- **Opening:** closed (most), or open with the seeds showing.
- **Ends:** sepals or a cup at the stalk; a crown, a tuft or a dry thread at the far end.
- **One standout thing per fruit**, as with leaves and flowers: a strong form, its skin, an opening or its ends. Strong forms (cluster, pod, cage…) keep a quiet skin.
- **Small means simpler:** at tiny sizes most fine textures and small parts drop out.

## Differences within one plant
All fruits of a plant share one design, but each has its own length, width, bend, lopsidedness, tilt, marks, and sometimes one more or one fewer part (seeds in a pod, fingers, swellings). The same fruit always looks the same.

## Colour
- **The main hue** comes from the stem's hue by the same colour-wheel rules as the flowers, but rolled on its own, so fruit and flower of a plant can differ (approved 2026-12-22). Tones: bright, rich, deep, pale.
- **Three tones of that hue:** a shade, the main colour in the middle, and a light. (A plainer version with only main + shade is still in the prototype.)
- **Most fruits have one hue; about one in three also has a second** (approved 2026-12-22 as the rarer case; the exact share is a draft). It has its own three tones and goes toward one end, on one side, on the raised texture, or on some berries of a cluster.
- Shade and outline are the fruit's own colour made darker, never near-black, as in flowers. Stalk, sepals and cup take the stem's colours.
- Unripe fruit starts small and pale green, then turns to its own colour.

## On the plant
Approved by the user 2026-12-22, in the plant lab. Code: `prototype/shared/fruit-plan.js`.

**Fruit has no places of its own: it grows where a flower was**, on the same stalk, in the same group. So whatever the flowers taught the player about a plant (it flowers from its armpits, in spikes) holds for its fruit. One fruit design per plant.

- **Some flowering plants show no fruit:** their seeds are too small to see. The chance that a flowering plant bears fruit depends on its type (set by the user 2026-12-22): woody 80%, herbs 60%, climbers 40%, succulents 20%, geophytes 20% (they spread by their bulbs).
- **Never bare in the end** (user, 2026-12-23): bad care lets fewer flowers set fruit, and a flower without fruit falls. But if none of them sets fruit, the plant stays in flower. Before, small mistakes left 7 of 93 plants with neither. Only a weak plant can still lose both.
- **Size: small, middle or big**, a bias, never a rule. Few big flowers lean to big fruit, many tiny ones to small fruit; climbers lean to big (they have something to hold on to); dry places to smaller fruit, the understory to bigger.
- **Most flowers turn into fruit, but usually not all** (asked by the user 2026-12-22): some were never pollinated. The aim is 55 to 90% of a plant's flowers; where fruits would sit on top of each other fewer fit, so in practice it is about 60% on plants with 3 to 5 flowers and a bit under half on plants with more (approved for now 2026-12-22). With three flowers or more it is rare that all of them set fruit (about 1 plant in 100), with two flowers about 1 in 3, and a lone flower always does. Big fruit stays few: up to 5, middle up to 14. The other flowers fall, or some stay open on plants that ripen over time. Two fruits never sit right on top of each other.
- **Fruit has to fit:** it is drawn smaller where the soil or a wall of the case is close, and a flower with no room sets none.
- **Weight shows:** most fruit hangs straight down; the stalk of a group bends under it, more for bigger fruit. Fruits held up (seed heads, some horns and spindles) stand along their stalk.
- **Ripening:** after a plant is grown it goes through a fruiting phase (its own slider in the lab; Grow plays both). Petals close and shrink away, a small green fruit swells, then takes its colour. On some plants (2 in 5) this happens **over time**: open flowers, green fruit and ripe fruit side by side. On the others all together.

## Fruit physics
Approved by the user 2026-12-22. Code: `prototype/shared/fruit-move.js`. The first version borrowed the flowers' springs and felt wrong: it swayed far too long and turned oddly.

**Touch.** A fruit is one weight on a short string:
- **One swing, no separate nod.** It turns around the place it hangs from and takes its little stalk along.
- **It calms down like a leaf:** about one sway back, nearly still after a second. Big fruit is slower and gives less; fruit held up is stiffer.
- **When its stem moves, the fruit stays behind and swings after it.** It does not turn along with the stem, since its weight keeps it pointing down.
- Its light turns with it, as on the leaves; the dots stay on the screen's grid.

**Weight on the stems.** Without any touch, stems bend under their fruit, more and more as it swells:
- **What decides:** how big the fruit is, how far out it hangs, how thick the stem is (thin gives far more) and what it is made of. Dry and hollow fruit (winged, cage, pod, coil) weighs less.

| Stem | Bends |
|---|---|
| **Woody** | a little: at most about 15 to 20 degrees on thin twigs, nothing on a trunk |
| **Soft (herbaceous)** | clearly: often 20 to 40 degrees, small or few fruits only a few |
| **Fleshy** | hardly |

- Stems held to a wall or rooted at both ends don't bend; only their free branches do.
- Fruit never pulls leaves, stems or itself into the soil or through a wall: it bends its stem less there.

## What the habitat and the flower change in a fruit
Approved by the user 2026-12-22, in the plant lab. Code: `prototype/shared/fruit-habitat.js`. Biases, never rules: every form stays possible everywhere. The colours are left alone, and soil has no opinion.

**The habitat decides how the seeds travel and what the skin must stand up to.** Levels multiply each other, softened (`product ^ 0.9`) and capped between 0.15 and 6.

| Habitat | Favours | Avoids | Idea |
|---|---|---|---|
| Frigid, cold | cluster, round, egg; fuzzy and hairy skin | openings; frigid also cage, long | small closed berries in fur |
| Hot, scorching | pod, horn, gourd, coil; ribs, ridges, cracks, thorns | cluster, lumpy | tough, dry fruit |
| Cold rest | winged, egg; cups | | nuts and autumn wings |
| Dry rest | pod, cage, beads; fruit that opens | | dry fruit that splits and spills |
| Arid, dry | gourd, round, seed head, pod; thorns, ribs | cluster, lumpy, pear | water kept behind a guarded skin |
| Moist | cluster, lumpy, pear | | juicy |
| Waterlogged | gourd, stack, squat, cage; pores, netting | hairs, cracks | fruit that floats |
| Dry air | fuzz, wrinkles, cracks; openings | | |
| Humid, saturated | long, spindle, heart, horn; scales, bumps, maze | winged, fuzz, hairs, tufts | drawn out to a tip so the rain runs off |
| Open ground | winged, seed head, cage; tufts | | the wind carries the seeds |
| Understory | lumpy, gourd, heart, stack, cluster; windows | winged | no wind: fleshy, or showing its seeds to a visitor |
| Rocky | beads, coil, round; thorns, soft horns, hairs | long | hooks on, or rolls into a crack |
| Wetland | seed head, stack, cage | | |
| Perched | pod, winged, beads, coil, long; split sides | squat | lets its seeds go from high up |
| Deep shade | cluster, heart; windows | thorns, hairs | |
| Blazing | horn; ribs, ridges, hairs, thorns | | shades its own skin |

**The flower carries on in the fruit.** A fruit is what the middle of a flower grows into, so its influence counts in full: a player can learn to guess the fruit from the flower.
- **Its number comes back:** a flower with five petals gives five sepals, five or ten ribs, five fingers. If no multiple fits, the fruit keeps its own number.
- **Sepals stay:** a flower with sepals nearly always gives a fruit with sepals; one with a calyx more often gives a cup.
- **The dried heart stays on the far end:** stamens leave a tuft, a knob or pistil a dry thread, a star a crown.
- **Marks become texture:** stripes to ribs and ridges, rings to rings, dots to bumps and pores, arrows to scales.
- **A flower held up** more often gives a fruit held up.
- **Its shape leads to related forms:**

| Flower | Fruit it favours most | Flower | Fruit it favours most |
|---|---|---|---|
| Open petals, joined round | round, squat | Trumpet | horn, gourd |
| Joined star | fingers, heart | Long tube | long, pod, spindle |
| Many rays | seed head, cluster | Bell | pear, round |
| Pinwheel | coil, winged | Tulip | spindle, egg |
| Spiral pompon | cluster | Urn | gourd, round |
| Floating ring | ring | Swept back | winged |
| Layered | stack | Two lips, lipped | pod |
| Spider | fingers | Lantern | cage |
| Deep cup | seed head, gourd | Tassel | beads, pod |

The favoured form comes up about 10 to 20% of the time, against about 5% on average (this strength approved by the user 2026-12-22). The plant lab shows the likeliest forms under the fruit.

## Still open for fruit
Fruit that falls when ripe or when brushed (set aside by the user for later).

# Still to design
- Leaves: done and approved, except [Ideas not used yet](#ideas-not-used-yet). Set aside: signature leaf traits, and calmer patterns on plants with many leaves.
- Sub-forms the engine doesn't build yet (they borrow the closest builder in the plant lab): cushion, strings, the climber grips, and the corm, tuber and rhizome geophytes.
- Tune the new body plans by eye (see [New body plans](#new-body-plans)), and decide which cross-traits they can take.
- Rework some of the succulent skeletons, which are not convincing yet.
- Stems: decide what the habitat and type nudge (cracked bark in dry places, for example).
- Flowers: done and approved. Still to draw: the spores, cones and buds of plants without flowers. Set aside: the hanging chain.
- Fruit: done and approved, except [falling fruit](#still-open-for-fruit), set aside for later.
- The genome: how traits and habitat are stored so breeding mixes them naturally.

# Parked
- **Planets:** a layer above habitat that sets habitat ranges and the weirdness dials, and may add non-Earth conditions (gravity, star light, atmosphere, tidal locking). Principle: **Earth logic, alien magnitude**: the same rules, pushed further.
- **Stress and feedback system:** a richer system than the current one; roots are a natural place for some of it.
- **Side-wall climbing:** climbers reaching the top or side of the case follow that wall.
- **Annuals:** herbaceous plants that flower, set seed and die as their seasonal strategy.
- **Growth tell on stems:** young woody shoots start in the leaf colours and turn to the wood colours as they age, as real twigs turn from green to bark.
