# Cosmic Garden: the real game

Started 2026-12-28 to replace `prototype/wireframe`, which stays as the reference for how everything behaves. The look is explained in `docs/design_system.md`.

Built with [Svelte](https://svelte.dev) (components), TypeScript (JavaScript that finds mistakes before the page runs) and Vite (puts the files together).

## Start it
Needs [Node](https://nodejs.org). In this folder:

| Command | What it does |
|---|---|
| `npm install` | Once, and again whenever `package.json` changed: gets the tools |
| `npm run dev` | Starts the game at http://localhost:5173. The gallery is at http://localhost:5173/gallery.html. Changes show at once |
| `npm run check:types` | Looks for mistakes in the code |
| `npm run check:design` | Looks for colours, sizes and times that don't come from the design, and for components missing in the gallery |
| `npm run build` | Makes the finished files, in `dist/`. `npm run preview` shows them |

## Where things are
| Folder | |
|---|---|
| `src/design/` | Variables, basic styles, icons, motion |
| `src/components/` | The parts all pages are made of |
| `src/gallery/` | One page with every part in all its states |
| `src/app/` | The game's pages. So far the laboratory (`laboratory/`), the system (`system/`), the catalogue (`catalogue/`), the diary (`diary/`), completing a plant with its name (`finish/`) and the trays |
| `src/game/` | What the player has (`game.svelte.ts`), how the plants live (`life.svelte.ts`), the settings, the planets, the ship's journey (`journey.ts`), what everybody knows about the plants (`catalogue.svelte.ts`), the player's own plants (`diary.svelte.ts`), names and votes (`names.svelte.ts`) |
| `src/engine/` | The door to the code that draws plants, stars and planets |
| `scripts/` | Tools for building and checking |

## The plants
The code that draws and grows them still lives in `../prototype/shared`, because the slow test runs on it. `scripts/engine-plugin.ts` joins those files into one module, without changing them. It does the same with the stars and planets from `../prototype/planet-style`. So there is only one version of the plants, and a change there also shows here. **Don't move or rename those files** without changing the list in that script.

Pictures are drawn in the background (`src/engine/painter.worker.ts`, and `heavens.worker.ts` for stars and planets), so the page never stands still for them.

How a plant lives follows the wireframe's `grow.js`. On 2026-12-28 sixteen lives (four species, four kinds of care) came out exactly the same in both.

## Trying it out
The button with the person, top right, opens a tray for testing: let 6 hours or a day pass, jump to 5 seconds before the ship leaves or arrives, get a seed, start again. It can also sign out. It goes away when the player's menu is built. The game is saved in the browser, apart from the wireframe's.

**Online:** `npm run build:online` makes the version for a page of its own, in `dist/online`. Claude puts it online as an artifact to open on a phone (public since 2026-12-28, so Claude asks before changing it): https://claude.ai/artifact/HQw77a6j9FgywzKMYkALBv. It is a copy: it changes only when it is put there again. Each browser has its own game.

## Next
All four drawn pages are there, and a first version of completing and naming a plant, built without a drawing. A round of feedback from the phone is going on (the user's notes: `../docs/game_feedbacks.md`). The garden is built too, also without a drawing, the care guide, and signing in, which is only pretended so far (`src/game/account.svelte.ts`). Next: the player's menu. Before friends play: the server (`docs/before_the_prototype.md`).
