Design for the new plant generation system. Replaces the generation logic of [[plant_generator]]; the original notes are in [[plant_system_rework]]. Design only: nothing here is implemented yet.

From [[plant_generator]] we keep the 2D front view, black silhouette on white, colour only on flowers and fruit, touch physics, and two proven ideas:
- **Keyed randomness:** every random choice is a hash of what it belongs to, never a shared random stream, so changing one trait doesn't reshuffle the rest of the plant.
- **Few, clearly different levels per trait,** so players can learn what a trait does.

The old genome (loci, allele codes, permutations) is not kept; the new genome will be designed later.

# Art direction
- **Vector, then fine pixels.** Plants are drawn as smooth vector shapes from math (no stored sprites, no per-part pixel art). The finished plant is then quantized as a whole into small, fine pixels.
- **Three greys:** black, 50 % grey and white. Leaves may use a leaf colour instead of black, with a small per-leaf brightness variation (0, 8 or 16 % lighter); quantizing snaps to these plus their 50 % mixes with white.
- **Line width never changes** with the size of the part.
- **Flat parts:** filled with the leaf colour, no outline; decorations (veins, spots, bands) are white at 50 %.
- **Fleshy parts:** white fill with an outline in the leaf colour; decorations in the leaf colour.
- **Performance:** each leaf is built once (outline, cuts, marks) and cached as a sprite or mesh; frames only draw the cached pieces.
- Prototype: `prototype/leaf-lab/` (leaves only).

# Goals
- Plants that **look plausible but different**. The game is about plants from other planets, so weird plants are welcome, but they should grow from a base grounded in real botany.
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
  Today the constraints are empty and the habitat generator uses its default weights. It can be tested alone (generate thousands of habitats, check the mix). Later a planet passes in ranges and biases without changing anything downstream. The plant generator doesn't care where a habitat came from: rolled, inherited, hand-made, or from a planet.

## How influences combine
Used at every step, not only for types:
1. Each option has a **base weight**.
2. Every influencing variable **multiplies** the weights (1 = no opinion).
3. The product is softened with the **rule strength** exponent: `weight ^ 0.5` by default. Without it, many multipliers in a row produce extremes.
4. Every option keeps a **floor** (2% for types) after normalizing, so rare oddities stay possible.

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

The exact chain weights are still to be written. Odd habitats keep a small chance and produce odd but wild plants. A descriptive name can be derived afterwards for the notebook ("humid understory", "cold rocky slope").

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
| 1.0 | 1.2 | 0.8 | 0.8 | 0.8 |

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
| **Desert:** hot, arid, dry air, blazing, gritty, dry rest, rocky | 2% | 3% | 2% | **74%** | 19% |
| **Jungle floor:** warm, moist, saturated, deep shade, rich, no rest, understory | 11% | 29% | **51%** | 2% | 7% |
| **Cold meadow:** cold, moderate water and air, bright, loam, cold rest, open | 18% | **34%** | 6% | 9% | **33%** |

All numbers are first guesses. Tune them by generating a few thousand habitats and checking the overall mix. Target: roughly herbaceous 30%, woody 20%, geophyte 18%, succulent 17%, climber 15%.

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
- **Stem:** soft, flexible; 0–1 branching levels.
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
| **Branching levels** | up to 3 | 0–1 | 0–1 | 0–2 | 0 |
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
Each type has a small base chance (5–15%) to borrow a trait from another type: woodiness, storage (swollen trunk, tuberous roots, fleshy parts) or climbing. The habitat shifts it: a dry rest raises storage, an understory raises woody climbers. Cross-traits are a main source of plausible-but-surprising plants. Exact chances are still to be written.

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

## Architecture
| Architecture | Shape | Examples |
|---|---|---|
| **Taproot** | One thick main root down, smaller side roots | Carrot, dandelion, oak |
| **Fibrous** | Dense mop of many similar thin roots | Grasses, most herbs |
| **Spreading** | A few long roots sideways near the surface | Cacti, trees in wet soil |
| **Storage organ** | Bulb, corm, tuber or rhizome with fibrous roots below | Geophytes only |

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
| **Aerial roots** | Thin roots dangling from the stem | Humid, perched, climbers |
| **Prop / stilt roots** | Roots arching from the lower stem into the soil | Wetland, woody |
| **Buttress roots** | Wide flaring fins at the trunk base | Humid understory, woody |
| **Breathing roots** | Spikes growing up out of the soil | Waterlogged |

## Influences
**Type → architecture:**

| Type | Taproot | Fibrous | Spreading | Storage organ |
|---|---|---|---|---|
| Woody | 45% | 10% | 45% | — |
| Herbaceous | 25% | 70% | 5% | — |
| Climber | 20% | 70% | 10% | — |
| Succulent | 20% | 10% | 70% | — |
| Geophyte | — | — | — | always |

Storage cross-traits add **storage: swellings** to normal roots.

