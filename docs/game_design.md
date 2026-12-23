The design of Cosmic Garden as a whole: what we decided, why, and what is still open. Started 2026-12-23. How the prototype works in detail is in [[game_experience]], how plants are made in [[plant_generation]].

How sure each point is:
- **Decided:** the user's own decision, or a suggestion they agreed to.
- **Suggested:** proposed in the discussion, not confirmed. Don't build on it without asking.
- **Open:** a question without an answer yet.

Solar systems, planets, packets and the catalogue are a concept. None of it is built.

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

# Signs that change with every system
**Open**, being discussed. The problem, raised by the user: the signs of trouble always mean the same, so experienced players will know them by heart and the puzzle becomes trivial.

Ideas from the user:
- Procedural signs: in each solar system they mean something else, so everyone learns them anew.
- The guide as a group effort: it fills up as the system is explored. Or no guide at all, and players work it out together on Discord and elsewhere.

**Suggested**
- One set of meanings per system, the same on all its planets, so everyone works on the same puzzle.
- Not everything changes. A few signs that explain themselves stay the same everywhere (leaning toward the light, wilting from thirst, how a plant has grown), so nobody starts from nothing. The others are dealt again.
- What experienced players keep is the method: change one knob, wait, compare.
- The guide stays in the game. It shows the signs from the start, but not their causes. Players mark which cause they suspect, and the guide shows how many think so. No written text, and it can be wrong.
- The guide of a system is kept with its catalogue, for those who still grow its plants.
- This would replace the rule in [[game_experience]] that signs mean the same on every species.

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
