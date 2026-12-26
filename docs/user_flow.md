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

| Solar system | Cases | Garden | Diary |
|---|---|---|---|
| The planets, days left | All three cases at a glance | All finished plants, to look at | Every plant you ever grew: growing, finished, dead |
| → Planet: labels, numbers, how much is discovered, its plants | → One case: the plant, knobs, water | → One plant, large | → One plant: its history day by day, the settings and how they changed |
| → Species: name and votes, discoverers, everyone's plants | Over it: guide, replay | | → Several tries of one species side by side |

- **The garden is for looking, the diary is for learning** (from the user, 2026-12-26: the diary holds too much useful information to be hidden in the garden). A case and a garden plant each open their own page in the diary.
- **Packets are not a place.** They are something you carry: always visible, in the solar system and at an empty case.
- **Settings** (username, reminder) sit behind a small button.

# The flows
## The daily look
```mermaid
flowchart TD
  A[Open: three cases] --> B[Tap a case]
  B --> C[Look at the plant]
  C --> D{Something odd?}
  D -- yes --> E[Guide: what could it be?]
  E --> F[Turn a knob or water]
  D -- no --> G[Water if you like]
  F --> H[Swipe to the next case, or leave]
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

## All three cases
The question it answers: *how are my plants?*
1. The three plants, large enough to notice that something is odd.
2. A plant that is fully grown, or dead. This is the only thing the game points out itself.
3. An empty case, as an invitation to plant, with the packets you hold.
4. The name of each plant and its day.
5. The bar with the four places.

**Leave out:** "thirsty" marks, health bars, warnings, knob values. The plant answers, not the game (pillar 1).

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
| | All three cases | One case |
|---|---|---|
| First visit | Three empty cases | Empty: choose a packet |
| Just planted | A bare case | Bare soil at 0 %, waiting for the first water |
| Growing | Three plants of different ages | Healthy, and with something odd |
| Fully grown | One stands out | The finish button |
| Dead | One stands out | Clearing the case |

## The hard part on a phone
A case is 160 wide and 216 high. Over the full width of a common phone (390 × 844) it is about 527 high. Without the bars of the phone and the game, roughly 170 are left for four settings, water and everything else. So something has to give: a smaller plant, folded controls, or one control at a time.

# From here to the wireframe
1. ~~Agree on the visits, the places and the holes.~~
2. Draw the two screens above in grey boxes, on a phone. Two or three quick versions of each.
3. Walk through the daily look on them, then planting and finishing.
4. Then the other places, and the large screen.
5. Only then the style.
