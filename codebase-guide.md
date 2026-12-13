# Skin Anvil Codebase Guide

Last updated: 2026-12-13

## Purpose
This document is a high-signal map of the codebase for both human developers and LLM assistants.
Use it to:
- find entry points quickly
- understand request and rendering flow
- know where behavior is defined vs. presented
- avoid common regressions

## Repository Layout
- `client/`: React frontend (Vite, Tailwind, shadcn/ui components)
- `server/`: Express backend (ESM)
- root `package.json`: convenience scripts for running both projects

## High-Level Architecture
Frontend responsibilities:
- collect up to 4 skins (upload or username/UUID fetch)
- allow selecting skin source per body part
- composite the merged 64x64 skin **entirely client-side** in a canvas, live on every change
- render the live merged result (interactive 3D viewer in the center column,
  2D texture below) and offer a client-side download
- provide a modal paint editor ("Paint / Edit" on the 3D preview card) for
  touching up the merged skin in 3D (UV raycasting) and 2D (pixel grid) —
  also fully client-side

Backend responsibilities:
- proxy the username/UUID skin lookup (browsers cannot call the external skin
  service cross-origin)
- health endpoint
- serve the built client in production

Note: skin merging used to be a server endpoint (`POST /api/merge-skins`, Sharp
compositing, files written under `public/merged-skins/`). That path was removed
in July 2026 — compositing now happens in the browser and no merge-related
network calls or server files exist.

## Main Entry Points
### Frontend
- `client/src/index.js`: React root bootstrap
- `client/src/App.js`: app-level wrapper
- `client/src/pages/SkinAnvil/index.jsx`: main page orchestration

### Backend
- `server/src/server.js`: Express app setup, middleware, health endpoint
- `server/src/routes/routes.js`: API routes and production static serving

## Core Modules You Should Know First
### Frontend state and behavior
- `client/src/lib/project.js`
  - the user's work as one immutable object: `skins`, `selectedParts`,
    `armModel` (the user's classic/slim choice; `null` lets the source skins
    decide), and `paint` (per source skin and part, with the arm model it was
    painted on). Same shape as the saved session
  - pure functions for every change; they return the same object if nothing
    changed. A new skin only fills parts that have no skin yet
- `client/src/lib/history.js`
  - undo/redo over whole projects (`past`, `present`, `future`), capped at 100
    steps. Entries have increasing ids
- `client/src/hooks/useProject.js`
  - holds the project and its history, loads the saved session, and autosaves
  - shared by the main page and the paint editor. `undoSince` keeps the editor's
    undo from going past the point where it was opened
- `client/src/lib/imageCache.js`
  - decoded 64x64 pixels by image URL, so merging doesn't wait for images
- `client/src/lib/mergeProject.js`
  - merges a project into `{ url, pixels, model }`: a PNG data URL (or `null`
    when nothing is selected), the same as pixels, and the arm width it was built for. The page calls it
    on every project change
  - safe because all source skins are same-origin data URLs (no canvas taint)
- `client/src/hooks/useSkinEditor.js`
  - the paint editor's engine: tool/color/layer state, the offscreen 64x64
    "document canvas", and a `version` counter that both views watch to refresh
  - the canvas is a working copy for the current stroke only. Each finished
    stroke is committed to the project, and the canvas is redrawn from the merged
    skin whenever the project changes, including on undo and redo
  - all tools respect the active-layer mask from `constants/skinLayers.js`

### Frontend rendering and interaction
- `client/src/components/SkinUploader.js`
  - file upload and username/UUID search fetch flow
  - both paths store skins as base64 data URLs (upload via FileReader, search via
    blob→base64 conversion) — this is what keeps client-side compositing untainted
  - both normalize to 64x64 first (`lib/skinPixels.js`): 64x32 skins are
    converted, HD skins are scaled down, other sizes are rejected
  - empty slots also offer "Choose a Character", which opens `CharacterPicker`
- `client/src/components/CharacterPicker.jsx`
  - native `<dialog>` with the ready-made skins; previews are drawn by
    `SkinThumbnail.jsx` (front view, handles slim arms)
- `client/src/components/PartSelector.js`
  - clickable part selection canvas and hit testing
- `client/src/pages/SkinAnvil/components/SkinPreviewSection.jsx`
  - center grid column (between the uploader columns at `lg`); renders
    `SkinViewer3D` with the live merged-skin data URL, or a placeholder card
    while `mergedSkinUrl` is null. With no skins loaded, the placeholder offers "Try an Example"
