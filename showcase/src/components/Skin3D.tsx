import { ThreeCanvas } from "@remotion/three";
import React, { useLayoutEffect, useMemo } from "react";
import * as THREE from "three";
import { BOXES, Face, Part } from "../skins/layout";
import { Pixels, SIZE, toImageData } from "../skins/pixels";

/**
 * The skin on a Minecraft player model, like the app's skinview3d viewers.
 * Boxes are built in skin pixels (1 unit = 1 texel) with each face's UVs on
 * its rectangle of the 64x64 texture; overlays are inflated a little and
 * alpha-tested, like skinview3d's outer layer.
 */

// BoxGeometry face order: +x, -x, +y, -y, +z, -z. The player faces +z, so +x is their left.
const GEOMETRY_FACES: Face[] = ["left", "right", "top", "bottom", "front", "back"];

const faceUV = (box: (typeof BOXES)[Part], face: Face) => {
  const { u, v, w, h, d } = box;
  const r =
    face === "top"
      ? { x: u + d, y: v, w, h: d }
      : face === "bottom"
        ? { x: u + d + w, y: v, w, h: d }
        : face === "right"
          ? { x: u, y: v + d, w: d, h }
          : face === "front"
            ? { x: u + d, y: v + d, w, h }
            : face === "left"
              ? { x: u + d + w, y: v + d, w: d, h }
              : { x: u + 2 * d + w, y: v + d, w, h };
  return r;
};

const geometryFor = (part: Part, inflate: number) => {
  const box = BOXES[part];
  const g = new THREE.BoxGeometry(box.w + inflate, box.h + inflate, box.d + inflate);
  const uv = g.getAttribute("uv") as THREE.BufferAttribute;
  GEOMETRY_FACES.forEach((face, i) => {
    const r = faceUV(box, face);
    const u0 = r.x / SIZE;
    const u1 = (r.x + r.w) / SIZE;
    let vTop = 1 - r.y / SIZE;
    let vBot = 1 - (r.y + r.h) / SIZE;
    if (face === "bottom") [vTop, vBot] = [vBot, vTop];
    uv.setXY(i * 4 + 0, u0, vTop);
    uv.setXY(i * 4 + 1, u1, vTop);
    uv.setXY(i * 4 + 2, u0, vBot);
    uv.setXY(i * 4 + 3, u1, vBot);
  });
  uv.needsUpdate = true;
  return g;
};

