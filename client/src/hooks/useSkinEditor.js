import { useCallback, useMemo, useRef, useState } from 'react';
import {
  detectModel,
  faceAtPixel,
  mirrorTexel,
  MODELS,
} from '../constants/skinFaces';
import { LAYERS } from '../constants/skinLayers';
import { skinTextureRegions } from '../constants/skinParts';
import { SHADE_STEPS, textureLevel, TEXTURES } from '../lib/brushTextures';
import { buildShadeRamp, extractPalette, shadeColor } from '../lib/colorShades';
import {
  bresenhamLine,
  brushFootprint,
  floodRegion,
  getPixel,
  hexToRgba,
  rgbaToHex,
  setPixel,
  TEXTURE_SIZE,
} from '../lib/paintTools';

export const TOOLS = {
  PENCIL: 'pencil',
  ERASER: 'eraser',
  BUCKET: 'bucket',
  SHADE: 'shade',
  EYEDROPPER: 'eyedropper',
};

export const MAX_BRUSH_SIZE = 3;
// Lightness range (each way) of a texture at 100% contrast
export const MAX_TEXTURE_SPREAD = 0.3;

const SIZED_TOOLS = [TOOLS.PENCIL, TOOLS.ERASER, TOOLS.SHADE];
const COLOR_TOOLS = [TOOLS.PENCIL, TOOLS.BUCKET];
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
};

// Owns the offscreen 64x64 "document canvas" that is the single source of
// truth for the skin editor. Both the 2D grid view and the 3D viewport render
// from it; `version` increments on every visible mutation so they know to
// refresh. History snapshots are full-frame ImageData (64x64 = 16 KB each).
export const useSkinEditor = () => {
  const canvasRef = useRef(null);
  const ctxRef = useRef(null);
  const strokeSnapshotRef = useRef(null);
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const lastColorToolRef = useRef(TOOLS.PENCIL);

  const [tool, setToolState] = useState(TOOLS.PENCIL);
  const [colorHex, setColorHex] = useState('#3b82f6');
  const [activeLayer, setActiveLayer] = useState(LAYERS.INNER);
  const [options, setOptions] = useState(DEFAULT_OPTIONS);
  const [model, setModel] = useState(MODELS.CLASSIC);
  const [hover, setHoverState] = useState(null);
  const [recentColors, setRecentColors] = useState([]);
  const [skinColors, setSkinColors] = useState([]);
  const [version, setVersion] = useState(0);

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

  const refreshSkinColors = useCallback(
    () => setSkinColors(extractPalette(readDocument()).map(rgbaToHex)),
    [readDocument]
  );

  const setTool = useCallback((next) => {
    if (COLOR_TOOLS.includes(next)) lastColorToolRef.current = next;
    setToolState(next);
  }, []);

  const updateOptions = useCallback(
    (changes) => setOptions((current) => ({ ...current, ...changes })),
    []
  );

  const initFromUrl = useCallback(
    (dataUrl) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          if (
            img.width !== TEXTURE_SIZE ||
            (img.height !== TEXTURE_SIZE && img.height !== TEXTURE_SIZE / 2)
          ) {
            console.warn(
              `Skin editor expected a 64x64 skin, got ${img.width}x${img.height}`
            );
          }
          const ctx = getCtx();
          ctx.clearRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
          ctx.drawImage(img, 0, 0);
          pastRef.current = [];
          futureRef.current = [];
          strokeSnapshotRef.current = null;
          // Fixed for the session so painting can never flip the arm width
          setModel(detectModel(readDocument()));
          refreshSkinColors();
          bumpVersion();
          resolve();
        };
        img.onerror = () =>
          reject(new Error('Failed to load skin into the editor'));
        img.src = dataUrl;
      }),
    [getCtx, readDocument, refreshSkinColors, bumpVersion]
  );

  // Minecraft renders the base layer opaque, so erased base pixels turn black
  // in game (and can make viewers misread classic arms as slim).
  const isEraserBlocked = tool === TOOLS.ERASER && activeLayer === LAYERS.INNER;

  // Texels the current tool affects at (x, y): the brush square clipped to the
  // face under its centre, plus its mirror image.
  const getFootprint = useCallback(
    (x, y) => {
      const face = faceAtPixel(x, y, model);
      if (!face || face.layer !== activeLayer || isEraserBlocked) return [];
      const size = SIZED_TOOLS.includes(tool) ? options.brushSize : 1;
      const texels = brushFootprint(x, y, size).filter(
        (t) => faceAtPixel(t.x, t.y, model) === face
      );
      if (!options.mirror || tool === TOOLS.EYEDROPPER) return texels;
      return [...texels, ...texels.map((t) => mirrorTexel(t.x, t.y, model))];
    },
    [activeLayer, isEraserBlocked, model, options, tool]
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
      let depth = (sample.y - face.top) / (face.height - 1);
      if (face.side === 'top') depth = 0;
      if (face.side === 'bottom') depth = 1;
      const level = textureLevel(
        options.texture,
        sample.x,
        sample.y,
        options.textureSeed,
        depth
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
      for (const { x, y } of texels) {
        setPixel(imageData, x, y, resolvePixel(x, y, getPixel(before, x, y)));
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
    (x, y) => {
      const face = faceAtPixel(x, y, model);
      if (!face || face.layer !== activeLayer) return;
      const region = floodRegion(
        readDocument(),
        x,
        y,
        skinTextureRegions[face.part],
        {
          tolerance: (options.fillTolerance / 100) * 255,
          isInside: (px, py) => faceAtPixel(px, py, model) !== null,
        }
      );
      applyToTexels(
        options.mirror
          ? [...region, ...region.map((t) => mirrorTexel(t.x, t.y, model))]
          : region
      );
    },
    [activeLayer, applyToTexels, model, options, readDocument]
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

  const commitStroke = useCallback(() => {
    const snapshot = strokeSnapshotRef.current;
    strokeSnapshotRef.current = null;
    if (!snapshot) return;
    const current = readDocument();
    if (current.data.every((value, i) => value === snapshot.data[i])) return;
    pastRef.current.push(snapshot);
    if (pastRef.current.length > HISTORY_LIMIT) pastRef.current.shift();
    futureRef.current = [];
    if (COLOR_TOOLS.includes(tool)) {
      setRecentColors((recent) =>
        [colorHex, ...recent.filter((c) => c !== colorHex)].slice(
          0,
          RECENT_LIMIT
        )
      );
    }
    refreshSkinColors();
    bumpVersion();
  }, [readDocument, refreshSkinColors, bumpVersion, tool, colorHex]);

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
      refreshSkinColors();
      bumpVersion();
    },
    [getCtx, isStrokeActive, readDocument, refreshSkinColors, bumpVersion]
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
      for (const { x, y } of getFootprint(hover.x, hover.y)) {
        const [r, g, b, a] = getPixel(imageData, x, y);
        const isLight = a > 0 && r * 0.3 + g * 0.59 + b * 0.11 > 140;
        ctx.fillStyle = isLight
          ? 'rgba(0, 0, 0, 0.4)'
          : 'rgba(255, 255, 255, 0.5)';
        ctx.fillRect(x, y, 1, 1);
      }
    },
    [getCanvas, getFootprint, hover, readDocument]
  );

  return {
    // document
    getDocumentCanvas: getCanvas,
    initFromUrl,
    toDataURL,
    renderTo,
    version,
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
    // history
    undo,
    redo,
    canUndo: pastRef.current.length > 0,
    canRedo: futureRef.current.length > 0,
    isDirty: pastRef.current.length > 0 || futureRef.current.length > 0,
  };
};
