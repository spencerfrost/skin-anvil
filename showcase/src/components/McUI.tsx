import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { color, font } from "../theme";

/**
 * The app's Minecraft GUI pieces (client/src/components/ui), redrawn at video
 * size. `u` is one GUI pixel: the app draws its bevels in 2px steps.
 */
export const U = 3;

/** The page: the blurred Minecraft landscape behind everything (bg-minecraft). */
export const Page: React.FC<{ zoom?: number; dim?: number }> = ({ zoom = 1.08, dim = 0.15 }) => (
  <AbsoluteFill style={{ background: "#7aa6d8", overflow: "hidden" }}>
    <Img
      src={staticFile("minecraft-bg.jpg")}
      style={{ width: "100%", height: "100%", objectFit: "cover", transform: `scale(${zoom})` }}
    />
    <AbsoluteFill style={{ background: `rgba(0,0,0,${dim})` }} />
  </AbsoluteFill>
);

interface CardProps {
  x?: number;
  y?: number;
  w: number;
  h?: number;
  u?: number;
  style?: React.CSSProperties;
  children?: React.ReactNode;
}

/** Card: light grey panel, white top-left bevel, dark bottom-right, black outline. */
export const Card: React.FC<CardProps> = ({ x, y, w, h, u = U, style, children }) => (
  <div
    style={{
      position: x === undefined ? "relative" : "absolute",
      left: x,
      top: y,
      width: w,
      height: h,
      background: color.card,
      border: `${u}px solid ${color.black}`,
      boxShadow: `inset ${2 * u}px ${2 * u}px 0 ${color.white}, inset -${2 * u}px -${2 * u}px 0 ${color.gray}`,
      padding: `${3 * u}px ${4 * u}px ${4 * u}px`,
      boxSizing: "border-box",
      display: "flex",
      flexDirection: "column",
      ...style,
    }}
  >
    {children}
  </div>
);

export const CardHeader: React.FC<{ children: React.ReactNode; u?: number }> = ({ children, u = U }) => (
  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 2 * u, gap: 4 * u }}>
    {children}
  </div>
);

export const CardTitle: React.FC<{ children: React.ReactNode; size?: number }> = ({ children, size = 36 }) => (
  <div style={{ fontFamily: font.minecraft, fontSize: size, color: color.textGray, lineHeight: 1.1, display: "flex", alignItems: "center", gap: 12 }}>
    {children}
  </div>
);

/** CardContent: the sunken grey well (bg-input with a gray/white inset bevel). */
export const CardContent: React.FC<{ children?: React.ReactNode; u?: number; bg?: string; style?: React.CSSProperties }> = ({
  children,
  u = U,
  bg = color.input,
  style,
}) => (
  <div
    style={{
      background: bg,
      boxShadow: `inset ${u}px ${u}px 0 ${color.gray}, inset -${u}px -${u}px 0 ${color.white}`,
      padding: 3 * u,
      flex: 1,
      position: "relative",
      boxSizing: "border-box",
      ...style,
    }}
  >
    {children}
  </div>
);

interface ButtonProps {
  children: React.ReactNode;
  w?: number;
  h?: number;
  u?: number;
  size?: number;
  /** 0..1: the hover tint the app shows under the cursor. */
  hover?: number;
  /** 0..1: pressed (scale dip + active bevel). */
  press?: number;
  ring?: boolean;
  style?: React.CSSProperties;
}

/** The stone Minecraft button (mc-button + mc-button-title). */
export const Button: React.FC<ButtonProps> = ({ children, w, h = 72, u = U, size = 32, hover = 0, press = 0, ring, style }) => (
  <div
    style={{
      position: "relative",
      width: w,
      height: h,
      border: `${u}px solid ${color.black}`,
      backgroundImage: `url(${staticFile("minecraft-btn.jpg")})`,
      backgroundSize: "100% 100%",
      imageRendering: "pixelated",
      overflow: "hidden",
      transform: `scale(${1 - press * 0.08})`,
      outline: ring ? `${2 * u}px solid ${color.ring}` : undefined,
      outlineOffset: ring ? u : undefined,
      flexShrink: 0,
      boxSizing: "border-box",
      ...style,
    }}
  >
    <div
      style={{
        position: "absolute",
        inset: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 10,
        padding: `0 ${8 * u}px ${u}px`,
        background: hover > 0 ? `rgba(100,100,255,${0.45 * hover})` : undefined,
        boxShadow:
          press > 0.5
            ? `inset -${u}px -${1.5 * u}px rgba(0,0,0,0.2), inset ${u}px ${u}px rgba(255,255,255,0.3)`
            : `inset -${u}px -${1.5 * u}px rgba(0,0,0,0.4), inset ${u}px ${u}px rgba(255,255,255,0.7)`,
        fontFamily: font.minecraft,
        fontSize: size,
        whiteSpace: "nowrap",
        color: hover > 0.5 ? color.textWhiteHover : color.textWhite,
        textShadow: `${u}px ${u}px rgba(0,0,0,0.5)`,
      }}
    >
      {children}
    </div>
  </div>
);

/** The text input (bg-input, inset bevel, white Minecraft text). */
export const Input: React.FC<{ text: string; placeholder: string; caret?: boolean; u?: number; size?: number; h?: number }> = ({
  text,
  placeholder,
  caret,
  u = U,
  size = 30,
  h = 72,
}) => (
  <div
    style={{
      flex: 1,
      height: h,
      background: color.input,
      boxShadow: `inset ${u}px ${u}px 0 ${color.gray}, inset -${u}px -${u}px 0 ${color.white}`,
      display: "flex",
      alignItems: "center",
      padding: `0 ${4 * u}px`,
      fontFamily: font.minecraft,
      fontSize: size,
      color: text ? color.textWhite : "rgba(255,255,255,0.7)",
      textShadow: text ? `${u * 0.7}px ${u * 0.7}px ${color.textShadow}` : undefined,
      whiteSpace: "nowrap",
      overflow: "hidden",
      boxSizing: "border-box",
    }}
  >
    {text || placeholder}
    {caret && <span style={{ width: u, height: size * 1.05, background: color.textWhite, marginLeft: 4 }} />}
  </div>
);

/** The pointer: a plain arrow cursor at (x, y), its tip on the point. */
export const Cursor: React.FC<{ x: number; y: number; scale?: number; opacity?: number }> = ({ x, y, scale = 1, opacity = 1 }) => (
  <svg
    width={44}
    height={60}
    viewBox="0 0 22 30"
    style={{ position: "absolute", left: x - 3, top: y - 2, transform: `scale(${scale})`, transformOrigin: "3px 2px", opacity, filter: "drop-shadow(0 4px 6px rgba(0,0,0,0.45))", zIndex: 50 }}
  >
    <path d="M2 1 L2 24 L8 18.5 L12 28 L16 26.3 L12 17 L20 17 Z" fill="#fff" stroke="#000" strokeWidth={1.6} strokeLinejoin="round" />
  </svg>
);

/** A click ring under the cursor, `t` frames after the click. */
export const ClickRing: React.FC<{ x: number; y: number; t: number }> = ({ x, y, t }) => {
  if (t < 0 || t > 14) return null;
  const k = t / 14;
  return (
    <div
      style={{
        position: "absolute",
        left: x - 50,
        top: y - 50,
        width: 100,
        height: 100,
        borderRadius: 50,
        border: `5px solid ${color.textWhiteHover}`,
        transform: `scale(${0.3 + k * 1.1})`,
        opacity: 1 - k,
        zIndex: 49,
      }}
    />
  );
};
