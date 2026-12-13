import {
  Brush,
  Eraser,
  Moon,
  PaintBucket,
  Pipette,
  Shuffle,
  SlidersHorizontal,
  Stamp,
  Sun,
  SunMoon,
} from 'lucide-react';
import PropTypes from 'prop-types';
import { useMemo } from 'react';
import { DYE_COLORS, SKIN_TONES } from '../../constants/baseColors';
import {
  FILL_MODES,
  MAX_BRUSH_SIZE,
  MAX_TEXTURE_SPREAD,
  TOOLS,
} from '../../hooks/useSkinEditor';
import { TEXTURES } from '../../lib/brushTextures';
import { buildShadeRamp } from '../../lib/colorShades';
import { hexToRgba, rgbaToHex } from '../../lib/paintTools';
import { STAMPS } from '../../lib/stamps';
import { cn } from '../../lib/utils';
import { Button } from '../ui/button';
import { Tooltip } from '../ui/tooltip';
import AdjustPanel from './AdjustPanel';
import ColorPicker from './ColorPicker';
import { Section, SELECTED, Slider } from './controls';
import StampSwatch from './StampSwatch';
import TextureSwatch from './TextureSwatch';

const TOOL_BUTTONS = [
  { tool: TOOLS.PENCIL, label: 'Brush', shortcut: 'B', Icon: Brush },
  { tool: TOOLS.ERASER, label: 'Eraser', shortcut: 'E', Icon: Eraser },
  {
    tool: TOOLS.BUCKET,
    label: 'Bucket Fill',
    shortcut: 'G',
    Icon: PaintBucket,
  },
  { tool: TOOLS.SHADE, label: 'Shade', shortcut: 'S', Icon: SunMoon },
  { tool: TOOLS.STAMP, label: 'Stamp', shortcut: 'T', Icon: Stamp },
  {
    tool: TOOLS.ADJUST,
    label: 'Adjust',
    shortcut: 'A',
    Icon: SlidersHorizontal,
  },
  {
    tool: TOOLS.EYEDROPPER,
    label: 'Eyedropper',
    shortcut: 'I, or hold Alt',
    Icon: Pipette,
  },
];

const TEXTURE_BUTTONS = [
  { texture: TEXTURES.FLAT, label: 'Flat' },
  { texture: TEXTURES.SPECKLE, label: 'Speckle' },
  { texture: TEXTURES.WEAVE, label: 'Weave' },
  { texture: TEXTURES.STRANDS, label: 'Strands' },
  { texture: TEXTURES.PATCHES, label: 'Patches' },
  { texture: TEXTURES.FADE, label: 'Fade' },
];

const FILL_MODE_BUTTONS = [
  { mode: FILL_MODES.AREA, label: 'Area', title: 'Touching similar colors' },
  { mode: FILL_MODES.FACE, label: 'Face', title: 'One whole side of a part' },
  { mode: FILL_MODES.PART, label: 'Part', title: 'All sides of a part' },
  {
    mode: FILL_MODES.REPLACE,
    label: 'Replace',
    title: 'Similar colors anywhere on this layer',
  },
];

const DIRECTION_BUTTONS = [
  { direction: 'darken', label: 'Darken', Icon: Moon },
  { direction: 'lighten', label: 'Lighten', Icon: Sun },
];

const BASE_COLORS = [...DYE_COLORS, ...SKIN_TONES];

const BRUSH_SIZES = Array.from({ length: MAX_BRUSH_SIZE }, (_, i) => i + 1);

// Colors are hex strings, or { hex, name } when they have a name
const ColorRow = ({ colors, selected, onPick }) => (
  <div className="grid grid-cols-8 gap-1">
    {colors
      .map((color) => (color.hex ? color : { hex: color, name: color }))
      .map(({ hex, name }, i) => (
        <button
          // Ramps of very dark or light colors can repeat a shade
          key={`${hex}-${i}`}
          type="button"
          title={name}
          aria-label={`Use color ${name}`}
          onClick={() => onPick(hex)}
          className={cn(
            'aspect-square border-2 border-black',
            hex === selected && SELECTED
          )}
          style={{ backgroundColor: hex }}
        />
      ))}
  </div>
);

ColorRow.propTypes = {
  colors: PropTypes.arrayOf(
    PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({
        hex: PropTypes.string.isRequired,
        name: PropTypes.string.isRequired,
      }),
    ])
  ).isRequired,
  selected: PropTypes.string.isRequired,
  onPick: PropTypes.func.isRequired,
};

