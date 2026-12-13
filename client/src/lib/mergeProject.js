import { isArm } from '../constants/skinFaces';
import { skinParts } from '../constants/skinParts';
import { getPixels } from './imageCache';
import { getSource } from './project';
import { chooseModel, mergeParts, pixelsToUrl } from './skinPixels';

// Merges a project's selected parts into one 64x64 skin. Returns it as a PNG
// data URL and as pixels, with the arm model it was built for, or nulls if no part
// has a skin.
// Painted parts replace their source, including parts that have none;
// `withPaint: false` leaves the paint out.
export const mergeProject = (project, { withPaint = true } = {}) => {
  const sources = skinParts.map((part) => [part, getSource(project, part)]);
  // Paint alone isn't a skin: something must still be selected
  if (sources.every(([, source]) => !source)) {
    return { url: null, pixels: null, model: null };
  }

  // Chosen from the unpainted sources, so painting never changes the model
  const armSkins = sources
    .filter(([part, source]) => isArm(part) && source)
    .map(([, source]) => getPixels(source));
  const model = project.armModel ?? chooseModel(armSkins);

  const entries = sources
    .map(([part, source]) => ({
      part,
      ...((withPaint && project.paint[source]?.[part]) || { url: source }),
    }))
    .filter(({ url }) => url)
    .map((entry) => ({ ...entry, data: getPixels(entry.url) }));
  const pixels = mergeParts(entries, model);
  return { url: pixelsToUrl(pixels), pixels, model };
};
