import {
  detectModel,
  getFaces,
  isArm,
  mirrorTexel,
  MODELS,
  texelsOfFaces,
} from '../constants/skinFaces';
import { skinTextureRegions } from '../constants/skinParts';

// Pure pixel work on 64x64 RGBA arrays: bringing source skins to the modern
// layout, and merging parts (resizing arms between classic and slim).

const SIZE = 64;

const copyTexel = (from, fromX, fromY, to, toX, toY) => {
  const start = (fromY * SIZE + fromX) * 4;
  to.set(from.subarray(start, start + 4), (toY * SIZE + toX) * 4);
};

// Parts that differ between two 64x64 skins. Canvases round semi-transparent
// pixels slightly, so compare pixels that were both read back from one.
export const diffParts = (a, b) =>
  Object.entries(skinTextureRegions)
    .filter(([, { left, top, width, height }]) => {
      for (let y = top; y < top + height; y++) {
        const start = (y * SIZE + left) * 4;
        for (let i = start; i < start + width * 4; i++) {
          if (a[i] !== b[i]) return true;
        }
      }
      return false;
    })
    .map(([part]) => part);

const regionTexels = (part) => texelsOfFaces([skinTextureRegions[part]]);

// How many times larger than the standard layout a skin is (HD skins are 2x or
// more). Throws if the image isn't shaped like a skin.
export const getSkinScale = ({ width, height }) => {
  const scale = width / SIZE;
  if (
    !Number.isInteger(scale) ||
    scale < 1 ||
    (height !== width && height !== width / 2)
  ) {
    throw new Error(
      `Not a Minecraft skin: expected 64x64 or 64x32 pixels, got ${width}x${height}.`
    );
  }
  return scale;
};

// Pre-1.8 skins (64x32) have no left limbs: the game mirrors the right ones.
// Their hat layer is ignored if it has no transparency, since it was often
// left as a solid background.
export const convertLegacySkin = (data) => {
  const result = data.slice();
  const leftLimbs = getFaces().filter(({ part }) =>
    ['Left Arm', 'Left Leg'].includes(part)
  );
  for (const { x, y } of texelsOfFaces(leftLimbs)) {
    const source = mirrorTexel(x, y);
    copyTexel(data, source.x, source.y, result, x, y);
  }

  const hat = regionTexels('Hat').map(({ x, y }) => (y * SIZE + x) * 4);
  if (hat.every((i) => data[i + 3] === 255)) {
    hat.forEach((i) => result.fill(0, i, i + 4));
  }
  return result;
};

// Reads any supported skin image as 64x64 RGBA. HD skins are scaled down.
export const readSkinPixels = (img) => {
  const scale = getSkinScale(img);
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, 0, 0, SIZE, img.height / scale);
  const { data } = ctx.getImageData(0, 0, SIZE, SIZE);
  return img.height === img.width ? data : convertLegacySkin(data);
};

export const pixelsToUrl = (data) => {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  canvas.getContext('2d').putImageData(new ImageData(data, SIZE, SIZE), 0, 0);
  return canvas.toDataURL('image/png');
};

// Slim if every arm and sleeve comes from a slim skin. Mixed arms become
// classic, because widening an arm loses no detail and narrowing one does.
export const chooseModel = (armSkins) =>
  armSkins.length > 0 &&
  armSkins.every((data) => detectModel({ data, width: SIZE }) === MODELS.SLIM)
    ? MODELS.SLIM
    : MODELS.CLASSIC;

// The source column for each column of a resized arm face. Widening repeats the
// middle column. Narrowing drops the one next to the inner edge, so both arms
// stay mirror images; `outerFirst` is whether column 0 is on the outer edge.
const resizedColumns = (toWidth, outerFirst) => {
  if (toWidth === 4) return [0, 1, 1, 2];
  return outerFirst ? [0, 1, 3] : [0, 2, 3];
};

const copyArm = (from, fromModel, to, toModel, part) => {
  const sourceFaces = getFaces(fromModel).filter((f) => f.part === part);
  const targetFaces = getFaces(toModel).filter((f) => f.part === part);
  targetFaces.forEach((target, i) => {
    const source = sourceFaces[i]; // both models list faces in the same order
    const outerFirst = part.startsWith('Right') === (target.side !== 'back');
    const columns =
      source.width === target.width
        ? Array.from({ length: target.width }, (_, x) => x)
        : resizedColumns(target.width, outerFirst);
    for (let y = 0; y < target.height; y++) {
      columns.forEach((column, x) =>
        copyTexel(
          from,
          source.left + column,
          source.top + y,
          to,
          target.left + x,
          target.top + y
        )
      );
    }
  });
};

// Merges parts into one skin. `entries` are { part, data, model }, where
// `model` is the arm width `data` was drawn for (detected if missing).
export const mergeParts = (entries, model) => {
  const result = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (const { part, data, model: ownModel } of entries) {
    const fromModel = ownModel ?? detectModel({ data, width: SIZE });
    const isClassic = fromModel === MODELS.CLASSIC && model === MODELS.CLASSIC;
    if (isArm(part) && !isClassic) {
      // Leaves the texels slim arms don't use empty, which is how other apps
      // recognise a slim skin
      copyArm(data, fromModel, result, model, part);
    } else {
      for (const { x, y } of regionTexels(part)) {
        copyTexel(data, x, y, result, x, y);
      }
    }
  }
  return result;
};