// Tool picker plus the options relevant to the selected tool.
const EditorPanel = ({ editor }) => {
  const { tool, colorHex, setColorHex, options, updateOptions } = editor;
  const keepsShading = tool === TOOLS.BUCKET && options.keepShading;
  const usesTexture =
    tool === TOOLS.PENCIL || (tool === TOOLS.BUCKET && !keepsShading);
  const usesColor = usesTexture || keepsShading || tool === TOOLS.STAMP;
  const isSized =
    tool === TOOLS.PENCIL || tool === TOOLS.ERASER || tool === TOOLS.SHADE;
  const isTextured = usesTexture && options.texture !== TEXTURES.FLAT;
  const matchesColor =
    options.fillMode === FILL_MODES.AREA ||
    options.fillMode === FILL_MODES.REPLACE;
  const hueShift = options.hueShift / 100;

  const shades = useMemo(
    () =>
      buildShadeRamp(hexToRgba(colorHex), {
        steps: 7,
        spread: MAX_TEXTURE_SPREAD,
        hueShift,
      }).map(rgbaToHex),
    [colorHex, hueShift]
  );

  return (
    <div
      className="flex flex-col gap-3 p-1 font-minecraft"
      data-testid="editor-panel"
    >
      <div className="grid grid-cols-5 gap-1" role="group" aria-label="Tools">
        {TOOL_BUTTONS.map(({ tool: value, label, shortcut, Icon }) => (
          <Tooltip key={value} label={label} shortcut={shortcut}>
            <Button
              size="icon-lg"
              aria-label={label}
              aria-pressed={tool === value}
              className={cn(tool === value && SELECTED)}
              onClick={() => editor.setTool(value)}
            >
              <Icon className="h-4 w-4" />
            </Button>
          </Tooltip>
        ))}
      </div>

      {editor.isEraserBlocked && (
        <p role="status" className="bg-black/40 p-2 text-sm text-yellow-200">
          The eraser only works on the Overlay Layer. Minecraft shows empty base
          pixels as solid black.
        </p>
      )}

      {isSized && (
        <Section title="Size">
          <div className="flex gap-1">
            {BRUSH_SIZES.map((size) => (
              <Button
                key={size}
                size="icon"
                title="Brush size ([ and ])"
                aria-label={`Brush size ${size}`}
                aria-pressed={options.brushSize === size}
                className={cn(options.brushSize === size && SELECTED)}
                onClick={() => updateOptions({ brushSize: size })}
              >
                {size}
              </Button>
            ))}
          </div>
        </Section>
      )}

      {tool === TOOLS.BUCKET && (
        <Section title="Fill">
          <div className="grid grid-cols-2 gap-1">
            {FILL_MODE_BUTTONS.map(({ mode, label, title }) => (
              <Button
                key={mode}
                title={title}
                aria-pressed={options.fillMode === mode}
                className={cn(
                  'h-7 w-auto text-sm',
                  options.fillMode === mode && SELECTED
                )}
                onClick={() => updateOptions({ fillMode: mode })}
              >
                {label}
              </Button>
            ))}
          </div>
          {matchesColor && (
            <div className="mt-2">
              <Slider
                label="Tolerance"
                value={options.fillTolerance}
                onChange={(fillTolerance) => updateOptions({ fillTolerance })}
              />
            </div>
          )}
          <label
            className="mt-2 flex cursor-pointer items-center gap-2 text-sm text-shadow-minecraft"
            title="Change the color but keep the light and dark pixels"
          >
            <input
              type="checkbox"
              checked={options.keepShading}
              onChange={(e) => updateOptions({ keepShading: e.target.checked })}
              className="mc-checkbox"
            />
            Keep shading
          </label>
        </Section>
      )}

      {tool === TOOLS.ADJUST && <AdjustPanel editor={editor} />}

      {tool === TOOLS.STAMP && (
        <Section title="Stamp">
          <div className="grid grid-cols-3 gap-2">
            {STAMPS.map((stamp) => (
              <button
                key={stamp.id}
                type="button"
                aria-pressed={options.stamp === stamp.id}
                onClick={() => updateOptions({ stamp: stamp.id })}
                className="text-xs text-shadow-minecraft"
              >
                <span
                  className={cn(
                    'mb-0.5 block border-2 border-black',
                    options.stamp === stamp.id && SELECTED
                  )}
                >
                  <StampSwatch stamp={stamp} colorHex={colorHex} />
                </span>
                {stamp.label}
              </button>
            ))}
          </div>
        </Section>
      )}

      {tool === TOOLS.SHADE && (
        <Section title="Shade">
          <div className="mb-2 flex gap-1">
            {DIRECTION_BUTTONS.map(({ direction, label, Icon }) => (
              <Tooltip
                key={direction}
                label={label}
                detail="Press S again to switch"
              >
                <Button
                  size="icon-lg"
                  aria-label={label}
                  aria-pressed={options.shadeDirection === direction}
                  className={cn(
                    options.shadeDirection === direction && SELECTED
                  )}
                  onClick={() => updateOptions({ shadeDirection: direction })}
                >
                  <Icon className="h-4 w-4" />
                </Button>
              </Tooltip>
            ))}
          </div>
          <Slider
            label="Strength"
            min={1}
            max={30}
            value={options.shadeStrength}
            onChange={(shadeStrength) => updateOptions({ shadeStrength })}
          />
        </Section>
      )}

      {usesColor && (
        <Section title="Color">
          <div className="flex flex-col gap-2">
            <ColorRow
              colors={BASE_COLORS}
              selected={colorHex}
              onPick={setColorHex}
            />
            <ColorPicker colorHex={colorHex} onChange={setColorHex} />
            <ColorRow
              colors={shades}
              selected={colorHex}
              onPick={setColorHex}
            />
          </div>
        </Section>
      )}

      {usesTexture && (
        <Section
          title="Texture"
          action={
            // Stays in place when disabled so the swatches don't jump
            <Tooltip label="Shuffle" detail="Changes the texture pattern">
              <button
                type="button"
                aria-label="Shuffle texture"
                disabled={!isTextured}
                className="p-0.5 hover:text-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
                onClick={() =>
                  updateOptions({ textureSeed: options.textureSeed + 1 })
                }
              >
                <Shuffle className="h-4 w-4" />
              </button>
            </Tooltip>
          }
        >
          <div className="grid grid-cols-3 gap-2">
            {TEXTURE_BUTTONS.map(({ texture, label }) => (
              <button
                key={texture}
                type="button"
                aria-pressed={options.texture === texture}
                onClick={() => updateOptions({ texture })}
                className="text-xs text-shadow-minecraft"
              >
                <span
                  className={cn(
                    'mb-0.5 block border-2 border-black',
                    options.texture === texture && SELECTED
                  )}
                >
                  <TextureSwatch
                    texture={texture}
                    seed={options.textureSeed}
                    colorHex={colorHex}
                    spread={(options.contrast / 100) * MAX_TEXTURE_SPREAD}
                    hueShift={hueShift}
                  />
                </span>
                {label}
              </button>
            ))}
          </div>
        </Section>
      )}

      {isTextured && (
        <Slider
          label="Contrast"
          value={options.contrast}
          onChange={(contrast) => updateOptions({ contrast })}
        />
      )}

      {(usesTexture || keepsShading || tool === TOOLS.SHADE) && (
        <Slider
          label="Hue Shift"
          value={options.hueShift}
          onChange={(value) => updateOptions({ hueShift: value })}
        />
      )}

      {usesColor && editor.recentColors.length > 0 && (
        <Section title="Recent">
          <ColorRow
            colors={editor.recentColors}
            selected={colorHex}
            onPick={setColorHex}
          />
        </Section>
      )}

      {usesColor && editor.skinColors.length > 0 && (
        <Section title="In This Skin">
          <ColorRow
            colors={editor.skinColors}
            selected={colorHex}
            onPick={setColorHex}
          />
        </Section>
      )}
    </div>
  );
};

