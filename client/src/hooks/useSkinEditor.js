import { useCallback, useMemo, useRef, useState } from 'react';
import {
  detectModel,
  faceAtPixel,
  faceDepth,
  getFaces,
  mirrorPart,
  mirrorTexel,
  MODELS,
  texelsOfFaces,
} from '../constants/skinFaces';
import {
  INNER_LAYER_PARTS,
  LAYERS,
  OUTER_LAYER_PARTS,
} from '../constants/skinLayers';
import { skinTextureRegions } from '../constants/skinParts';
import { applyAdjustments, NEUTRAL_ADJUSTMENTS } from '../lib/adjustments';
import { SHADE_STEPS, textureLevel, TEXTURES } from '../lib/brushTextures';
import {
  buildShadeRamp,
  extractPalette,
  rgbToHsl,
  shadeColor,
} from '../lib/colorShades';
import {
  bresenhamLine,
  brushFootprint,
  colorsMatch,
  floodRegion,
  getPixel,
  hexToRgba,
  rgbaToHex,
  setPixel,
  TEXTURE_SIZE,
} from '../lib/paintTools';
import { getStamp, STAMPS, stampTexels } from '../lib/stamps';

export const TOOLS = {
  PENCIL: 'pencil',
  ERASER: 'eraser',
  BUCKET: 'bucket',
  SHADE: 'shade',
  STAMP: 'stamp',
  ADJUST: 'adjust',
  EYEDROPPER: 'eyedropper',
};

export const FILL_MODES = {
  AREA: 'area', // connected matching pixels within the part
  FACE: 'face',
  PART: 'part',
  REPLACE: 'replace', // every matching pixel on the layer
};

export const MAX_BRUSH_SIZE = 3;
// Lightness range (each way) of a texture at 100% contrast
export const MAX_TEXTURE_SPREAD = 0.3;

const SIZED_TOOLS = [TOOLS.PENCIL, TOOLS.ERASER, TOOLS.SHADE];
const COLOR_TOOLS = [TOOLS.PENCIL, TOOLS.BUCKET, TOOLS.STAMP];
const HISTORY_LIMIT = 64;
const RECENT_LIMIT = 8;
const TRANSPARENT = [0, 0, 0, 0];

// All adjustable options are percentages unless noted.
const DEFAULT_OPTIONS = {
  brushSize: 1, // texels
  mirror: false,
  texture: TEXTURES.FLAT,
  textureSeed: 1,
  contrast: 25,
  hueShift: 30,
  shadeDirection: 'darken', // 'darken' | 'lighten'
  shadeStrength: 8,
  fillTolerance: 10,
  fillMode: FILL_MODES.AREA,
  keepShading: false, // fills recolor, keeping light and dark pixels
  stamp: STAMPS[0].id,
  hiddenParts: [], // skinview3d body part names hidden in the 3D view
};

const loadImage = (url) =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () =>
      reject(new Error('Failed to load skin into the editor'));
    img.src = url;
  });

// Parts whose texture region differs between two full-skin ImageData.
const diffParts = (a, b) =>
  Object.entries(skinTextureRegions)
    .filter(([, { left, top, width, height }]) => {
      for (let y = top; y < top + height; y++) {
        const start = (y * TEXTURE_SIZE + left) * 4;
        for (let i = start; i < start + width * 4; i++) {
          if (a.data[i] !== b.data[i]) return true;
        }
      }
      return false;
    })
    .map(([part]) => part);

