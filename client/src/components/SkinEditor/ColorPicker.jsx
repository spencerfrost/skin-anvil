import { ChevronRight } from 'lucide-react';
import PropTypes from 'prop-types';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { hsvToRgb, rgbToHsv } from '../../lib/colorShades';
import { hexToRgba, parseHex, rgbaToHex } from '../../lib/paintTools';
import { cn } from '../../lib/utils';
import { Input } from '../ui/input';
import { SELECTED } from './controls';

// Cells of the shade grid: saturation left to right, brightness bottom to top
const COLS = 24;
const ROWS = 12;
const cellToShade = (col, row) => [col / (COLS - 1), 1 - row / (ROWS - 1)];
const clampIndex = (index, count) => Math.min(Math.max(index, 0), count - 1);

const ARROWS = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

const toHsv = (hex, fallbackHue = 0) => {
  const [h, s, v] = rgbToHsv(hexToRgba(hex));
  return [s === 0 ? fallbackHue : h, s, v];
};

const GAP = 16;

// Beside the anchor if there is room, otherwise below it, inside the window
const placePopout = (popout, anchor) => {
  const rect = anchor.getBoundingClientRect();
  const { width, height } = popout.getBoundingClientRect();
  const maxLeft = window.innerWidth - width - GAP;
  const fitsBeside = rect.right + GAP <= maxLeft;
  const left = fitsBeside ? rect.right + GAP : Math.min(rect.left, maxLeft);
  const top = fitsBeside ? rect.top : rect.bottom + GAP / 2;
  const maxTop = window.innerHeight - height - GAP;
  popout.style.left = `${Math.max(left, 0)}px`;
  popout.style.top = `${Math.max(Math.min(top, maxTop), 0)}px`;
};

const ShadeGrid = ({ hsv: [hue, saturation, brightness], onPick }) => {
  const canvasRef = useRef(null);
  const col = Math.round(saturation * (COLS - 1));
  const row = Math.round((1 - brightness) * (ROWS - 1));

  useEffect(() => {
    const ctx = canvasRef.current.getContext('2d');
    if (!ctx) return;
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        ctx.fillStyle = rgbaToHex(hsvToRgb([hue, ...cellToShade(x, y)]));
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }, [hue]);

  const pickAt = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.floor(((e.clientX - rect.left) / rect.width) * COLS);
    const y = Math.floor(((e.clientY - rect.top) / rect.height) * ROWS);
    onPick(...cellToShade(clampIndex(x, COLS), clampIndex(y, ROWS)));
  };

  const handleKeyDown = (e) => {
    const step = ARROWS[e.key];
    if (!step) return;
    e.preventDefault();
    onPick(
      ...cellToShade(
        clampIndex(col + step[0], COLS),
        clampIndex(row + step[1], ROWS)
      )
    );
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Saturation and brightness"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(brightness * 100)}
      aria-valuetext={`Saturation ${Math.round(saturation * 100)}%, brightness ${Math.round(brightness * 100)}%`}
      className="relative cursor-crosshair touch-none border-2 border-black hover:border-white focus-visible:border-white focus-visible:outline-none"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture?.(e.pointerId);
        pickAt(e);
      }}
      onPointerMove={(e) => e.buttons & 1 && pickAt(e)}
      onKeyDown={handleKeyDown}
    >
      <canvas
        ref={canvasRef}
        width={COLS}
        height={ROWS}
        className="block w-full"
        style={{ imageRendering: 'pixelated' }}
      />
      <span
        className="pointer-events-none absolute shadow-[0_0_0_2px_#fff,0_0_0_4px_#000]"
        style={{
          left: `${(col / COLS) * 100}%`,
          top: `${(row / ROWS) * 100}%`,
          width: `${100 / COLS}%`,
          height: `${100 / ROWS}%`,
        }}
      />
    </div>
  );
};

ShadeGrid.propTypes = {
  hsv: PropTypes.arrayOf(PropTypes.number).isRequired,
  onPick: PropTypes.func.isRequired,
};

