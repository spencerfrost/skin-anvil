import { act, render } from '@testing-library/react';
import { useMemo } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MODELS } from '../constants/skinFaces';
import { LAYERS } from '../constants/skinLayers';
import { skinParts } from '../constants/skinParts';
import { useProject } from '../hooks/useProject';
import { TEXTURES } from '../lib/brushTextures';
import { FILL_MODES, TOOLS, useSkinEditor } from '../hooks/useSkinEditor';
import { mergeProject } from '../lib/mergeProject';
import { saveSession } from '../lib/sessionStore';

vi.mock('../lib/loadImage', () => ({
  loadImage: async (url) => ({ width: 64, height: 64, url }),
}));

// In-memory 2D context mock backed by a real pixel buffer, so the hook's
// canvas operations (fillRect/clearRect/getImageData/putImageData) behave
// like a genuine 64x64 canvas.
const SIZE = 64;

const parseHex = (hex) => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff, 255];
};

// Images are data URLs of the raw pixels
const toUrl = (data) => `data:${btoa(String.fromCharCode(...data))}`;
const fromUrl = (url) =>
  Uint8ClampedArray.from(atob(url.slice(5)), (char) => char.charCodeAt(0));
const BLANK = toUrl(new Uint8ClampedArray(SIZE * SIZE * 4));

const createMockContext = (canvas) => {
  const data = new Uint8ClampedArray(SIZE * SIZE * 4);
  const ctx = {
    canvas,
    imageSmoothingEnabled: false,
    fillStyle: '#000000',
    fillRect(x, y, w, h) {
      const [r, g, b, a] = parseHex(this.fillStyle);
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          const i = (py * SIZE + px) * 4;
          data[i] = r;
          data[i + 1] = g;
          data[i + 2] = b;
          data[i + 3] = a;
        }
      }
    },
    clearRect(x, y, w, h) {
      for (let py = y; py < y + h; py++) {
        for (let px = x; px < x + w; px++) {
          data.fill(0, (py * SIZE + px) * 4, (py * SIZE + px) * 4 + 4);
        }
      }
    },
    getImageData(x, y, w, h) {
      const out = new Uint8ClampedArray(w * h * 4);
      for (let py = 0; py < h; py++) {
        for (let px = 0; px < w; px++) {
          const src = ((y + py) * SIZE + (x + px)) * 4;
          out.set(data.subarray(src, src + 4), (py * w + px) * 4);
        }
      }
      return { width: w, height: h, data: out };
    },
    putImageData(imageData, dx, dy) {
      for (let py = 0; py < imageData.height; py++) {
        for (let px = 0; px < imageData.width; px++) {
          const src = (py * imageData.width + px) * 4;
          const dst = ((dy + py) * SIZE + (dx + px)) * 4;
          data.set(imageData.data.subarray(src, src + 4), dst);
        }
      }
    },
    drawImage: ({ url }) => data.set(fromUrl(url)),
    _data: data,
  };
  return ctx;
};

const pixelAt = (ctx, x, y) => {
  const i = (y * SIZE + x) * 4;
  return Array.from(ctx._data.subarray(i, i + 4));
};

let originalGetContext;
let originalToDataURL;
let docCtx; // the editor's canvas

beforeEach(() => {
  localStorage.clear();
  originalGetContext = HTMLCanvasElement.prototype.getContext;
  originalToDataURL = HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.getContext = function () {
    this._mockCtx ??= createMockContext(this);
    return this._mockCtx;
  };
  HTMLCanvasElement.prototype.toDataURL = function () {
    return toUrl(this._mockCtx._data);
  };
  global.ImageData = class {
    constructor(data, width, height) {
      Object.assign(this, { data, width, height });
    }
  };
});

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  HTMLCanvasElement.prototype.toDataURL = originalToDataURL;
  delete global.ImageData;
});