// Owns the offscreen 64x64 "document canvas" that is the single source of
// truth for the skin editor. Both the 2D grid view and the 3D viewport render
// from it; `version` increments on every visible mutation so they know to
// refresh. History snapshots are full-frame ImageData (64x64 = 16 KB each).
export const useSkinEditor = () => {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const strokeSnapshotRef = useRef(null);
  const originalRef = useRef(null); // the skin without any paint
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const adjustBaseRef = useRef(null); // document before the open adjustment
  const lastColorToolRef = useRef(TOOLS.PENCIL);

  const [tool, setToolState] = useState(TOOLS.PENCIL);
  const [colorHex, setColorHex] = useState('#3b82f6');
  const [activeLayer, setActiveLayerState] = useState(LAYERS.INNER);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [adjustPart, setAdjustPartState] = useState(null); // null = all
  const [adjustments, setAdjustments] = useState(NEUTRAL_ADJUSTMENTS);
  const [model, setModel] = useState(MODELS.CLASSIC);
  const [hover, setHoverState] = useState(null);
  const [recentColors, setRecentColors] = useState([]);
  const [skinColors, setSkinColors] = useState([]);
  const [hasPaint, setHasPaint] = useState(false);
  const [version, setVersion] = useState(0);
  const [revision, setRevision] = useState(0);

  const getCanvas = useCallback(() => {
    if (!canvasRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = TEXTURE_SIZE;
      canvas.height = TEXTURE_SIZE;
      canvasRef.current = canvas;
      ctxRef.current = canvas.getContext('2d', { willReadFrequently: true });
      ctxRef.current.imageSmoothingEnabled = false;
    }
    return canvasRef.current;
  }, []);

  const getCtx = useCallback(() => {
    getCanvas();
    return ctxRef.current;
  }, [getCanvas]);

  const readDocument = useCallback(
    () => getCtx().getImageData(0, 0, TEXTURE_SIZE, TEXTURE_SIZE),
    [getCtx]
  );

  const bumpVersion = useCallback(() => setVersion((v) => v + 1), []);

  // Refreshes everything derived from the document once a change is final.
  // Unlike `version`, `revision` does not move during a stroke.
  const settle = useCallback(() => {
    const imageData = readDocument();
    setSkinColors(extractPalette(imageData).map(rgbaToHex));
    setHasPaint(
      originalRef.current !== null &&
        diffParts(imageData, originalRef.current).length > 0
    );
    setRevision((r) => r + 1);
    bumpVersion();
  }, [readDocument, bumpVersion]);

  const setTool = useCallback((next) => {
    if (COLOR_TOOLS.includes(next)) lastColorToolRef.current = next;
    setToolState(next);
  }, []);

  // Keeps the adjusted pixels and returns the sliders to neutral.
  const endAdjustment = useCallback(() => {
    adjustBaseRef.current = null;
    setAdjustments(NEUTRAL_ADJUSTMENTS);
  }, []);

  const setAdjustPart = useCallback(
    (part) => {
      endAdjustment();
      setAdjustPartState(part);
    },
    [endAdjustment]
  );

  const setActiveLayer = useCallback(
    (layer) => {
      setAdjustPart(null);
      setActiveLayerState(layer);
    },
    [setAdjustPart]
  );

  const updateOptions = useCallback(
    (changes) => {
      // Mirroring changes which parts an adjustment covers
      if ('mirror' in changes) endAdjustment();
      setOptions((current) => ({ ...current, ...changes }));
    },
    [endAdjustment]
  );

  // Loads `skinUrl` as the starting document. `originalUrl` is the same skin
  // without paint (what resetPaint returns to). `draftUrl` restores unsaved
  // work as a single undoable step.
  const initFromUrl = useCallback(
    async (skinUrl, { originalUrl = skinUrl, draftUrl = null } = {}) => {
      const [original, skin, draft] = await Promise.all(
        [originalUrl, skinUrl, draftUrl].map((url) => url && loadImage(url))
      );
      if (
        skin.width !== TEXTURE_SIZE ||
        (skin.height !== TEXTURE_SIZE && skin.height !== TEXTURE_SIZE / 2)
      ) {
        console.warn(
          `Skin editor expected a 64x64 skin, got ${skin.width}x${skin.height}`
        );
      }
      const ctx = getCtx();
      const draw = (img) => {
        ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
        ctx.drawImage(img, 0, 0);
        return readDocument();
      };
      originalRef.current = draw(original);
      const start = draw(skin);
      if (draft) draw(draft);
      pastRef.current = draft ? [start] : [];
      futureRef.current = [];
      strokeSnapshotRef.current = null;
      endAdjustment();
      // Fixed for the session so painting can never flip the arm width
      setModel(detectModel(start));
      settle();
    },
    [endAdjustment, getCtx, readDocument, settle]
  );

  // Minecraft renders the base layer opaque, so erased base pixels turn black
  // in game (and can make viewers misread classic arms as slim).
  const isEraserBlocked = tool === TOOLS.ERASER && activeLayer === LAYERS.INNER;

  const withMirror = useCallback(
    (texels) =>
      options.mirror
        ? [
            ...texels,
            ...texels.map((t) => ({ ...t, ...mirrorTexel(t.x, t.y, model) })),
          ]
        : texels,
    [model, options.mirror]
  );

  // Texels a fill at (x, y) covers.
  const getFillRegion = useCallback(
    (x, y, face) => {
      if (options.fillMode === FILL_MODES.FACE) {
        return withMirror(texelsOfFaces([face]));
      }
      if (options.fillMode === FILL_MODES.PART) {
        return withMirror(
          texelsOfFaces(getFaces(model).filter((f) => f.part === face.part))
        );
      }
      const imageData = readDocument();
      const tolerance = (options.fillTolerance / 100) * 255;
      if (options.fillMode === FILL_MODES.REPLACE) {
        const target = getPixel(imageData, x, y);
        // Already covers both sides of the body, so mirroring doesn't apply
        return texelsOfFaces(
          getFaces(model).filter((f) => f.layer === activeLayer)
        ).filter((t) =>
          colorsMatch(getPixel(imageData, t.x, t.y), target, tolerance)
        );
      }
      return withMirror(
        floodRegion(imageData, x, y, skinTextureRegions[face.part], {
          tolerance,
          isInside: (px, py) => faceAtPixel(px, py, model) !== null,
        })
      );
    },
    [
      activeLayer,
      model,
      options.fillMode,
      options.fillTolerance,
      readDocument,
      withMirror,
    ]
  );

  // Texels the current tool affects at (x, y), mirror image included. Tools
  // that decide colors per texel (stamps, recoloring fills) include `color`.
  const getFootprint = useCallback(
    (x, y) => {
      const face = faceAtPixel(x, y, model);
      if (!face || face.layer !== activeLayer || isEraserBlocked) return [];
      if (tool === TOOLS.EYEDROPPER) return [{ x, y }];

      if (SIZED_TOOLS.includes(tool)) {
        // Clip the brush square to the face under its centre
        return withMirror(
          brushFootprint(x, y, options.brushSize).filter(
            (t) => faceAtPixel(t.x, t.y, model) === face
          )
        );
      }

      if (tool === TOOLS.STAMP) {
        return withMirror(
          stampTexels(getStamp(options.stamp), x, y, face, {
            rgb: hexToRgba(colorHex),
            model,
          })
        );
      }

      if (tool === TOOLS.ADJUST) {
        // Previews which part a click would select
        if (face.part === adjustPart) return [];
        return withMirror(
          texelsOfFaces(getFaces(model).filter((f) => f.part === face.part))
        );
      }

      const region = getFillRegion(x, y, face);
      if (!options.keepShading) return region;
      // The clicked pixel becomes exactly the paint color; the rest keep their
      // lightness relative to it
      const imageData = readDocument();
      const lightnessAt = (t) => rgbToHsl(getPixel(imageData, t.x, t.y))[2];
      const paint = hexToRgba(colorHex);
      const clicked = getPixel(imageData, x, y);
      return region.map((t) => {
        const isEmpty =
          clicked[3] === 0 || getPixel(imageData, t.x, t.y)[3] === 0;
        const offset = isEmpty ? 0 : lightnessAt(t) - rgbToHsl(clicked)[2];
        return {
          ...t,
          color: shadeColor(paint, offset, options.hueShift / 100),
        };
      });
    },
    [
      activeLayer,
      adjustPart,
      colorHex,
      getFillRegion,
      isEraserBlocked,
      model,
      options.brushSize,
      options.hueShift,
      options.keepShading,
      options.stamp,
      readDocument,
      tool,
      withMirror,
    ]
  );

  const shadeRamp = useMemo(
    () =>
      buildShadeRamp(hexToRgba(colorHex), {
        steps: SHADE_STEPS,
        spread: (options.contrast / 100) * MAX_TEXTURE_SPREAD,
        hueShift: options.hueShift / 100,
      }),
    [colorHex, options.contrast, options.hueShift]
  );

  // New colour for a texel, given its colour before the stroke began. Being a
  // pure function of the two keeps overlapping stamps from compounding.
  const resolvePixel = useCallback(
    (x, y, before) => {
      if (tool === TOOLS.ERASER) return TRANSPARENT;
      if (tool === TOOLS.SHADE) {
        if (before[3] === 0) return before;
        const sign = options.shadeDirection === 'darken' ? -1 : 1;
        const amount = (sign * options.shadeStrength) / 100;
        return [
          ...shadeColor(before, amount, options.hueShift / 100),
          before[3],
        ];
      }
      // With mirroring on, both halves sample the same side of the texture
      let sample = { x, y };
      if (options.mirror) {
        const twin = mirrorTexel(x, y, model);
        if (twin.y * TEXTURE_SIZE + twin.x < y * TEXTURE_SIZE + x) {
          sample = twin;
        }
      }
      const face = faceAtPixel(sample.x, sample.y, model);
      const level = textureLevel(
        options.texture,
        sample.x,
        sample.y,
        options.textureSeed,
        faceDepth(face, sample.y)
      );
      return [...shadeRamp[level], 255];
    },
    [model, options, shadeRamp, tool]
  );

  const applyToTexels = useCallback(
    (texels) => {
      if (texels.length === 0) return;
      const imageData = readDocument();
      const before = strokeSnapshotRef.current ?? readDocument();
      for (const { x, y, color } of texels) {
        const next = color
          ? [...color, 255]
          : resolvePixel(x, y, getPixel(before, x, y));
        setPixel(imageData, x, y, next);
      }
      getCtx().putImageData(imageData, 0, 0);
      bumpVersion();
    },
    [getCtx, readDocument, resolvePixel, bumpVersion]
  );

  const paintLine = useCallback(
    (x0, y0, x1, y1) =>
      applyToTexels(
        bresenhamLine(x0, y0, x1, y1).flatMap(({ x, y }) => getFootprint(x, y))
      ),
    [applyToTexels, getFootprint]
  );

  const fillAt = useCallback(
    (x, y) => applyToTexels(getFootprint(x, y)),
    [applyToTexels, getFootprint]
  );

  // Reads the pixel under (x, y); on an opaque pixel adopts its color and
  // returns to the last coloring tool (unless keepTool, for Alt-picking).
  // Transparent pixels are a no-op.
  const pickColorAt = useCallback(
    (x, y, { keepTool = false } = {}) => {
      const [r, g, b, a] = getPixel(readDocument(), x, y);
      if (a === 0) return null;
      const hex = rgbaToHex([r, g, b]);
      setColorHex(hex);
      if (!keepTool) setTool(lastColorToolRef.current);
      return hex;
    },
    [readDocument, setTool]
  );

  const beginStroke = useCallback(() => {
    strokeSnapshotRef.current = readDocument();
  }, [readDocument]);

  // Ends a stroke. Returns whether it changed anything.
  const commitSnapshot = useCallback(() => {
    const snapshot = strokeSnapshotRef.current;
    strokeSnapshotRef.current = null;
    if (!snapshot) return false;
    const current = readDocument();
    if (current.data.every((value, i) => value === snapshot.data[i])) {
      return false;
    }
    pastRef.current.push(snapshot);
    if (pastRef.current.length > HISTORY_LIMIT) pastRef.current.shift();
    futureRef.current = [];
    endAdjustment();
    settle();
    return true;
  }, [endAdjustment, readDocument, settle]);

  const commitStroke = useCallback(() => {
    if (!commitSnapshot() || !COLOR_TOOLS.includes(tool)) return;
    setRecentColors((recent) =>
      [colorHex, ...recent.filter((c) => c !== colorHex)].slice(0, RECENT_LIMIT)
    );
  }, [commitSnapshot, tool, colorHex]);

  // Removes all paint, including paint saved in earlier sessions. Undoable.
  const resetPaint = useCallback(() => {
    if (!originalRef.current || strokeSnapshotRef.current) return;
    beginStroke();
    getCtx().putImageData(originalRef.current, 0, 0);
    commitSnapshot();
  }, [beginStroke, commitSnapshot, getCtx]);

  // Changes the adjustment sliders and reapplies them from the pixels they
  // started on. Everything until the next stroke, undo, or change of part
  // counts as one undo step.
  const adjust = useCallback(
    (changes) => {
      if (strokeSnapshotRef.current) return;
      const values = { ...adjustments, ...changes };
      setAdjustments(values);
      const base = adjustBaseRef.current ?? readDocument();
      adjustBaseRef.current = base;

      const layerParts =
        activeLayer === LAYERS.INNER ? INNER_LAYER_PARTS : OUTER_LAYER_PARTS;
      const selected = options.mirror
        ? [adjustPart, adjustPart && mirrorPart(adjustPart)]
        : [adjustPart];
      getCtx().putImageData(base, 0, 0);
      const output = readDocument();
      applyAdjustments(base, output, {
        parts: adjustPart
          ? layerParts.filter((part) => selected.includes(part))
          : layerParts,
        model,
        values,
      });
      getCtx().putImageData(output, 0, 0);

      const isRecorded = pastRef.current.at(-1) === base;
      const isChanged = output.data.some((v, i) => v !== base.data[i]);
      if (isChanged && !isRecorded) {
        pastRef.current.push(base);
        if (pastRef.current.length > HISTORY_LIMIT) pastRef.current.shift();
        futureRef.current = [];
      } else if (!isChanged && isRecorded) {
        pastRef.current.pop();
      }
      settle();
    },
    [
      activeLayer,
      adjustPart,
      adjustments,
      getCtx,
      model,
      options.mirror,
      readDocument,
      settle,
    ]
  );

  const getChangedParts = useCallback(
    () => diffParts(readDocument(), originalRef.current),
    [readDocument]
  );

  const isStrokeActive = useCallback(
    () => strokeSnapshotRef.current !== null,
    []
  );

  // Moves one step between the history stacks. Ignored mid-stroke, where it
  // would leave the stroke's snapshot out of step with the history.
  const stepHistory = useCallback(
    (from, to) => {
      if (from.current.length === 0 || isStrokeActive()) return;
      to.current.push(readDocument());
      getCtx().putImageData(from.current.pop(), 0, 0);
      endAdjustment();
      settle();
    },
    [endAdjustment, getCtx, isStrokeActive, readDocument, settle]
  );
  const undo = useCallback(
    () => stepHistory(pastRef, futureRef),
    [stepHistory]
  );
  const redo = useCallback(
    () => stepHistory(futureRef, pastRef),
    [stepHistory]
  );

  const toDataURL = useCallback(
    () => getCanvas().toDataURL('image/png'),
    [getCanvas]
  );

  // Texel under the pointer in either view, or null.
  const setHover = useCallback((next) => {
    setHoverState((prev) =>
      prev?.x === next?.x && prev?.y === next?.y ? prev : next
    );
  }, []);

  // Draws the document plus the brush preview into a view's own 64x64 canvas.
  // Its identity changes whenever the preview does.
  const renderTo = useCallback(
    (ctx) => {
      ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
      ctx.drawImage(getCanvas(), 0, 0);
      if (!hover) return;
      const imageData = readDocument();
      // Fills can cover a lot, so keep what's underneath readable
      const strength = [TOOLS.BUCKET, TOOLS.ADJUST].includes(tool)
        ? 0.25
        : 0.45;
      for (const { x, y, color } of getFootprint(hover.x, hover.y)) {
        if (color) {
          ctx.fillStyle = `rgb(${color.join(', ')})`;
          ctx.fillRect(x, y, 1, 1);
          continue;
        }
        const [r, g, b, a] = getPixel(imageData, x, y);
        const isLight = a > 0 && r * 0.3 + g * 0.59 + b * 0.11 > 140;
        ctx.fillStyle = isLight
          ? `rgba(0, 0, 0, ${strength})`
          : `rgba(255, 255, 255, ${strength})`;
        ctx.fillRect(x, y, 1, 1);
      }
    },
    [getCanvas, getFootprint, hover, readDocument, tool]
  );

  return {
    // document
    getDocumentCanvas: getCanvas,
    initFromUrl,
    toDataURL,
    renderTo,
    getChangedParts,
    hasPaint,
    version,
    revision,
    model,
    // tool state
    tool,
    setTool,
    colorHex,
    setColorHex,
    activeLayer,
    setActiveLayer,
    options,
    updateOptions,
    isEraserBlocked,
    recentColors,
    skinColors,
    // painting
    setHover,
    paintLine,
    fillAt,
    pickColorAt,
    beginStroke,
    commitStroke,
    isStrokeActive,
    resetPaint,
    // whole-part adjustments
    adjustPart,
    setAdjustPart,
    adjustments,
    adjust,
    // history
    undo,
    redo,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    isDirty: pastRef.current.length > 0 || futureRef.current.length > 0,
  };
};
