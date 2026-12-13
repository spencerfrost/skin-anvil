import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';
import { SHADE_STEPS, textureLevel, TEXTURES } from '../../lib/brushTextures';
import { buildShadeRamp } from '../../lib/colorShades';
import { hexToRgba, setPixel } from '../../lib/paintTools';

const SWATCH_SIZE = 12;

// Live preview of a brush texture in the current color.
const TextureSwatch = ({ texture, seed, colorHex, spread, hueShift }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const ramp = buildShadeRamp(hexToRgba(colorHex), {
      steps: SHADE_STEPS,
      spread,
      hueShift,
    });
    const imageData = ctx.createImageData(SWATCH_SIZE, SWATCH_SIZE);
    for (let y = 0; y < SWATCH_SIZE; y++) {
      for (let x = 0; x < SWATCH_SIZE; x++) {
        const depth = y / (SWATCH_SIZE - 1);
        const level = textureLevel(texture, x, y, seed, depth);
        setPixel(imageData, x, y, [...ramp[level], 255]);
      }
    }
    ctx.putImageData(imageData, 0, 0);
  }, [texture, seed, colorHex, spread, hueShift]);

  return (
    <canvas
      ref={canvasRef}
      width={SWATCH_SIZE}
      height={SWATCH_SIZE}
      className="block h-9 w-full"
      style={{ imageRendering: 'pixelated' }}
      aria-hidden="true"
    />
  );
};

TextureSwatch.propTypes = {
  texture: PropTypes.oneOf(Object.values(TEXTURES)).isRequired,
  seed: PropTypes.number.isRequired,
  colorHex: PropTypes.string.isRequired,
  spread: PropTypes.number.isRequired,
  hueShift: PropTypes.number.isRequired,
};

export default TextureSwatch;
