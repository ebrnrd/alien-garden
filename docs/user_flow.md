How a player moves through the game, as a base for the wireframe. First draft by Claude, 2026-12-26: **everything here is suggested** until the user confirms it. Since 2026-12-28 all of it is built anew in `game/`; how it looks and behaves there is in [[design_system]], which counts where the two differ. The rules behind it are in [[game_design]].

# Why people open the game
Every screen should serve one of these visits. The most frequent one should take the fewest taps.

| Visit | How often | What they want |
|---|---|---|
| **The daily look** | Every day | How are my plants? Do something small, leave |
| **A plant is finished** | About every second day, with three cases | See how it went, put it in the garden |
| **An empty case** | Right after that | Choose something new and plant it |
| **Just browsing** | Whenever | What did others find? Look at my own plants |
| **A system arrives or leaves** | Every two weeks | See the new planets; choose which seeds to keep |
| **The very first time** | Once | What is this? Plant something |

# The places
Four main places. On a phone they are a bar at the bottom, and the game opens on the cases. The first three follow the way of a plant; the diary is about all of them.

| Solar system | Laboratory | Garden | Diary |
|---|---|---|---|
| The planets, days left | One large case, three small ones to switch | All finished plants, to look at | Every plant you ever grew: growing, finished, dead |
| → Planet: labels, numbers, how much is discovered, its plants | The plant, knobs, water | → One plant, large | → One plant: its history day by day, the settings and how they changed |
| → Species: name and votes, discoverers, everyone's plants | Over it: guide, replay | | → Several tries of one species side by side |

- **The garden is for looking, the diary is for learning** (from the user, 2026-12-26: the diary holds too much useful information to be hidden in the garden). A case opens its page in the diary. A garden plant opens the catalogue (changed by the user, 2026-12-27: that is where the community is, and the diary is more useful while a plant grows); your own plants come first there, and each opens its diary page.
- **Seeds are not a place.** They are something you carry: always visible, in the solar system and at an empty case.
- **Settings** (username, reminder) sit behind a small button.

# The flows
## The daily look
```mermaid
flowchart TD
  A[Open: one large case] --> C[Look at the plant]
  C --> D{Something odd?}
  D -- yes --> E[Guide: what could it be?]
  E --> F[Turn a knob]
  D -- no --> H[Switch to the next case, or leave]
  F --> H
```

## Planting
```mermaid
flowchart TD
  A[Empty case] --> B{A seed in hand?}
  B -- yes --> F[Choose a seed]
  B -- no --> C[Solar system]
  C --> D[Planet]
  D --> E[Take a seed: unknown, or a known species]
  E --> F
  F --> G[Set the knobs, with the planet's numbers in view]
  G --> H[Plant the seed]
```
After taking a seed, the player goes straight back to the empty case they came from.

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
- **Late discoveries count.** When a system leaves, only its unknown seeds are gone; the catalogue goes on as before (see [[game_design]]).
- **Signing in comes first,** on a normal page at the start. Without an account you can look around in the catalogue; growing needs one. Built 2026-12-29 with a pretended email: [[design_system]], "Signing in".
- **Dead plants are kept in the diary,** which is a place of its own.
- **The picture stays open.** A name is final four days after its first proposal.

**Suggested**
| Question | Suggestion |
|---|---|
| What happened while I was away? | The replay stays a button, shown only when something changed |
| How do you follow the name you voted for? | From your own plant in the garden, which links to its species |

# What the first two screens show
**Suggested.** Most important first. Everything lower on a list may be smaller, folded away or behind a button.

## The three small cases (phone)
There is no separate overview on the phone (user, 2026-12-26). The game opens on one large case; three small ones above it switch between them.
- They show which case is empty, fully grown or dead, and which one is open. Never how a plant is doing: the plant answers, not the game (pillar 1).
- On a computer all three cases stand side by side at full size.

## One case
The question it answers: *what does this plant need?*
1. The plant with its roots, as large as possible.
2. Temperature, light, water, humidity and soil. The plant stays in view while you use them, because the glass reacts at once.
3. The planet's numbers and labels. Needed most when planting, later only now and then.
4. Name and day.
5. Guide, diary, replay, and the way to brush and zoom.
6. Finishing, only once the plant is fully grown. Removing, well hidden and with a question first.
7. A way to the next case.

