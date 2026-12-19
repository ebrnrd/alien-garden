Design for the procedural plant generator. Builds on [[genetic_system]].
Prototype: `prototype/plant-generator/index.html` (open it in a browser, no build step). The engine (genome, build, physics, render) lives in `prototype/shared/plant-engine.js`, shared with the cultivation prototype.

# Goals (from the brief)
- 2D, front view, white background, black silhouette body, pixel-quantized. Plants are **still on their own** and only move when touched (cursor brushes them), so they read as plants, not creatures.
- Colour only on flowers and fruit.
- Very wide range: familiar houseplants up to clearly alien forms, small to large (bounded).
- Genome = a set of genes; each gene drives one aspect of the plant.
- Same genome = clearly the same plant, with micro-variation between individuals.
- **Two different genes never give the same result**, so players can learn gene → look and predict new plants.

# Core idea: loci, alleles, features
The last goal is the one that shapes everything. A raw random seed per gene (e.g. a 32-bit number fed to a noise function) can't satisfy it: two of the 4 billion seeds will always look almost the same, and nobody can learn a continuous noise space.

So a gene is **not** a free seed. It is a discrete allele chosen from a finite space where every value is guaranteed to look different.

| Term | Meaning | Example |
|---|---|---|
| **Locus** | One aspect of the plant. Fixed list. | `LEAF` (leaf shape) |
| **Feature** | A perceptual axis inside a locus, with a small number of clearly different **levels**. | `shape` ∈ round, oval, lance, heart, lobed, fan, needle, crescent |
| **Allele** | One value of a locus = one combination of feature levels. Shown to the player as a code/glyph. | `LEAF:2h` → crescent / broad / holes |
| **Genome** | One allele per locus. | `FORM:1c SIZE:7 STEM:2a …` |
| **Individual seed** | Per-specimen seed for micro-variation. Not inherited. | `#a91f` |

Allele space size = product of the feature level counts (e.g. 8 shapes × 3 aspects × 5 patterns = 120 leaf alleles). Each allele maps to exactly one level combination, so two alleles always differ in at least one feature level, and levels are designed to be visibly different at the target pixel resolution. That's the distinctness guarantee, by construction rather than by luck.

## Three layers of variation
Each feature value is computed as `level + allele_flavour + individual_noise`, measured in "level widths":

1. **Level** (integer, from the allele): the thing the player learns. "This gene = crescent leaves with holes".
2. **Allele flavour** (deterministic, `hash(locus, allele)`, within ±0.25 of a level): gives each allele its own character (exact curvature, branch jitter pattern, leaf outline noise), so the plant still feels seeded rather than built from presets. The same allele always has the same flavour.
3. **Individual noise** (`hash(individual_seed, locus)`, within ±0.10 of a level): micro-variation between specimens of the same genome.

Because flavour + noise stays under 0.5 of a level width, an individual can **never drift into the neighbouring level**. Siblings look like siblings, and different genes never look alike.

### Individual growth (structure, not levels)

Real plants of the same species never grow the same way twice. So on top of the feature noise above, the individual seed also drives **layout**, which no gene level describes:

- every stem grows slightly crooked in its own way (a small lean plus a soft S, kept under the 'lean' level so 'straight' still reads straight); the wave phase is fully random per individual (so a wave plant may lean either way)
- stem wobble is per individual
- which side the first branch grows on; branch position, angle and length (larger jitter); now and then a stunted branch (~12%)
- leaf spacing and starting side along stems, leaf angle and size; the odd leaf missing (~8%); which leaves overlap which, and which sit behind the stem
- each flower its own slight rotation and size; which tips bloom when there are more tips than flowers; side flowers' positions
- fruit position, size and side; which stem carries a single fruit, which branch points get the "few" fruit, which stems fill first when "many" fruit hit the cap
- which tip carries a single flower

Placement of flowers and fruit is planned once on the fully grown plant (keyed on stem paths, never list positions) and reused at every growth stage, so organs never jump between stems while the plant grows. A single flower is only placed on a stem that is already a tip when flowering starts.

Rule: individuals may differ in *where* things are, never in *what* they are. Counts, shapes, colours, patterns and every learnable level stay fixed by the genome. So siblings differ by more pixels than many one-level gene changes, but the differences are positional, which the eye reads as "same plant, grown differently".

Structural randomness (where exactly each leaf or branch goes) uses **keyed hashes** (`hash(locus, allele, "branch/0.2/leaf/3")`), not a sequential RNG. Changing one gene therefore never reshuffles the randomness of another, so locus effects stay independent and learnable. This matters: with a shared sequential RNG, adding one branch would move every leaf on the plant and the player could no longer isolate what a gene does.

## Allele codes and permutation
Allele index → feature levels goes through a fixed per-locus permutation (`(a·i + b) mod N`, then a mixed-radix decode). So `LEAF:2g` and `LEAF:2h` are *not* neighbours visually, and players learn by observation rather than reading the code's arithmetic. The permutation is global (not per save), so knowledge carries across runs. If you later want per-run discovery, salt it with the world seed.

In the game the code should probably be a **glyph string** (one glyph per locus), not raw base-36.

