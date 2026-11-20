import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { AppPage, DOWNLOAD_BUTTON, EDIT_BUTTON, TEXTURE_CARD } from "../components/AppPage";
import { cursorAt, pressAt } from "../components/cursorPath";
import { EditorModal, MODAL, SAVE_BTN } from "../components/EditorModal";
import { Headline } from "../components/Headline";
import { ClickRing, Cursor } from "../components/McUI";
import { SkinTexture } from "../components/SkinCanvas";
import { SKINS } from "../skins/originals";
import { FINAL, TABARD_BLUE } from "../story";
import { MOVE, clamp, color, font, glide } from "../theme";
import { walkView } from "./LoadShot";

/**
 * DOWNLOAD: Save Changes folds the editor back into Paint / Edit, the page
 * scrolls to the 2D Skin Texture card, Download is pressed and the PNG pops
 * out. "Ready to wear." lands on the song's quiet bar.
 */
export const DOWNLOAD_SHOT_BEATS = 8;

/** The app names downloads merged-skin-<Date.now()>.png. */
const FILE_NAME = "merged-skin-1763596800000.png";
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export const DownloadShot: React.FC<{ beats?: BeatFrames; t0?: number }> = ({ beats = evenBeats(), t0 = 0 }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const close = interpolate(frame, [1, 1 + MOVE + 4], [1, 0], { ...clamp, easing: glide });
  const scrollK = interpolate(frame, [B[1], B[1] + MOVE + 10], [0, 1], { ...clamp, easing: glide });
  const scroll = scrollK * (TEXTURE_CARD.y + TEXTURE_CARD.h / 2 - 560);
  const pageScale = lerp(1.085, 1, interpolate(frame, [1, B[1] + MOVE + 10], [0, 1], { ...clamp, easing: glide }));

  const bx = EDIT_BUTTON.x + EDIT_BUTTON.w / 2;
  const by = EDIT_BUTTON.y + EDIT_BUTTON.h / 2;
  const s0 = EDIT_BUTTON.w / MODAL.w;
  const mx = lerp(bx - (MODAL.w * s0) / 2, MODAL.x, close);
  const my = lerp(by - (MODAL.h * s0) / 2, MODAL.y, close);
  const ms = lerp(s0, 1, close);

  const dl = { x: DOWNLOAD_BUTTON.x + DOWNLOAD_BUTTON.w / 2, y: DOWNLOAD_BUTTON.y + DOWNLOAD_BUTTON.h / 2 + 6 - scroll };
  const save = { x: SAVE_BTN.x + SAVE_BTN.w / 2, y: SAVE_BTN.y + 40 };
  const click = B[3] - 2;
  const cur = cursorAt(frame, [{ f: 0, ...save }, { f: 16, x: 1300, y: 500 }, { f: click, ...dl }, { f: B[6], x: 1500, y: 600 }], 16);

  // The PNG leaves the button and lands bottom right, where browsers show downloads.
  const fly = interpolate(frame, [B[3], B[4]], [0, 1], { ...clamp, easing: glide });
  const fileIn = frame >= B[3];
  const fx = lerp(dl.x, 1560, fly);
  const fy = lerp(dl.y, 900, fly) - Math.sin(fly * Math.PI) * 160;

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${pageScale})` }}>
        <AppPage
          frame={frame}
          slots={SKINS.map((s, i) => ({ pixels: s.pixels, typed: i === 0 ? "" : s.name }))}
          selected={{}}
          merged={FINAL}
          view3D={walkView(frame + t0)}
          scroll={scroll}
          downloadHover={interpolate(frame, [click - 3, click], [0, 1], clamp)}
          downloadPress={pressAt(frame, click)}
        />
      </AbsoluteFill>
      {close > 0 && (
        <>
          <AbsoluteFill style={{ background: `rgba(0,0,0,${0.7 * close})` }} />
          <div style={{ position: "absolute", left: mx, top: my, width: MODAL.w, height: MODAL.h, transform: `scale(${ms})`, transformOrigin: "0 0", opacity: Math.min(1, close * 3) }}>
            <EditorModal pixels={FINAL} tool="bucket" paint={TABARD_BLUE} layer="outer" canUndo view3D={{ yaw: Math.PI * 2 + 0.45, pitch: 0.12, zoom: 1.45, center: [0, 1] }} press={{ save: pressAt(frame, 0) }} />
          </div>
        </>
      )}
      <ClickRing x={save.x} y={save.y} t={frame} />
      <ClickRing x={dl.x} y={dl.y} t={frame - click} />
      {fileIn && (
        <div
          style={{
            position: "absolute",
            left: fx - 300,
            top: fy - 70,
            width: 600,
            display: "flex",
            alignItems: "center",
            gap: 18,
            padding: 14,
            background: "rgba(25,25,25,0.92)",
            border: "3px solid #000",
            boxShadow: "0 20px 50px rgba(0,0,0,0.55)",
            transform: `scale(${0.4 + 0.6 * Math.min(1, fly * 2)})`,
          }}
        >
          <div style={{ background: "#fff", padding: 4 }}>
            <SkinTexture pixels={FINAL} size={112} background="white" />
          </div>
          <div style={{ fontFamily: font.minecraft, fontSize: 22, color: color.textWhite, lineHeight: 1.4, whiteSpace: "nowrap" }}>
            {FILE_NAME}
            <div style={{ color: "#7ee787" }}>Done · 64 x 64</div>
          </div>
        </div>
      )}
      <Cursor x={cur.x} y={cur.y} />
      <Headline text="Ready to wear." at={B[4]} out={B[7] - 6} />
    </AbsoluteFill>
  );
};