export const textureFrom = (p: Pixels) => {
  const c = document.createElement("canvas");
  c.width = SIZE;
  c.height = SIZE;
  c.getContext("2d")!.putImageData(toImageData(p), 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Per-part animation: scale pops, offsets (exploded overlays), visibility. */
export interface PartPose {
  scale?: number;
  offset?: [number, number, number];
  visible?: boolean;
  /** 0..1: a white flash on the part. */
  flash?: number;
}

interface LimbSpec {
  base: Part;
  overlay: Part;
  /** Pivot (shoulder/hip/neck) and the box centre's offset from it. */
  pivot: [number, number, number];
  center: [number, number, number];
  inflate: [number, number];
}

const LIMBS: LimbSpec[] = [
  { base: "Head", overlay: "Hat", pivot: [0, 24, 0], center: [0, 4, 0], inflate: [0, 1] },
  { base: "Body", overlay: "Jacket", pivot: [0, 18, 0], center: [0, 0, 0], inflate: [0, 0.5] },
  { base: "Right Arm", overlay: "Right Sleeve", pivot: [-6, 22, 0], center: [0, -4, 0], inflate: [0, 0.5] },
  { base: "Left Arm", overlay: "Left Sleeve", pivot: [6, 22, 0], center: [0, -4, 0], inflate: [0, 0.5] },
  { base: "Right Leg", overlay: "Right Pant", pivot: [-2, 12, 0], center: [0, -6, 0], inflate: [0, 0.5] },
  { base: "Left Leg", overlay: "Left Pant", pivot: [2, 12, 0], center: [0, -6, 0], inflate: [0, 0.5] },
];

const PartMesh: React.FC<{ part: Part; inflate: number; texture: THREE.Texture; overlay: boolean; pose?: PartPose; at: [number, number, number] }> = ({
  part,
  inflate,
  texture,
  overlay,
  pose,
  at,
}) => {
  const geometry = useMemo(() => geometryFor(part, inflate), [part, inflate]);
  if (pose?.visible === false) return null;
  const s = pose?.scale ?? 1;
  const o = pose?.offset ?? [0, 0, 0];
  const flash = pose?.flash ?? 0;
  return (
    <mesh geometry={geometry} position={[at[0] + o[0], at[1] + o[1], at[2] + o[2]]} scale={[s, s, s]}>
      <meshLambertMaterial
        map={texture}
        transparent={overlay}
        alphaTest={overlay ? 0.1 : 0}
        side={overlay ? THREE.DoubleSide : THREE.FrontSide}
        emissive={new THREE.Color(1, 0.85, 0.5)}
        emissiveIntensity={flash * 0.9}
        emissiveMap={flash > 0 ? texture : null}
      />
    </mesh>
  );
};

/** The walk cycle: arms and legs swing opposite each other. */
const swingAngle = (part: Part, walk: number, swing: number) => {
  const s = Math.sin(walk) * swing;
  return part === "Right Arm" || part === "Left Leg" ? s : part === "Left Arm" || part === "Right Leg" ? -s : 0;
};

export interface Skin3DProps {
  pixels: Pixels;
  width: number;
  height: number;
  /** Turn around the vertical axis, in radians (0 faces the camera). */
  yaw?: number;
  pitch?: number;
  /** Walk cycle phase in radians, and how far the limbs swing. */
  walk?: number;
  swing?: number;
  zoom?: number;
  /** Shift the model's centre in model units (y is up). */
  center?: [number, number];
  poses?: Partial<Record<Part, PartPose>>;
  showOverlay?: boolean;
  background?: string;
}

/** One player model (feet at y = -16, centred), for use inside a ThreeCanvas. */
export const PlayerModel: React.FC<{
  pixels: Pixels;
  walk?: number;
  swing?: number;
  poses?: Partial<Record<Part, PartPose>>;
  showOverlay?: boolean;
  /** The head's turn relative to the body (looking at the camera while walking). */
  headYaw?: number;
  /** Arms swing this much more than the legs. */
  armSwing?: number;
}> = ({ pixels, walk = 0, swing = 0, poses = {}, showOverlay = true, headYaw = 0, armSwing = 1 }) => {
  const texture = useMemo(() => textureFrom(pixels), [pixels]);
  useLayoutEffect(() => () => texture.dispose(), [texture]);
  return (
    <group position={[0, -16, 0]}>
      {LIMBS.map((l) => (
        <group
          key={l.base}
          position={l.pivot}
          rotation={[swingAngle(l.base, walk, swing) * (l.base.endsWith("Arm") ? armSwing : 1), l.base === "Head" ? headYaw : 0, 0]}
        >
          <PartMesh part={l.base} inflate={l.inflate[0]} texture={texture} overlay={false} pose={poses[l.base]} at={l.center} />
          {showOverlay && <PartMesh part={l.overlay} inflate={l.inflate[1]} texture={texture} overlay pose={poses[l.overlay]} at={l.center} />}
        </group>
      ))}
    </group>
  );
};

/** The scene's lights, shared by every 3D view. */
export const Lights: React.FC = () => (
  <>
    <ambientLight intensity={2.2} />
    <directionalLight position={[20, 40, 80]} intensity={1.4} />
  </>
);

export const CAMERA = { fov: 30, position: [0, 0, 100] as [number, number, number], near: 1, far: 1000 };

export const Skin3D: React.FC<Skin3DProps> = ({
  pixels,
  width,
  height,
  yaw = 0,
  pitch = 0.12,
  walk = 0,
  swing = 0,
  zoom = 1,
  center = [0, 0],
  poses = {},
  showOverlay = true,
  background,
}) => (
  <ThreeCanvas width={Math.round(width)} height={Math.round(height)} flat style={{ background }} camera={CAMERA}>
    <Lights />
    <group scale={zoom} position={[-center[0] * zoom, -center[1] * zoom, 0]}>
      <group rotation={[pitch, yaw, 0]}>
        <PlayerModel pixels={pixels} walk={walk} swing={swing} poses={poses} showOverlay={showOverlay} />
      </group>
    </group>
  </ThreeCanvas>
);

/** Where a texel on a part's face sits on screen, for the same props as Skin3D. */
export const projectTexel = (
  part: Part,
  face: Face,
  lx: number,
  ly: number,
  view: Pick<Skin3DProps, "width" | "height" | "yaw" | "pitch" | "zoom" | "center" | "walk" | "swing">,
): { x: number; y: number; facing: boolean } => {
  const limb = LIMBS.find((l) => l.base === part || l.overlay === part)!;
  const box = BOXES[part];
  const inflate = limb.overlay === part ? limb.inflate[1] : limb.inflate[0];
  const w = box.w + inflate;
  const h = box.h + inflate;
  const d = box.d + inflate;
  const kx = (box.w + inflate) / box.w;
  const ky = (box.h + inflate) / box.h;
  const kz = (box.d + inflate) / box.d;
  let p: [number, number, number];
  let n: [number, number, number];
  switch (face) {
    case "front":
      p = [-w / 2 + (lx + 0.5) * kx, h / 2 - (ly + 0.5) * ky, d / 2];
      n = [0, 0, 1];
      break;
    case "back":
      p = [w / 2 - (lx + 0.5) * kx, h / 2 - (ly + 0.5) * ky, -d / 2];
      n = [0, 0, -1];
      break;
    case "top":
      p = [-w / 2 + (lx + 0.5) * kx, h / 2, -d / 2 + (ly + 0.5) * kz];
      n = [0, 1, 0];
      break;
    case "bottom":
      p = [-w / 2 + (lx + 0.5) * kx, -h / 2, d / 2 - (ly + 0.5) * kz];
      n = [0, -1, 0];
      break;
    case "left":
      p = [w / 2, h / 2 - (ly + 0.5) * ky, d / 2 - (lx + 0.5) * kz];
      n = [1, 0, 0];
      break;
    case "right":
      p = [-w / 2, h / 2 - (ly + 0.5) * ky, -d / 2 + (lx + 0.5) * kz];
      n = [-1, 0, 0];
      break;
  }
  const { width, height, yaw = 0, pitch = 0.12, zoom = 1, center = [0, 0], walk = 0, swing = 0 } = view;
  const rot = new THREE.Euler(pitch, yaw, 0);
  const limbRot = new THREE.Euler(swingAngle(limb.base, walk, swing), 0, 0);
  const v = new THREE.Vector3(...p).add(new THREE.Vector3(...limb.center)).applyEuler(limbRot).add(new THREE.Vector3(...limb.pivot));
  v.y -= 16;
  v.applyEuler(rot).multiplyScalar(zoom);
  v.x -= center[0] * zoom;
  v.y -= center[1] * zoom;
  const normal = new THREE.Vector3(...n).applyEuler(limbRot).applyEuler(rot);
  const toCam = new THREE.Vector3(0, 0, 100).sub(v);
  const t = Math.tan((15 * Math.PI) / 180);
  const depth = 100 - v.z;
  const ndcY = v.y / depth / t;
  const ndcX = v.x / depth / t / (width / height);
  return { x: ((ndcX + 1) / 2) * width, y: ((1 - ndcY) / 2) * height, facing: normal.dot(toCam) > 0 };
};