## States to draw
| | Its small case | The large case |
|---|---|---|
| First visit | All three empty | Empty: choose a seed |
| Just planted | A bare case | Bare soil, as wet as it was set |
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
- Water is a button, set a little apart, to the right of the four settings. Changed 2026-12-30 (user): water is a slider like the others, in the middle of the five.

**First sketch** (2026-12-26, in the chat): five tiles below the case. A tapped setting opens its slider in the row with the plant's name, so nothing covers the plant. Diary page, replay and removing are behind a "more" button beside the name.

**Tried and dropped** (user, 2026-12-27): name, day and "more" button above the case, with a separate strip for the slider below it. They stay in the row below the case.

**Brushing and zooming, decided** (user, 2026-12-27)
| | Normal | Zoomed in |
|---|---|---|
| Drag | Brushes the plant | Moves the view |
| Double tap | Zooms in at that spot | At double size: to four times the size. There: zooms out |
| Pinch | Fingers apart: the same as a double tap | One step closer or back |
| Buttons in the bottom right corner | Not there | x4, x2, and zooming out |

- **A zoomed plant can't be touched:** the player is observing it, not playing with it, and it would be heavy to draw.
- **Also on a plant's page in the catalogue and the diary** (user, 2026-12-29), with the same gestures.
- No switch between two modes.
- **There are only three sizes,** normal, double and, since 2027-01-02, four times (user), because the plant is drawn again in finer detail for each. A pinch only triggers the jump, one step each time; it never sets a size in between.
- Suggested: a pinch zooms in between the two fingers, as soon as they have clearly moved. On a computer: moving the mouse brushes, a double click zooms, dragging moves the view.

**The bars** (user, 2026-12-26)
- **The active tab is filled black,** with its icon and text in white (user, 2026-12-27).
- Bottom, in this order: **solar system, laboratory, diary, garden.** The garden is the museum and probably used less than the diary, so it comes last. **Changed on 2026-12-27:** the catalogue has its own place, second: solar system, catalogue, laboratory, diary, garden. It was the inside of the solar system, but the garden, the diary, the laboratory and the seeds all lead to it. The laboratory is now in the middle; what is shared with others is on its left, what is only yours on its right.
- **The guide is at the top right of the laboratory,** and only there (changed by the user, 2026-12-27; it was on every page). It is an important part of the experience, not a tutorial, so it is a button with an open book and the word "Guide", no longer a question mark.

**Player and seeds** (user, 2026-12-27; single seeds instead of packets since the same day)
- **Two buttons at the top left:** the player, and next to it the seeds with their number. Sharing one button was tried and dropped: seeds behind a person icon felt weird.
- **A tray keeps the same height,** whatever is selected in it. Buttons and rows never move.
- **The player's tray:** username, email, the reminder, privacy, deleting the account, and logging out. Built 2026-12-29: [[design_system]], "Signing in".
- **A tray, not a screen:** there are three seeds at most. "Choose a seed" in an empty case opens the same one.
- **Every seed says which solar system it is from** (user, 2026-12-27), in a strip along its top: "Current solar system" in white on black, a past one by its name on white. During the journey no system is the current one, so all show names.
- Each slot shows the plant or "Unknown", and its planet. The chosen seed also shows the planet's labels and numbers. An empty slot says "Get a seed" and leads to the solar system.
- **"Plant this seed"** goes to the first empty case, where a button plants it. Greyed out when all cases are full.
- **Throwing a seed away** is called that, not "put back". Suggested: it asks once more, as the seed is lost.
- **A known plant** has a shortcut to its page in the catalogue.
- After choosing, the planet's labels and numbers stand in the row below the case while the first values are set. Three long labels take two lines there, in small type. ~~Once the seed is planted, name and day take their place.~~ Changed 2026-12-27, because the user missed them there: while a plant grows, the planet's numbers stay below its name, with the day beside the name. The labels are behind the "more" button, with the numbers once more.

# The solar system on a phone
**From the user** (2026-12-27)
- One planet at a time, like the plants. Scrolling snaps to the planet that is most in view.
- For the system: name of the star, time left, a button to the catalogue, a way to see past systems (perhaps sections to open, further down).
- For the planet in view: name, how much is discovered, a button for random seeds, and one for a specific plant, which opens the catalogue at this planet.

