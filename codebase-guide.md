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
- `client/src/hooks/useSkinManagement.js`
  - owns `skins`, `selectedParts`, and `armModel` (the user's classic/slim
    choice; `null` lets the source skins decide)
  - a new skin only fills parts that have no skin yet
  - handles upload/delete/part-selection state transitions
- `client/src/hooks/useMergedSkinTexture.js`
  - composites the merged 64x64 skin in a canvas from `skins` + `selectedParts`
  - re-runs automatically on every change; returns
    `{ mergedSkinUrl, model, error }` where `mergedSkinUrl` is a PNG data URL (or
    `null` when nothing is selected) and `model` is the arm width it was built for
  - safe because all source skins are same-origin data URLs (no canvas taint)
- `client/src/hooks/usePaintEdits.js`
  - saved paint per source skin and part, with the arm model it was painted on
- `client/src/hooks/useSkinEditor.js`
  - editing engine for the paint editor: owns the offscreen 64x64 "document
    canvas" (single source of truth while editing), tool/color/layer state,
    stroke history (full-frame ImageData snapshots, capped at 64), and a
    `version` counter that both editor views watch to refresh
  - all tools respect the active-layer mask from `constants/skinLayers.js`

### Frontend rendering and interaction
- `client/src/components/SkinUploader.js`
  - file upload and username/UUID search fetch flow
  - both paths store skins as base64 data URLs (upload via FileReader, search via
    blob→base64 conversion) — this is what keeps client-side compositing untainted
  - both normalize to 64x64 first (`lib/skinPixels.js`): 64x32 skins are
    converted, HD skins are scaled down, other sizes are rejected
- `client/src/components/PartSelector.js`
  - clickable part selection canvas and hit testing
- `client/src/pages/SkinAnvil/components/SkinPreviewSection.jsx`
  - center grid column (between the uploader columns at `lg`); renders
    `SkinViewer3D` with the live merged-skin data URL, or a placeholder card
    while `mergedSkinUrl` is null. With no skins loaded, the placeholder offers "Try an Example"
- `client/src/components/MergedSkinViewer.js`
  - takes the merged-skin data URL, renders the 2D texture view, and downloads
    it directly via an `<a download>` link (no server involved)
- `client/src/components/SkinViewer3D.js`
  - skinview3d setup and lifecycle; keeps one viewer and swaps its skin, so the
    camera stays put. Hosts the Classic/Slim arm buttons; optional `onEdit` prop renders the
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
  - used to confirm editor saves and downloads. Errors stay inline, so they
    don't disappear before they are read
- `client/src/components/ui/tooltip.jsx`
  - game-style tooltip for icon-only buttons (hover and keyboard focus),
    portaled to `body` so the editor's scrolling panels don't clip it
- `client/src/components/SkinEditor/` (paint editor)
  - `SkinEditorModal.jsx`: near-fullscreen overlay dialog; hosts
    `useSkinEditor`, initializes the document canvas from the displayed skin
    URL, handles Save/Cancel (dirty-confirm), Escape, Ctrl+Z / Ctrl+Shift+Z /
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
  - `EditorToolbar.jsx`: base/overlay layer toggle, mirror, undo/redo, save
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
    The PNGs were exported from `showcase/src/skins/originals.ts`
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
  - localStorage reads/writes for the session and the editor draft; validates on
    load and tolerates full or blocked storage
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
2. `useSkinManagement` stores base64 data URLs in `skins[index]`.
3. User clicks parts on `PartSelector` canvases, updating `selectedParts[part] = skinIndex`.
4. `useMergedSkinTexture` immediately composites the merged 64x64 skin in a
   canvas (copying each part's `skinTextureRegions` rectangle from its source
   skin) and produces a PNG data URL.
5. `SkinPreviewSection` (center column) renders that data URL live in the
   interactive 3D viewer, and `MergedSkinViewer` (below the grid) renders the
   2D texture view — no button press, no network call.
6. Download hands the same data URL to the browser via an `<a download>` link.
7. Optionally, "Paint / Edit" opens `SkinEditorModal`. Saving records the edited
   PNG for each changed part in `usePaintEdits`, and the page feeds
   `useMergedSkinTexture(skins, selectedParts, paint)` to both previews and the
   download link. A second, unpainted merge is the editor's "original".
8. Skins, part selection, and saved paint are autosaved to localStorage. Unsaved
   strokes are saved as a draft, and a refresh reopens the editor on them.

