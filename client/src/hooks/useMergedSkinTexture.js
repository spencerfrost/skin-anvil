import { useEffect, useState } from 'react';
import { isArm } from '../constants/skinFaces';
import { skinParts } from '../constants/skinParts';
import { loadImage } from '../lib/loadImage';
import {
  chooseModel,
  mergeParts,
  pixelsToUrl,
  readSkinPixels,
} from '../lib/skinPixels';

const NO_PAINT = {};
const NO_SKIN = { mergedSkinUrl: null, model: null };

/**
 * Composite the selected body parts from up to 4 source skins into a single
 * 64x64 skin texture, entirely in the browser. Returns a PNG data URL that can
 * be fed directly to the 2D/3D viewers, and the arm model it was built for.
 *
 * Source skins are same-origin data URLs (see SkinUploader), so drawing them to
 * a canvas does not taint it and toDataURL() is safe.
 *
 * `paint` (see usePaintEdits) optionally replaces individual parts with their
 * painted versions, including parts that have no source skin. `armModel` forces
 * classic or slim arms; without it the source skins decide.
 */
export const useMergedSkinTexture = (
  skins,
  selectedParts,
  paint = NO_PAINT,
  armModel = null
) => {
  const [merged, setMerged] = useState(NO_SKIN);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const sources = skinParts.map((part) => [
      part,
      skins[selectedParts[part]] ?? '',
    ]);

    // Paint alone isn't a skin: something must still be selected
    if (sources.every(([, source]) => !source)) {
      setMerged(NO_SKIN);
      setError(null);
      return;
    }

    const entries = sources
      .map(([part, source]) => ({
        part,
        ...(paint[source]?.[part] ?? { url: source }),
      }))
      .filter(({ url }) => url);
    // Chosen from the unpainted sources, so painting never changes the model
    const armSources = sources
      .filter(([part, source]) => isArm(part) && source)
      .map(([, source]) => source);

    // Load only the skins actually referenced by the selection.
    const neededUrls = [
      ...new Set([...entries.map(({ url }) => url), ...armSources]),
    ];

    Promise.all(
      neededUrls.map(async (url) => [url, readSkinPixels(await loadImage(url))])
    )
      .then((loaded) => {
        if (cancelled) return;
        const pixels = new Map(loaded);
        const model =
          armModel ?? chooseModel(armSources.map((url) => pixels.get(url)));
        const data = mergeParts(
          entries.map((entry) => ({ ...entry, data: pixels.get(entry.url) })),
          model
        );
        setMerged({ mergedSkinUrl: pixelsToUrl(data), model });
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(`Error building merged skin: ${err.message}`);
      });

    return () => {
      cancelled = true;
    };
  }, [skins, selectedParts, paint, armModel]);

  return { ...merged, error };
};
