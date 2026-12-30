What has to be settled before the separate pieces become one complete prototype. Collected 2026-12-26 from all the design notes. The reasons behind each point are in [[game_design]] and [[game_experience]].

Everything in the "Suggestion" columns comes from Claude and is **not decided**. When a point is settled, move the answer to [[game_design]] and delete the row here.

# What is open now
As of 2026-12-29. The front end in `game/` has all its pages, with simulated players. **No server for now** (user, 2026-12-29): the game stays on the user's computer and gets refined first. There is a lot to decide and generate, "for instance planets and stars names, an expanded list of possible name combinations for plants and many other things".

The order is **suggested**.

| | What | Now |
|---|---|---|
| 1 | **Stars and planets** | Stars and planets have names since 2026-12-30, from `content/names.json` or invented (the user fills the list on the Names page). Planets are made by rule since 2026-12-30, with plants from the recipes in `content/recipes.json`; kinds of stars are made on the Stars page of the recipe tool. A star has two to four planets since 2026-12-30. Decided 2026-12-29: planets by rule, plant recipes by hand. The system for making content is designed ([[game_design]], "How it fits together"), step 1 of the recipe tool and its flower, fruit and colour settings and the overview of the labels are built. Shared recipes, the rest of its step 2, are built too. Next: missing generator features, more variety of stars. Difficulty is built and awaits a verdict. Open: which labels matter for care, colour with a meaning (22) |
| 2 | **Words for plant names** | 73 x 69 words, 5,037 names. The user writes them (21) |
| 3 | **Plants** | Stronger differences between planets. Needs per stage are parked, textures for the soils are for another time (user, 2026-12-29) |
| 4 | **Rules to settle by playing** | How fast soil dries, the pace, the number of cases, what happens when everything is discovered (18), something better than the letters |
| 5 | **Texts and drawings** | All wording is a placeholder. The guide shows real plants, and its look is suggested |
| Later | **Server** | Real accounts, shared world, several players. The user says when |

The rest of this page is from before the front end was built.

# A. Decisions that change the screens
All fourteen were answered by the user on 2026-12-26 and moved to [[game_design]] and [[game_experience]]. What they left open:

| Question | Suggestion |
|---|---|
| **What replaces the letters?** They stay personal and are a stand-in until there is a better idea | Half answered: growth rings are built, one per day, thicker the better it went. The letter stays in their middle for now |
| **How fast does the soil dry?** | Look at the slow test first |
| **Which needs change, and when?** Agreed: easy plants never, hard ones up to two or three times | One need per new stage, never the soil. Parked for later (user, 2026-12-26) |

# B. Decisions the prototype can answer
Build it so that these are easy to switch, then try them with simulated players.

| # | Question | Suggestion |
|---|---|---|
| 15 | Does one plant per active player hold up with real people? | Measured 2026-12-27: yes, since seeds are taken one at a time. Table in [[game_design]] |
| 16 | Is it fun for five people, or alone? | The dial in `prototype/wireframe` (5, 50 or 1,000 players) is built; to be felt by playing |
| 18 | What happens when everything is discovered? | A mark on the planet. The "one last plant" idea later |
| 19 | Do all seeds of a species want exactly the same? | Yes at first. See "Sharing the answer" below |
| 20 | Can conditions the case can't recreate, like wind, matter for care? | No, only for the looks |
| 21 | Which words for plant names? | The user writes them; can happen at any time |
| 22 | Colour with a meaning on planets | The "hint" setting |

# C. Built, waiting for a verdict
- In `game/`: everything marked **suggested** in [[design_system]]. The user tested the online version on 2026-12-29: "everything seems to work".
- Beside it: stars, the ten kinds of clouds, the moving atmosphere, the recipes of the fog, rain and wind planets.
- In the plants: growth of stems, seedlings, flowers and fruit.

# D. Suggested to leave out of the prototype
| Idea | Why |
|---|---|
| Tending (pruning and so on) | The needs per stage come first; both together are too much |
| Special rules (the rest, the helper, company...) | The user already doubts them |
| Breeding and a genome | Not part of the agreed loop any more |
| Young plants that are more delicate | Hardest at the start, when a player knows least |
| New plant parts (coat, cups, floats...) | Systems need stronger contrast, but the prototype can start with the fog, rain and wind recipes |
| Falling fruit, spores and cones, better succulents | Drawing work that blocks nothing |
| Supporter purchase | Nothing to sell before people play |

# Technology
**Decided 2026-12-28 (user):** the real front end is built fresh in `game/`, with Svelte, not on top of the wireframe. TypeScript and Vite came along with it. How it is organized: [[design_system]] and `game/README.md`. The server is still a suggestion.

| Part | In the prototype | In the game |
|---|---|---|
| Plants, planets, rules | Own code, drawn on a canvas | The same code, moved into modules |
| Language | JavaScript | TypeScript: the same language, but it catches mistakes before the page runs |
| Pages | Written by hand | Svelte, a small tool for building interfaces, with Vite to put the files together |
| Players and shared data | None | A small server in the same language, with a database |

Measured 2026-12-26 on the user's computer:
- The rules of the game run without a browser. One day of one plant takes about 0.3 thousandths of a second, so a server could run thousands of players cheaply.
- Making a plant takes about 10 thousandths of a second in the browser, preparing its picture about 36, redrawing it about 5. The slowest of 30 took 0.18 and 0.36 seconds. Phones aren't measured.

To watch:
- **The same seed has to give the same plant everywhere.** Browsers may round functions like sine slightly differently. So a plant's recipe should be worked out once and stored, not worked out again by every browser.
- **Saves in the browser can disappear.** Safari may delete them after seven days of use without a visit to the page. Real players need their garden on a server.

# Cheating and security
**What is open today** (fine for a prototype on one computer)
- The answers are in the page: a script that only knew the seeds grew 40 plants, 39 with an S and one with an A.
- Time comes from the computer's clock, so changing the clock skips days.
- The save can be edited.

**The basic rule: the browser only asks and shows.** It says "turn the temperature to 23". The server keeps the clock and what the plant wants, decides what happens, gives the letter, and sends back only what can be seen.

One catch: what a plant looks like is worked out from where it likes to live, so the drawing data gives the needs away. The server has to send the finished shape without the habitat.

**What the design already prevents.** No money, no trading, no rankings: little to gain. The only typed text is the username, so there is little to abuse. A discovery takes days of growing, so fake accounts are slow work.

**Sharing the answer.** Nothing technical stops a player from telling others the right settings.
- Suggested: accept it. Credit goes to those who planted before the discovery, so a copied answer gives a nice plant and at most the catalogue picture. The user accepts that (2026-12-26).
- If it hurts, each seed could want something slightly different. That makes what the first seed teaches less certain.

**Order of work**
1. In the prototype: one door between the page and the rules, with simulated players behind it. Later the server takes their place. Built 2026-12-27 for everything shared (`prototype/wireframe/world.js`); your own plants still grow in the page.
2. Before friends play: the server, sign-in by email link (no passwords to keep), automatic backups, limits on how often a browser may ask.
3. Before strangers play: a privacy page, deleting an account, a security review by somebody who does this for a living.
