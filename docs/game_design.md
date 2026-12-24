The design of Cosmic Garden as a whole: what we decided, why, and what is still open. Started 2026-12-23. How the prototype works in detail is in [[game_experience]], how plants are made in [[plant_generation]].

How sure each point is:
- **Decided:** the user's own decision, or a suggestion they agreed to.
- **Suggested:** proposed in the discussion, not confirmed. Don't build on it without asking.
- **Open:** a question without an answer yet.

Solar systems, planets, packets and the catalogue are a concept. None of it is built.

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

# Why players come back
**Decided**
- **Discovering is the pull of the week:** finding new plants and adding to a shared effort.
- **Collecting is what lasts:** the plants a player grew stay in their personal garden. Picking a plant from a catalogue is a weaker pull alone, and gets stronger because you keep it.
- **Some fear of missing out is wanted.** If everyone could grow plants of past systems at any time, the rotation would lose its appeal.

**Suggested**
- Keep that pressure on the system leaving, never on a single day: no daily streaks, no daily rewards, no countdowns.

# Solar systems
**Decided**
- One solar system is active at a time, with several planets. Then it leaves and another one comes.
- Each system has a shared catalogue of its plants, which players fill together.
- Each system needs its own character. Without it there is no reason to care about this one: the plants are random and give nothing, so only filling the catalogue would be left.

**Suggested**
- A system stays one real week and has three planets with about 12 plants each (a number for few players, see below).
- What each level decides:

| Level | Decides |
|---|---|
| Solar system | The family look: colours, one signature trait. One or two rare traits exist only there |
| Planet | Climate, difficulty, which growth types are common |
| Plant | Everything else |

- When a system leaves, its catalogue closes, finished or not, and stays readable.
- Its seeds are gone. Only players who grew a plant can plant it again, from their garden.

# Choosing a planet
**Decided**
- The player chooses the planet freely.
- To choose, they see the average difficulty of its plants, and how many are discovered and how many remain.

**Suggested**
- Show a count ("7 of 12") rather than a percentage.
- Difficulty comes from real values: how extreme the planet is, how narrow its temperature range, how much its plants forgive.
- Hard planets should fill up more slowly, so late in the week they are where something new can still be found.

# Seeds and packets
**Decided**
1. The player chooses a planet.
2. They take a packet: either a plant already discovered, picked from the catalogue, or a random undiscovered one.
3. A packet holds several seeds of the same plant, so there are several tries.
4. A player holds at most three packets, in any mix of known and unknown. Its seeds go into any case: three different plants, or the same one three times.
5. An empty packet can be replaced, and a packet can be put back for another one. There is no daily allowance.
6. A packet shows when its plant has been discovered in the meantime, so the player knows before planting the next seed.

Three cases and three packets are the numbers for now; the number of cases is not settled.

**Suggested**
- Three seeds per packet. (Older ideas: five or ten seeds, and ripe fruit that refills the packet.)
- When a system leaves, the player keeps the packets they hold, and nothing else. So the last day is a choice of what to take along.

# Discovering a plant
**Decided**
- **A seed counts if it was planted while the plant was still undiscovered** and then grows to full. Everyone who managed that is credited, not only the first.
- Each seed counts for itself. A second seed planted after the discovery doesn't count, even from the same packet. Losing the race is fine.
- This leaves a real choice: plant all seeds at once for the best chance, or one at a time to learn from each.

**Suggested**
- Any grade counts. A plant that died doesn't.

# The catalogue
**Decided**
- The picture of a plant comes from the player who has grown it best, with a credit of its own.
- Someone who grows it later, when it is already known, can take over the picture. That goes on until the system leaves; then it is final.
- So there are two credits:

| Credit | Who | Can it change? |
|---|---|---|
| Discovered by | Everyone who planted it while undiscovered and grew it to full | No |
| Picture grown by | Whoever has grown it best so far | Until the system leaves |

- An entry can be opened to see everyone's versions, with the best one as the cover. The same seed gives the same plant, but care leaves marks, so they differ.
- It should not turn into a contest: no scores shown, no message to whoever loses the picture.
- With equal results the first one keeps it. The game compares the finer number behind the letter.
- Pictures are a hint at what a healthy plant looks like. That is fine. The knob settings are never shown.

# The generator
**Decided**
- It can't deliver enough meaningful variety yet, so it has to expand.

**Suggested**
- What it needs most is stronger contrast between systems: outlines and colours recognised at a glance.
- It doesn't have to be finished first. New traits can arrive with new systems, as long as old plants keep being drawn by the old rules.
- A first test: one page with five systems and twelve plants of each. Can you tell the systems apart without labels?

# How many plants, how many players
The suggestions here and in the next section: the user finds them interesting and stored them for later (2026-12-23).

**Decided**
- One catalogue for the whole world.
- The number of plants in a system follows the number of players. Every new system is a chance to adjust it.
- Normally every plant of a system should be discovered before it leaves, not half of them.

**Suggested**
- The number alone doesn't spread discoveries over the week: 1,000 players with three cases can plant 3,000 seeds on the first day. So a part of the unknown plants becomes findable each day, slow growers first.
- The catalogue shows new discoveries once a day, together with the new unknown plants. Then it doesn't matter at what hour someone plays.
- Random unknown packets only draw from what is still undiscovered, so towards the end everyone works on the last ones. That helps to complete a system.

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
- **Conflict to solve:** needs that change only work if a plant lives through several visits. At the present speed a herb is grown in about 5 real hours, between two visits. Idea: about one phase per real day, so three or four days per plant, and two rounds in a week.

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
- Signs that mean something else in each system: clunky, a sign has to make sense by itself. Why would cracks in a stem mean anything other than too little water or humidity?
- The same sign being normal in one system and bad in another: still felt weird to the user.
- Very alien signs that remind of nothing (the user's idea): would make the start even blinder.

# Open questions
- **How many plants per planet?** It depends on how fast plants grow, and that differs a lot. With perfect care, in real time: a herb about 5 hours, a geophyte 7, a climber 19, a succulent 32, a woody plant 82. Plants that bear fruit take about 4 hours more. So in one week there is time for many herbs, but only two woody plants in a row.
- **Few players:** is it still fun for five people, or alone?
- **Who names a plant?** The first idea was that the first grower names it. Now several players can discover the same one.
- **Scores online:** the first idea was a catalogue with the best score of every plant. Now no scores are shown. How many people grew a plant could still be shown.
- **Planting again:** the prototype allows it without a limit, dead plants too. Packets and leaving systems would change that.
- **How many cases** does a player have?
- **More information about planets:** to be worked out later. Now: temperature range, distance to the star, luminosity.
- **Tending** (pruning and so on): kept as an idea, as long as it stays simple.

# Decided against
| Idea | Why |
|---|---|
| Trading, money, currency, a seed shop | Not this game |
| Planets that open one after the other as players discover plants | The planet should be the player's choice |
| Small expeditions, each with its own catalogue | Would undermine the feeling of everyone exploring together |
| Packets handed out every day | They pile up, and visiting becomes a duty |
| All seeds of a packet count once the first was planted in time | More complicated, and it removes the choice between planting all at once or one by one |
| Keeping it secret that the plant in your packet has been discovered | The player has to know before planting the next seed |
| Written field notes about a seed | Too specific, and no generated text in the game |
| Showing what a plant wanted, or a picture of the perfect plant | Takes away the reason to try again |