**Suggested**
- Also on the planet: its labels, temperature, distance to the star, and difficulty (decided earlier as what a player needs to choose). The brightness belongs to the star.
- When it isn't possible to take unknown seeds, the button says why: "You hold 3 seeds" or "All discovered".
- Two directions sketched in the chat. A: planets sideways, catalogue and past systems further down the page. B: planets downwards, those after the last one. Claude prefers A: it works like the laboratory, and the past systems are always one scroll away.

**Being tried: the whole system as a map** (the user's idea, 2026-12-27: more iconic, "prioritize the wow factor")
- The lower edge of the star fills the top of the screen, with its name and the time left written on it.
- All three planets below, one after the other, on the left and in different sizes. Beside each: name, progress, climate, labels.
- At the bottom a button to the catalogue of this system.
- The user likes this version (2026-12-27), but the planets were too small and not lined up with their text. Now larger, the biggest one cut off by the edge of the screen.
- From the user (2026-12-27): the orbit lines are very faint and run behind the text, so each planet's information is centred on the planet as one block.
- The time left is a live countdown on the star: days, hours, minutes, seconds (user, 2026-12-27). It must end at the same moment for everyone, so the server decides the time, not the player's device.
- No small labels under the countdown's numbers: it explains itself (user, 2026-12-27).
- The star's name must clearly come first; the countdown is small and quiet below it (user, 2026-12-27).
- Under the countdown: **"until departure"** (chosen by the user, 2026-12-27, over "until lift-off", "until a new system" and "until the next jump"). The players travel: all are aboard one spaceship.
- The buttons in the top bar are black on the star.
- Tested with 2 and 4 planets (2026-12-27; the user keeps it open that the number varies from system to system). Both fit without scrolling. With 2 the planets can be huge, cut off by the edge. With 4 the planets are smaller and three labels each just fit; more than 4 would need scrolling or fewer details.
- On a large planet the information takes only the space it needs, with no empty gap above the buttons. The planet gets the rest and sits in the middle of it (user, 2026-12-27).
- Tapping a planet makes it the protagonist: large, with everything in a clear layout and the two seed buttons.
- **Tapping the large planet opens its page in the catalogue** (user, 2026-12-27), the same as "Choose a known plant".
- Suggested: the planet itself grows and the star moves up, so it feels like flying there. The neighbours show at the edges, and a swipe goes to the next planet. Difficulty only shows on the large planet.

**Progress is shown the same way everywhere** (decided by the user, 2026-12-27): numbers with a bar, "6 of 20", never a percentage. This holds for the map, the large planet, the catalogue and past systems. It replaces the percentage mentioned above.

# The catalogue on a phone
**From the user** (2026-12-27, still being discussed)
- It is global: all plants of a system together, and past systems are easy to reach from inside it.
- A filter or section for the plants of one planet is very important.
- All plants of the system: a grid with two columns.
- One planet: one plant per row. The picture takes half of the row, so it is as big as in the grid but stands alone and feels important; the other half says its name, who discovered it and how many people grew it.
- Opening a plant shows all the versions people grew.

**Suggested**
- One page for everything: the system at the top (change it to go to a past one), the planets as a filter below, then the plants.
- With one planet chosen, its name, progress and labels stand above the plants.
- Choosing the planet: a fixed row of small planets was tried first and didn't work well. The user's idea (2026-12-27): an expandable section with the planets in a row, which also works with more planets. Sketched: a bar names the chosen planet and its progress; a tap opens a row of larger planets over the list, swiped sideways when there are more than three; choosing one closes it. Awaits verdict.
- A plant's page: the best one large, name and voting, discoverers, then everyone's versions in three columns. "Take its seeds" is always in view, also for past systems (user, 2026-12-30).
- Sketched in the chat, awaits verdict.
- Undiscovered plants: empty places when one planet is chosen, only a number when all plants are shown.
- Decided (user, 2026-12-27): ~~the star map has one wide button, "Open the catalogue".~~ Removed the same day, because the catalogue got its own icon in the bottom bar. Past systems are reached from inside the catalogue.
- Decided (user, 2026-12-27): plants you have grown yourself carry a small quiet mark, a sprout in a circle, on their picture. Rows say "You and 9 others". On the plant's page your own version comes first.

# Finishing a plant on a phone
**From the user** (2026-12-27)
- Agreed with almost all of the sequence below.
- The ending needs one final piece of information that is clear and easy to read. It should feel like a hint on how to do better, not like a judgement.
- **The letter stays for now,** in the middle of rings that show the plant's life. Rings need a fixed distance, so it is visible how wide one can get.
- Moving through the days shows the settings and how the plant was doing.
- Dropped: "5 of 7 good days". Nobody knows what a good day is.

**The sequence** (sketched in the chat, awaits verdict)
1. **Finish.** The controls disappear.
2. **The plant's life plays again** in a few seconds, while one ring per day grows from the inside out. The letter appears in the middle at the end. A tap skips ahead.
3. **Moving through the days:** a slider changes the plant, the bright ring and the settings of that day. The game never says what the plant wanted.
   - From the user (2026-12-27): a play button at the right of the slider replays the growth. At the end it starts again from the seed, so a button to go back to the beginning isn't needed (suggested).
   - From the user (2026-12-27): a setting that was changed on that day can be tapped. It opens in place and lists every edit with its time ("13:05, 24° → 33°"); for water, every watering. The closed row shows the value at the start and at the end of the day. Decided (user, 2026-12-27): a long list scrolls in its place, with the last visible row cut in half to show that there is more. Changes to one setting within a few minutes are stored as one edit, because the plant has no time to react to brief adjustments.
4. **The discovery,** only for those who planted it while undiscovered: "Discovered by you and 3 others", choose the two words of the name, or decide later.
5. **The garden is a choice** (user, 2026-12-27: some want theirs to be perfect). When the life has played, two buttons replace "Continue": "Add to the garden", filled and on the right, and "Only keep it in the diary", quiet like "Throw away" (user). For a discovery, the name comes after that, with "New Discovery!" above the plant (user, 2026-12-27); not when voting again later. **Changed on 2026-12-29 (user): the choice is made once.** The buttons on the plant's page in the diary, to add it or take it out at any time, are gone. The garden never shows letters. Whoever leaves before choosing finds the plant in the garden (Claude's choice).
   Added to the garden, the plant moves straight to its place in the real garden. A screen in between ("Plant something new" or "Stay in the garden") was dropped: it had no purpose (user, 2026-12-27).

