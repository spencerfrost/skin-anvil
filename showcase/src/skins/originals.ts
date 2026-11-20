import { Face, Part } from "./layout";
import { FacePainter, Pixels, RGBA, blank, hex, paintPart, shade } from "./pixels";

/**
 * Four original skins made for the video (no players' or Mojang's skins):
 * a knight, a robot, a wizard and an ember golem. Drawn in code so the paint
 * shots can change them pixel by pixel.
 */

const isSide = (f: Face) => f === "front" || f === "back" || f === "left" || f === "right";
const limb = (part: Part, p: Pixels, paint: FacePainter, seed: number) => {
  paintPart(p, part, paint, seed);
};
const both = (a: Part, b: Part, p: Pixels, paint: FacePainter, seed: number) => {
  limb(a, p, paint, seed);
  limb(b, p, paint, seed + 1);
};

// ---------------------------------------------------------------- Knight
const knight = (): Pixels => {
  const p = blank();
  const skin = hex("#e0ac85");
  const hair = hex("#5a3a22");
  const steel = hex("#b8bec7");
  const plate = hex("#a3aab4");
  const mail = hex("#858b94");
  const red = hex("#b02a2a");
  const gold = hex("#e3b23c");
  const leather = hex("#4a3520");

  paintPart(p, "Head", (f, x, y) => {
    if (f === "top" || f === "back") return hair;
    if (f === "front") {
      if (y < 2) return hair;
      if (y === 4 && (x === 1 || x === 6)) return hex("#ffffff");
      if (y === 4 && (x === 2 || x === 5)) return hex("#3a5fcd");
      if (y === 6 && (x === 3 || x === 4)) return hex("#a86a50");
      return skin;
    }
    return y < 3 ? hair : skin;
  }, 1);

  // A steel helmet with an open visor and a red crest.
  paintPart(p, "Hat", (f, x, y) => {
    if (f === "bottom") return null;
    if (f === "top") return x === 3 || x === 4 ? red : steel;
    if (f === "front") {
      if (y >= 3 && y <= 4 && x >= 1 && x <= 6) return null;
      if (y === 6 && (x === 2 || x === 5)) return shade(steel, 0.45);
      if (x === 3 || x === 4) return y < 3 ? shade(steel, 1.12) : steel;
      return y === 2 ? shade(steel, 0.8) : steel;
    }
    if (f === "back" && (x === 3 || x === 4) && y < 2) return red;
    return y === 7 ? shade(steel, 0.75) : steel;
  }, 2);

  paintPart(p, "Body", (f, x, y, w) => {
    if (y === 9 && isSide(f)) return f === "front" && (x === 3 || x === 4) ? gold : hex("#5c3b1e");
    if (f === "front") return x === 0 || x === w - 1 ? shade(plate, 0.82) : plate;
    return plate;
  }, 3);

  // A red tabard with a gold border and a gold emblem, front and back. The
  // red stays one connected region so the bucket recolours it in one click.
  paintPart(p, "Jacket", (f, x, y) => {
    if (f !== "front" && f !== "back") return null;
    if (x < 1 || x > 6 || y > 8) return null;
    if (y === 8 || x === 1 || x === 6) return gold;
    if (x >= 3 && x <= 4 && y >= 3 && y <= 5) return gold;
    return red;
  }, 4);

  const arm: FacePainter = (f, x, y) => {
    if (f === "top") return steel;
    if (f === "bottom") return shade(mail, 0.7);
    if (y < 4) return y === 3 ? shade(steel, 0.8) : steel;
    if (y >= 10) return shade(steel, 0.6);
    return (x + y) % 2 === 0 ? mail : shade(mail, 0.82);
  };
  both("Right Arm", "Left Arm", p, arm, 5);

  const leg: FacePainter = (f, x, y) => {
    if (f === "top") return mail;
    if (f === "bottom" || y >= 8) return y === 8 ? shade(leather, 1.3) : leather;
    return (x + y) % 2 === 0 ? mail : shade(mail, 0.82);
  };
  both("Right Leg", "Left Leg", p, leg, 7);
  return p;
};