**Habitat → parameters:**
- **Water:** arid pushes to one of two real strategies, very deep (reach groundwater) or very shallow and wide (catch rain), picked at random. Moist: medium depth, more fibrous. Waterlogged: shallow (no oxygen deep), thick and spongy; breathing or stilt roots more likely.
- **Soil:** gritty and lean give longer, thinner, far-reaching roots; rich gives compact and dense; peat gives shallow and fine.
- **Humidity:** humid or saturated raises aerial roots.
- **Niche:** open ground deeper (anchoring); rocky shallow, twisted, angular; wetland shallow, stilt or breathing roots; perched small soil system, mostly aerial.
- **Seasonality:** dry or cold rest raises storage swellings.

**Crown → roots** (biases, not copies):
- spread mirrors the crown's spread;
- density mirrors the crown's branching;
- overall root mass scales with plant size.

**Water → thickness:** thick roots store water and drink slowly; fine roots absorb fast. Thickness follows water need and storage.

## Growth
- **Roots come first:** the seed sends a root down before the shoot appears.
- Roots spread fast while young, then thicken (woody taproots a lot, fibrous mops get denser), within their depth and spread levels.
- Roots and storage organs **stay visible during rest**: the clearest sign a plant is resting, not dead.

## Case and frame
- The case has a **fixed soil window**, about the bottom third of the picture. Roots don't rescale to fit.
- A root that reaches the bottom **turns sideways and runs along it**, like a pot-bound plant. It tells the player this plant would like a deeper case (possible case upgrade later).
- Roots in soil don't react to touch. Roots above ground (aerial, stilt) have normal touch physics.
- The current renderer keeps only 18 of 128 units below ground; the frame must change.

## Drawing
- **Soil is black** (dithered soil maybe later).
- **Roots are white with a black outline.** On black soil the outline vanishes into the ground, but it keeps crossing roots separate.
- The same style marks roots **everywhere**: aerial, stilt and breathing roots above ground are white with an outline on the white background. Rule for the player: anything outlined is a root. Buttress roots are the exception: they're a flaring trunk base and use trunk style.
- **Storage organs** are white with black patterns (bulb rings, tuber eyes, rhizome segments): the inverse of leaf patterns above ground.
- At the soil surface, the stem's outline runs into the root's outline so the plant reads as one body.
- The **seed** is white, so the first root is white from the first frame.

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

# Leaves (approved)
## Features
1. **Composition:** simple, lobed (4 depths: shallow, -fid, -partite, -sect), compound (trifoliate, palmate, pinnate, bipinnate). Lobed and compound leaves have a layout, pinnate or palmate. Each leaflet is generated as a simple blade, so one shape generator covers everything.
2. **Blade shape**, one parametric generator, no stored shapes. Half-width along the length `t` (0 base, 1 tip), mirrored on the midrib:
   ```
   halfWidth(t) = width × body(t) × base(t) × tip(t) × lobes(t)
   ```

   | Parameter | Levels |
   |---|---|
   | Aspect | thread, needle, linear, lance, oval, round, wide |
   | Widest point | near base, middle, near tip |
   | Base | tapered, wedge, rounded, truncate, heart, ears, arrow |
   | Tip | drip tip, pointed, blunt, rounded, notched, spine |
   | Curve | straight, slight, sickle |
   | Waist | none, pinched |
   | Attachment | edge, centre (peltate) |

   These combine to rebuild the whole-leaf shapes of [[plant_system_rework]]:

   | Shape | Parameters |
   |---|---|
   | Ovate / elliptic / obovate | oval + widest near base / middle / near tip |
   | Lanceolate / oblanceolate | lance + widest near base / near tip |
   | Linear, lorate | linear + pointed / rounded tip |
   | Ensiform | linear + pointed tip + slight curve |
   | Acicular / filiform | needle / thread |
   | Orbicular | round + rounded base and tip |
   | Reniform | wide + heart base + rounded tip |
   | Cordate / obcordate | heart base / notched tip + widest near tip |
   | Sagittate / hastate | arrow base / ears base |
   | Spatulate | widest near tip + long tapered base |
   | Falcate | lance + sickle curve |
   | Flabellate | palmate fan, widest at the tip |
   | Pandurate | obovate + waist |
   | Peltate | round + centre attachment |
   | Deltoid, rhomboid, trullate | truncate or wedge base + straight sides |

3. **Margin:** smooth, serrated, toothed, spiny, wavy.
4. **Surface:** plain, veins, holes, spots, hairy.
   - **Vein pattern** (when veined), a few strokes each:
     - *pinnate:* midrib plus side veins (most leaves);
     - *parallel:* 3–5 lines from base to tip (grasses, lilies; favoured on straps and narrow blades);
     - *palmate:* 3–5 main veins fanning from the base (maple, climbers; favoured on round and wide blades);
     - *arcuate:* midrib plus nested side veins curving up toward the tip (dogwood; favoured on ovals);
     - *radial:* from the centre, always on peltate leaves.
     Lobes and leaflets show a midrib only. Small leaves keep only the main veins.
   - **Per-leaf placement:** the plant sets the pattern (holes or spots, roughly how many and how big); every leaf places its own from a seed made of the plant seed and the leaf index. No two leaves match, the same plant always looks the same, and positions are stored in leaf coordinates so they stay put as the leaf grows. Cost is memory only: each leaf is built once and cached as a sprite. Fallback if ever needed: 4–6 variants per plant.
   - **Later (needs leaf growth):** spots and holes appear in steps as a leaf grows, each with its own size threshold, like real variegation and fenestration. The sprite is rebuilt only when a threshold is crossed.
   - Holes need a blade wide enough to hold them (not on thread, needle or linear leaves).
