How a player moves through the game, as a base for the wireframe. First draft by Claude, 2026-12-26: **everything here is suggested** until the user confirms it. The rules behind it are in [[game_design]].

# Why people open the game
Every screen should serve one of these visits. The most frequent one should take the fewest taps.

| Visit | How often | What they want |
|---|---|---|
| **The daily look** | Every day | How are my plants? Do something small, leave |
| **A plant is finished** | About every second day, with three cases | See how it went, put it in the garden |
| **An empty case** | Right after that | Choose something new and plant it |
| **Just browsing** | Whenever | What did others find? Look at my own plants |
| **A system arrives or leaves** | Every two weeks | See the new planets; choose which packets to keep |
| **The very first time** | Once | What is this? Plant something |

# The places
Four main places. On a phone they are a bar at the bottom, and the game opens on the cases. The first three follow the way of a plant; the diary is about all of them.

| Solar system | Laboratory | Garden | Diary |
|---|---|---|---|
| The planets, days left | One large case, three small ones to switch | All finished plants, to look at | Every plant you ever grew: growing, finished, dead |
| → Planet: labels, numbers, how much is discovered, its plants | The plant, knobs, water | → One plant, large | → One plant: its history day by day, the settings and how they changed |
| → Species: name and votes, discoverers, everyone's plants | Over it: guide, replay | | → Several tries of one species side by side |

- **The garden is for looking, the diary is for learning** (from the user, 2026-12-26: the diary holds too much useful information to be hidden in the garden). A case and a garden plant each open their own page in the diary.
- **Packets are not a place.** They are something you carry: always visible, in the solar system and at an empty case.
- **Settings** (username, reminder) sit behind a small button.

# The flows
## The daily look
```mermaid
flowchart TD
  A[Open: one large case] --> C[Look at the plant]
  C --> D{Something odd?}
  D -- yes --> E[Guide: what could it be?]
  E --> F[Turn a knob or water]
  D -- no --> G[Water if you like]
  F --> H[Switch to the next case, or leave]
  G --> H
```

## Planting
```mermaid
flowchart TD
  A[Empty case] --> B{A packet in hand?}
  B -- yes --> F[Choose a packet]
  B -- no --> C[Solar system]
  C --> D[Planet]
  D --> E[Take a packet: unknown, or a known species]
  E --> F
  F --> G[Set the knobs, with the planet's numbers in view]
  G --> H[Plant the seed]
  H --> I[First watering: the soil is bone dry]
```
After taking a packet, the player goes straight back to the empty case they came from.

## Finishing
```mermaid
flowchart TD
  A[The case shows: fully grown] --> B[Player finishes it]
  B --> C[How it went]
  C --> D{Planted while undiscovered?}
  D -- yes --> E[Propose a name or vote]
  D -- no --> F[Plant moves to the garden]
  E --> F
  F --> G[Empty case]
```

# Holes this showed
**Decided** (user, 2026-12-26)
- **Late discoveries count.** When a system leaves, only its seeds are gone; the catalogue goes on as before (see [[game_design]]).
- **Signing in comes first,** on a normal page at the start. Without an account you can look around in the catalogue; growing needs one.
- **Dead plants are kept in the diary,** which is a place of its own.
- **The picture stays open.** A name is final when the system leaves, but never earlier than four days after the discovery.

**Suggested**
| Question | Suggestion |
|---|---|
| What happened while I was away? | The replay stays a button, shown only when something changed |
| How do you follow the name you voted for? | From your own plant in the garden, which links to its species |
| Putting back a packet with seeds missing: are the rest lost? | Yes, and the game says so before |

# What the first two screens show
**Suggested.** Most important first. Everything lower on a list may be smaller, folded away or behind a button.

## The three small cases (phone)
There is no separate overview on the phone (user, 2026-12-26). The game opens on one large case; three small ones above it switch between them.
- They show which case is empty, fully grown or dead, and which one is open. Never how a plant is doing: the plant answers, not the game (pillar 1).
- On a computer all three cases stand side by side at full size.

## One case
The question it answers: *what does this plant need?*
1. The plant with its roots, as large as possible.
2. Temperature, light, humidity, soil, and the button for water. The plant stays in view while you use them, because the glass reacts at once.
3. The planet's numbers and labels. Needed most when planting, later only now and then.
4. Name and day.
5. Guide, diary, replay, and the way to brush and zoom.
6. Finishing, only once the plant is fully grown. Removing, well hidden and with a question first.
7. A way to the next case.