// ---------------------------------------------------------------- Robot
const robot = (): Pixels => {
  const p = blank();
  const white = hex("#e8eef2");
  const frame = hex("#9aa7b1");
  const dark = hex("#3b4650");
  const cyan = hex("#1fe0ff");
  const bolt = hex("#6b7a86");

  paintPart(p, "Head", (f, x, y, w, h) => {
    const edge = x === 0 || y === 0 || x === w - 1 || y === h - 1;
    if (f === "top") return x >= 3 && x <= 4 && y >= 3 && y <= 4 ? hex("#ff4d4d") : edge ? frame : white;
    if (f === "bottom") return frame;
    if (f === "front") {
      if (edge) return frame;
      if (y >= 2 && y <= 3 && (x === 1 || x === 2 || x === 5 || x === 6)) return cyan;
      if (y === 5 && x >= 2 && x <= 5) return x % 2 === 0 ? dark : frame;
      return white;
    }
    if (x === 3 && y === 4) return bolt;
    return edge ? frame : white;
  }, 11);

  // Glowing ear panels.
  paintPart(p, "Hat", (f, x, y) => {
    if ((f === "left" || f === "right") && x >= 2 && x <= 5 && y >= 2 && y <= 5) {
      return x === 2 || x === 5 || y === 2 || y === 5 ? frame : cyan;
    }
    return null;
  }, 12);

  paintPart(p, "Body", (f, x, y, w) => {
    if (f === "front") {
      if (y >= 3 && y <= 6 && x >= 2 && x <= 5) return (x === 3 || x === 4) && (y === 4 || y === 5) ? cyan : dark;
      if (y === 9) return frame;
      return x === 0 || x === w - 1 ? frame : white;
    }
    return y === 9 ? frame : white;
  }, 13);

  const arm: FacePainter = (f, _x, y) => {
    if (f === "top") return white;
    if (f === "bottom" || y >= 10) return dark;
    if (y === 4) return dark;
    if (y === 7) return cyan;
    return frame;
  };
  both("Right Arm", "Left Arm", p, arm, 14);

  const leg: FacePainter = (f, _x, y) => {
    if (f === "top") return bolt;
    if (f === "bottom" || y >= 10) return dark;
    if (y === 5 || y === 6) return white;
    return bolt;
  };
  both("Right Leg", "Left Leg", p, leg, 16);
  return p;
};

// ---------------------------------------------------------------- Wizard
const wizard = (): Pixels => {
  const p = blank();
  const skin = hex("#f1c7a5");
  const beard = hex("#f2f2f2");
  const grey = hex("#c9c9c9");
  const robe = hex("#5b2a86");
  const robeLight = hex("#7b3fb0");
  const gold = hex("#e3b23c");
  const STARS = new Set(["1,2", "6,4", "2,8", "5,10", "6,1"]);

  paintPart(p, "Head", (f, x, y) => {
    if (f === "top" || f === "back") return grey;
    if (f === "front") {
      if (y < 2) return grey;
      if (y === 3 && (x === 1 || x === 6)) return hex("#ffffff");
      if (y === 3 && (x === 2 || x === 5)) return hex("#2c3e91");
      if (y >= 5 || (y === 4 && (x < 2 || x > 5))) return beard;
      return skin;
    }
    if (f === "bottom") return beard;
    return y < 3 ? grey : y >= 4 ? beard : skin;
  }, 21);

  // A wide purple hat band with a gold trim and a star on top.
  paintPart(p, "Hat", (f, x, y) => {
    if (f === "bottom") return null;
    if (f === "top") return (x === 3 || x === 4) && (y === 3 || y === 4) ? gold : robe;
    if (y < 2) return robe;
    if (y === 2) return gold;
    return null;
  }, 22);

  paintPart(p, "Body", (f, x, y) => {
    if (f === "front" && y < 4 && x >= 2 && x <= 5) return beard;
    if (y === 7 && isSide(f)) return gold;
    if (f === "front" && STARS.has(`${x},${y}`)) return gold;
    return robe;
  }, 23);

  const arm: FacePainter = (f, _x, y) => {
    if (f === "top") return robe;
    if (f === "bottom" || y >= 9) return skin;
    if (y === 8) return gold;
    return robe;
  };
  both("Right Arm", "Left Arm", p, arm, 24);

  // Wide cuffs on the overlay.
  const sleeve: FacePainter = (f, _x, y) => (isSide(f) && y >= 6 && y <= 8 ? robeLight : null);
  both("Right Sleeve", "Left Sleeve", p, sleeve, 26);

  const leg: FacePainter = (f, _x, y) => {
    if (f === "bottom" || y >= 10) return hex("#3b2a1a");
    if (y === 9) return gold;
    return robe;
  };
  both("Right Leg", "Left Leg", p, leg, 28);
  return p;
};

