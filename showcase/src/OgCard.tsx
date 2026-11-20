import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { CAMERA, Lights, PlayerModel } from "./components/Skin3D";
import { Page } from "./components/McUI";
import { SKIN_PIXELS } from "./skins/originals";
import { MERGED } from "./story";
import { color, font } from "./theme";

/**
 * The link-preview card (og:image), 1200x630. The merged skin stands in
 * front of the four skins it was forged from, beside the logo and pitch.
 * Render: npx remotion still src/index.ts OgCard ../client/public/og-image.png
 */
export const OG = { width: 1200, height: 630 } as const;

const SCENE_W = 600;

/** Sources behind the hero: [skin, x, z, yaw], back row first so depth sorts naturally. */
const CREW: [number, number, number, number][] = [
  [0, -34, -60, 0.5],
  [2, 34, -60, -0.5],
  [1, -20, -30, 0.35],
  [3, 20, -30, -0.35],
];

export const OgCard: React.FC = () => (
  <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
    <Page dim={0.35} zoom={1.15} />
    {/* Darken toward the right so the text sits on calm ground. */}
    <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(0,0,0,0) 30%, rgba(0,0,0,0.55) 75%)" }} />
    {/* Forge glow behind the hero. */}
    <div
      style={{
        position: "absolute",
        left: SCENE_W / 2 - 260,
        top: 60,
        width: 520,
        height: 620,
        background: "radial-gradient(ellipse at 50% 70%, rgba(255,170,60,0.55), rgba(255,120,30,0.18) 45%, rgba(0,0,0,0) 70%)",
      }}
    />
    <div style={{ position: "absolute", left: 0, top: 0, width: SCENE_W, height: OG.height }}>
      <ThreeCanvas width={SCENE_W} height={OG.height} flat camera={CAMERA}>
        <Lights />
        <group position={[0, -2, 0]}>
          {CREW.map(([skin, x, z, yaw]) => (
            <group key={skin} position={[x, 0, z]} rotation={[0.08, yaw, 0]}>
              <PlayerModel pixels={SKIN_PIXELS[skin]} walk={0.9} swing={0.25} />
            </group>
          ))}
          <group position={[0, -3, 12]} rotation={[0.1, -0.35, 0]} scale={1.05}>
            <PlayerModel pixels={MERGED} walk={0.7} swing={0.5} headYaw={0.25} />
          </group>
        </group>
      </ThreeCanvas>
    </div>
    <div
      style={{
        position: "absolute",
        left: SCENE_W - 20,
        right: 40,
        top: 0,
        bottom: 0,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 26,
      }}
    >
      <Img src={staticFile("skin-anvil.png")} style={{ width: 560, filter: "drop-shadow(0 10px 18px rgba(0,0,0,0.6))" }} />
      <div
        style={{
          fontFamily: font.minecraft,
          fontSize: 40,
          lineHeight: 1.35,
          textAlign: "center",
          color: color.textWhite,
          textShadow: `3px 3px ${color.textShadow}`,
        }}
      >
        Mix 4 skins into 1.
        <br />
        Paint it in 3D.
      </div>
      <div
        style={{
          fontFamily: font.minecraft,
          fontSize: 30,
          color: color.textWhiteHover,
          textShadow: `3px 3px ${color.textShadow}`,
          background: "rgba(0,0,0,0.45)",
          padding: "8px 18px",
        }}
      >
        skinanvil.mrspinn.ca
      </div>
    </div>
  </AbsoluteFill>
);
