import { Search, Upload, X } from "lucide-react";
import React from "react";
import { Img, staticFile } from "remotion";
import { Part, PARTS } from "../skins/layout";
import { Pixels } from "../skins/pixels";
import { color, font } from "../theme";
import { Button, Card, CardContent, Input, Page } from "./McUI";
import { PartSelectorView, SkinTexture, partBox } from "./SkinCanvas";
import { Skin3D, Skin3DProps } from "./Skin3D";

/**
 * The Skin Anvil page at desktop width (pages/SkinAnvil): header, then three
 * columns (Skin 1–2, the Interactive 3D Preview, Skin 3–4), and the 2D Skin
 * Texture card below the fold. Positions are fixed so shots can aim the
 * cursor and fly parts between cards.
 */

export const HEADER = { y: 22, h: 100 };
const GRID_Y = 146;
export const SKIN_CARD = { w: 560, h: 440 };
const GAP = 20;
const COLS = { left: 60, center: 652, right: 1300 };
export const PREVIEW = { x: COLS.center, y: GRID_Y, w: 616, h: SKIN_CARD.h * 2 + GAP };
/** The black well the 3D viewer sits in. */
export const PREVIEW_WELL = { x: PREVIEW.x + 18, y: PREVIEW.y + 65, w: PREVIEW.w - 36, h: PREVIEW.h - 83 };
/** Paint / Edit button in the preview card's header. */
export const EDIT_BUTTON = { x: PREVIEW.x + PREVIEW.w - 18 - 190, y: PREVIEW.y + 9, w: 190, h: 50 };
/** The 2D Skin Texture card (MergedSkinSection), below the fold at page y. */
export const TEXTURE_CARD = { x: 480, y: 1110, w: 960, h: 1010 };
export const DOWNLOAD_BUTTON = { x: TEXTURE_CARD.x + TEXTURE_CARD.w - 18 - 220, y: TEXTURE_CARD.y + 9, w: 220, h: 50 };

export const skinCardAt = (i: number) => ({
  x: i < 2 ? COLS.left : COLS.right,
  y: GRID_Y + (i % 2) * (SKIN_CARD.h + GAP),
});
const SEL_SCALE = 2;
export const selectorAt = (i: number) => {
  const c = skinCardAt(i);
  return { x: c.x + 24, y: c.y + 62 + 97 };
};
export const inputAt = (i: number) => {
  const c = skinCardAt(i);
  return { x: c.x + 24, y: c.y + 71 };
};
export const searchButtonAt = (i: number) => {
  const c = skinCardAt(i);
  return { x: c.x + SKIN_CARD.w - 24 - 72, y: c.y + 71, w: 72, h: 72 };
};
/** Screen centre (and size) of a part on a skin's PartSelector. */
export const partOnCard = (i: number, part: Part) => {
  const s = selectorAt(i);
  const b = partBox(part);
  return { x: s.x + (b.x + b.w / 2) * SEL_SCALE, y: s.y + (b.y + b.h / 2) * SEL_SCALE, w: b.w * SEL_SCALE, h: b.h * SEL_SCALE };
};

export interface Slot {
  pixels: Pixels | null;
  typed?: string;
  caret?: boolean;
  searchPress?: number;
  /** 0..1: the fetch spinner in the search button. */
  loading?: boolean;
  /** 0..1: the upload area lighting up as a file drops on it. */
  dropGlow?: number;
}

export interface AppPageProps {
  slots: Slot[];
  selected: Partial<Record<Part, number>>;
  hovered?: { skin: number; part: Part } | null;
  flash?: { skin: number; part: Part; k: number }[];
  merged: Pixels | null;
  view3D?: Partial<Skin3DProps>;
  editHover?: number;
  editPress?: number;
  downloadHover?: number;
  downloadPress?: number;
  /** 0..1 per card, skins 0–3 then the preview: the entrance. */
  cardIn?: number[];
  /** Page scroll in px (the Download shot scrolls to the texture card). */
  scroll?: number;
  frame: number;
}

const enter = (k: number): React.CSSProperties => ({
  opacity: Math.min(1, k * 1.5),
  transform: `translateY(${(1 - k) * 80}px) scale(${0.85 + 0.15 * k})`,
});