## Silent genes
Some alleles aren't visible in some genomes: flower colour when the plant has no flowers, or "branch angle" when branch count is `none`. This doesn't break distinctness ("whenever the trait is expressed, different alleles look different"), and it's a great mechanic: hidden genes that show up when crossed with a flowering plant. Keep it, and teach it.

# Loci (prototype set)
Visual loci:

| Locus                   | Features (levels)                                                                                                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `FORM` body plan        | type (stalk, rosette, tree, column, arch, spiral, tentacle, bulb) · stems (1 / few / many) · curl (straight, lean, wave, hook)                                                                                                                                                                                                  |
| `SIZE`                  | height (tiny → huge, 5) · spread (narrow, normal, wide)                                                                                                                                                                                                                                                                         |
| `STEM`                  | profile (hair, thin, cone, medium, spindle, thick, bottle, club) · texture (smooth, nodes, beaded, thorny) · wobble (3)                                                                                                                                                                                                         |
| `BRANCH`                | count (none → lots, 5) · where (low, even, high: the "count curve") · angle (steep → drooping, 5) · angle curve (constant, wider low, wider high) · depth (simple, forked) · pattern (alternate, opposite, whorled)                                                                                                             |
| `LEAF` shape            | shape (8) · aspect (slim, normal, broad) · edge (smooth, serrated; a modifier on any shape, barbs on fan/needle) · pattern (midrib, holes, spotted; no plain solid leaves) · patternSize (extra fine, fine, medium, bold = 0.3, 0.5, 0.8, 1.25×; multiplies a pattern scale that also grows with leaf length, clamped 0.7–1.5×) |
| `FOLIAGE`               | size (none, S, M, L) · where (along, tips, base, nodes) · density (3) · angle (up, out, droop) · stalk (sessile, stalked)                                                                                                                                                                                                       |
| `FLOWER`                | count (none, single, tips, many) · petals (3,4,5,6,8) · petal shape (4) · size (3) · colour (8)                                                                                                                                                                                                                                 |
| `FRUIT`                 | count (none, single, few, many) · shape (round, oval, drop, berries, spiky) · size (3) · hang (upright, hanging) · colour (8)                                                                                                                                                                                                   |
| `MOTION` touch response | stiffness (rigid, firm, supple, floppy) · bounce (damped, normal, springy) · leaves (stiff, normal, fluttery). *Felt, not seen*: identical in a still image, so the static sweep skips it.                                                                                                                                      |

Non-visual loci (same allele system, expressed as stats):

| Locus | Features |
|---|---|
| `CLIMATE` | optimum temperature (7 bands) · tolerance (narrow, medium, wide) |
| `WATER` | need (5) · storage (3, also the water tolerance) |
| `SOIL` | pH (5) · mineral affinity (none, iron, sulfur, copper, crystal) |
| `LIGHT` | light need (4) · tolerance (narrow, medium, wide) |

Stat loci use the same three layers as visual ones. Cultivation reads level + allele flavour as an exact optimum (e.g. a mild `CLIMATE` allele wants exactly 21 °C) and ignores individual noise; see [[cultivation]]. `LIGHT.tolerance` replaced an unused day-length feature with the same 3 levels, so allele codes didn't change.

Your original "branch count curve" and "branch angle curve" became the `BRANCH.where` and `BRANCH.angleCurve` features. They're discrete curve *shapes* rather than free bezier curves, for the same learnability reason. If you want richer curves, add more curve-shape levels, not continuous control points.

# Rules for adding genes
1. **Every level must be visible at final resolution.** At a 96×128 px buffer, two leaf-length levels 1 px apart are the same gene to a player. Rule of thumb: ≥3 px or a different topology/colour between levels.
2. **Fewer, stronger levels beat many subtle ones.** 3–8 levels per feature.
3. **One locus = one recognisable thing.** If players can't name what a locus does after a few plants, split or merge it.
4. **Keyed randomness only.** Never consume a shared RNG stream across loci.
5. **Bound everything in pixels.** Size limits come from `SIZE` and the buffer; other loci scale relative to it.
6. **Check distinctness with tooling, not by eye.** The prototype's *Sweep* renders every allele of a locus on a fixed background and reports the closest pair (pixel diff) next to the largest individual micro-variation. If closest-pair ≤ micro-variation, a level is too subtle.
7. **Physiology deserves visual "tells"** (pleiotropy on purpose): high `WATER.storage` slightly thickens stems, cold-adapted plants get a darker/hairier texture, etc. That's what lets expert players read a plant's needs from its look. Add these deliberately and sparingly, and document each one.

