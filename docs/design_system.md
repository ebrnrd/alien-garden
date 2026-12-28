How the look of the real game (`game/`) is built, and the rules that keep it tidy. Started 2026-12-28. Everything marked **suggested** comes from Claude and awaits the user's verdict.

The look itself comes from the user's Figma file ("Elia Drafts", section "Prototype"). See it all at once in the gallery: `http://localhost:5173/gallery.html` (how to start it: `game/README.md`).

# The four layers
| Layer | Where | What |
|---|---|---|
| Variables | `game/src/design/tokens.css` | Every colour, text size, distance, line and speed, each with a name |
| Components | `game/src/components/` | Buttons, sliders, tags... Each file holds its structure, look and behaviour |
| Pages | `game/src/app/` | Put together from components. Empty so far |
| The game | `game/src/engine/` | Plants, later also the rules and players. Knows nothing about the pages |

A layer only uses the ones above it, and the game through its few open doors. So a colour changes in one place, and a server can later take the place of the simulated players.

# Rules
1. **No numbers by hand.** Components and pages use names (`var(--space-8)`), never `8px` or `#000`. A new value first gets a name in `tokens.css`, or the design is asked whether an existing one will do. `npm run check:design` finds every exception.
2. **Every component is in the gallery**, in all its states. The same check finds missing ones.
3. **A component draws with `--ink` on `--paper`**, never with "black" or "warm grey". The page puts it on a surface (`on-grey`, `on-black`, `on-white`), and it turns around by itself.
4. **A dashed edge under something means: this is a button** (user). It is the button's shadow.
5. **Never colour alone.** Whatever matters also differs in shape, line, brightness or words: the user is colourblind.
6. **Easy to hit.** What a finger presses reaches about 44 px, even if it looks smaller.
7. **Built for any width.** Sizes come from the space there is, not from a 360 px drawing.
8. No text for the game is invented here. Words in the gallery are placeholders.

# Variables
**Colours.** Black and warm grey carry everything. White and dusk are only for the sky of a case. Quiet (less important text) and faint (the empty part of a slider) are mixed from the two, so they fit every surface. Quiet is slightly stronger than the 50 % in Figma, which was hard to read when small.

**Text.** DM Mono, one weight, six sizes: 10, 12, 14, 16, 20, 24. The font is part of the game, nothing is loaded from Google.

**Space.** 2, 4, 8, 12, 16, 24.

**Lines and corners.** 2 px, thin ones 1 px. Everything is square except a case (16 px).

# Motion
All **suggested**; motion is best judged in the gallery.

| Kind | For | Time | How |
|---|---|---|---|
| Feedback | A button goes down onto its shadow, a panel opens | at once, or 0.12 s | In steps |
| Moving | From one case or planet to the next | 0.28 s | Glides to its place |
| Moments | A discovery, the jump to a new star | 0.9 s | Dot by dot |

- **Nothing fades.** Things appear and vanish dot by dot, in the same dither as the plants (`dissolve` in `design/motion.ts`).
- What follows a finger follows it at once.
- Whoever asks their device for less motion gets none: all times become 0 and everything still works.

# Components
| Name | What it is | Drawn in Figma |
|---|---|---|
| Icon | An icon in the colour of the text, three sizes | yes; the cross was added |
| Button | Solid with its shadow, outline, or text; normal or large | yes; the disabled look is suggested |
| SquareButton | An icon in a square, with a number if needed | yes; its shadow was added after the user's answer |
| Shadow | The dashed shadow, only used inside buttons | yes |
| Tag | Filled: a measured number. Outlined: a property in words | yes |
| ProgressBar | Thick for done, thin for left | yes |
| Slider | A setting to drag | yes |
| SettingTile | A setting at a glance; can be held down, like water | yes; turning around while held is suggested |
| SectionLabel | The heading of a part of a list | yes |
| SearchField | A search in the top bar | yes; 16 px text instead of 12, or iPhones zoom in |
| Fold | A bar that opens a panel | yes |
| TopBar, BottomBar | The bars of every page | yes; the mark for news is suggested |
| Grid, PlantCell | Plants side by side | yes; the dark edge around the letters is suggested, for light roots |
| PlantRow | A plant in a list | yes |
| PlantPicture | A real plant, drawn at exactly the size it gets | |

**Not built yet**, because they belong to a page that comes later: the case with its living plant (laboratory), planets and their picker, the rings, the time until departure.

# When a new screen comes
1. Look which components it already has. Build only what is missing, with its states in the gallery.
2. If a size or colour in the drawing has no name yet, say so to the user before adding one.
3. Think about its motion at the same time: what appears, what moves, what reacts to the finger.
4. Look at it at 360 × 640, 390 × 844 and on a computer.
5. Run the three checks in `game/README.md`, and update the table above.
