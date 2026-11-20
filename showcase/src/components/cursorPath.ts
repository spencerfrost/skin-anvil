import { interpolate } from "remotion";
import { MOVE, clamp, glide } from "../theme";

export interface Key {
  /** Frame the cursor arrives. */
  f: number;
  x: number;
  y: number;
}

/** The cursor between keyframes: holds, then darts to the next one over `travel` frames before it. */
export const cursorAt = (frame: number, keys: Key[], travel = MOVE) => {
  if (frame <= keys[0].f) return { x: keys[0].x, y: keys[0].y };
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (frame <= b.f) {
      const start = Math.max(a.f, b.f - travel);
      const k = interpolate(frame, [start, b.f], [0, 1], { ...clamp, easing: glide });
      return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k };
    }
  }
  const z = keys[keys.length - 1];
  return { x: z.x, y: z.y };
};

/** 0..1 press dip for a click at `at`. */
export const pressAt = (frame: number, at: number) => interpolate(frame - at, [0, 3, 10], [0, 1, 0], clamp);
