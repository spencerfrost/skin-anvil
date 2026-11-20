import React, { useLayoutEffect, useRef } from "react";
import { Part, TEXTURE_REGIONS, isOverlay } from "../skins/layout";
import { Pixels, SIZE, toImageData } from "../skins/pixels";

const sourceCanvas = (p: Pixels) => {
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  c.getContext("2d")!.putImageData(toImageData(p), 0, 0);
  return c;
};

interface TextureProps {
  pixels: Pixels;
  size: number;
  /** The editor's pixel grid (TextureCanvas2D). */
  grid?: boolean;
  /** Dim everything outside this layer, like the editor. */
  activeLayer?: "inner" | "outer";
  /** Transparent pixels on white (the 2D Skin Texture card) or a checkerboard. */
  background?: "white" | "checker" | "none";
  style?: React.CSSProperties;
}

/** The whole 64x64 texture, pixelated. */
export const SkinTexture: React.FC<TextureProps> = ({ pixels, size, grid, activeLayer, background = "none", style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    const k = size / SIZE;
    ctx.clearRect(0, 0, size, size);
    if (background === "white") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, size, size);
    }
    if (background === "checker") {
      for (let y = 0; y < SIZE; y++)
        for (let x = 0; x < SIZE; x++) {
          ctx.fillStyle = (x + y) % 2 ? "#3a3a3a" : "#2e2e2e";
          ctx.fillRect(x * k, y * k, k, k);
        }
    }
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sourceCanvas(pixels), 0, 0, size, size);
    if (activeLayer) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, size, size);
      for (const [part, r] of Object.entries(TEXTURE_REGIONS) as [Part, (typeof TEXTURE_REGIONS)[Part]][]) {
        if ((activeLayer === "outer") === isOverlay(part)) ctx.rect(r.x * k + r.w * k, r.y * k, -r.w * k, r.h * k);
      }
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fill("evenodd");
      ctx.restore();
    }
    if (grid) {
      ctx.strokeStyle = "rgba(0,0,0,0.25)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i <= SIZE; i++) {
        ctx.moveTo(Math.round(i * k) + 0.5, 0);
        ctx.lineTo(Math.round(i * k) + 0.5, size);
        ctx.moveTo(0, Math.round(i * k) + 0.5);
        ctx.lineTo(size, Math.round(i * k) + 0.5);
      }
      ctx.stroke();
    }
  }, [pixels, size, grid, activeLayer, background]);
  return <canvas ref={ref} width={size} height={size} style={{ display: "block", width: size, height: size, ...style }} />;
};

/** Where PartSelector draws each part's front face (its 256x128 canvas, before the overlay's +128 offset). */
const FRONT: { part: Part; sx: number; sy: number; sw: number; sh: number; dx: number; dy: number; dw: number; dh: number }[] = [
  { part: "Head", sx: 8, sy: 8, sw: 8, sh: 8, dx: 16, dy: 0, dw: 32, dh: 32 },
  { part: "Body", sx: 20, sy: 20, sw: 8, sh: 12, dx: 16, dy: 32, dw: 32, dh: 48 },
  { part: "Left Arm", sx: 36, sy: 52, sw: 4, sh: 12, dx: 48, dy: 32, dw: 16, dh: 48 },
  { part: "Right Arm", sx: 44, sy: 20, sw: 4, sh: 12, dx: 0, dy: 32, dw: 16, dh: 48 },
  { part: "Left Leg", sx: 20, sy: 52, sw: 4, sh: 12, dx: 32, dy: 80, dw: 16, dh: 48 },
  { part: "Right Leg", sx: 4, sy: 20, sw: 4, sh: 12, dx: 16, dy: 80, dw: 16, dh: 48 },
  { part: "Hat", sx: 40, sy: 8, sw: 8, sh: 8, dx: 16, dy: 0, dw: 32, dh: 32 },
  { part: "Jacket", sx: 20, sy: 36, sw: 8, sh: 12, dx: 16, dy: 32, dw: 32, dh: 48 },
  { part: "Left Sleeve", sx: 52, sy: 52, sw: 4, sh: 12, dx: 48, dy: 32, dw: 16, dh: 48 },
  { part: "Right Sleeve", sx: 44, sy: 36, sw: 4, sh: 12, dx: 0, dy: 32, dw: 16, dh: 48 },
  { part: "Left Pant", sx: 4, sy: 52, sw: 4, sh: 12, dx: 32, dy: 80, dw: 16, dh: 48 },
  { part: "Right Pant", sx: 4, sy: 36, sw: 4, sh: 12, dx: 16, dy: 80, dw: 16, dh: 48 },
];

