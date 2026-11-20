import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { clamp, color, font, glide } from "../theme";

interface HeadlineProps {
  text: string;
  /** Frame it starts to come in, and the frame it starts to leave. */
  at: number;
  out: number;
  size?: number;
  y?: number;
  /** A dark band behind the text, so it reads over busy UI. */
  band?: boolean;
}

const IN = 12;
const OUT = 10;

/** A headline in the app's Minecraft font: drifts up and settles in, drifts on and fades out. */
export const Headline: React.FC<HeadlineProps> = ({ text, at, out, size = 130, y = 540, band = true }) => {
  const frame = useCurrentFrame();
  if (frame < at || frame > out + OUT) return null;
  const inK = interpolate(frame, [at, at + IN], [0, 1], { ...clamp, easing: glide });
  const outK = interpolate(frame, [out, out + OUT], [0, 1], { ...clamp, easing: glide });
  const shadow = Math.round(size / 18);
  const vis = inK * (1 - outK);
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        transform: "translateY(-50%)",
        display: "flex",
        justifyContent: "center",
        zIndex: 40,
      }}
    >
      {band && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: "50%",
            height: size * 1.9,
            marginTop: -size * 0.95,
            background: `rgba(0,0,0,${0.55 * vis})`,
          }}
        />
      )}
      <div
        style={{
          position: "relative",
          fontFamily: font.minecraft,
          fontSize: size,
          lineHeight: 1,
          color: color.textWhite,
          textShadow: `${shadow}px ${shadow}px 0 ${color.textShadow}`,
          whiteSpace: "nowrap",
          opacity: vis,
          transform: `translateY(${(1 - inK) * 40 - outK * 30}px) scale(${1.04 - 0.04 * inK})`,
        }}
      >
        {text}
      </div>
    </div>
  );
};
