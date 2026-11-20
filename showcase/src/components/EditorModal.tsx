import { Eraser, PaintBucket, Pencil, Pipette, Redo2, Undo2, X } from "lucide-react";
import React from "react";
import { Pixels, RGBA } from "../skins/pixels";
import { color, font } from "../theme";
import { Button, Card, CardContent } from "./McUI";
import { SkinTexture } from "./SkinCanvas";
import { Skin3D, Skin3DProps } from "./Skin3D";

/**
 * The paint editor (components/SkinEditor): "Paint / Edit Skin" with its Beta
 * badge, the EditorToolbar, and the 3D paint viewport beside the 2D pixel
 * grid. Positions are fixed so shots can aim the cursor.
 */

export const MODAL = { x: 40, y: 30, w: 1840, h: 1020 };
const TB_Y = MODAL.y + 70;
const TB = 64;
export type Tool = "pencil" | "eraser" | "bucket" | "eyedropper";
const TOOLS: { tool: Tool; Icon: typeof Pencil }[] = [
  { tool: "pencil", Icon: Pencil },
  { tool: "eraser", Icon: Eraser },
  { tool: "bucket", Icon: PaintBucket },
  { tool: "eyedropper", Icon: Pipette },
];
export const toolButtonAt = (i: number) => ({ x: MODAL.x + 18 + i * (TB + 10), y: TB_Y, w: TB, h: TB });
export const SWATCH = { x: MODAL.x + 18 + 4 * (TB + 10) + 14, y: TB_Y, w: TB, h: TB };
export const BASE_BTN = { x: SWATCH.x + TB + 24, y: TB_Y, w: 250, h: TB };
export const OVERLAY_BTN = { x: BASE_BTN.x + BASE_BTN.w + 14, y: TB_Y, w: 290, h: TB };
const UNDO = { x: OVERLAY_BTN.x + OVERLAY_BTN.w + 24, y: TB_Y };
export const SAVE_BTN = { x: UNDO.x + 2 * (TB + 10) + 14, y: TB_Y, w: 300, h: TB };

const WELL = { x: MODAL.x + 15, y: MODAL.y + 150, w: MODAL.w - 30, h: MODAL.h - 165 };
const HALF = Math.floor((WELL.w - 27) / 2);
export const VIEW3D = { x: WELL.x + 9, y: WELL.y + 9, w: HALF, h: WELL.h - 18 };
const GRID_SIZE = 832;
export const GRID = { x: WELL.x + 18 + HALF + (HALF - GRID_SIZE) / 2, y: WELL.y + (WELL.h - GRID_SIZE) / 2, size: GRID_SIZE };
/** Screen centre of texel (tx, ty) on the 2D grid. */
export const gridTexel = (tx: number, ty: number) => ({ x: GRID.x + ((tx + 0.5) * GRID.size) / 64, y: GRID.y + ((ty + 0.5) * GRID.size) / 64 });

const rgb = (c: RGBA) => `rgb(${c[0]},${c[1]},${c[2]})`;

export interface EditorProps {
  pixels: Pixels;
  tool: Tool;
  paint: RGBA;
  layer: "inner" | "outer";
  canUndo: boolean;
  view3D: Partial<Skin3DProps>;
  /** 0..1 press per control. */
  press?: Partial<Record<Tool | "swatch" | "base" | "overlay" | "save", number>>;
  /** 0..1: a pop on the colour swatch as it changes. */
  swatchPop?: number;
}

const at = (r: { x: number; y: number }): React.CSSProperties => ({ position: "absolute", left: r.x - MODAL.x - 3, top: r.y - MODAL.y - 3 });

export const EditorModal: React.FC<EditorProps> = ({ pixels, tool, paint, layer, canUndo, view3D, press = {}, swatchPop = 0 }) => (
  <Card w={MODAL.w} h={MODAL.h} style={{ padding: 0, position: "absolute", left: 0, top: 0 }}>
    <div style={{ position: "absolute", left: 15, top: 14, display: "flex", alignItems: "center", gap: 16 }}>
      <span style={{ fontFamily: font.minecraft, fontSize: 38, color: color.textGray }}>Paint / Edit Skin</span>
      <span
        style={{
          border: "2px solid #a16207",
          background: "#facc15",
          color: "#713f12",
          fontFamily: font.minecraft,
          fontSize: 18,
          padding: "4px 8px",
          textTransform: "uppercase",
          lineHeight: 1,
        }}
      >
        Beta
      </span>
    </div>
    <div style={{ position: "absolute", right: 15, top: 10 }}>
      <Button w={48} h={48}>
        <X size={22} strokeWidth={3} />
      </Button>
    </div>

    {TOOLS.map(({ tool: t, Icon }, i) => (
      <div key={t} style={at(toolButtonAt(i))}>
        <Button w={TB} h={TB} ring={tool === t} press={press[t] ?? 0}>
          <Icon size={28} strokeWidth={2.6} />
        </Button>
      </div>
    ))}
    <div
      style={{
        ...at(SWATCH),
        width: TB,
        height: TB,
        border: "3px solid #000",
        boxSizing: "border-box",
        background: rgb(paint),
        transform: `scale(${1 + swatchPop * 0.25 - (press.swatch ?? 0) * 0.08})`,
      }}
    />
    <div style={at(BASE_BTN)}>
      <Button w={BASE_BTN.w} h={TB} size={28} ring={layer === "inner"} press={press.base ?? 0}>
        Base Layer
      </Button>
    </div>
    <div style={at(OVERLAY_BTN)}>
      <Button w={OVERLAY_BTN.w} h={TB} size={28} ring={layer === "outer"} press={press.overlay ?? 0}>
        Overlay Layer
      </Button>
    </div>
    {[Undo2, Redo2].map((Icon, i) => (
      <div key={i} style={{ ...at({ x: UNDO.x + i * (TB + 10), y: UNDO.y }), opacity: i === 0 && canUndo ? 1 : 0.5 }}>
        <Button w={TB} h={TB}>
          <Icon size={28} strokeWidth={2.6} />
        </Button>
      </div>
    ))}
    <div style={at(SAVE_BTN)}>
      <Button w={SAVE_BTN.w} h={TB} size={28} press={press.save ?? 0}>
        Save Changes
      </Button>
    </div>

    <div style={{ position: "absolute", left: WELL.x - MODAL.x - 3, top: WELL.y - MODAL.y - 3, width: WELL.w, height: WELL.h, display: "flex" }}>
      <CardContent style={{ padding: 0 }}>
        <div style={{ position: "absolute", left: 9, top: 9, width: VIEW3D.w, height: VIEW3D.h, background: "#000" }}>
          <Skin3D pixels={pixels} width={VIEW3D.w} height={VIEW3D.h} {...view3D} />
          <div
            style={{
              position: "absolute",
              left: 14,
              bottom: 12,
              fontFamily: font.minecraft,
              fontSize: 20,
              lineHeight: 1.35,
              color: "rgba(255,255,255,0.6)",
            }}
          >
            <div>Left-drag to paint</div>
            <div>Right-drag to rotate</div>
            <div>Scroll to zoom</div>
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: GRID.x - WELL.x,
            top: GRID.y - WELL.y,
            width: GRID.size,
            height: GRID.size,
            backgroundImage: "repeating-conic-gradient(#9a9a9a 0% 25%, #6e6e6e 0% 50%)",
            backgroundSize: "25% 25%",
          }}
        >
          <SkinTexture pixels={pixels} size={GRID.size} grid activeLayer={layer} />
        </div>
      </CardContent>
    </div>
  </Card>
);