const SkinCard: React.FC<{ i: number; slot: Slot; selected: Part[]; hovered?: Part | null; flash: Partial<Record<Part, number>>; k: number; frame: number }> = ({
  i,
  slot,
  selected,
  hovered,
  flash,
  k,
  frame,
}) => {
  const c = skinCardAt(i);
  return (
    <div style={{ position: "absolute", left: c.x, top: c.y, ...enter(k) }}>
      <Card w={SKIN_CARD.w} h={SKIN_CARD.h} style={{ padding: 0 }}>
        <div style={{ position: "absolute", left: 15, top: 12, fontFamily: font.minecraft, fontSize: 36, color: color.textGray }}>
          Skin {i + 1}
        </div>
        {slot.pixels && (
          <div style={{ position: "absolute", right: 15, top: 9 }}>
            <Button w={44} h={44} size={20}>
              <X size={20} strokeWidth={3} />
            </Button>
          </div>
        )}
        <div style={{ position: "absolute", left: 12, top: 59, width: SKIN_CARD.w - 30, height: SKIN_CARD.h - 74, display: "flex" }}>
          <CardContent>
            <div style={{ position: "absolute", left: 9, top: 9, right: 9, display: "flex", gap: 9 }}>
              <Input text={slot.typed ?? ""} placeholder="Search by name or UUID..." caret={slot.caret} />
              <Button w={72} h={72} press={slot.searchPress ?? 0}>
                {slot.loading ? (
                  <span
                    style={{
                      width: 26,
                      height: 26,
                      borderRadius: 13,
                      border: "4px solid rgba(255,255,255,0.35)",
                      borderTopColor: "#fff",
                      transform: `rotate(${frame * 30}deg)`,
                    }}
                  />
                ) : (
                  <Search size={26} strokeWidth={3} />
                )}
              </Button>
            </div>
            <div style={{ position: "absolute", left: 9, top: 97 }}>
              {slot.pixels ? (
                <PartSelectorView pixels={slot.pixels} selected={selected} hovered={hovered} scale={SEL_SCALE} flash={flash} />
              ) : (
                <div
                  style={{
                    width: 512,
                    height: 256,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 12,
                    color: color.textWhite,
                    background: slot.dropGlow ? `rgba(255,255,160,${0.35 * slot.dropGlow})` : undefined,
                    outline: slot.dropGlow ? `4px dashed rgba(255,255,160,${slot.dropGlow})` : undefined,
                    outlineOffset: -8,
                  }}
                >
                  <Upload size={54} strokeWidth={2.4} />
                  <span style={{ fontFamily: font.minecraft, fontSize: 32, textShadow: `3px 3px ${color.textShadow}` }}>Upload Skin</span>
                </div>
              )}
            </div>
          </CardContent>
        </div>
      </Card>
    </div>
  );
};

export const AppPage: React.FC<AppPageProps> = ({
  slots,
  selected,
  hovered,
  flash = [],
  merged,
  view3D = {},
  editHover = 0,
  editPress = 0,
  downloadHover = 0,
  downloadPress = 0,
  cardIn = [1, 1, 1, 1, 1],
  scroll = 0,
  frame,
}) => {
  const partsOf = (i: number) => PARTS.filter((p) => selected[p] === i);
  return (
    <div style={{ position: "absolute", inset: 0, overflow: "hidden" }}>
      <Page />
      <div style={{ position: "absolute", left: 0, top: -scroll, width: 1920, height: 2200 }}>
        <Img
          src={staticFile("skin-anvil.png")}
          style={{ position: "absolute", left: (1920 - (HEADER.h * 1024) / 267) / 2, top: HEADER.y, height: HEADER.h }}
        />
        {slots.map((slot, i) => (
          <SkinCard
            key={i}
            i={i}
            slot={slot}
            selected={partsOf(i)}
            hovered={hovered?.skin === i ? hovered.part : null}
            flash={Object.fromEntries(flash.filter((f) => f.skin === i).map((f) => [f.part, f.k]))}
            k={cardIn[i]}
            frame={frame}
          />
        ))}
        <div style={{ position: "absolute", left: PREVIEW.x, top: PREVIEW.y, ...enter(cardIn[4]) }}>
          <Card w={PREVIEW.w} h={PREVIEW.h} style={{ padding: 0 }}>
            <div style={{ position: "absolute", left: 15, top: 15, fontFamily: font.minecraft, fontSize: 30, color: color.textGray }}>
              Interactive 3D Preview
            </div>
            {merged && (
              <div style={{ position: "absolute", left: EDIT_BUTTON.x - PREVIEW.x - 3, top: EDIT_BUTTON.y - PREVIEW.y - 3 }}>
                <Button w={EDIT_BUTTON.w} h={EDIT_BUTTON.h} size={24} hover={editHover} press={editPress}>
                  Paint / Edit
                </Button>
              </div>
            )}
            <div
              style={{
                position: "absolute",
                left: PREVIEW_WELL.x - PREVIEW.x - 6,
                top: PREVIEW_WELL.y - PREVIEW.y - 6,
                width: PREVIEW_WELL.w + 6,
                height: PREVIEW_WELL.h + 6,
                display: "flex",
              }}
            >
              <CardContent bg="#000" style={{ padding: 3 }}>
                {merged ? (
                  <Skin3D pixels={merged} width={PREVIEW_WELL.w} height={PREVIEW_WELL.h} zoom={1.3} {...view3D} />
                ) : (
                  <div
                    style={{
                      width: "100%",
                      height: "100%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontFamily: font.minecraft,
                      fontSize: 32,
                      color: "rgba(255,255,255,0.7)",
                    }}
                  >
                    Select parts to preview your skin
                  </div>
                )}
              </CardContent>
            </div>
          </Card>
        </div>
        {merged && (
          <div style={{ position: "absolute", left: TEXTURE_CARD.x, top: TEXTURE_CARD.y }}>
            <Card w={TEXTURE_CARD.w} h={TEXTURE_CARD.h} style={{ padding: 0 }}>
              <div style={{ position: "absolute", left: 15, top: 12, fontFamily: font.minecraft, fontSize: 36, color: color.textGray }}>
                2D Skin Texture
              </div>
              <div style={{ position: "absolute", left: DOWNLOAD_BUTTON.x - TEXTURE_CARD.x - 3, top: DOWNLOAD_BUTTON.y - TEXTURE_CARD.y - 3 }}>
                <Button w={DOWNLOAD_BUTTON.w} h={DOWNLOAD_BUTTON.h} size={28} hover={downloadHover} press={downloadPress}>
                  Download
                </Button>
              </div>
              <div style={{ position: "absolute", left: 12, top: 59, right: 12, bottom: 12, display: "flex" }}>
                <CardContent bg="#fff" style={{ padding: 9 }}>
                  <SkinTexture pixels={merged} size={TEXTURE_CARD.w - 48} background="white" />
                </CardContent>
              </div>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
};

