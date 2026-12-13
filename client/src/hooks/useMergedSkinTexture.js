import { useEffect, useState } from 'react';
import { skinTextureRegions } from '../constants/skinParts';

const NO_PAINT = {};

/**
 * Composite the selected body parts from up to 4 source skins into a single
 * 64x64 skin texture, entirely in the browser. Returns a PNG data URL that can
 * be fed directly to the 2D/3D viewers.
 *
 * Source skins are same-origin data URLs (see SkinUploader), so drawing them to
 * a canvas does not taint it and toDataURL() is safe.
 *
 * `paint` (see usePaintEdits) optionally replaces individual parts with their
 * painted versions, including parts that have no source skin.
 */
export const useMergedSkinTexture = (
  skins,
  selectedParts,
  paint = NO_PAINT
) => {
  const [mergedSkinUrl, setMergedSkinUrl] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const sources = Object.keys(skinTextureRegions).map((part) => [
      part,
      skins[selectedParts[part]] ?? '',
    ]);

    // Paint alone isn't a skin: something must still be selected
    if (sources.every(([, source]) => !source)) {
      setMergedSkinUrl(null);
      setError(null);
      return;
    }

    // [part, image URL] pairs to draw
    const entries = sources
      .map(([part, source]) => [part, paint[source]?.[part] ?? source])
      .filter(([, url]) => url);

    const loadImage = (src) =>
      new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to load skin image'));
        img.src = src;
      });

    // Load only the source skins actually referenced by the selection.
    const neededUrls = [...new Set(entries.map(([, url]) => url))];

    Promise.all(
      neededUrls.map((url) => loadImage(url).then((img) => [url, img]))
    )
      .then((loaded) => {
        if (cancelled) return;

        const images = new Map(loaded);

        const canvas = document.createElement('canvas');
        canvas.width = 64;
        canvas.height = 64;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = false;

        entries.forEach(([part, url]) => {
          const img = images.get(url);
          if (!img) return;
          const { left, top, width, height } = skinTextureRegions[part];
          ctx.drawImage(
            img,
            left,
            top,
            width,
            height,
            left,
            top,
            width,
            height
          );
        });

        setMergedSkinUrl(canvas.toDataURL('image/png'));
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(`Error building merged skin: ${err.message}`);
      });

    return () => {
      cancelled = true;
    };
  }, [skins, selectedParts, paint]);

  return { mergedSkinUrl, error };
};
