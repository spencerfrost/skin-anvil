# Showcase video

The Skin Anvil showcase video, made with [Remotion](https://www.remotion.dev/) (React → MP4).
The screens are redrawn from the app's UI (its Minecraft GUI tokens, font and wording), not recorded,
and the 3D player is rebuilt with `@remotion/three` so every move can sit on the beat.

This one is a **chill cut**, unlike the snappy showcases: a lo-fi track at 89 bpm, events on beats and bars,
a soft ease (`glide` in `src/theme.ts`) over ~14-frame moves, headlines that drift in rather than slam, and
dissolves into LOAD and CLOSE. Skin Anvil is the cosy app, so the video is too.

```bash
pnpm install
pnpm studio             # scrub and edit in the browser
pnpm render             # full video → out/showcase.mp4
pnpm render:shot PaintShot out/paint-shot.mp4   # one shot, on evenly spaced beats
scripts/stills.sh PaintShot 40 70 100           # third-scale review stills → out/stills/
```

WebGL renders through ANGLE on EGL (`remotion.config.ts`). On a machine without a GPU, pass `--gl=swangle`.

## Shots

| Shot | File | What happens |
|---|---|---|
| Open | `src/shots/OpenShot.tsx` | Over the piano intro, in the app's Minecraft landscape, the four skins walk on one at a time, diagonally from the back as if out of the wings, and line up. They start to vibrate, then in the beat before the drop the parts each gives to the final skin fly to the centre (the rest shrink away) and lock together into the merged character as the drums come in, with the logo. Dissolves into Load |
| Load | `src/shots/LoadShot.tsx` | "Load any skin." The page's cards glide in, `knight.png` is dropped on Skin 1's "Upload Skin", and three more are fetched through "Search by name or UUID...", landing every other beat |
| Mix | `src/shots/MixShot.tsx` | "Pick any part." One click per beat on a PartSelector. The part floats to the Interactive 3D Preview and lands on the beat, then the model turns slowly once |
| Paint | `src/shots/PaintShot.tsx` | The climax, on the song's second phrase. Paint / Edit opens the editor and the cursor paints straight onto the 3D model (a stripe over the head, down the back, two eyes) while the 2D grid fills in live. Then the bucket floods the face plate gold |
| Layers | `src/shots/LayersShot.tsx` | "Layer by layer." Overlay Layer is picked and the overlay lifts off the model. The bucket recolours the tabard front and back, then the overlay drops back on |
| Download | `src/shots/DownloadShot.tsx` | Save Changes folds the editor away, the page scrolls to 2D Skin Texture, Download is pressed and the PNG pops out. "Never touches a server." lands on the song's quiet bar |
| Close | `src/shots/CloseShot.tsx` | On the song's third phrase, the finished skin walks beside the logo, with the stack pills, the live URL and the GitHub link. Picture and song fade out together |

`src/Showcase.tsx` puts the shots in order and lays the soundtrack under them. Every cut sits on the song's
beat grid (`src/beats.ts`). The shots are counted back in beats from the Paint shot (`PAINT_TIME`) and forward
from it, so changing a shot's length in beats moves the others.

`src/story.ts` holds what happens to the skin across the video (which parts get picked, every paint stroke and
fill), so each shot starts where the last one ended.

## Skins

The four skins (knight, robot, wizard, ember golem) are originals drawn in code in `src/skins/originals.ts`, so
no player's or Mojang's skin appears. The fetched names (`anvil_bot`, `anvil_wizard`, `anvil_ember`) are
stand-ins. The merge (`merge` in `src/skins/pixels.ts`) is the same identity copy of `skinTextureRegions` that
the app does. The `SkinSheet` composition (`src/dev/`) shows each skin in 3D and as a texture.

## Soundtrack

"C418" by Rizzlas, from Pixabay, under the Pixabay Content License (free use, no attribution). The audio isn't
committed. To render, put the file at `public/audio/rizzlas-rizzlas-c418-224649.mp3` (`SOUNDTRACK` in
`src/Showcase.tsx`). Without it, the video renders silent.

The song map (`scripts/map-song.py`, librosa) writes `src/data/beats.json`: 89.1 bpm, with the grid extended back
through the drumless intro (`introBeats`), and prints per-bar loudness. It also saves `out/spectrogram.png`.

```bash
python3 -m venv .venv && .venv/bin/pip install librosa matplotlib
.venv/bin/python scripts/map-song.py public/audio/rizzlas-rizzlas-c418-224649.mp3
```

The sections the timeline uses (8-bar phrases, one bar ≈ 2.7 s):

| Song time | What's there | Video |
|---|---|---|
| 0:00–0:10.7 | Piano intro, 4 bars | Open starts 2 bars in (0:05.3): the four walk on, one per beat, a stride per beat |
| 0:10.7 | Drums come in | The merge lands, with the logo |
| 0:13.4 | | Load (12 beats), then Mix (16) |
| 0:29.4 | Fill | |
| 0:32.1 | Second phrase | Paint, the anchor (`PAINT_TIME`), then Layers (8) and Download (8) |
| 0:50.7 | Quiet bar | "Never touches a server." |
| 0:53.4 | Third phrase | Close (16), fading out to 1:04.1 |

Later sections (breakdown 1:14–1:36, drums back at 1:36, outro from 2:48) aren't used.

`public/` also holds the app's own assets: `skin-anvil.png` (logo), `minecraft-bg.jpg` and `minecraft-btn.jpg`
(page and button textures), and `MinecraftRegular.otf` (the app's font).
