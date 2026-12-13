import { ThreeCanvas } from "@remotion/three";
import React, { useMemo } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { CAMERA, Lights, PartPose, PlayerModel } from "./components/Skin3D";
import { useExampleSkin } from "./skins/example";
import { Part } from "./skins/layout";
import { Pixels, SIZE, toImageData } from "./skins/pixels";
import { font } from "./theme";

/**
 * The link-preview card (og:image), 1200x630. The app's "Try an Example" mix hangs in an
 * exploded "being forged" pose over a field of its own texture, beside the
 * logo and the pitch.
 * Render: npx remotion still src/index.ts OgCard out/og.png, then convert to ../client/public/og-image.jpg
 */
export const OG = { width: 1200, height: 630 } as const;

/**
 * Minecraft's text colours: each draws a hard shadow one GUI pixel down-right
 * in the same colour at quarter brightness.
 */
const mc = {
  white: "#fcfcfc",
  whiteShadow: "#3f3f3f",
  gray: "#d0d0d0",
  grayShadow: "#343434",
  /** The title screen's splash text. */
  yellow: "#ffff55",
  yellowShadow: "#3f3f15",
};
const hard = (px: number, c: string) => `${px}px ${px}px 0 ${c}`;

const ink = {
  iron: "#2f2a2b",
  ember: "#ff8a2a",
  hot: "#ffd36b",
};

/** Exploded view: each limb pulled a little off the body, overlays riding along. */
const EXPLODE: Partial<Record<Part, PartPose>> = (() => {
  const o: Record<string, [number, number, number]> = {
    Head: [0, 2.6, 0],
    Hat: [0, 2.6, 0],
    "Right Arm": [-2.4, 0.6, 0],
    "Right Sleeve": [-2.4, 0.6, 0],
    "Left Arm": [2.4, 0.6, 0],
    "Left Sleeve": [2.4, 0.6, 0],
    "Right Leg": [-0.7, -2.4, 0],
    "Right Pant": [-0.7, -2.4, 0],
    "Left Leg": [0.7, -2.4, 0],
    "Left Pant": [0.7, -2.4, 0],
  };
  return Object.fromEntries(Object.entries(o).map(([k, offset]) => [k, { offset }]));
})();

const dataUrl = (p: Pixels) => {
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  c.getContext("2d")!.putImageData(toImageData(p), 0, 0);
  return c.toDataURL();
};

const SCENE = { x: 30, w: 520 };

export const OgCard: React.FC = () => {
  const skin = useExampleSkin();
  const texture = useMemo(() => skin && dataUrl(skin), [skin]);
  if (!skin) return null;

  return (
    <AbsoluteFill style={{ background: ink.iron, overflow: "hidden" }}>
      {/* The merged skin's own texture as a pixel field, faded into the iron. */}
      <AbsoluteFill
        style={{
          backgroundImage: `url(${texture})`,
          backgroundSize: `${SIZE * 14}px ${SIZE * 14}px`,
          backgroundPosition: "-120px -160px",
          imageRendering: "pixelated",
          opacity: 0.13,
          filter: "saturate(0.5)",
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at 24% 60%, rgba(47,42,43,0) 0%, rgba(47,42,43,0.55) 40%, ${ink.iron} 72%)`,
        }}
      />
      {/* Heat rising from below the hero. */}
      <div
        style={{
          position: "absolute",
          left: SCENE.x + SCENE.w / 2 - 300,
          top: 250,
          width: 600,
          height: 520,
          background: `radial-gradient(ellipse at 50% 75%, rgba(255,138,42,0.7), rgba(255,138,42,0.2) 42%, rgba(255,138,42,0) 68%)`,
        }}
      />
      <div style={{ position: "absolute", left: SCENE.x, top: 0, width: SCENE.w, height: OG.height }}>
        <ThreeCanvas width={SCENE.w} height={OG.height} flat camera={CAMERA}>
          <Lights />
          <directionalLight position={[-30, -40, 30]} intensity={1.6} color={ink.ember} />
          <group position={[0, -0.5, 0]} rotation={[0.16, -0.62, 0]} scale={1.08}>
            <PlayerModel pixels={skin} walk={0.55} swing={0.35} headYaw={0.22} poses={EXPLODE} armSwing={1.2} />
          </group>
        </ThreeCanvas>
      </div>

      <div
        style={{
          position: "absolute",
          left: 590,
          right: 64,
          top: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          fontFamily: font.minecraft,
        }}
      >
        <div style={{ position: "relative", width: 530, marginLeft: -10 }}>
          <Img src={staticFile("skin-anvil.png")} style={{ width: 530, filter: "drop-shadow(0 8px 14px rgba(0,0,0,0.5))" }} />
          {/* Splash text, tilted off the logo's corner like the title screen's. */}
          <div
            style={{
              position: "absolute",
              right: -66,
              bottom: 26,
              transform: "rotate(-18deg) scale(1.04)",
              transformOrigin: "center",
              fontSize: 26,
              whiteSpace: "nowrap",
              color: mc.yellow,
              textShadow: hard(3, mc.yellowShadow),
            }}
          >
            Free in your browser!
          </div>
        </div>
        <div style={{ marginTop: 30, fontSize: 64, lineHeight: 1.15, color: mc.white, textShadow: hard(6, mc.whiteShadow) }}>
          Mix and match
          <br />
          Minecraft skins.
        </div>
        <div style={{ marginTop: 22, fontSize: 24, lineHeight: 1.5, color: mc.gray, textShadow: hard(3, mc.grayShadow), maxWidth: 520 }}>
          Pick each body part, paint right on the 3D model, then download your skin.
        </div>
      </div>
      {/* A hot seam along the bottom edge, like metal fresh off the anvil. */}
      <div style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 6, background: `linear-gradient(90deg, ${ink.ember}, ${ink.hot} 50%, ${ink.ember})` }} />
    </AbsoluteFill>
  );
};