const HexField = ({ colorHex, onChange }) => {
  const [draft, setDraft] = useState(null); // text while editing

  const apply = (text, options) => {
    const hex = parseHex(text, options);
    if (hex && hex !== colorHex) onChange(hex);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Tab') return;
    // Hex digits are also tool shortcuts, and Escape would close the editor
    e.stopPropagation();
    if (e.key === 'Enter' || e.key === 'Escape') e.currentTarget.blur();
  };

  return (
    <Input
      type="text"
      aria-label="Hex color"
      spellCheck={false}
      autoComplete="off"
      maxLength={7}
      className="h-8 text-base"
      value={draft ?? colorHex}
      onChange={(e) => {
        setDraft(e.target.value);
        apply(e.target.value);
      }}
      onBlur={() => {
        // Shorthand waits until now: #abc may be the start of #abcdef
        if (draft !== null) apply(draft, { allowShort: true });
        setDraft(null);
      }}
      onKeyDown={handleKeyDown}
    />
  );
};

HexField.propTypes = {
  colorHex: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

// A button showing the current color. It opens a pop-out with the shade grid, hue
// slider, and hex field, which would take too much room in the panel.
const ColorPicker = ({ colorHex, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const rootRef = useRef(null);
  const swatchRef = useRef(null);
  const popoutRef = useRef(null);
  // Grays and black have no hue of their own, so the sliders' position is kept
  // here and only recomputed when the color was changed somewhere else.
  const [picked, setPicked] = useState({
    hex: colorHex,
    hsv: toHsv(colorHex),
  });
  let { hsv } = picked;
  if (picked.hex !== colorHex) {
    hsv = toHsv(colorHex, hsv[0]);
    setPicked({ hex: colorHex, hsv });
  }

  const pick = (nextHsv) => {
    const hex = rgbaToHex(hsvToRgb(nextHsv));
    setPicked({ hex, hsv: nextHsv });
    onChange(hex);
  };

  // Runs on every render: the panel's layout changes with the selected tool
  useLayoutEffect(() => {
    if (!isOpen) return;
    const place = () => placePopout(popoutRef.current, rootRef.current);
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true); // the panel scrolls
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  });

  // Both listen in the capture phase, to act before the editor does: a press on
  // the skin closes the pop-out and still paints, and Escape closes only this.
  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (e) => {
      // The swatches around the picker are part of choosing a color
      const section = rootRef.current.closest('section') ?? rootRef.current;
      if (!section.contains(e.target)) setIsOpen(false);
    };
    const handleKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      e.preventDefault();
      e.stopPropagation();
      if (popoutRef.current.contains(document.activeElement))
        swatchRef.current.focus();
      setIsOpen(false);
    };
    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  }, [isOpen]);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label="Paint color"
      data-testid="color-picker"
    >
      <button
        ref={swatchRef}
        type="button"
        title="Mix a custom color"
        aria-label="Mix a custom color"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className={cn(
          'flex h-9 w-full items-center justify-end border-2 border-black hover:border-white focus-visible:border-white focus-visible:outline-none',
          isOpen && SELECTED
        )}
        style={{ backgroundColor: colorHex }}
      >
        <span className="flex h-full items-center bg-black/60">
          <ChevronRight className="h-4 w-4" />
        </span>
      </button>
      {isOpen && (
        // Fixed, so the scrolling panel doesn't clip it. Not portaled, so it
        // stays inside the editor's tab order. The grid's cells are 10px.
        <div
          ref={popoutRef}
          className="fixed z-20 flex w-[264px] flex-col gap-2 border-2 border-black bg-card p-2 shadow-[inset_2px_2px_#fff,inset_-2px_-2px_#555]"
          data-testid="color-popout"
        >
          <ShadeGrid hsv={hsv} onPick={(s, v) => pick([hsv[0], s, v])} />
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(hsv[0]) % 360}
            aria-label="Hue"
            onChange={(e) => pick([Number(e.target.value), hsv[1], hsv[2]])}
            className="mc-slider mc-hue-slider"
          />
          <HexField colorHex={colorHex} onChange={onChange} />
        </div>
      )}
    </div>
  );
};

ColorPicker.propTypes = {
  colorHex: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
};

export default ColorPicker;
