import { ThreeCanvas } from "@remotion/three";
import React from "react";
import { AbsoluteFill, Easing, Img, interpolate, staticFile, useCurrentFrame } from "remotion";
import { BeatFrames, evenBeats } from "../beats";
import { Page } from "../components/McUI";
import { CAMERA, Lights, PartPose, PlayerModel } from "../components/Skin3D";
import { PARTS, Part } from "../skins/layout";
import { SKIN_PIXELS } from "../skins/originals";
import { MERGED, selectionAfter, MIX_CLICKS } from "../story";
import { MOVE, clamp, color, font, glide } from "../theme";

/**
 * OPEN, over the last two bars of the song's piano intro: the four skins walk on one at a
 * time in the app's Minecraft landscape, diagonally from the back as if out
 * of the wings, and line up facing the camera. They start to vibrate, then in
 * the beat before the drop the parts each one gives to the final skin fly to
 * the centre (the rest shrink away) and lock together into the merged
 * character exactly as the drums come in, with the logo. Because the app's
 * merge is a straight copy of each part from its source skin, the assembled
 * pieces are the merged skin. Then it dissolves into LOAD.
 */
export const OPEN_SHOT_BEATS = 12;
/** The beat the merge lands and the logo comes in on: the drums' entrance. */
export const OPEN_LOGO_BEAT = 8;

/** World scale and the vertical offset that puts the row's feet near the bottom of the frame. */
const ZOOM = 0.95;
const FLOOR_Y = -8.8;
/**
 * Walk: leg swing (radians) and the stride it gives. One full stride per
 * beat at full pace. The phase follows distance walked and the swing follows
 * speed, so feet never slide; each path is a whole number of steps, so the
 * walk ends with the feet together.
 */
const SWING = 0.8;
const STRIDE = 4 * 12 * Math.sin(SWING);
/** Frames for the last step's slow-down. */
const BRAKE = 10;

interface Walker {
  skin: number;
  /** Start, off to the side at the back of the scene, and the slot in the row (x, z). */
  from: [number, number];
  to: number;
  /** Beat it starts walking on. */
  enter: number;
}
/** Each walks on diagonally from the back, like out of the wings; inner slots first, so paths never cross. */
const CAST: Walker[] = [
  { skin: 0, from: [-90, -70], to: -9, enter: 0 },
  { skin: 1, from: [90, -70], to: 9, enter: 1 },
  { skin: 2, from: [-90, -55], to: -27, enter: 2 },
  { skin: 3, from: [90, -55], to: 27, enter: 3 },
];

/** Which skin each part of the merged character comes from (the selection after MIX). */
const FINAL_SELECTION = selectionAfter(MIX_CLICKS.length);

/** When each source's parts fly in, relative to the drop: legs, body, arms, then the head lands on it. */
const FLIGHT: Record<number, [number, number]> = { 3: [-20, -8], 0: [-17, -5], 2: [-14, -3], 1: [-12, 0] };
const SHRINK: [number, number] = [-22, -12];
/** They vibrate, building, before coming apart (frames relative to the drop). */
const BUZZ: [number, number, number] = [-40, -22, -12];

const Shadow: React.FC<{ opacity: number; radius?: number }> = ({ opacity, radius = 6 }) => (
  <mesh position={[0, -16, 0]} rotation={[-Math.PI / 2, 0, 0]}>
    <circleGeometry args={[radius, 32]} />
    <meshBasicMaterial color="#000" transparent opacity={opacity} depthWrite={false} />
  </mesh>
);