5. **Thickness:** flat, fleshy, rolled. Flat: leaf-colour fill, no outline. Fleshy: white fill, leaf-colour outline. Rolled: flat, with a 50 % band over one third of the width along the whole blade (the curled-under edge). Cylindrical was dropped: it read the same as fleshy.
   - Needle and thread leaves have no veins; they would cover the whole blade.
6. **Size:** tiny, small, medium, large, huge.
7. **Stalk:** none (sessile), short, long, wrapping (perfoliate).
8. **Arrangement:** alternate, opposite, whorled, basal rosette, tip clusters.
9. **Angle:** upright, spreading, drooping.

**Special leaves** (rare, each a real adaptation): spines, tendrils (cirrate tips or leaflets), scales, tank rosette (bromeliads), traps (carnivorous), none (the stem photosynthesizes).

## Habitat influences
- **Light:** shade gives large, broad, thin, smooth, flat leaves, holes more likely. Bright or blazing gives small, narrow, upright, thick, often hairy, more deeply lobed (real "sun leaves").
- **Water:** arid or dry gives small, thick, fleshy, needles or spines, or hairs. Moist gives large, thin.
- **Humidity:** humid or saturated gives drip tips, smooth margins, large blades. Dry air gives small, hairy or rolled.
- **Temperature:** cold gives small, needles or scales, thick, hairy, **toothed margins** (cold climates have more toothed leaves, a real paleoclimate method). Hot gives small or finely divided (bipinnate, like acacias).
- **Soil:** rich gives larger. Lean or gritty gives small, tough, leathery. Peat gives small, leathery, and is the main place for traps.
- **Niche:** wetland gives straps, arrowheads, peltate floating leaves. Rocky gives small, thick, rosettes. Perched gives thick tank rosettes. Understory gives big, heart-shaped, holes. Open gives narrow, linear, divided.
- **Seasonality:** cold or dry rest favours thin, broad, deciduous leaves or small leaflets. No rest favours thick, long-lived leaves.

## Type influences
| Type | Leaf biases |
|---|---|
| Woody | Simple or compound, medium, alternate or opposite; needles in cold; palm-like gets huge fans or pinnate fronds at the top |
| Herbaceous | Widest variety; rosette basal, tuft linear, cushion tiny overlapping |
| Climber | Heart, arrow, spear; palmately lobed; tendrils for tendril climbers |
| Succulent | Fleshy (round in section included), beads, or none (spines); rosettes |
| Geophyte | Bulbs: straps from the base. Tubers: broad heart or peltate. Rhizomes: sword-shaped fans |

## Plant influences
- **Size vs count:** many small leaves or few big ones; leaf size and density pull against each other.
- **Plant size:** tiny plants lean toward small leaves (a tiny plant with one huge leaf stays possible).

## Complexity budget
Small leaves can't show their shape (lesson from [[plant_generator]]). Sizes in plant pixels (leaf length), as tuned in the leaf lab:
- under 10: lobed and compound leaves become simple; teeth, holes, spots and veins are dropped;
- under 12: serrated and wavy margins are smoothed;
- under 14: only the main veins remain; fewer lobes or leaflets under 16;
- under 20: bipinnate becomes pinnate (fewer pinnae under 32);
- blades thinner than about 3 px show no veins.

The habitat intent survives as "small and divided" without becoming a smudge.

## Plain leaves
Plain, unpatterned leaves are allowed. Patterns are used when they mean something (veins neutral, holes shade, hairs cold or dry); habitat, type and shape carry most of the distinction, unlike the old system, which forced a pattern on every leaf.

# Still to design
- Exact weights for the habitat generation chain.
- Sub-form weights per habitat, and cross-trait chances.
- Trait rules for stems, flowers, fruit and touch response.
- The genome: how traits and habitat are stored so breeding mixes them naturally.

# Parked
- **Planets:** a layer above habitat that sets habitat ranges and the weirdness dials, and may add non-Earth conditions (gravity, star light, atmosphere, tidal locking). Principle: **Earth logic, alien magnitude**: the same rules, pushed further.
- **Stress and feedback system:** a richer system than the current one; roots are a natural place for some of it.
- **Side-wall climbing:** climbers reaching the top or side of the case follow that wall.
- **Annuals:** herbaceous plants that flower, set seed and die as their seasonal strategy.