EditorPanel.propTypes = {
  editor: PropTypes.shape({
    tool: PropTypes.oneOf(Object.values(TOOLS)).isRequired,
    setTool: PropTypes.func.isRequired,
    colorHex: PropTypes.string.isRequired,
    setColorHex: PropTypes.func.isRequired,
    options: PropTypes.shape({
      brushSize: PropTypes.number.isRequired,
      texture: PropTypes.string.isRequired,
      textureSeed: PropTypes.number.isRequired,
      contrast: PropTypes.number.isRequired,
      hueShift: PropTypes.number.isRequired,
      shadeDirection: PropTypes.string.isRequired,
      shadeStrength: PropTypes.number.isRequired,
      fillTolerance: PropTypes.number.isRequired,
      fillMode: PropTypes.oneOf(Object.values(FILL_MODES)).isRequired,
      keepShading: PropTypes.bool.isRequired,
      stamp: PropTypes.string.isRequired,
    }).isRequired,
    updateOptions: PropTypes.func.isRequired,
    isEraserBlocked: PropTypes.bool.isRequired,
    recentColors: PropTypes.arrayOf(PropTypes.string).isRequired,
    skinColors: PropTypes.arrayOf(PropTypes.string).isRequired,
  }).isRequired,
};

export default EditorPanel;