/** PartSelector's canvas offsets: base figure at x=32, overlay figure at x=160. */
export const partBox = (part: Part) => {
  const f = FRONT.find((e) => e.part === part)!;
  const ox = isOverlay(part) ? 160 : 32;
  return { x: ox + f.dx, y: f.dy, w: f.dw, h: f.dh };
};

export const SELECTOR_W = 256;
export const SELECTOR_H = 128;

/**
 * PartSelector: the skin's base figure and overlay figure side by side, with
 * an orange glow on every part this skin supplies. `scale` maps its 256x128
 * canvas to the video.
 */
export const PartSelectorView: React.FC<{
  pixels: Pixels;
  selected: Part[];
  hovered?: Part | null;
  scale: number;
  /** 0..1 per part: a flash on a part the moment it's picked. */
  flash?: Partial<Record<Part, number>>;
}> = ({ pixels, selected, hovered, scale, flash = {} }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = SELECTOR_W * scale;
  const h = SELECTOR_H * scale;
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    const src = sourceCanvas(pixels);
    for (const f of FRONT) {
      const ox = isOverlay(f.part) ? 160 : 32;
      ctx.drawImage(src, f.sx, f.sy, f.sw, f.sh, (ox + f.dx) * scale, f.dy * scale, f.dw * scale, f.dh * scale);
    }
    for (const part of selected) {
      const b = partBox(part);
      ctx.save();
      ctx.strokeStyle = "orange";
      ctx.lineWidth = 2 * scale;
      ctx.shadowColor = "orange";
      ctx.shadowBlur = 10 * scale;
      ctx.strokeRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
      ctx.restore();
    }
    for (const [part, k] of Object.entries(flash) as [Part, number][]) {
      if (!k) continue;
      const b = partBox(part);
      ctx.fillStyle = `rgba(255, 200, 80, ${0.6 * k})`;
      ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }
    if (hovered) {
      const b = partBox(hovered);
      ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
      ctx.fillRect(b.x * scale, b.y * scale, b.w * scale, b.h * scale);
    }
  }, [pixels, selected, hovered, scale, w, h, flash]);
  return <canvas ref={ref} width={w} height={h} style={{ display: "block", width: w, height: h }} />;
};

/** A skin's front view as a flat 16x32 figure (base with overlay on top), pixelated at `scale`. */
export const FigureFront: React.FC<{ pixels: Pixels; scale: number; style?: React.CSSProperties }> = ({ pixels, scale, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  const w = 64 * scale;
  const h = 128 * scale;
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    const src = sourceCanvas(pixels);
    const order = [...FRONT.filter((f) => !isOverlay(f.part)), ...FRONT.filter((f) => isOverlay(f.part))];
    for (const f of order) ctx.drawImage(src, f.sx, f.sy, f.sw, f.sh, f.dx * scale, f.dy * scale, f.dw * scale, f.dh * scale);
  }, [pixels, scale, w, h]);
  return <canvas ref={ref} width={w} height={h} style={{ display: "block", width: w, height: h, ...style }} />;
};

/** One part's front face (as PartSelector draws it), stretched to w x h. */
export const PartFront: React.FC<{ pixels: Pixels; part: Part; w: number; h: number; style?: React.CSSProperties }> = ({ pixels, part, w, h, style }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current!.getContext("2d")!;
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = false;
    const f = FRONT.find((e) => e.part === part)!;
    ctx.drawImage(sourceCanvas(pixels), f.sx, f.sy, f.sw, f.sh, 0, 0, w, h);
  }, [pixels, part, w, h]);
  return <canvas ref={ref} width={Math.max(1, Math.round(w))} height={Math.max(1, Math.round(h))} style={{ display: "block", width: w, height: h, ...style }} />;
};
