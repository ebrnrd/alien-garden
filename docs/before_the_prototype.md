What has to be settled before the separate pieces become one complete prototype. Collected 2026-12-26 from all the design notes. The reasons behind each point are in [[game_design]] and [[game_experience]].

Everything in the "Suggestion" columns comes from Claude and is **not decided**. When a point is settled, move the answer to [[game_design]] and delete the row here.

# What is open now
As of 2027-01-01. The front end in `game/` has all its pages, with simulated players, and the dashboard has all its planned pages. **No server for now** (user, 2026-12-29): the game stays on the user's computer and gets refined first.

Tick a box once you have judged it, or write your verdict beside it. The order is **suggested**: what decides most comes first. Everything listed is already built; the numbers and looks are Claude's unless it says otherwise.

## 1. Does caring for a plant feel right?
Nothing else matters as much: it is the core in the pillars ([[game_design]]).

- [ ] **The second slow test.** On the phone since 2026-12-31, to judge around 2027-01-07. Its rules stay unchanged until then. Did you understand what the plant was telling you? Is the pace right? Afterwards: "Copy test data" in the player's menu, then decide which of its rules the normal game gets
- [ ] **Water as a slider**, set once like the others, instead of watering by hand (your decision, 2026-12-30)
- [ ] **Difficulty.** Do plants of level 5 feel like a puzzle, and those of level 1 easy? Numbers page of the dashboard
- [ ] **Single seeds** instead of packets, and that the seed is lost when a plant dies
- [ ] **The climate on the glass:** frost, heat, drops, dust. Can you tell them apart, and is the plant still easy to read?
- [ ] **Balance of the signs:** Balancing v1 with five new signs is in the game and the care guide since 2027-01-02, to be judged by playing. Every problem should have several signs, and every sign several problems
- [ ] **The guide:** does it help without giving the answer away?

## 2. The pages of the game
Open `game/` and go through them once on the phone and once on the computer. Details: [[design_system]], everything marked **suggested**.

- [x] **Completing and naming a plant** (not drawn by you): approved 2027-01-01
- [x] **The garden** (not drawn by you), also looking closer: approved 2027-01-01
- [x] **The system page:** travelling, the welcome, the wide layout: approved 2027-01-01
- [x] **The catalogue:** a plant's own page, the choice of a star, the search, other players' plants seen large: approved 2027-01-01
- [x] **The diary:** a plant's page and its days: approved 2027-01-02
- [x] **The laboratory:** motion, and the planet's name smaller than the plant's: approved 2027-01-02
- [x] **Signing in**, which is also the title screen (not drawn by you): approved 2027-01-01
- [ ] **The player's menu:** set aside for later by the user, 2027-01-02. Suggested, not decided: "Sign out" as a normal row; the order reminder, privacy, sign out, delete account; the small way back at the top left, as in the diary; "On" and "Off" equally wide; a choice for larger text, before strangers play
- [ ] **The guide's look:** set aside until the signs are balanced (user, 2027-01-02). Escape and the slow pictures are fixed
- [ ] **The computer layout** you drew: does it match? Not drawn: the diary's search, the system, the garden, a visitor's bar
- [ ] **Motion in general:** pages dissolve dot by dot, nothing fades. Best seen in the gallery

## 3. Plants
- [ ] **Glowing flowers:** how rare (1 in 25 in deep shade, 1 in 150 in partial light, 1 in 2000 in bright light), the strengths "faint" and "strong", and that the glow ends when flowers turn into fruit
- [ ] **One leaf:** it hardly ever falls. Should it also come by chance, or only by recipe?
- [ ] **How plants grow:** stems, seedlings, flower buds and fruit. Leaves and roots are approved

## 4. Stars and planets
- [ ] **The ten kinds of clouds**
- [ ] **The moving atmosphere**
- [ ] **The surfaces of the stars.** Their new borders are approved
- [ ] **Do planets differ enough** from each other, now that their plants come from recipes?

## 5. The dashboard
Judge it while you use it: is anything confusing or missing? You found the first half of the Plants Generator page (bodies, stems, leaves) fine.

- [ ] **Plants Generator:** colours, flowers, fruit, roots
- [ ] **Recipes:** flowers, fruit, colours, several rules for one setting
- [ ] **The other pages:** Stars, Planet Labels, Planet Preview, Names, Coming up, Numbers, Texts

# To decide
| | Question | Now |
|---|---|---|
| 1 | **What replaces the letters S to D?** | They felt good because they made the ending clear, so a replacement has to do that too. Growth rings are built; the letter stays in their middle for now |
| 2 | **Should every star have an easy and a hard planet?** | 45 % have both |
| 3 | **What happens when everything is discovered?** | See 18 below |
| 4 | **Colour with a meaning on planets** | See 22 below |
| 5 | **Which planet labels matter for care,** and which are only background? | The game never says which |
| 6 | **How many cases?** | Three for now |
| Before release | **How do old plants stay as they are when the generator changes?** | Very important, nothing chosen. Options in [[game_design]], "Versions of the generator" |

# To write
Yours to write, whenever you like.

| | What | Now |
|---|---|---|
| 1 | **Names of stars and planets** | 5 sets on the Names page; the rest are invented by the game |
| 2 | **Words for plant names** | 73 x 69 words, 5,037 names |
| 3 | **Texts of the game** | All placeholders. Texts page |
| 4 | **Recipes** | 95, all switched on. Only "Permanent eclipse" has none; "One rainfall a year", "Overrun by succulents" and "Overrun by vines" have one each |

# Parked by the user
The server, needs that change as a plant grows, falling fruit, textures for the soils, dead parts, plants for real frost, a softer jump to the finer picture when looking closer.

The rest of this page is from before the front end was built.

# A. Decisions that change the screens
All fourteen were answered by the user on 2026-12-26 and moved to [[game_design]] and [[game_experience]]. What they left open:

| Question | Suggestion |
|---|---|
| **What replaces the letters?** They stay personal and are a stand-in until there is a better idea | Half answered: growth rings are built, one per day, thicker the better it went. The letter stays in their middle for now |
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

# C. Suggested to leave out of the prototype
| Idea | Why |
|---|---|
| Tending (pruning and so on) | The needs per stage come first; both together are too much |
| Special rules (the rest, the helper, company...) | The user already doubts them |
| Breeding and a genome | Not part of the agreed loop any more |
| Young plants that are more delicate | Hardest at the start, when a player knows least |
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