- `client/src/components/MergedSkinViewer.js`
  - takes the merged-skin data URL and renders the 2D texture view with a
    Download button
- `client/src/hooks/useSkinDownload.js`
  - saves the merged skin via an `<a download>` link (no server involved) and
    shows the toast. Used by both Download buttons, on the 3D and 2D cards
- `client/src/components/SkinViewer3D.js`
  - skinview3d setup and lifecycle; keeps one viewer and swaps its skin, so the
    camera stays put. Hosts the Classic/Slim arm buttons and a
    Download button; optional `onEdit` prop renders the
    "Paint / Edit" button that opens the editor modal
- `client/src/components/OverlayScrollbar.jsx`
  - custom page scrollbar (mounted app-wide in `App.jsx`): a fixed, draggable
    thumb that fades out when idle, macOS-overlay style
  - exists because the native root scrollbar is intentionally hidden in
    `styles/index.css` — a native scrollbar reserves layout space and made the
    fixed page background visibly resize when it appeared, and browsers offer
    no way to paint the background under the native track (`overflow: overlay`
    was removed from the platform)
  - only the root scrollbar is hidden; inner scrollable areas keep native bars
  - renders nothing when the page doesn't overflow; wheel/keyboard/touch
    scrolling is untouched (it only re-adds the visual indicator + mouse drag)
- `client/src/components/ToastProvider.jsx` + `client/src/hooks/useToast.js`
  - game-style toasts, mounted app-wide in `App.jsx` above the editor modal
    (`z-[60]`); `useToast()` returns `showToast({ title, description, skinUrl })`
  - used to confirm downloads and explain resized HD skins. Errors stay inline, so they
    don't disappear before they are read
- `client/src/components/ui/tooltip.jsx`
  - game-style tooltip for icon-only buttons (hover and keyboard focus),
    portaled to `body` so the editor's scrolling panels don't clip it
