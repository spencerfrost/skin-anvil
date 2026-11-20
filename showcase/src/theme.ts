import { loadFont } from "@remotion/fonts";
import { Easing, staticFile } from "remotion";

/** The app's Minecraft UI tokens (client/tailwind.config.js, client/src/styles). */
export const color = {
  btn: "#999999",
  btnHover: "rgba(100, 100, 255, 0.45)",
  textWhite: "#FCFCFC",
  textWhiteHover: "#FFFFA0",
  textGray: "#3f3f3f",
  card: "#c6c6c6",
  input: "#8b8b8b",
  inputHover: "#aaaaaa",
  gray: "#555555",
  white: "#ffffff",
  black: "#000000",
  /** PartSelector's selection glow. */
  select: "orange",
  /** The toolbar's active ring (ring-yellow-300). */
  ring: "#fde047",
  textShadow: "#3e3e3e",
};

const MINECRAFT = "MinecraftRegular";
loadFont({ family: MINECRAFT, url: staticFile("MinecraftRegular.otf") });

export const font = { minecraft: MINECRAFT };

export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/**
 * The video's ease: a gentle in-out with a long settle, for the lo-fi cut.
 * (The snappy cuts used Easing.bezier(0.6, 0, 0.15, 1) over 6-frame moves.)
 */
export const glide = Easing.bezier(0.45, 0, 0.2, 1);
/** Frames for a move or an entrance: about two-thirds of a beat at 89 bpm. */
export const MOVE = 14;