# Lessons from the prototype's distinctness tests
Running the sweep across every visual locus on many random plants turned up these, all fixed in the prototype:
- **A feature that one shape can't draw is a duplicate.** Leaf patterns (holes, midrib) didn't render on fan/needle leaves, so those alleles matched "solid". Every level needs an expression on every shape (thin blades now get forked tips, segment gaps, barbs, knobs).
- **Merge features that only show together.** "Taper" was invisible on hair-thin stems, so thickness × taper became one `profile` feature where every level has its own silhouette.
- **Organs keep absolute pixel sizes.** Shrinking a big plant to fit the frame also shrank its flowers and fruit until shape and size levels merged. Only the skeleton is scaled now.
- **Complexity needs a budget.** Stem count × branch count × fork depth reached 200+ stems, a solid blob where every allele looked the same. Branch counts now scale down to a 36-stem budget. Side effect: on very bushy bodies the top branch-count levels can *saturate* (look alike), the same way silent genes do.
- **Resolution is the real budget.** At 96×128, flowers under ~3 px radius can't show petal count and leaves under ~7 px can't show shape. Minimum organ sizes were raised to match.
- **Pixel diff is a crude metric.** Individual micro-variation (a leaf shifting 1 px) can count more pixels than a real allele change. The sweep is still useful for spotting *identical* pairs. A better metric would compare shape descriptors (silhouette mass distribution, bounding box, colour counts, organ counts) rather than raw pixels.

Remaining weak spots flagged by the sweep (from roughly 1–3% of pairs): leaf patterns on small leaves, petal shape on small single flowers, and fruit shape on small fruit. Expect to tune these when the final resolution is decided.

# Rendering pipeline
1. **Build** (once per genome + individual + growth stage): a skeleton tree of stems (segment angles, widths) with attached leaves, flowers and fruit. Pure data, engine-agnostic.
2. **Pose** (every frame): walk the skeleton adding each segment's touch offset.
   - **Touch physics:** every stem segment, leaf and hanging fruit is a damped angular spring at rest.
   - The cursor pushes the parts it passes over: brushing (cursor speed across the part) plus a gentle push out of the cursor's way. A push bends the stem segments *below* the contact point, as a real stem would.
   - Leaves lag behind their stem's rotation and hanging fruit swings like a pendulum from its moving attachment point, so touching a stem makes them flutter.
   - Thicker stems are stiffer. Total bend per stem is capped (~40°).
   - Only touched or still-settling plants simulate. When a plant settles it snaps exactly back to its rest pose.
3. **Draw** at low resolution (96×128 units, rasterized at 4× by default), then **quantize**: alpha thresholded to on/off, colours snapped to the plant's palette (white, black, flower colour, fruit colour). No anti-aliasing survives.
4. **Upscale** with nearest-neighbour. Redraws are stepped (default 60 fps, adjustable) for a pixel-art feel. Physics runs at 120 Hz underneath.
5. Leaf patterns are **negative space** (holes, midrib slits, spots cut out), the only way to show pattern on a black silhouette.
6. **White gaps keep dense plants readable.**
   - Leaves are stacked in a per-individual random order (sorted once at build time, no per-frame cost). The deepest ~30% (`BACK_LEAVES`) grow behind the stems; the rest are in front.
   - Each leaf erases a thin white band (`LEAF_GAP`, adjustable in the prototype, default 0 = off) so overlapping leaves and the stems behind them stay separate shapes instead of merging into one black blob.
   - Flowers and fruit get the same outline (`FLOWER_GAP`, `FRUIT_GAP`, each with its own slider, default 0 = off). Fruit are drawn bottom to top, so higher fruit sit in front of lower ones; flowers are always in front of fruit. Their stem or stalk is spared so they stay attached.
   - The area around the leaf's own attachment point is spared, so the leaf stays connected and its stem isn't chopped.
   - A bottom-only "shadow" style was tried and rejected.
7. **Ground is drawn first, behind the plant.** The base sits 18 units above the bottom of the buffer, so drooping branches, leaves and hanging fruit can show below the ground line; the fit step keeps them inside the buffer.

Growth stage (0–1) is a build parameter. At 0 the plant is a half-buried seed (bigger for taller species). It germinates over the first 8% of the range; the seed stays visible until ~20%. From there stems grow from zero length (and start thin), leaves unfold from nothing, branches appear past thresholds, flowers at ~55%, fruit at ~80% of the plant's own growth.

# Stress (environment, not genes)
`setStress(P, happiness, health)` is applied to a built plant: slump from happiness, fallen leaves and dithered dieback from health (see [[cultivation]] for the rules). Dying parts are drawn in a marker colour (`DIE_COL`, magenta) and the quantize step turns that colour, including its anti-aliased mixes with black and white, into a checkerboard. The generator has Happiness and Health sliders to preview it.

# Next steps / open questions
- **Inheritance:** diploid (two alleles per locus, with dominance) gives classic Mendelian puzzles and hidden genes. Haploid (the prototype's crossover) is simpler. Probably diploid if breeding is a core loop.
- **Mutation:** the prototype mutates one *feature level* by ±1, so offspring are recognisably related. Full allele re-rolls could be rare "wild" mutations.
- **Environment expression:** a plant grown outside its `CLIMATE`/`WATER` range should look stressed (drooping angle, fewer leaves, no flowers) without changing its genes. That's another readable signal.
- **Hand-made rare alleles:** a few special alleles per locus with bespoke drawing code (glowing fruit, eyes, floating parts) give memorable discoveries.
- **Port:** once you choose an engine, only build/pose/draw need porting. The hash and decode functions must be bit-identical so genome codes stay valid.