export const OpenShot: React.FC<{ beats?: BeatFrames }> = ({ beats = evenBeats() }) => {
  const frame = useCurrentFrame();
  const B = beats;
  const D = B[OPEN_LOGO_BEAT];
  const merged = frame >= D;

  const beat = B[1] - B[0];
  const speed = STRIDE / beat;
  const walkers = CAST.map((c) => {
    const t = frame - B[c.enter];
    const dx = c.to - c.from[0];
    const dz = -c.from[1];
    const dist = Math.hypot(dx, dz);
    // Full pace, then the last step brakes linearly to a stop over BRAKE frames.
    const cruise = (dist - (speed * BRAKE) / 2) / speed;
    const tc = Math.max(0, t);
    const s =
      tc <= cruise
        ? tc * speed
        : Math.min(dist, cruise * speed + speed * Math.min(tc - cruise, BRAKE) - (speed * Math.min(tc - cruise, BRAKE) ** 2) / (2 * BRAKE));
    const v = tc <= cruise ? 1 : Math.max(0, 1 - (tc - cruise) / BRAKE);
    // A whole number of half-strides along the path, so the last step lands with the feet together.
    const halfSteps = Math.max(1, Math.round(dist / (STRIDE / 2)));
    const phase = (s / dist) * halfSteps * Math.PI;
    const k = s / dist;
    const heading = Math.atan2(dx, dz);
    const turn = interpolate(t, [cruise - 6, cruise + BRAKE + 8], [0, 1], { ...clamp, easing: glide });
    // A building buzz: fast deterministic jitter, peaking as the parts break off.
    const buzz = interpolate(frame, [D + BUZZ[0], D + BUZZ[1], D + BUZZ[2]], [0, 1, 0], clamp) ** 1.5;
    const jx = Math.sin(frame * 2.7 + c.skin * 1.9) * 0.55 * buzz;
    const jy = Math.sin(frame * 3.4 + c.skin * 0.7) * 0.3 * buzz;
    const jr = Math.sin(frame * 2.2 + c.skin * 2.3) * 0.035 * buzz;
    return {
      ...c,
      jitter: [jx, jy, jr] as [number, number, number],
      x: c.from[0] + dx * k,
      z: c.from[1] + dz * k,
      yaw: heading * (1 - turn),
      // Heads look toward the camera before the body turns.
      headYaw: -heading * 0.55 * (1 - turn),
      swing: SWING * v,
      walk: phase,
      bob: Math.abs(Math.sin(phase)) * 1.1 * v,
      roll: Math.sin(phase) * 0.06 * v,
      visible: t >= 0,
    };
  });

  // The merge: each source's chosen parts arc to the centre; the rest shrink away.
  const posesFor = (w: (typeof walkers)[number]) => {
    const poses: Partial<Record<Part, PartPose>> = {};
    const [f0, f1] = FLIGHT[w.skin];
    const fly = interpolate(frame, [D + f0, D + f1], [0, 1], { ...clamp, easing: glide });
    const shrink = interpolate(frame, [D + SHRINK[0], D + SHRINK[1]], [1, 0], { ...clamp, easing: glide });
    for (const part of PARTS) {
      if (FINAL_SELECTION[part] === w.skin) {
        const arc = Math.sin(fly * Math.PI);
        poses[part] = { offset: [-w.x * fly, arc * 6, arc * 10], flash: arc * 0.8 };
      } else {
        poses[part] = shrink > 0 ? { scale: shrink } : { visible: false };
      }
    }
    return poses;
  };

  const land = interpolate(frame - D, [0, 24], [1, 0], clamp);
  const logoIn = interpolate(frame, [D, D + 20], [0, 1], { ...clamp, easing: glide });
  const tag = interpolate(frame, [B[10], B[10] + MOVE], [0, 1], { ...clamp, easing: glide });
  const glow = interpolate(frame - D, [0, 3, 22], [0, 0.14, 0], clamp);
  const shadowFade = interpolate(frame, [D + SHRINK[0], D - 4], [0.28, 0], clamp);
  const push = 1.06 + frame * 0.00012 + land * 0.012;

  return (
    <AbsoluteFill style={{ overflow: "hidden", background: "#000" }}>
      <AbsoluteFill style={{ transform: `scale(${push})` }}>
        <Page dim={0.12} zoom={1} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: "radial-gradient(ellipse at 50% 40%, transparent 40%, rgba(0,0,0,0.45))" }} />
      <AbsoluteFill>
        <ThreeCanvas width={1920} height={1080} flat camera={CAMERA}>
          <Lights />
          <group scale={ZOOM} position={[0, FLOOR_Y, 0]} rotation={[0.1, 0, 0]}>
            {!merged &&
              walkers
                .filter((w) => w.visible)
                .map((w) => (
                  <group key={w.skin} position={[w.x, 0, w.z]}>
                    <group rotation={[0, w.yaw, w.roll + w.jitter[2]]} position={[w.jitter[0], w.bob + w.jitter[1], 0]}>
                      <PlayerModel
                        pixels={SKIN_PIXELS[w.skin]}
                        walk={w.walk}
                        swing={w.swing}
                        armSwing={1.15}
                        headYaw={w.headYaw}
                        poses={posesFor(w)}
                      />
                    </group>
                    <Shadow opacity={shadowFade} />
                  </group>
                ))}
            {merged && (
              <group rotation={[0, Math.sin((frame - D) / 50) * 0.25, 0]}>
                <PlayerModel
                  pixels={MERGED}
                  poses={Object.fromEntries(PARTS.map((p) => [p, { flash: land * 0.8, scale: 1 + land * 0.04 }]))}
                />
                <Shadow opacity={0.28 * (1 - land)} />
              </group>
            )}
          </group>
        </ThreeCanvas>
      </AbsoluteFill>
      {merged && (
        <div
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            top: 28,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            opacity: logoIn,
            transform: `translateY(${(1 - logoIn) * -30}px) scale(${1.08 - 0.08 * logoIn})`,
          }}
        >
          <Img src={staticFile("skin-anvil.png")} style={{ width: 840, filter: "drop-shadow(0 16px 30px rgba(0,0,0,0.55))" }} />
          <div
            style={{
              marginTop: 4,
              fontFamily: font.minecraft,
              fontSize: 36,
              color: color.textWhite,
              background: "rgba(0,0,0,0.5)",
              padding: "6px 16px",
              opacity: tag,
              transform: `translateY(${(1 - tag) * 16}px)`,
            }}
          >
            Merge and paint Minecraft skins.
          </div>
        </div>
      )}
      <AbsoluteFill style={{ background: "#fff", opacity: glow }} />
    </AbsoluteFill>
  );
};
