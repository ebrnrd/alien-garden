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

## The dashboard
http://localhost:5173/dashboard.html, while `npm run dev` runs. For writing the recipes of plants, making planet labels, choosing the names of stars, planets and plants, changing and keeping single stars before the ship gets there, trying recipes and labels on random planets, and balancing which problem shows which signs (drafts only, in `signs.json`: the game doesn't read them). It saves by itself to `recipes.json`, `labels.json`, `names.json`, `stars.json`, `coming.json`, `generator.json` and `signs.json` in `../content/`; commit those files like code. The game takes its plants and planets from them: each star keeps a copy of the recipes when the ship sets off for it, so changes to recipes only show at later stars ("For testing": to the departure, or start again). A label's name and look change everywhere. The tool is never part of the finished files, and doesn't follow the game's design. Explained in `../docs/game_design.md`, "How it fits together".

## Where things are
| Folder | |
|---|---|
| `src/design/` | Variables, basic styles, icons, motion |
| `src/components/` | The parts all pages are made of |
| `src/gallery/` | One page with every part in all its states |
| `src/app/` | The game's pages. The laboratory (`laboratory/`), the system (`system/`), the catalogue (`catalogue/`), the diary (`diary/`), the garden (`garden/`), completing a plant with its name (`finish/`), the care guide (`guide/`), signing in and the player's menu (`account/`), and the trays |
| `src/game/` | What the player has (`game.svelte.ts`), how the plants live (`life.svelte.ts`), the settings, stars and planets (`planets.ts`, made by `stars.ts` with the rules in `making.ts` and names from `naming.ts`), the ship's journey (`journey.ts`), what everybody knows about the plants (`catalogue.svelte.ts`), the player's own plants (`diary.svelte.ts`), names and votes (`names.svelte.ts`) |
| `src/engine/` | The door to the code that draws plants, stars and planets; the sky and the climate on the glass (`sky.ts`, `climate.ts`) |
| `scripts/` | Tools for building and checking, and what lets the dashboard save and the game read the recipes (`content-plugin.ts`) |
| `tools/dashboard/` | The dashboard |

## The plants
The code that draws and grows them still lives in `../prototype/shared`, because the slow test runs on it. `scripts/engine-plugin.ts` joins those files into one module, without changing them, except that it gives plants more room at their sides. It does the same with the stars and planets from `../prototype/planet-style`, and gives them the labels of `../content/labels.json`. So there is only one version of the plants, and a change there also shows here. **Don't move or rename those files** without changing the list in that script.

Pictures are drawn in the background (`src/engine/painter.worker.ts`, and `heavens.worker.ts` for stars and planets), so the page never stands still for them.

How a plant lives follows the wireframe's `grow.js`. On 2026-12-28 sixteen lives (four species, four kinds of care) came out exactly the same in both.

## Trying it out
"For testing", in the player's menu (the button with the person, top right), opens a tray: let 6 hours or a day pass, jump to 5 seconds before the ship leaves or arrives, get a seed, start again. The game is saved in the browser, apart from the wireframe's.

**Online:** `npm run build:online` makes the version for a page of its own, in `dist/online`. Claude puts it online as an artifact to open on a phone (public since 2026-12-28, so Claude asks before changing it): https://claude.ai/artifact/HQw77a6j9FgywzKMYkALBv. It is a copy: it changes only when it is put there again. Each browser has its own game.

**Slow test:** `npm run build:slow` makes the second slow test in `dist/slow` (`npm run dev:slow` shows it): the same game with other rules for care, in real time, with its own save. Its rules are all in `scripts/slow-test.ts`, the rest where `SLOW` (`src/game/mode.ts`) is asked for. The game itself is not changed by it. Online since 2026-12-31 as a private artifact: https://claude.ai/artifact/2CxsF5RiYkcPx2rQY4TLVs. Don't change its rules while the test runs.

## Next
All pages are there: laboratory, system, catalogue, diary, garden, completing and naming a plant, the care guide, signing in (only pretended, `src/game/account.svelte.ts`) and the player's menu. The other players are simulated.

No server for now: the content gets refined first (user, 2026-12-29). The list is in `../docs/before_the_prototype.md`, "What is open now".