# The diary on a phone
Done for the wireframe (user, 2026-12-27).

**From the user** (2026-12-27)
- A plant's page is the screen from finishing a plant: rings, slider, play, settings and edits.
- **While a plant grows, nothing tells how it is doing, nor how long it still needs.** The rings all have the same width, and only the days so far are shown.
- It starts with one ring that fills up during the plant's day. When the day is over, the ring shrinks and a new one starts around it. A plant of three days shows three rings.
- "Day 3" stands in the middle of the rings, to make clear that a ring is a day.

**Suggested,** sketched in the chat
- A dead plant shows only the days it lived, for the same reason: empty rings would tell how long it takes. No letter; "Day 4" stays in the middle.
- A finished plant shows the letter in the middle on its last day, and "Day 3" while moving through the days.
- The list: growing plants first, then grouped by star system, newest first. The rings are each plant's emblem.
- From the user (2026-12-27): on the page, **swiping sideways** shows the other tries, in the same order as in the list (newest first). No buttons for them. Suggested: the day stays the same while swiping, to compare what was done differently, and small dots show how many tries there are.
- Decided (user, 2026-12-27): **the rings are clearly uneven, like a real tree** ("More uneven" in the sketch), everywhere they appear. A slight unevenness looked like an error. The space in the middle and the outer edge stay free, rings never touch, and every try has its own shape.
- Decided (user, 2026-12-27): tries of the same plant are grouped. Three small rings in one row are too hard to read.
- From the user (2026-12-27): a plant with several tries **expands** and shows them below it, newest first; easier to read than cards that scroll sideways. The tries are shifted to the right, so it is clear that they belong to the plant above. Only a little (about 28 px): 73 px was too much. Their names line up with the name of the plant.
- From the user (2026-12-27): the same padding on both sides of the list, 16 px for headings, pictures and rings.
- Works for the user (2026-12-27): a plant with several tries shows the picture and rings of its **best** try, open or closed. The arrow stands beside "3 tries", so all rings have the same size and form one column.
- Suggested, to make that clearer still: the tries are smaller, hang on a line below their plant, and the open group has a lighter background with a gap after it.
- Left out for now: writing notes.

# The garden on a phone
Done for the wireframe (user, 2026-12-27).

**Changed on 2026-12-30 (user), in the real game:** plants stand in the order in which they were placed, the newest at the right, no longer star by star and without dashed lines. The top says "Search the garden" instead of the star's name; behind it each star opens and shows its plants. Below the plant's name stand its star and planet. Where the notes below say otherwise, this counts.

