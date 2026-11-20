import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import { Skin3D } from "../components/Skin3D";
import { SkinTexture } from "../components/SkinCanvas";
import { SKIN_PIXELS } from "../skins/originals";

/** Dev check: each original skin in 3D (front and turned) and as a texture. */
export const SkinSheet: React.FC = () => {
  const frame = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: "#222", flexDirection: "row", flexWrap: "wrap" }}>
      {SKIN_PIXELS.map((p, i) => (
        <div key={i} style={{ width: 480, display: "flex", flexDirection: "column", alignItems: "center" }}>
          <Skin3D pixels={p} width={480} height={360} yaw={frame * 0.05} zoom={1.4} />
          <Skin3D pixels={p} width={480} height={360} yaw={Math.PI * 0.75} zoom={1.4} />
          <SkinTexture pixels={p} size={320} background="checker" />
        </div>
      ))}
    </AbsoluteFill>
  );
};
