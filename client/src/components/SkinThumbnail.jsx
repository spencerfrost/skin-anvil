import PropTypes from 'prop-types';
import { useEffect, useRef } from 'react';
import { detectModel, getFaces } from '../constants/skinFaces';
import { skinRegions } from '../constants/skinParts';
import { loadImage } from '../lib/loadImage';

const SIZE = 64;
const SCALE = 12; // skinRegions positions are for a 192x384 preview

// Front view of a 64x64 skin with its overlay, one canvas pixel per texel.
const SkinThumbnail = ({ skinUrl, className }) => {
  const canvasRef = useRef(null);

  useEffect(() => {
    let cancelled = false;
    const draw = async () => {
      const img = await loadImage(skinUrl);
      if (cancelled) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });

      // Slim arms are narrower, so find out which kind this skin has
      canvas.width = SIZE;
      canvas.height = SIZE;
      ctx.drawImage(img, 0, 0);
      const model = detectModel(ctx.getImageData(0, 0, SIZE, SIZE));

      canvas.width = 16;
      canvas.height = 32;
      const fronts = new Map(
        getFaces(model)
          .filter(({ side }) => side === 'front')
          .map((face) => [face.part, face])
      );
      // skinRegions lists every base part before the overlay that covers it
      for (const [part, { dx, dy, w }] of Object.entries(skinRegions)) {
        const { left, top, width, height } = fronts.get(part);
        const gap = part.startsWith('Right') ? w - width : 0;
        ctx.drawImage(
          img,
          left,
          top,
          width,
          height,
          dx / SCALE + gap,
          dy / SCALE,
          width,
          height
        );
      }
    };
    draw().catch((error) => console.error('Error drawing thumbnail:', error));
    return () => {
      cancelled = true;
    };
  }, [skinUrl]);

  return (
    <canvas
      ref={canvasRef}
      width={16}
      height={32}
      aria-hidden="true"
      className={className}
      style={{ imageRendering: 'pixelated' }}
    />
  );
};

SkinThumbnail.propTypes = {
  skinUrl: PropTypes.string.isRequired,
  className: PropTypes.string,
};

export default SkinThumbnail;