## API Contract (Current)
### GET `/api/fetch-skin/:name`
- proxies external skin service
- validates `name` with strict regex and max length; UUIDs may have dashes
- returns image bytes or 500 on failure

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
- The editor takes the merge's arm model on open and keeps it for the session.
  Only texels on a rendered face are paintable, and the eraser is disabled on
  the base layer: Minecraft renders that layer opaque, and transparent arm
  texels make viewers misdetect classic skins as slim.
- Within a stroke, each texel's new color depends only on its pre-stroke color
  and position, so overlapping brush marks never compound or flicker.
- Adjust sliders always recompute from the document as it was when the
  adjustment began, so they never compound, and the whole adjustment is one undo
  step. Any other edit, undo, or change of part, layer, or mirroring ends it and
  returns the sliders to neutral.
- Saved paint is keyed by source skin URL and part (`''` for parts with no
  source), so swapping a part hides its paint and swapping back restores it.
  Replacing or deleting a painted skin removes its paint, behind a confirm.
- A draft is only restored onto the exact merge it was painted on.

## Known Risks and Gotchas
1. Port mismatch risk in development
- Client networking centralizes server origin in `client/src/lib/utils.js` via `getServerOrigin()`.
- Default client dev origin is `http://localhost:3004`, with support for `VITE_SERVER_ORIGIN` and `VITE_API_URL` overrides.
- Server config default dev port is `3004` (3002 is taken by an unrelated local Docker container; 3003 is reserved for staging).

2. Production static client path risk
- Route file uses `../client/build` relative to `server/src/routes`.
- Validate that deployment build copies frontend artifacts to expected location.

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
- `paintPersistence.test.js`: paint kept across part swaps, session storage
- `shading.test.js`: color shades, palette extraction, brush textures
- `adjustments.test.js`: color matching, shading, stamp placement
- `useSkinEditor.test.jsx`: editing engine via `renderHook` with an in-memory 2D-context mock
- `PaintViewport3D.test.jsx`: mocked skinview3d/three with scripted raycast hits (controls remap, layer/facing filters, stroke lifecycle)
- `ToastProvider.test.jsx`: toast lifecycle, limit, download confirmation
- `ColorPicker.test.jsx`: shade, hue and hex input, HSV conversion
- `Tooltip.test.jsx`: hover, keyboard focus, disabled buttons
- `SkinEditorModal.test.jsx`: save/cancel/dirty-confirm, keyboard shortcuts

Notes:
- Tests are frontend-focused; backend controller behavior has no dedicated test suite in this repo.
- Some canvas/image tests are shallow and rely on mocks.

## Recommended Reading Order Before Changes
1. `README.md`
2. `client/src/pages/SkinAnvil/index.jsx`
3. `client/src/hooks/useSkinManagement.js`
4. `client/src/hooks/useMergedSkinTexture.js`
5. `client/src/constants/skinParts.js`
6. `client/src/components/PartSelector.js`
7. `client/src/components/MergedSkinViewer.js`
8. `server/src/routes/routes.js`
9. `server/src/config/config.js`

## Change Playbooks
### If changing merge behavior
- Update `useMergedSkinTexture.js` and/or `skinTextureRegions` in
  `constants/skinParts.js` — merging is fully client-side.
- Validate with the live preview and a downloaded PNG.

### If changing selectable parts
- Update `skinParts`, `skinCoords`, `skinRegions`, and `skinTextureRegions`
  together (all client-side now).
- `constants/skinLayers.js` derives from these — check its inner/outer part
  lists stay complete.
- Re-run relevant tests and manual click-selection checks.

### If changing the paint editor
- Painting logic lives in `useSkinEditor.js` (state/history) and
  `lib/paintTools.js` (pure pixel math); the views only translate pointer
  events into texels.
- To add a brush texture, add it to `TEXTURES` and `LEVELS` in
  `lib/brushTextures.js` and to `TEXTURE_BUTTONS` in `EditorPanel.jsx`.
- To add a stamp, add it to `STAMPS` in `lib/stamps.js`.
- 3D interaction rules (raycast filtering, controls remap) live in
  `PaintViewport3D.jsx` — keep the front-facing + active-layer hit filter, and
  never recreate the viewer per stroke.
- Validate by painting in both views (each must live-update the other),
  undo/redo, and a save round-trip into the main previews.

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
