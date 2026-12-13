# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Skin Anvil: a web app that lets users combine body parts from up to 4 Minecraft skins into one composite skin, then optionally paint/edit the result in a modal editor (3D UV-raycast painting + 2D pixel grid). React (Vite) frontend + minimal Express backend. Skin merging and editing happen **entirely client-side** in canvases — the server is only a skin-fetch proxy and static host.

There is also a `codebase-guide.md` in the repo root — a detailed, actively-maintained architecture map (entry points, runtime flow, API contract, invariants, change playbooks). Read it before making non-trivial changes; update it when architecture or contracts change.

## Commands

Run from repo root unless noted.

```bash
npm run install-all       # install root, client, and server deps
npm run dev                # concurrently run client (Vite dev server, port 3000) + server (nodemon)
npm run build               # build client then server (production)
npm run start                # start production server (serves built client too)

npm run format:check        # prettier check across client+server src
npm run format:fix          # prettier write
npm run lint                 # lint client (eslint 9 flat config) then server (eslint)
npm run lint:client
npm run lint:server
```

Client-only (from `client/`):
```bash
npm test                     # vitest, single non-watch run (also what deploy.sh uses)
npm run test:watch           # vitest watch mode
npx vitest run PartSelector  # run a single test file
```

Server tests cover the skin lookup and use Node's built-in runner: `npm test --prefix server`.

Server dev vs. prod:
- `npm run dev --prefix server` runs `src/server.js` directly via nodemon.
- `npm run build --prefix server` bundles via rollup to `server/dist/server.mjs`; `npm start` runs that bundle.
- Dev default port is `3004`, prod default is `3220` (see `server/src/config/config.js`); `PORT` env var overrides both. (Dev avoids 3002 — a local Docker container claims it — and 3003, reserved by the staging pm2 config.)

Deployment is via `./deploy.sh` (self-hosted on this machine) — not something to run casually; it mutates a live server. It refuses uncommitted changes, pulls `master`, builds and tests a temporary copy of the commit, tries the new server on a spare port, then swaps it into `/var/www/skin-anvil` and restarts pm2. If the new version isn't healthy, the previous one is restored. `./deploy.sh rollback` swaps back to the previous deploy.

## Architecture

**Frontend responsibilities** (`client/src`): collect up to 4 skins (file upload or username/UUID fetch), let the user pick which source skin each body part comes from, composite the merged 64x64 skin live in a canvas on every change, render it in 2D and 3D, and offer a client-side download — no merge network calls.

