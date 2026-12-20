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
- **Fleshy parts:** white fill with a 1 px outline outside the shape: in the leaf colour on leaves (decorations in the leaf colour too), **black on stems**.
- **Woody stems:** black fill with a 1 px **white** outline outside the shape.
- **Outlines** on stems are a crisp 1 px ring of pixels around a hard mask of the shape, not an anti-aliased stroke (see [Drawing stems](#drawing-stems)).
- **Performance:** each leaf is built once (outline, cuts, marks) and cached as a sprite or mesh; frames only draw the cached pieces.
- Prototypes: `prototype/leaf-lab/` (leaves), `prototype/stem-lab/` (stems, growth and touch; placeholder leaves). Stems: see [Drawing stems](#drawing-stems).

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
- The same style marks roots **everywhere**: aerial, stilt and breathing roots above ground are white with an outline on the white background. Rule for the player: anything thin and outlined is a root (fleshy stems and leaves are outlined too, but they're thick bodies). Buttress roots are the exception: they're a flaring trunk base and use trunk style.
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
8. **Arrangement:** alternate, opposite, whorled, basal rosette, tip clusters. Comes from the stem's nodes, see [Nodes and internodes](#nodes-and-internodes).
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

# Stems and body plan
The body plan is the skeleton every organ hangs on: size, stems, nodes and branching. It's where a plant feels most familiar or most alien.

## Alien levels
**Earth logic, alien magnitude** applies to every stem parameter, not only to planets. Each parameter has **Earth levels** and **alien levels**:
- Alien levels have low base weights. They show up through the floor, the weirdness dials, breeding, and habitats that favour them.
- A plant looks alien because of how its parts **combine** (a club-shaped stem, a 3-way fork and coiling tips), while each part still has a logic. Wild plants stay readable: their looks still hint at their needs.
- This is not an Earth plant generator. Earth botany is the base the weirdness grows from.

## Signature traits
A plant should read as **an ordinary plant with one striking thing**, not as four mild oddities. So parameters are rolled in two passes:
1. **Typical levels first:** every parameter rolls from its sub-form's weights, sharpened so the common level wins more often.
2. **Then 1–3 signatures:** a few parameters are pushed far, to an extreme Earth level (huge, flat, drooping, fork…) or to an alien level. For the branch parameters (see [Trunk and branches](#trunk-and-branches)) a signature means branches unlike the trunk.

- A **weirdness** dial (default 30%) sets how many signatures a plant gets and how often they go alien.
- Each parameter has a signature weight: curve, branch kind and branch curve are picked most often; size, fork arms and stem kind least.
- Only parameters the sub-form uses can become signatures (see [Parameters a sub-form ignores](#parameters-a-sub-form-ignores)). The candidates are re-checked after each pick, because one signature (depth 0, say) can switch others off.
- In the lab a signature is marked with ★ in the panel and listed under the plant.
- **Known gap:** a signature can still change nothing visible (a branch signature on a plant that grew no branches, "straight" on an already straight stem). It should be re-rolled or skipped when it can't show.

## Nodes and internodes
- A stem is a chain of **nodes** (where leaves attach) and **internodes** (the bare stretches between them). Leaves, branches and flowers all grow from nodes: branches and flowers from the **axil**, the angle between leaf and stem.
- So **branches copy the leaf arrangement:** opposite leaves give opposite branches (maple, lilac), alternate leaves give alternate branches.
- The leaf **arrangement** (see [Leaves](#leaves-approved)) is not rolled on its own. It comes from two stem settings:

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

Stoutness biases stem thickness, branch depth and leaf size against leaf count (the "size vs count" rule in [Leaves](#plant-influences)). It's a weight: a stout plant with tiny leaves is rare, not impossible.

## Branching
**Pattern:**

| Pattern | How it grows | Silhouette | Examples |
|---|---|---|---|
| **Leader** (monopodial) | The main tip keeps growing; side branches stay smaller | Cone or spire | Fir, spruce |
| **Relay** (sympodial) | The tip stops (often in a flower); a side bud takes over | Zig-zag stems, rounded or spreading crown | Oak, most shrubs and herbs |
| **Fork** (dichotomous) | The tip splits into two equal arms | Candelabra, umbrella | Dragon tree, quiver tree |

**Other parameters:**

| Parameter | Earth levels | Alien levels |
|---|---|---|
| **Depth** | 0–3, capped by type | |
| **Angle** | steep (fastigiate), spreading, flat (tiered), drooping (weeping) | curling back down, then up |
| **Placement** | low, even, high | one side only |
| **Fork** | 2 arms | 3 arms |

**Stem budget:** total stems are capped (the old engine used 36); branch counts scale down to fit. Without the cap, bushy plants turn into a blob where every level looks the same (lesson from [[plant_generator]]).

## Stem shape
| Parameter | Earth levels | Alien levels |
|---|---|---|
| **Curve** | straight, lean, arching, zig-zag | S-wave, spiral, coil, hooked tip, kinked |
| **Taper** | thick base, even | club (thicker toward the tip), swollen middle, beaded (a swelling at every node), segmented (pinched at every other node), lobed (many lumps along the body) |
| **Internode rhythm** | even | long-short alternating, lengthening toward the tip, shortening toward the tip |
| **Growth direction** | up | sideways then up, down then curling up |
| **Leaves per node** | 1, 2, 3+ | 5–8 (star-shaped whorls) |

- Curve is one of the strongest familiar-or-alien levers. Zig-zag comes naturally from relay branching.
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

**Bud sports:** rarely (about 3% of branches at the default weirdness, 1% at none, up to 7% at full) a branch mutates, and all its own branches inherit the mutation:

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
| **Drawn** | black fill, white outline | leaf-colour fill, no outline | white fill, black outline (see [Drawing stems](#drawing-stems)) |

- Herbaceous stems branch like woody ones (tomato, basil, sunflower), only less deep.
- Fleshy stems belong to succulents and storage cross-traits. Succulence shows through shape: globes, columns, pads, beads, a swollen base or trunk.

## Armature
| Level | What it is | Where |
|---|---|---|
| **None** | | |
| **Prickles** | Outgrowths of the skin (rose) | Scattered along the stem |
| **Thorns** | Modified branches (hawthorn) | At the axils |
| **Spines** | Modified leaves (cactus) | At the nodes; on cacti in rows along the ribs |
| *Alien:* hooks, barbs | | |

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
| **Tip** | round (most), pointed, flat (cut off) or notched (heart-shaped) | random; notched is likelier when lobed |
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

## Drawing stems
- Stems are tapered strips along the skeleton, with rounded joints. Stems thinner than about 2 px are a single line at the constant line width.
- **Woody:** black fill with a **thin white outline, outside the shape**, so it never eats into the stem. Same per-branch technique as fleshy stems below: each branch its own smooth body, drawn parent first, fused at the base. On the white background the outline is invisible; it shows where a branch crosses another branch, a leaf or the soil, so crossing branches stay separate shapes. Twigs are never thinner than 1 px. Prickles, thorns and hooks are part of the stem body, so the outline goes round them. **Herbaceous:** leaf-colour fill, no outline.
- **Fleshy:** white fill with a **thin black outline, outside the shape**, so the shape keeps its full size. Each branch is its own smooth outlined body (centreline through its nodes, width per node), drawn parent first so branches sit in front. At a branch's base the parent's fill is repainted in a small disc, so the branch's outline disappears there and it grows out of the parent fused; elsewhere it keeps its outline, also where it crosses in front of the parent. Main stems of a clump fuse the same way at the shared base. Spines are drawn between a branch's outline and its fill, so branches in front cover the spines behind them.
- **Outline width is set in screen pixels, not plant pixels:** 2 px is the sweet spot. There is no whole-frame quantize; plants render smooth at screen resolution.
- **Outlines are made in the pixel grid, not stroked:** each outlined shape (fleshy or woody) becomes a hard pixel mask and its outline is exactly the ring of pixels around it. An anti-aliased 1 px stroke snaps to 1 or 2 px, dark or light, depending on where the edge falls, so the outline looked thicker on some branches than others.
- **Organic, not regular:** fleshy bodies get a slow swell plus noise in their width, small bends, a pinch where they join (narrower at the soil line, strongly constricted where an arm leaves the trunk), and pads and caudices are lumpy, lopsided blobs. Clumps mix sizes and lean outward. Areoles are jittered, some missing, each with its own spine count, lengths and angles.
- **Roots vs fleshy stems:** both are white with a black outline. Shape and place separate them: fleshy stems are thick, organic bodies that carry leaves or spines; roots sit in the soil, and aerial roots are thin and dangle. So "anything outlined is a root" no longer holds above ground: there it's "thin, dangling and outlined is a root".
- Nothing is drawn on top of stem shapes for now. Ribs can come later as lines offset from the stem's centreline. Armature sits at the edge.
- **Armature shapes** are filled shapes with sharp points, never stroked lines with round caps:
  - **Prickles** (rose): a wide base flowing out of the stem, a convex upper edge, a hollowed lower edge, the point hooked back down toward the soil.
  - **Thorns** (hawthorn): longer, a tapering cone with slightly concave sides, pointing out and up from the node.
  - **Hooks** (alien): a crescent claw that curls right back.
  - Prickles, thorns and hooks are part of the stem body: same fill, outlined with it.
  - **Spines** (cactus): separate black needles, never wider than the outline, tapering to a point. They start inside the body, so they always meet the drawn edge. Each needle of an areole leaves from its own spot and they fan out, so they don't merge into a wedge.

## Growth and rendering
Vector geometry, not sprites: stems must bend when touched and grow smoothly.

1. **Build once:** generate the fully grown plant as a skeleton (nodes, internodes, branches, leaves). Every part gets a **birth time**.
2. **Grow by revealing:** at growth stage *t*, each part's size is a function of its age (*t − birth*). Internodes stretch from zero just behind the tip and then stop; leaves unfold from nothing; a branch starts when its node is old enough. Only the tip region is young, as on real shoots. A younger plant is always the start of the older one, so nothing jumps between stages.
3. **Thickness** follows **Leonardo's rule**: a parent stem's cross-section equals the sum of its children's. Woody stems thicken as branches are added, with no separate rule.
4. **Pose each frame:** every segment is a damped angular spring, as in [[plant_generator]]. Herbaceous stems are springy, woody and fleshy stems stiff, climbers pinned.
5. **Draw** stems as strips and leaves from their cached sprites.
6. **No quantize:** plants render as smooth vector shapes at screen resolution; only outlines are made in the pixel grid (see [Drawing stems](#drawing-stems)).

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

# Still to design
- Exact weights for the habitat generation chain.
- Sub-form weights per habitat, and cross-trait chances.
- Exact weights for the stem parameters (stoutness, branching, shape, armature, size).
- Trait rules for flowers, fruit and touch response.
- The genome: how traits and habitat are stored so breeding mixes them naturally.

# Parked
- **Planets:** a layer above habitat that sets habitat ranges and the weirdness dials, and may add non-Earth conditions (gravity, star light, atmosphere, tidal locking). Principle: **Earth logic, alien magnitude**: the same rules, pushed further.
- **Stress and feedback system:** a richer system than the current one; roots are a natural place for some of it.
- **Side-wall climbing:** climbers reaching the top or side of the case follow that wall.
- **Annuals:** herbaceous plants that flower, set seed and die as their seasonal strategy.
- **Growth tell on stems:** young woody shoots start in leaf colour and turn black as they age, as real twigs turn from green to bark.