**Changed on 2027-01-01 (user):** plants are smaller, so several are seen at once. The name stands large in the sky above them, with its star and planet. Three dots beside it open a menu with the diary and the catalogue, in place of the button. Details in [[design_system]].

**From the user** (2026-12-27)
- **One long path** with all finished plants side by side, not one garden per star system.
- **Search by name,** with suggestions that appear while typing.
- **Plants stand still while you walk:** it is a camera that moves, not a tray of plants. Only the plant in the middle can be touched.
- Below the plants: the name of the plant in the middle, and under it a button "Open in the diary". No star there, it is already on top.
- **A dashed line** stands where the star system changes.

**Suggested,** sketched in the chat
- Newest star first, and within a star the newest plant first. A plant from an earlier star that is finished late stands with its own star, as the newest one there (user, 2026-12-27). Dead plants stay in the diary. No letters, rings or numbers.
- **Changed on 2026-12-29 (user): tap and hold touches a plant, everywhere,** after a brief vibration. Before that:
- Touching the middle plant on a phone without a switch: a swipe always walks, a tap nudges the plant, and pressing for a moment and then moving brushes it. With a mouse, passing over it brushes it and dragging walks.
- The name on top changes exactly when the dashed line passes the middle of the screen.
- The star's name on top changes along the way and opens one panel: the search field, and below it the star systems to jump to while nothing is typed.
- Suggestions show a picture, the name with the typed letters underlined, and the star. They match the start of any word in a name. A plant grown several times appears once, with the number of plants, and leads to the newest.
- Choosing one walks along the path to it.
- Later: moving plants, decorations, visiting other gardens.

**Works for the user** (2026-12-27), with a worry about performance. Measured with 60 real plants at 320 x 432 pixels on the development PC, not on a phone:

| | Typical | Heavy (worst 5 %) |
|---|---|---|
| Preparing a plant, once | 25 ms | over 100 ms, up to 200 |
| Redrawing it while it moves, per frame | 1.5 ms | over 4 ms |

A smooth screen allows 16 ms per frame, and a phone may be several times slower. Suggested:
- A finished plant never changes, so the garden shows a **saved picture** of it. The pictures are not bent (user): they only pass by.
- Only the plant in the middle comes alive, once the player stands still, and can then be brushed.
- Only the pictures near the player are loaded, so the length of the path doesn't matter.
- To check on a real phone: the speed, and pressing before brushing.

# From one system to the next, on a phone
Done for the wireframe (user, 2026-12-27).

**From the user** (2026-12-27)
- All players are aboard one spaceship that travels from system to system.
- **The journey takes one hour,** always the same. Every departure is therefore one hour later in the day than the one before, so no time zone always gets the night. (With 14 days per system it goes once around the clock in 24 systems, about 11 months.)
- During that hour the solar system page shows "Travelling to" the next star, with a countdown to the arrival.
- **A welcome** introduces the new system: number of planets, distance travelled and so on. It appears on a player's first visit, or live at the end of the countdown, and goes away with a button. Then comes the map.
- Whoever is watching when the departure reaches zero gets a simple transition to the travelling page.
- While travelling, the old star stands in the middle of the screen with its results centred below it.
- **The arrival is a sudden jump,** like a spaceship in a film that almost teleports: the new star is suddenly huge in front of you.

**Suggested,** sketched in the chat
- The old star shrinks into the distance and the new one grows from a dot during the hour, so a later look shows that the ship has moved.
- The jump: the stars around stretch into lines (0.7 s), a tenth of a second of darkness, then the star is there within a few frames, with a short shake. No flashing. Whoever has reduced motion switched on gets the welcome directly.
- After the journey, the old system's results are in the catalogue.
- Facts of the welcome: planets, plants to discover, distance, kind of star, players aboard, days until departure.
- Laboratory, diary, garden and catalogue work as always during the journey; only new seeds can't be taken. The laboratory is never interrupted: a small mark on "Solar system" is enough.
- Seeds in hand stay. Discovered plants of old systems can still be taken once the journey is over (user, 2026-12-30).
- Whoever was away for several systems gets only the welcome of the current one.
- The server decides whether a seed was taken in time.