**Backend responsibilities** (`server/src`): proxy the external username/UUID skin lookup (browsers can't call the skin service cross-origin), serve a health endpoint, and serve the built client in production. That's all — there is no upload handling, file storage, or image processing on the server.

### Key files
- `client/src/pages/SkinAnvil/index.jsx` — main page orchestration
- `client/src/hooks/useProject.js` — owns the user's work (the project) with its undo history, shared by the page and the editor; loads the saved session and autosaves
- `client/src/lib/project.js` — the project's shape (`skins`, `selectedParts`, `armModel`, `paint`) and every change to it, as pure functions that return the same object if nothing changed
- `client/src/lib/history.js` — undo/redo over whole projects, capped at 100 steps
- `client/src/lib/imageCache.js` — decoded pixels by image URL, so merging is synchronous
- `client/src/lib/mergeProject.js` — client-side merge: project in, `{ url, pixels, model }` out (a PNG data URL, the same as pixels, and the arm width it was built for)
- `client/src/lib/skinPixels.js` — reads skin images as 64x64 pixels (converts 64x32, scales down HD, rejects other sizes), picks the arm model, and merges parts, resizing arms between classic and slim
- `client/src/constants/exampleSkins.js` — skins and part choices behind "Try an Example" (shown only while no skins are loaded)
- `client/src/constants/characters.js` — ready-made skins offered by "Choose a Character" (`components/CharacterPicker.jsx`) in empty slots
- `client/src/constants/skinParts.js` — canonical part names (`skinParts`), selector hit zones (`skinCoords`), preview draw map (`skinRegions`), and `skinTextureRegions` — the single source of truth for merge compositing rectangles
- `client/src/hooks/useSkinEditor.js` — paint-editor engine: tools, layer mask, `version` counter, and an offscreen 64x64 document canvas that is only a working copy for the current stroke; each stroke is committed to the project
- `client/src/components/SkinEditor/` — `SkinEditorModal` (overlay dialog, shortcuts), `PaintViewport3D` (editor-owned skinview3d viewer + three `Raycaster` painting; left-drag paints, right-drag/Space orbits), `TextureCanvas2D` (pixel-grid view), `EditorToolbar` (layer/mirror/history/done), `EditorPanel` (tools and brush options), `AdjustPanel` (whole-part color and shading)
- `client/src/constants/skinFaces.js` — classic/slim map of the 72 texture faces; used for stroke clipping, mirroring, and model detection
- `client/src/lib/brushTextures.js` + `client/src/lib/colorShades.js` — procedural brush textures and hue-shifted shade math
- `client/src/lib/adjustments.js` + `client/src/lib/stamps.js` — whole-part color matching/shading, and stamp patterns
- `client/src/constants/skinLayers.js` + `client/src/lib/paintTools.js` — layer groupings/helpers and pure pixel math (UV→texel, Bresenham, flood region, brush footprint)
- `client/src/lib/utils.js` — `getServerOrigin()`, the single place that resolves backend origin for dev/prod (`VITE_SERVER_ORIGIN` / `VITE_API_URL` env overrides)
- `server/src/routes/routes.js` — API routes; serves client build from `../client/build` in production
- `server/src/controllers/fetchSkin.js` — validates username/UUID input, proxies external skin fetch
- `server/src/config/config.js` — env-sensitive port, domain, CORS

### Runtime flow
1. User uploads skins, fetches them (by username/UUID), or picks ready-made characters → normalized to 64x64 and stored as base64 data URLs in the project's `skins[index]`. A new skin only fills parts that have no skin yet. With nothing loaded, "Try an Example" loads four skins already mixed.
2. User clicks parts in `PartSelector` → `selectedParts[part] = skinIndex`.
3. `mergeProject` immediately merges the skin (copying each part's `skinTextureRegions` rectangle from its source skin, and resizing arms that don't match the chosen model) and produces a PNG data URL.
4. `MergedSkinViewer` renders that data URL live in 2D and 3D — no button press, no network call.
5. Download hands the same data URL to the browser via an `<a download>` link.
6. Optional: "Paint / Edit" on the 3D preview card opens the editor modal. Each stroke is stored in the project per source skin and part as one undo step, and the merge applies it, so swapping parts hides paint rather than losing it. Replacing or deleting a painted skin removes its paint; undo brings both back.
7. Skins, part selection, arm model, and paint autosave to localStorage (`client/src/lib/sessionStore.js`) and are restored on load.

### API
- `GET /api/fetch-skin/:name` — proxies external skin lookup; strict regex + length validation on `name`; UUIDs may have dashes; checks with Mojang that the player exists (the skin service returns a default skin for unknown players)
- `GET /api/health` — health check

(There is no merge, upload, or download endpoint — merging was moved fully client-side in July 2026.)

### Invariants
- Part names must match exactly across `skinParts`, `skinCoords`, `skinRegions`, and `skinTextureRegions` (all in `client/src/constants/skinParts.js`). Changing selectable parts means updating all of these together.
- Merged output is always a 64x64 canvas with a transparent background, matching the standard Minecraft skin layout.
- A merged skin has one arm model: the user's choice, or slim only if every arm and sleeve comes from a slim skin. Arms are resized during the merge; source skins and saved paint are never changed by switching. Saved paint records the model it was painted on.
- An image must be decoded into `imageCache` before its URL enters the project; `useProject` does both in one step. Images that neither the project nor its history uses are dropped.
- A stroke commits only the parts it touched, or resized arms would lose the detail of their saved paint.
- Nothing is autosaved until the saved session has finished loading, or a slow start would overwrite it.
- `SkinViewer3D` keeps one viewer and swaps its skin. Recreating it resets the user's camera.
- Skins must be stored as same-origin data URLs (upload via FileReader, fetch via blob→base64). Storing remote URLs directly in `skins` would taint the canvas and make `toDataURL()` throw.
- Do not reintroduce server round-trips for merging, editing, or preview.
- `three` must stay pinned to the exact version skinview3d resolves (currently 0.156.1) so the editor's Raycaster shares skinview3d's three instance; re-pin when bumping skinview3d.
- In `PaintViewport3D`, raycast hits must be filtered to front-facing faces on the active layer — the overlay material is DoubleSide and the raycaster ignores alpha, so unfiltered hits land on interior back walls.