- `client/src/components/SkinEditor/` (paint editor)
  - `SkinEditorModal.jsx`: near-fullscreen overlay dialog; hosts
    `useSkinEditor`, handles closing (Done, X, or Escape; there is nothing to
    save or discard), Ctrl+Z / Ctrl+Shift+Z /
    Ctrl+Y, single-key tool shortcuts (B/E/G/S/T/A/I, M, L, [ and ]), and focus
    management (tab trap; mouse clicks hand focus back to the dialog so Space
    keeps orbiting the model)
    - Layout: from `sm` up the tool panel is a fixed-width sidebar, and the 3D
      and 2D views sit side by side or stacked depending on the shape of their
      area (the `.editor-views` container query in `styles/index.css`). Phones
      show one view at a time, switched by buttons, with the tools below
  - `PaintViewport3D.jsx`: editor-owned skinview3d viewer (static pose).
    Binds a live `THREE.CanvasTexture` of a display canvas (document + hover
    preview, drawn by the editor's `renderTo`) over the viewer's own texture.
    Fast drags are raycast at intermediate screen points, and lines are only
    drawn between texels on the same face. Left-drag paints
    via `Raycaster` UV hits (front-facing faces on the active layer only —
    the overlay material is DoubleSide, so back-face interior hits must be
    filtered out); right-drag or Space+drag orbits; wheel zooms. The overlay
    layer is hidden while painting the base layer.
  - `TextureCanvas2D.jsx`: expanded 64x64 pixel-grid view with an overlay
    that dims inactive-layer regions; same pointer painting flow
  - `EditorToolbar.jsx`: base/overlay layer toggle, mirror, undo/redo, done
  - `EditorPanel.jsx`: side panel with the tools (brush, eraser, bucket, shade,
    stamp, adjust, eyedropper) and the options for the selected one (size,
    color, textures, contrast, hue shift, fill mode and tolerance, recent and
    in-skin colors). `controls.jsx` holds its shared section and slider; the
    slider and checkbox are native inputs styled in `styles/index.css`
  - `AdjustPanel.jsx`: options of the Adjust tool (target part, color matching,
    hue/saturation/brightness/contrast, automatic shading)
  - `PartVisibility.jsx`: mannequin over the 3D view that hides body parts; the
    raycaster ignores `visible`, so hidden parts are left out of its targets
  - `ColorPicker.jsx`: pop-out with a shade grid, hue slider, and hex field
    (fixed-position so the scrolling panel doesn't clip it). Keeps its own HSV
    so the hue survives passing through gray or black; the hex field stops key
    events, since hex digits are also tool shortcuts
  - `TextureSwatch.jsx`, `StampSwatch.jsx`: previews of a brush texture, a stamp
  - `tapTools.js`: single-press actions shared by both views (bucket, stamp,
    choosing the part to adjust, eyedropper, Alt+press to pick)

### Shared client constants
- `client/src/constants/skinParts.js`
  - `skinParts`: canonical list of selectable part names
  - `skinCoords`: selector hit zones and UI coordinates
  - `skinRegions`: per-part display draw map (used by PartSelector rendering)
  - `skinTextureRegions`: full-texture rectangles in the 64x64 skin PNG — the
    single source of truth for merge compositing (identity copy src→dest)
- `client/src/constants/exampleSkins.js`
  - the skins and part choices behind "Try an Example", inlined as data URLs.
    The knight, robot, wizard and golem have been redrawn since the showcase
    video, so they no longer match `showcase/src/skins/originals.ts`.
    The link preview card (`showcase/src/OgCard.tsx`) renders this mix too, so
    re-export `client/public/og-image.jpg` after changing it
- `client/src/constants/characters.js`
  - the ready-made skins in `CharacterPicker`. To add one, put a 64x64 PNG in
    `client/src/assets/examples/` and list it here.
- `client/src/constants/baseColors.js`
  - the paint editor's preset colors: Minecraft's dyes and skin tones
- `client/src/constants/skinLayers.js`
  - derives inner/outer layer part groupings and `partAtPixel`/`layerAtPixel`
    helpers from `skinTextureRegions`; layer ids ('inner'/'outer') match
    skinview3d's mesh names so raycast hits can be compared directly
- `client/src/constants/skinFaces.js`
  - per-model (classic/slim) map of the 72 box faces, built to match
    skinview3d's UV layout: `faceAtPixel`, `getFaces`, `mirrorTexel`, and
    `detectModel` (same rule as skinview-utils' `inferModelType`)
- `client/src/lib/colorShades.js`
  - pure color math: hue-shifted shading, shade ramps, palette extraction,
    HSL and OKLab conversion
- `client/src/lib/adjustments.js`
  - whole-part adjustments. Color matching groups each part's colors into tones
    and moves a tone only if the reference part has a similar one
- `client/src/lib/stamps.js`
  - stamp patterns and their placement; `band` stamps wrap around a part
- `client/src/lib/skinPixels.js`
  - reads skin images as 64x64 pixels, and merges parts (`mergeParts`),
    resizing arms between classic and slim
- `client/src/lib/brushTextures.js`
  - procedural brush textures; each maps texel position + seed to a shade index
- `client/src/lib/sessionStore.js`
  - localStorage reads/writes for the session; validates on load and tolerates
    full or blocked storage. Also reads the unsaved drafts older versions left,
    which `useProject` turns into one undoable paint step and deletes
- `client/src/lib/paintTools.js`
  - pure pixel helpers for the editor: `uvToTexel` (three.js UV → 64x64 texel,
    v-flipped), `bresenhamLine`, `brushFootprint`, bounded `floodRegion` with
    color tolerance, hex/RGBA conversion

### Backend controllers/config
- `server/src/controllers/fetchSkin.js`
  - validates username/UUID-like input
  - fetches external skin image and relays with restrictive headers
- `server/src/config/config.js`
  - environment-sensitive domain, port, and CORS options

## End-to-End Runtime Flow
1. User uploads skins or fetches by name/UUID from each uploader card.
2. `useProject` decodes each skin, then stores its base64 data URL in `skins[index]`.
3. User clicks parts on `PartSelector` canvases, updating `selectedParts[part] = skinIndex`.
4. `mergeProject` immediately composites the merged 64x64 skin in a
   canvas (copying each part's `skinTextureRegions` rectangle from its source
   skin) and produces a PNG data URL.
5. `SkinPreviewSection` (center column) renders that data URL live in the
   interactive 3D viewer, and `MergedSkinViewer` (below the grid) renders the
   2D texture view — no button press, no network call.
6. Download hands the same data URL to the browser via an `<a download>` link.
7. Optionally, "Paint / Edit" opens `SkinEditorModal`. Each stroke is
   recorded in the project's `paint` for the parts it touched, as one undo step,
   and both previews and the download link follow. A second, unpainted merge is the
   editor's "original".
8. The project is autosaved to localStorage after every change. The undo history
   is not.

## API Contract (Current)
### GET `/api/fetch-skin/:name`
- proxies external skin service
- validates `name` with strict regex and max length; UUIDs may have dashes
- asks Mojang whether the player exists first, because the skin service answers
  unknown players with a default skin; if Mojang can't say, the lookup goes ahead
- returns image bytes, or 400 (invalid name), 404 (no such player), 504 (skin
  service timed out), or 502 (any other failure). `SkinUploader` shows a message
  for each

### GET `/api/health`
- health/status timestamp JSON

(There is no merge or download endpoint anymore.)

## Invariants and Assumptions
- Part names must remain consistent across client `skinParts`, `skinCoords`,
  `skinRegions`, and `skinTextureRegions` (all in `constants/skinParts.js`).
- Merged output is a 64x64 canvas with transparent background, matching the
  standard Minecraft skin layout.
- Skins must be stored as same-origin data URLs — if a future change stores
  remote URLs directly in `skins`, canvas compositing will taint and
  `toDataURL()` will throw. The paint editor relies on the same guarantee for
  its `getImageData`/`toDataURL` calls.
- `three` is pinned exactly to the version skinview3d resolves (currently
  0.156.1) so the editor's `Raycaster`/`CanvasTexture` share the single three
  instance skinview3d uses — a duplicate three would break `instanceof` checks
  inside raycasting. When bumping skinview3d, re-pin `three` to match.
- A merged skin has one arm model: the user's choice, or slim only if every arm
  and sleeve comes from a slim skin. Arms of the other model are resized during
  the merge, so sources and paint are never changed by switching.
- The editor uses the merge's arm model, which painting never changes. Only texels on a rendered face are paintable, and the eraser is disabled on
  the base layer: Minecraft renders that layer opaque, and transparent arm
  texels make viewers misdetect classic skins as slim.
- Within a stroke, each texel's new color depends only on its pre-stroke color
  and position, so overlapping brush marks never compound or flicker.
- Adjust sliders always recompute from the document as it was when the
  adjustment began, so they never compound, and the whole adjustment is one undo
  step. Any other edit, undo, or change of part, layer, or mirroring ends it and
  returns the sliders to neutral.
- A stroke only commits the parts it touched. Committing others would replace
  the saved paint of resized arms with the resized version. A touched part that
  matches its unpainted source loses its paint entry.
- Compare skins only as pixels read back from a canvas, which rounds
  semi-transparent pixels. Otherwise untouched parts look edited.
- Paint is keyed by source skin URL and part (`''` for parts with no
  source), so swapping a part hides its paint and swapping back restores it.
  Replacing or deleting a painted skin removes its paint; undo restores both.
- An image must be in `imageCache` before its URL enters the project.
  `useProject` does both in one step, and drops images that neither the project
  nor its history uses.
- Autosave starts only after the saved session has loaded. Saved images that
  can't be read are skipped.

## Known Risks and Gotchas
1. Port mismatch risk in development
- Client networking centralizes server origin in `client/src/lib/utils.js` via `getServerOrigin()`.
- Default client dev origin is `http://localhost:3004`, with support for `VITE_SERVER_ORIGIN` and `VITE_API_URL` overrides.
- Server config default dev port is `3004` (3002 is taken by an unrelated local Docker container; 3003 is reserved for staging).

2. Production static client path risk
- Route file uses `../client/build` relative to `server/src/routes`.
- In the live deployment nginx serves the client from `/var/www/skin-anvil/client`
  and only proxies `/api`, so this route isn't used there.
- `deploy.sh` stages each version in `/var/www/skin-anvil/.next` and keeps the last
  one in `.previous` for `./deploy.sh rollback`. They must stay on the same disk as
  the live folders, since going live is a rename.

3. Hidden native page scrollbar
- `styles/index.css` hides the root scrollbar (`scrollbar-width: none` +
  `html::-webkit-scrollbar`); `OverlayScrollbar.jsx` replaces it visually.
- If the page ever seems to have "no scrollbar", that's by design — don't
  "fix" it by re-enabling the native one without addressing the background
  layout-shift problem it was hiding. Keep the overlay thumb below the editor
  modal (`z-40` vs. the modal's `z-50`).

4. Error UX dependency on fetch/read failure paths
- `SkinUploader` surfaces user-facing error strings for search/upload/read failures.
- Future refactors should preserve explicit `setError(...)` behavior rather than only logging.

## Testing Map
Current tests live under `client/src/__tests__/`:
- `SkinAnvil.test.jsx`: main page rendering, center 3D preview/placeholder swap, live merged-viewer rendering, hook error path
- `PartSelector.test.js`: click interaction basics
- `MergedSkinViewer.test.js`: data URL passthrough to the 2D viewer
- `SkinTexture2D.test.js`: texture load/failure states
- `SkinViewer3D.test.js`: component structure and lifecycle basics
- `paintTools.test.js`: UV→texel mapping, Bresenham, flood region, layer helpers (pure, no mocks)
- `skinFaces.test.js`: face map, mirroring, and model detection
- `project.test.js`, `history.test.js`: project changes (including paint kept across part swaps), undo/redo
- `useProject.test.js`: loading, autosave, image cache upkeep, old draft import
- `mergeProject.test.js`: merged pixels and arm model, with and without paint
- `sessionStore.test.js`: session storage
- `shading.test.js`: color shades, palette extraction, brush textures
- `adjustments.test.js`: color matching, shading, stamp placement
- `useSkinEditor.test.jsx`: editing engine on a real project, with an in-memory 2D-context mock
- `PaintViewport3D.test.jsx`: mocked skinview3d/three with scripted raycast hits (controls remap, layer/facing filters, stroke lifecycle)
- `ToastProvider.test.jsx`: toast lifecycle, limit, download confirmation
- `ColorPicker.test.jsx`: shade, hue and hex input, HSV conversion
- `Tooltip.test.jsx`: hover, keyboard focus, disabled buttons
- `SkinEditorModal.test.jsx`: closing, keyboard shortcuts

Notes:
- Tests are frontend-focused; backend controller behavior has no dedicated test suite in this repo.
- Some canvas/image tests are shallow and rely on mocks.

## Recommended Reading Order Before Changes
1. `README.md`
2. `client/src/pages/SkinAnvil/index.jsx`
3. `client/src/lib/project.js` and `client/src/hooks/useProject.js`
4. `client/src/lib/mergeProject.js`
5. `client/src/constants/skinParts.js`
6. `client/src/components/PartSelector.js`
7. `client/src/components/MergedSkinViewer.js`
8. `server/src/routes/routes.js`
9. `server/src/config/config.js`

## Change Playbooks
### If changing merge behavior
- Update `lib/mergeProject.js`, `lib/skinPixels.js`, and/or `skinTextureRegions` in
  `constants/skinParts.js` — merging is fully client-side.
- Validate with the live preview and a downloaded PNG.

### If changing selectable parts
- Update `skinParts`, `skinCoords`, `skinRegions`, and `skinTextureRegions`
  together (all client-side now).
- `constants/skinLayers.js` derives from these — check its inner/outer part
  lists stay complete.
- Re-run relevant tests and manual click-selection checks.

### If changing the paint editor
- Painting logic lives in `useSkinEditor.js` (tools and strokes) and
  `lib/paintTools.js` (pure pixel math); the views only translate pointer
  events into texels.
- To add a brush texture, add it to `TEXTURES` and `LEVELS` in
  `lib/brushTextures.js` and to `TEXTURE_BUTTONS` in `EditorPanel.jsx`.
- To add a stamp, add it to `STAMPS` in `lib/stamps.js`.
- 3D interaction rules (raycast filtering, controls remap) live in
  `PaintViewport3D.jsx` — keep the front-facing + active-layer hit filter, and
  never recreate the viewer per stroke.
- Validate by painting in both views (each must live-update the other),
  then closing the editor and undoing from the main page.

### If changing networking or environments
- Keep API/server origin logic centralized in `client/src/lib/utils.js`.
- Verify dev and production URL behavior for search/fetch (`SkinUploader`).

### If changing uploads/file formats
- Re-check the frontend base64 conversion assumptions in `SkinUploader`.
- Remember client-side compositing requires same-origin data URLs.

## Suggested Onboarding Checklist
- Install all dependencies from root (`npm run install-all`).
- Run both apps (`npm run dev`) and verify:
  - upload local skin
  - search remote skin
  - select parts — the merged 2D/3D preview updates live
  - download output
- Confirm which dev port is actually active for backend.
- Note: root scripts support `npm run build` and `npm run start`.
- Run frontend tests (`npm test --prefix client`, vitest).

## For LLM Assistants
When assisting in this repository:
- prioritize consistency of part names and coordinate maps in `constants/skinParts.js`
- call out port/build mismatches early when debugging network or startup issues
- remember that merging is client-side; do not reintroduce server round-trips for preview
- update this guide when architecture or contracts change
