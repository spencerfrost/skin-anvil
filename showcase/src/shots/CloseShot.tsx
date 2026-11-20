import React from "react";
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { Button, Page } from "../components/McUI";
import { Skin3D } from "../components/Skin3D";
import { FINAL } from "../story";
import { MOVE, clamp, color, font, glide } from "../theme";

/**
 * CLOSE, on the song's third phrase: the finished skin walking beside the
 * logo, what it's built with, and where to try it. The picture and the song
 * fade out together over the last three beats.
 */
export const CLOSE_SHOT_BEATS = 16;

const PILLS = ["REACT", "THREE.JS", "100% CLIENT-SIDE"];

export const CloseShot: React.FC<{ beats?: BeatFrames }> = ({ beats = evenBeats() }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const end = B[CLOSE_SHOT_BEATS];
  const k = (at: number, len = MOVE) => interpolate(frame, [at, at + len], [0, 1], { ...clamp, easing: glide });
  const logo = k(B[0], 24);
  const drop = k(B[0], 30);
  const fadeOut = interpolate(frame, [B[CLOSE_SHOT_BEATS - 3], end], [0, 1], clamp);

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <Page dim={0.5} />
      <div style={{ position: "absolute", left: 90 - (1 - drop) * 120, top: 70, width: 640, height: 940, opacity: drop }}>
        <Skin3D pixels={FINAL} width={640} height={940} zoom={1.55} walk={frame * 0.13} swing={0.45} yaw={-0.45 + Math.sin(frame / 70) * 0.3} />
      </div>
      <div style={{ position: "absolute", left: 760, right: 60, top: 0, bottom: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center" }}>
        <Img
          src={staticFile("skin-anvil.png")}
          style={{ width: 1000, transform: `scale(${1.1 - 0.1 * logo})`, opacity: logo, filter: "drop-shadow(0 16px 30px rgba(0,0,0,0.6))" }}
        />
        <div
          style={{
            marginTop: 10,
            fontFamily: font.minecraft,
            fontSize: 38,
            color: color.textWhite,
            background: "rgba(0,0,0,0.5)",
            padding: "8px 18px",
            opacity: k(B[2]),
            transform: `translateY(${(1 - k(B[2])) * 20}px)`,
          }}
        >
          Merge and paint Minecraft skins in the browser.
        </div>
        <div style={{ display: "flex", gap: 22, marginTop: 40 }}>
          {PILLS.map((p, i) => {
            const s = k(B[4 + i]);
            return (
              <div key={p} style={{ opacity: s, transform: `translateY(${(1 - s) * 16}px)` }}>
                <Button w={p.length * 22 + 70} h={68} size={28}>
                  {p}
                </Button>
              </div>
            );
          })}
        </div>
        <div style={{ marginTop: 50, fontFamily: font.minecraft, fontSize: 56, color: color.textWhiteHover, textShadow: `4px 4px ${color.textShadow}`, opacity: k(B[8]), transform: `translateY(${(1 - k(B[8])) * 16}px)` }}>
          skinanvil.mrspinn.ca
        </div>
        <div style={{ marginTop: 16, fontFamily: font.minecraft, fontSize: 32, color: color.textWhite, textShadow: `3px 3px ${color.textShadow}`, opacity: k(B[9]) }}>
          github.com/spencerfrost/skin-anvil
        </div>
      </div>
      <AbsoluteFill style={{ background: "#000", opacity: fadeOut }} />
    </AbsoluteFill>
  );
};