// Runs the editor on a real project holding one blank skin. `result.current` is
// the editor, and `result.project` what useProject returns.
const renderEditor = async () => {
  saveSession({
    skins: [BLANK, null, null, null],
    selectedParts: Object.fromEntries(skinParts.map((part) => [part, 0])),
    paint: {},
    armModel: MODELS.CLASSIC,
  });
  const result = {};
  const Editor = (props) => {
    result.current = useSkinEditor(props);
    return null;
  };
  const Page = () => {
    const state = useProject();
    const { project, isLoading } = state;
    result.project = state;
    const skins = useMemo(
      () => ({
        skin: mergeProject(project),
        original: mergeProject(project, { withPaint: false }),
      }),
      [project]
    );
    if (isLoading) return null;
    return (
      <Editor
        {...skins}
        onCommit={state.commitPaint}
        canUndo={state.canUndo}
        canRedo={state.canRedo}
        onUndo={state.undo}
        onRedo={state.redo}
      />
    );
  };
  await act(async () => {
    render(<Page />);
  });
  docCtx = result.current.getDocumentCanvas()._mockCtx;
  return { result };
};
const savedPaint = (result) => result.project.project.paint[BLANK] ?? {};

describe('useSkinEditor', () => {
  it('paints pixels on the active (inner) layer with the pencil', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setColorHex('#ff0000');
    });
    act(() => {
      result.current.paintLine(8, 8, 10, 8); // Head region
    });
    expect(pixelAt(docCtx, 8, 8)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(docCtx, 10, 8)).toEqual([255, 0, 0, 255]);
  });

  it('refuses to paint outside the active layer or in dead zones', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.paintLine(40, 8, 40, 8); // Hat region (outer), inner active
      result.current.paintLine(60, 20, 60, 20); // dead zone
    });
    expect(pixelAt(docCtx, 40, 8)).toEqual([0, 0, 0, 0]);
    expect(pixelAt(docCtx, 60, 20)).toEqual([0, 0, 0, 0]);
  });

  it('paints the outer layer after switching layers', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setActiveLayer(LAYERS.OUTER);
      result.current.setColorHex('#00ff00');
    });
    act(() => {
      result.current.paintLine(40, 8, 40, 8); // Hat region
    });
    expect(pixelAt(docCtx, 40, 8)).toEqual([0, 255, 0, 255]);
  });

  it('erases the overlay to transparency but leaves the base layer alone', async () => {
    const { result } = await renderEditor();
    const paintBoth = () => {
      act(() => result.current.setActiveLayer(LAYERS.INNER));
      act(() => result.current.paintLine(8, 8, 8, 8)); // Head
      act(() => result.current.setActiveLayer(LAYERS.OUTER));
      act(() => result.current.paintLine(40, 8, 40, 8)); // Hat
    };
    act(() => result.current.setColorHex('#ff0000'));
    paintBoth();
    act(() => result.current.setTool(TOOLS.ERASER));
    paintBoth();
    expect(pixelAt(docCtx, 8, 8)).toEqual([255, 0, 0, 255]);
    expect(pixelAt(docCtx, 40, 8)).toEqual([0, 0, 0, 0]);
  });

  it('bucket-fills within the seed part on the active layer only', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setColorHex('#0000ff');
      result.current.setTool(TOOLS.BUCKET);
    });
    act(() => {
      result.current.fillAt(8, 8); // Head rect: 0,0,32,16
    });
    expect(pixelAt(docCtx, 0, 0)).toEqual([0, 0, 0, 0]); // unused corner
    expect(pixelAt(docCtx, 0, 8)).toEqual([0, 0, 255, 255]);
    expect(pixelAt(docCtx, 31, 15)).toEqual([0, 0, 255, 255]);
    expect(pixelAt(docCtx, 32, 0)).toEqual([0, 0, 0, 0]); // Hat rect untouched
    // fillAt on the wrong layer is a no-op
    act(() => {
      result.current.fillAt(40, 8);
    });
    expect(pixelAt(docCtx, 40, 8)).toEqual([0, 0, 0, 0]);
  });

  it('eyedropper adopts opaque colors and switches to pencil; ignores transparent', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setColorHex('#ff8000');
    });
    act(() => {
      result.current.paintLine(8, 8, 8, 8);
    });
    act(() => {
      result.current.setTool(TOOLS.EYEDROPPER);
      result.current.setColorHex('#123456');
    });
    let picked;
    act(() => {
      picked = result.current.pickColorAt(8, 8);
    });
    expect(picked).toBe('#ff8000');
    expect(result.current.colorHex).toBe('#ff8000');
    expect(result.current.tool).toBe(TOOLS.PENCIL);

    act(() => {
      result.current.setTool(TOOLS.EYEDROPPER);
    });
    act(() => {
      picked = result.current.pickColorAt(20, 8); // transparent
    });
    expect(picked).toBeNull();
    expect(result.current.tool).toBe(TOOLS.EYEDROPPER);
  });

  it('tracks stroke history with undo/redo', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setColorHex('#ff0000');
    });
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(8, 8, 8, 8);
      result.current.commitStroke();
    });
    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(pixelAt(docCtx, 8, 8)).toEqual([0, 0, 0, 0]);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.redo();
    });
    expect(pixelAt(docCtx, 8, 8)).toEqual([255, 0, 0, 255]);
    expect(result.current.canRedo).toBe(false);
  });

  it('does not record history for strokes that change nothing', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(60, 20, 60, 20); // dead zone: no pixels change
      result.current.commitStroke();
    });
    expect(result.current.canUndo).toBe(false);
  });

  it('clears the redo stack when a new stroke is committed', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setColorHex('#ff0000');
    });
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(8, 8, 8, 8);
      result.current.commitStroke();
    });
    act(() => {
      result.current.undo();
    });
    expect(result.current.canRedo).toBe(true);
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(9, 8, 9, 8);
      result.current.commitStroke();
    });
    expect(result.current.canRedo).toBe(false);
  });

  it('bumps version on paint operations', async () => {
    const { result } = await renderEditor();
    const before = result.current.version;
    act(() => {
      result.current.paintLine(8, 8, 9, 8);
    });
    expect(result.current.version).toBeGreaterThan(before);
  });

  it('ignores undo during a stroke', async () => {
    const { result } = await renderEditor();
    const alphas = () => [9, 10].map((x) => pixelAt(docCtx, x, 9)[3]);
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(9, 9, 9, 9);
      result.current.commitStroke();
    });
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(10, 9, 10, 9);
      result.current.undo();
    });
    expect(alphas()).toEqual([255, 255]);
    act(() => result.current.commitStroke());
    act(() => result.current.undo());
    expect(alphas()).toEqual([255, 0]);
    act(() => result.current.undo());
    expect(alphas()).toEqual([0, 0]);
  });

  it('clips larger brushes to the face under the pointer', async () => {
    const { result } = await renderEditor();
    act(() => result.current.updateOptions({ brushSize: 3 }));
    act(() => result.current.paintLine(8, 8, 8, 8)); // corner of head front
    expect(pixelAt(docCtx, 9, 9)[3]).toBe(255);
    expect(pixelAt(docCtx, 7, 8)[3]).toBe(0); // head right
    expect(pixelAt(docCtx, 8, 7)[3]).toBe(0); // head top
  });

  it('mirrors strokes onto the opposite limb, textures included', async () => {
    const { result } = await renderEditor();
    act(() =>
      result.current.updateOptions({ mirror: true, texture: TEXTURES.SPECKLE })
    );
    act(() => result.current.paintLine(44, 20, 47, 20)); // right arm front
    for (let i = 0; i < 4; i++) {
      const painted = pixelAt(docCtx, 44 + i, 20);
      expect(painted[3]).toBe(255);
      expect(pixelAt(docCtx, 39 - i, 52)).toEqual(painted); // left arm front
    }
  });

  it('fills with several shades, and can refill them using tolerance', async () => {
    const { result } = await renderEditor();
    const faceColors = () => {
      const colors = new Set();
      for (let y = 8; y < 16; y++) {
        for (let x = 8; x < 16; x++) colors.add(`${pixelAt(docCtx, x, y)}`);
      }
      return colors.size;
    };
    act(() => {
      result.current.setTool(TOOLS.BUCKET);
      result.current.updateOptions({ texture: TEXTURES.SPECKLE });
    });
    act(() => result.current.fillAt(8, 8));
    expect(faceColors()).toBeGreaterThan(2);
    act(() =>
      result.current.updateOptions({
        texture: TEXTURES.FLAT,
        fillTolerance: 50,
      })
    );
    act(() => result.current.fillAt(8, 8));
    expect(faceColors()).toBe(1);
  });

  it('shades each pixel once per stroke and skips transparent pixels', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setColorHex('#808080'));
    act(() => result.current.paintLine(8, 8, 8, 8));
    act(() => result.current.setTool(TOOLS.SHADE));
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(8, 8, 9, 8);
    });
    const once = pixelAt(docCtx, 8, 8);
    expect(once[0]).toBeLessThan(128);
    act(() => {
      result.current.paintLine(9, 8, 8, 8);
      result.current.commitStroke();
    });
    expect(pixelAt(docCtx, 8, 8)).toEqual(once);
    expect(pixelAt(docCtx, 9, 8)).toEqual([0, 0, 0, 0]);
  });

  it('tracks recent and in-skin colors', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setColorHex('#ff0000'));
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(8, 8, 8, 8);
      result.current.commitStroke();
    });
    expect(result.current.recentColors).toEqual(['#ff0000']);
    expect(result.current.skinColors).toEqual(['#ff0000']);
  });

  it('keeps the tool when picking with keepTool', async () => {
    const { result } = await renderEditor();
    act(() => result.current.paintLine(8, 8, 8, 8));
    act(() => result.current.setTool(TOOLS.SHADE));
    act(() => {
      result.current.pickColorAt(8, 8, { keepTool: true });
    });
    expect(result.current.tool).toBe(TOOLS.SHADE);
  });

  it.each([
    [FILL_MODES.FACE, 64],
    [FILL_MODES.PART, 6 * 64],
    // Everything on the base layer is transparent, so it all matches
    [FILL_MODES.REPLACE, 384 + 352 + 4 * 224],
  ])('fills by %s', async (fillMode, expected) => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setTool(TOOLS.BUCKET);
      result.current.updateOptions({ fillMode });
    });
    act(() => result.current.fillAt(8, 8));
    const painted = docCtx._data.filter((v, i) => i % 4 === 3 && v === 255);
    expect(painted).toHaveLength(expected);
  });

  const stroke = (result, x, y) =>
    act(() => {
      result.current.beginStroke();
      result.current.paintLine(x, y, x, y);
      result.current.commitStroke();
    });

  it('commits each stroke to the project, for the parts it touched', async () => {
    const { result } = await renderEditor();
    expect(result.current.hasPaint).toBe(false);
    stroke(result, 8, 8);
    const { Head } = savedPaint(result);
    expect(Object.keys(savedPaint(result))).toEqual(['Head']);
    expect(Head.model).toBe(MODELS.CLASSIC);
    expect(result.current.hasPaint).toBe(true);

    stroke(result, 20, 20); // Body
    expect(savedPaint(result).Head).toBe(Head);
    expect(savedPaint(result).Body.url).not.toBe(Head.url);
    expect(pixelAt(docCtx, 8, 8)[3]).toBe(255);
    expect(pixelAt(docCtx, 20, 20)[3]).toBe(255);
  });

  it('drops the paint of a part once it matches its skin again', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setActiveLayer(LAYERS.OUTER));
    stroke(result, 40, 8); // Hat
    expect(Object.keys(savedPaint(result))).toEqual(['Hat']);
    act(() => result.current.setTool(TOOLS.ERASER));
    stroke(result, 40, 8);
    expect(savedPaint(result)).toEqual({});
  });

  it('can undo removing all paint', async () => {
    const { result } = await renderEditor();
    stroke(result, 8, 8);
    stroke(result, 20, 20);
    act(() => result.current.resetPaint());
    expect(result.current.hasPaint).toBe(false);
    expect(savedPaint(result)).toEqual({});
    expect(pixelAt(docCtx, 8, 8)).toEqual([0, 0, 0, 0]);
    act(() => result.current.undo());
    expect(pixelAt(docCtx, 8, 8)[3]).toBe(255);
    expect(Object.keys(savedPaint(result))).toEqual(['Head', 'Body']);
  });

  it('recolors with keepShading, keeping lightness differences', async () => {
    const { result } = await renderEditor();
    act(() => result.current.setColorHex('#808080'));
    act(() => result.current.paintLine(8, 8, 8, 8));
    act(() => result.current.setColorHex('#606060'));
    act(() => result.current.paintLine(9, 8, 9, 8));
    act(() => {
      result.current.setTool(TOOLS.BUCKET);
      result.current.setColorHex('#c04040');
      result.current.updateOptions({ keepShading: true, fillTolerance: 20 });
    });
    act(() => result.current.fillAt(8, 8));
    expect(pixelAt(docCtx, 8, 8)).toEqual([192, 64, 64, 255]);
    const darker = pixelAt(docCtx, 9, 8);
    expect(darker[0]).toBeLessThan(192);
    expect(darker[0]).toBeGreaterThan(darker[2]);
  });

  it('stamps both sides when mirroring', async () => {
    const { result } = await renderEditor();
    act(() => {
      result.current.setTool(TOOLS.STAMP);
      result.current.updateOptions({ stamp: 'eye', mirror: true });
    });
    act(() => result.current.fillAt(9, 12));
    expect(pixelAt(docCtx, 9, 12)).toEqual([255, 255, 255, 255]);
    expect(pixelAt(docCtx, 14, 12)).toEqual([255, 255, 255, 255]);
    expect(pixelAt(docCtx, 13, 12)).toEqual(pixelAt(docCtx, 10, 12));
  });

  describe('adjust', () => {
    const paintHead = (result) => {
      act(() => result.current.setColorHex('#808080'));
      act(() => {
        result.current.beginStroke();
        result.current.paintLine(8, 8, 8, 8);
        result.current.commitStroke();
      });
    };
    const red = () => pixelAt(docCtx, 8, 8)[0];

    it('works from the starting pixels, as one undo step', async () => {
      const { result } = await renderEditor();
      paintHead(result);
      act(() => result.current.adjust({ brightness: 10 }));
      const once = red();
      act(() => result.current.adjust({ brightness: 40 }));
      act(() => result.current.adjust({ brightness: 10 }));
      expect(red()).toBe(once);
      expect(once).toBeGreaterThan(128);

      act(() => result.current.undo());
      expect(red()).toBe(128);
      expect(result.current.adjustments.brightness).toBe(0);
      expect(result.current.canUndo).toBe(true); // the pencil stroke
    });

    it('leaves no history when the sliders return to neutral', async () => {
      const { result } = await renderEditor();
      paintHead(result);
      act(() => result.current.adjust({ brightness: 10 }));
      act(() => result.current.adjust({ brightness: 0 }));
      act(() => result.current.adjust({ brightness: 20 }));
      act(() => result.current.adjust({ brightness: 0 }));
      expect(red()).toBe(128);
      act(() => result.current.undo());
      expect(result.current.canUndo).toBe(false);
      expect(red()).toBe(0);
    });

    it('starts over after a change of part, and only touches that part', async () => {
      const { result } = await renderEditor();
      paintHead(result);
      act(() => result.current.adjust({ brightness: 10 }));
      const once = red();
      act(() => result.current.setAdjustPart('Body'));
      expect(result.current.adjustments.brightness).toBe(0);
      act(() => result.current.adjust({ brightness: 40 }));
      expect(red()).toBe(once);
    });
  });
});