// ---------------------------------------------------------------- Ember golem
const emberGolem = (): Pixels => {
  const p = blank();
  const rock = hex("#2e2828");
  const rockLight = hex("#433a37");
  const rockDark = hex("#1d1919");
  const ember = hex("#8f3410");
  const lava = hex("#ff6a1a");
  const hot = hex("#ffd24a");

  /** Basalt: mostly flat, with lighter and darker chips so it reads as stone. */
  const stone = (x: number, y: number, seed: number): RGBA => {
    const k = (x * 7 + y * 13 + seed * 5) % 11;
    return k === 0 ? rockLight : k === 5 ? rockDark : rock;
  };

  /**
   * A glowing crack zigzagging down a face: `path[y]` is the crack's x on row
   * y (-1 for none). The crack is lava, with a dim ember glow on one side.
   */
  const crack = (path: number[], x: number, y: number): RGBA | null => {
    const cx = path[y] ?? -1;
    if (cx < 0) return null;
    if (x === cx) return lava;
    if (x === cx + 1 && (y + cx) % 2 === 0) return ember;
    return null;
  };

  // Glowing eyes and a cracked, molten mouth.
  paintPart(p, "Head", (f, x, y) => {
    if (f === "front") {
      if (y === 3 && (x === 1 || x === 6)) return lava;
      if (y === 3 && (x === 2 || x === 5)) return hot;
      if (y === 2 && x >= 1 && x <= 6 && x !== 3 && x !== 4) return rockDark;
      if (y === 6 && x >= 2 && x <= 5) return x % 2 === 0 ? lava : hot;
      if (y === 5 && (x === 2 || x === 5)) return ember;
      return crack([-1, -1, -1, -1, -1, -1, -1, 7], x, y) ?? stone(x, y, 1);
    }
    if (f === "top") return crack([-1, 2, 3, 3, 4, 4, 5, -1], x, y) ?? stone(x, y, 2);
    if (f === "back") return crack([4, 4, 3, 3, 4, 5, 5, 6], x, y) ?? stone(x, y, 3);
    if (f === "left" || f === "right") return crack([-1, -1, -1, 1, 2, 2, 3, -1], x, y) ?? stone(x, y, 4);
    return rockDark;
  }, 41);

  // Jagged crust on the crown, so the head's silhouette isn't a clean cube.
  paintPart(p, "Hat", (f, x, y) => {
    if (f === "top") return (x + y) % 3 === 0 ? rockLight : null;
    if (f === "bottom") return null;
    return y === 0 && x % 3 !== 1 ? rockDark : null;
  }, 42);

  // A molten core in the chest, with cracks running from it to the shoulders and hips.
  paintPart(p, "Body", (f, x, y) => {
    if (f === "front") {
      if ((x === 3 || x === 4) && (y === 4 || y === 5)) return hot;
      if (x >= 2 && x <= 5 && y >= 3 && y <= 6) return lava;
      if (x >= 1 && x <= 6 && y >= 2 && y <= 7 && (x + y) % 2 === 0) return ember;
      return crack([1, 1, 2, -1, -1, -1, -1, -1, 5, 5, 6, 6], x, y) ?? stone(x, y, 5);
    }
    if (f === "back") return crack([5, 5, 4, 4, 3, 3, 3, 4, 4, 5, 5, 6], x, y) ?? stone(x, y, 6);
    if (f === "top" || f === "bottom") return stone(x, y, 7);
    return crack([-1, -1, 1, 1, 2, 2, -1, -1, -1, -1, -1, -1], x, y) ?? stone(x, y, 8);
  }, 43);

  // Cracked arms with molten fists.
  const arm: FacePainter = (f, x, y) => {
    if (f === "top") return stone(x, y, 9);
    if (f === "bottom") return lava;
    if (y === 11) return x % 2 === 0 ? hot : lava;
    if (y === 10) return x % 2 === 0 ? lava : ember;
    const path = f === "front" ? [1, 1, 2, 2, 1, 1, 2, 2, 3, -1] : [-1, -1, 2, 2, 1, 1, 1, 2, 2, -1];
    return crack(path, x, y) ?? stone(x, y, 10);
  };
  both("Right Arm", "Left Arm", p, arm, 44);

  // The legs carry the brightest cracks, down into feet that glow from below:
  // they are the golem's part in the final mix.
  const leg: FacePainter = (f, x, y) => {
    if (f === "top") return stone(x, y, 11);
    if (f === "bottom") return hot;
    if (y === 11) return x % 2 === 0 ? hot : lava;
    if (y === 10) return lava;
    if (y === 9) return x % 2 === 1 ? lava : ember;
    const path =
      f === "front" ? [2, 2, 1, 1, 1, 2, 2, 2, 1] : f === "back" ? [1, 1, 2, 2, 2, 1, 1, 2, 2] : [1, 2, 2, 2, 1, 1, 1, 2, 2];
    const c = crack(path, x, y);
    if (c && f === "front" && (y === 3 || y === 4)) return hot;
    return c ?? stone(x, y, 12);
  };
  both("Right Leg", "Left Leg", p, leg, 46);
  return p;
};

export interface SourceSkin {
  pixels: Pixels;
  /** How it gets into the app in the video: uploaded, or fetched by this name. */
  name: string;
}

export const SKINS: SourceSkin[] = [
  { pixels: knight(), name: "knight.png" },
  { pixels: robot(), name: "anvil_bot" },
  { pixels: wizard(), name: "anvil_wizard" },
  { pixels: emberGolem(), name: "anvil_ember" },
];
export const SKIN_PIXELS = SKINS.map((s) => s.pixels);

/** Paint colour in the editor shots. */
export const PAINT: RGBA = hex("#ff3fa4");
export const GOLD: RGBA = hex("#f2c230");