## States to draw
| | Its small case | The large case |
|---|---|---|
| First visit | All three empty | Empty: choose a packet |
| Just planted | A bare case | Bare soil at 0 %, waiting for the first water |
| Growing | The plant, tiny | Healthy, and with something odd |
| Fully grown | One stands out | The finish button |
| Dead | One stands out | Clearing the case |

## The hard part on a phone
A case is 160 wide and 216 high. At 330 wide on a common phone (390 × 844) it is about 445 high. Without the bars of the phone and the game and the small cases, roughly 200 are left for the name, four settings, water and everything else. So something has to give: a smaller plant, folded controls, or one control at a time.

## Three cases at once are too small on a phone
Found by the user in the first draft (Figma, 2026-12-26: two above one, full width with scrolling, a row to swipe). Checked by drawing three plants, healthy and in trouble, at phone sizes:

| Width of a case | What can be read |
|---|---|
| 118 (three side by side) | Only the kind of plant |
| 178 (two side by side) | A change of shape, like hanging leaves. Not dark leaf tips or patches on the roots |
| 262 | Shape and marks; small marks still take a close look |

**Decided** (user, 2026-12-26): no separate overview on the phone. The game opens on one large case (about 330 wide), with three small ones above it to switch. They show which case is empty, fully grown or dead, never how the plant is doing. On a computer all three stand side by side at full size.

A drag on the plant brushes it, or moves the view while zoomed. Cases are switched with the small ones, or by swiping anywhere but on the plant (user, 2026-12-26).

## The controls on a phone
**From the user** (2026-12-26)
- Every setting shows what it is and its value at a glance. Tapping it opens the real control.
- Water is a button, set a little apart, to the right of the four settings.

**First sketch** (2026-12-26, in the chat): five tiles below the case. A tapped setting opens its slider in the row with the plant's name, so nothing covers the plant. Diary page, replay and removing are behind a "more" button beside the name.

**Tried and dropped** (user, 2026-12-27): name, day and "more" button above the case, with a separate strip for the slider below it. They stay in the row below the case.

**Brushing and zooming, decided** (user, 2026-12-27)
| | Normal | Zoomed in |
|---|---|---|
| Drag | Brushes the plant | Moves the view |
| Double tap | Zooms in at that spot | Zooms out |
| Pinch | Fingers apart: the same as a double tap | Fingers together: zooms out |
| Button in the bottom right corner | Not there | Zooms out |

- **A zoomed plant can't be touched:** the player is observing it, not playing with it, and it would be heavy to draw.
- No switch between two modes.
- **There are only two sizes,** normal and double, because the plant is drawn again in finer detail for each. A pinch only triggers the jump, it never sets a size in between.
- Suggested: a pinch zooms in between the two fingers, as soon as they have clearly moved. On a computer: moving the mouse brushes, a double click zooms, dragging moves the view.

**The bars** (user, 2026-12-26)
- Bottom, in this order: **solar system, laboratory, diary, garden.** The garden is the museum and probably used less than the diary, so it comes last. The catalogue is the inside of the solar system, with past systems one step behind.
- **The guide is at the top right,** because it belongs to the whole game and not to one plant.

**Player and seed packets** (user, 2026-12-27)
- **Two buttons at the top left:** the player, and next to it the seed packets with their number. Sharing one button was tried and dropped: seeds behind a person icon felt weird.
- **A tray keeps the same height,** whatever is selected in it. Buttons and rows never move.
- **The player's tray:** username, email, the reminder, privacy, deleting the account, and logging out.
- **A tray, not a screen:** there are three packets at most. "Choose a packet" in an empty case opens the same one.
- Each slot shows the plant or "Unknown", its planet and the seeds left. The chosen packet also shows the planet's labels and numbers. An empty slot says "Get more seeds" and leads to the solar system.
- **"Plant 1 seed"** goes to the first empty case, where a button plants it. Greyed out when all cases are full.
- **Throwing a packet away** is called that, not "put back". Suggested: it asks once more, as the seeds are lost.
- **A known plant** has a shortcut to its page in the catalogue.
- After choosing, the planet's labels and numbers stand in the row below the case while the first values are set. Three long labels take two lines there, in small type. Once the seed is planted, name and day take their place.

# From here to the wireframe
1. ~~Agree on the visits, the places and the holes.~~
2. Draw the case screen in grey boxes, on a phone, in all its states. Two or three quick versions of the settings.
3. Walk through the daily look on them, then planting and finishing.
4. Then the other places, and the large screen.
5. Only then the style.