# The joined wireframe
All phone screens in one, asked for by the user on 2026-12-27: `prototype/wireframe`. One shared state, so a seed that is taken, planted and finished is the same plant in the laboratory, catalogue, diary and garden. It is remembered between visits. Buttons beside the phone skip time and start again (on a real phone: player button, last row). Every sketch from the chat is kept in `prototype/wireframe/sketches`.

**On a phone:** a private page in the user's Claude account (made 2026-12-27) holds a copy of the wireframe. It scales itself until all of it fits. The copy has to be updated by hand after changes here.

**Colours, from the user** (2026-12-27): everything is white except the solar system, which stays black like real space. Plants in particular stand on white until tests show how they could work on a dark background. So the map, a planet up close and the journey are black; the catalogue is white, because it is full of plants (Claude's reading of this).

**Filled in by Claude while joining,** to be judged by the user
- "Get a seed" from an empty case: after taking one you are back at that case, with the seed chosen.
- The "more" button beside a plant's name: open in the diary, see it in the catalogue (once known), remove it (asks once more).
- **A plant that is fully grown or dead** (user, 2026-12-27): it says so beside its name, "Unknown, Day 3, Fully grown", and one large button takes the place of the four settings and the water. The button beside the name is gone, so the planet's numbers can stay there too.
  - The button says "Complete" for every fully grown plant (user, 2026-12-27; tried before: "Finish", "Complete discovery"). A dead plant has "Clear the case".
- A discovery without a name yet is called "Unnamed". "Name still being voted on" in the catalogue opens the proposals (see below).
- A page in the diary always goes back to the diary list (changed 2026-12-27, see below).
- A small dot on "Solar system" when the ship has left or arrived and you haven't looked yet.

**Found while testing on a phone** (user, from 2026-12-27)
- Changing the case needed an animation: it was hard to tell whether a swipe was registered. The cases now follow the finger and the next one slides in. The small cases on top use the same movement.
- **Swiping on the ground changes the case too,** because roots don't react to touch. Only the plant above the ground is brushed. **Since 2026-12-29 (user) swiping works on the plant too,** and tap and hold touches it. A double tap on the roots still zooms in, and while zoomed a drag moves the view everywhere.
- Swiping between planets did nothing on a phone, because the browser took the movement for scrolling. Fixed; the planets now follow the finger as well.
- **The back arrow on a plant's page always leads to the diary list,** with that plant in view and marked for a moment, also when the page was opened from the laboratory, the garden or the catalogue.
- **The diary has a search bar** in place of its title. It filters the list by the start of any word in a name, or by star ("star 2"). The search stays when you open a result and come back.
- **The garden button leads to the catalogue,** not the diary. The back arrow there leads to the catalogue's list with that plant in view, as in the diary.
- **A plant's page in the diary has the same "Open in the catalogue" button** as the garden, in the same place. It is missing while a plant is not discovered yet. Tapping "Diary" afterwards returns to the page you left.
- **The catalogue has its own icon in the bottom bar** (see above). It stays where it was left; at a new star it starts there. A second tap on the icon goes from a plant to the list, then to the top of the list.
- **"Discovered by" names one person and counts the rest:** "Username and 12 others", the name picked at random. If you are one of them: "You and 12 others". On the plant's page, a tap opens the list with everyone, you first.

**Placeholders:** planets, all names and other players. The plants are real everywhere (below); in `game/` also in the guide.

**Real plants, step 1** (2026-12-27, awaits verdict; `prototype/wireframe/real.js`)
- The large case, the small ones above it and the two beside it show plants of the real generator, from the recipes of the rain, fog and wind planets. The fourth kind of planet borrows the wind plants. `prototype/shared` and the recipes are only used, not changed, so the slow test is not affected.
- They grow, can be brushed (by finger, or by just moving the mouse), and are drawn again in finer detail when zoomed in. The soil gets darker with water. A dead plant looks dead.
- On a phone with a fine screen one dot of the dither is as large as on a computer. "Finer dots" in the testing controls shows the alternative.
- **Speed on the user's computer,** 42 plants: inventing one takes 17 ms (one in ten over 100, the slowest 380), preparing it 21 (over 100, 211), a picture while it moves 2 (at most 6). The testing controls show the numbers of the device they run on.
- A page stands still while it invents a plant. If that is noticeable on a phone, the finished recipe has to be stored or worked out in the background. Storing it is planned anyway ([[before_the_prototype]]).

**Real care, step 2** (2026-12-27, awaits verdict; `prototype/wireframe/grow.js` and `kinds.js`)
- The rules are the slow test's own code (`prototype/shared/case.js`, `signs.js`, `grade.js`), only used, not changed: the case takes hours to follow a setting, soil dries by itself, water is felt at once, signs come and go at the same pace, a mistake slows growth, and only many bad mistakes kill. The same neglected life in both gives the same plant.
- **A plant with perfect care takes exactly the days its species takes** for the other players (3 to 7). Mistakes make it later: one that was always far too cold took 9 days instead of 7.
- **What a species wants follows from its planet.** In the slow test the plant comes first and gets a planet that fits. Here it is the other way round, with the same spread: temperature in the middle 70 % of the planet's range, light up to one level beside what star and distance give, humidity, water and soil from the climate of its recipe.
- For this the example planets changed: temperature ranges and distances now fit their plants, and the brightest planet is always the nearest to the star.
- The letter comes from the slow test's rules. The rings show how well each day went.
- Every try is a sibling of its species, not a clone. Siblings want the same and show the same signs for the same problem.
- **Fully grown stops the clock:** the letter is fixed at that moment, and the plant waits in the case unchanged.
- **For the balance, to look at after the slow test:** water matters little for many plants from dry planets. With all other settings perfect and never any water, 22 of 32 species of the fog and wind planets would still get an A or B. On the rain planet, 6 of 14 die. This comes from the slow test's rules, not from the wireframe.

**Real plants on every page, step 3** (2026-12-27, awaits verdict; `prototype/wireframe/pics.js`, `painter.js` and `past.js`)
- **Lists, catalogue and garden show stored pictures.** Each is drawn once, in the background, when it is about to come into view, and kept in the browser. A list doesn't stop while pictures are made: with 1,000 players (642 plants in the catalogue) there was no stall on the user's computer. The first time, a picture takes about a tenth of a second and appears a moment late when scrolling fast.
- **The diary's page and the screen after "Complete" show the plant itself.** Nothing is filmed: the life is kept as a few numbers a day (1 to 3 KB per plant) and drawn again for any moment, so it can be played and dragged. Marks, signs, lost leaves and death appear when they happened.
- **Garden:** all plants stand as large as in the laboratory, in one long piece of soil (see "Roots everywhere" below). The one in the middle comes alive after a moment and can be brushed. A tap passes through the whole plant.
- **Catalogue:** a species is shown by the best plant anybody has grown, in the list as well. The other growers' plants are siblings of it, with marks that fit how well they were kept. On a species' own page the large plant is alive (user's idea, 2026-12-27): a finger moving sideways or a tap brushes it, moving up or down scrolls the page.
- **Invented:** the example history and the other players only have a result, so mistakes are made up that would lead to it. In the example history they don't always match the settings written beside them.
- **Still a stand-in:** the drawings in the guide.

**Voting on a name, redone** (user, 2026-12-27). Voting for a name that is already proposed comes first; building a new one is only for those who like none of them, so the votes spread over fewer names.
- The same screen after a discovery and from "Name still being voted on": all proposals with their votes, the leading one first. One tap votes, another tap elsewhere changes the vote. The order stays while you look, only the numbers change.
- "Propose another name" is the last row of the list. It opens two lists of words. Words that would make a used name are struck through, and choosing one says which plant has it. Building a name that is already proposed becomes a vote for it.
- If nobody has proposed a name yet, the word lists open at once.
- **A small pencil** stands beside every name you can still vote on (user, 2026-12-27): in the catalogue, the garden and the diary, always to the right of the name.
- "Decide later" is always possible. The screen says when the name is final: always four days after the first proposal (user, 2026-12-27). ~~Whoever completes a plant after that still sees "New Discovery!", with its name and "Its name is final", but no vote.~~ Changed by the user, 2026-12-29: whoever completes a plant after that doesn't see the naming page at all.

**The guide** (user, 2026-12-27; `prototype/wireframe/guide.js`)
- **The player's own plant is never shown in it.** A first sketch kept it on top, beside the pictures; the user removed it: the player has to remember what they saw. So the guide covers the whole screen, bottom bar too.
- "What's wrong with my plant?" (user, 2026-12-29; it was "What do you see?"), then five parts: leaves, stem, roots, whole plant, growth. Up to six pictures each, nothing scrolls. The signs and causes are those of the slow test.
- **Swiping sideways goes to the next part,** following the finger as the cases do. Tapping a part slides there too.
- **A sign's page:** a healthy example beside one with the sign, and "It could be" with all causes. It never says which one is right. No swiping between signs (user): back to the pictures, then choose another.
- It always opens on the leaves, so every visit starts with the question (Claude's suggestion). The cross leads back to the same case.
- To look at after the slow test: eight signs have only one cause (creased, round spots, dead root tips, leaning, dull, oldest parts pale, pale patches, mould), which gives the answer away.

**Other players** (2026-12-27, awaits verdict; `prototype/wireframe/world.js`)
- The wireframe has a shared world. Made-up players take seeds, plant, lose plants, discover, propose names and vote, also while the page is closed. Their usernames are put together at random from invented and everyday words (user, 2026-12-27).
- **5, 50 or 1,000 players,** you included, chosen beside the phone (on a real phone: player button, last row). Choosing starts again.
- Now real instead of invented: how much is discovered, who discovered and grew a plant, the picture by whoever grew it best, names and votes, the number of plants per star.
- An unknown seed is of the plant the fewest people have. Every discovered plant gives seeds, also after its star has been left (user, 2026-12-30).
- If a seed's plant is discovered before you plant it, the seed shows its name and "Discovered since you took it" (words are placeholders).
- If somebody takes a name in the same moment, you are told which plant has it, and your words stay selected.
- `world.js` knows nothing about the page: all screens ask it through a few functions, so a server can take its place later. Still outside it: how your own plants grow and what they want.
- The example history at the start is only for show: the others don't know about it.

**Roots everywhere** (2026-12-27, chosen by the user, awaits verdict; comparison: `prototype/wireframe/sketches/37-roots-everywhere.html`)
- Every picture of a plant has the proportions of a case (160 × 216), so the roots are always in it. Square pictures cut off about half of them.
- Where there is more width than that, only the ground goes on, to the edges of the screen (the user's idea). The plant never gets wider. Used on a plant's page in the catalogue and in the diary, after "Complete" and while choosing a name.
- The garden has one long piece of soil per star, with all its plants in it, at the same distances as before. Wide roots of neighbours can cross.
- The guide still has stand-in drawings.

**The case as one object** (2026-12-28, asked by the user, awaits verdict)
- The large case is as wide as the screen (390 × 526.5 instead of 328 × 443). No strips of the cases beside it; you change the case by swiping or with the small cases on top.
- The controls belong to the case, not to the app (the user: the diegetic feel got lost). The soil ends black and goes on as the black base of the case, with its label, settings and water. When you change the case, all of it slides.
- Label and controls together are 98 high, which leaves exactly the height a case needs at full width. This needs a screen of 390 × 748. On a shorter one (a phone's browser with its bars) the whole wireframe shrinks, with a margin at both sides.
- This is structure, not style: how the case looks is the user's to design (Figma).

**The laboratory in the final look** (2026-12-28, awaits verdict; `look.css`, `look-icons.css`)
- Built from the user's Figma design (section "Prototype"): the top and bottom bar on every page, and the laboratory. The other pages still have the wireframe's look.
- **The sky of a case is warm grey** (user). The light setting makes it white from the top left, or darker from the bottom right, in the same dither as the plants. In the middle (50 %) it is plain. It follows the slider at once.
- **A dashed edge means "button"** (user): it is the button's shadow. Pressed, the button goes down onto it. Suggested: the square buttons at the top have it too.
- The case is as wide as the screen at real size, no longer scaled as a whole. Where it is too high for that, the plant's picture gets a little smaller and only sky and ground go on to the edges.
- Suggested, for short screens (a phone's browser with its bars): the small cases move up into the top bar, and the guide's button shows only its icon. Without this the plant would lose about a third of its width.
- Suggested: a line of 2 px around the case, because a warm grey sky would melt into the warm grey page.
- Tapping the planet's name opens its plants in the catalogue (Claude's reading of the underline).
- The star's brightness should also be on the system page; the user wants to leave that for later.

**Still missing:** what changed while you were away. Signing in (pretended) and the computer layout are in `game/` since 2026-12-29.

# From here to the prototype
1. ~~Agree on the visits, the places and the holes.~~
2. ~~Draw every screen on a phone, in grey.~~
3. ~~Join them.~~ Walk through it and correct it, also on a real phone.
4. ~~Signing in, the guide, the large screen.~~
5. ~~Only then the style.~~ Done in `game/`. What comes next: [[before_the_prototype]].
