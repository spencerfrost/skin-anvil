import { exampleParts, exampleSkins } from '../constants/exampleSkins';
import { skinParts } from '../constants/skinParts';

// The user's work as one immutable object, in the shape saved by sessionStore:
//   skins          source skin data URLs, one per slot, or null
//   selectedParts  { [part]: slot }
//   armModel       arm width picked by the user; null lets the skins decide
//   paint          { [sourceSkinUrl]: { [part]: { url, model } } }
// A painted `url` is a full 64x64 skin of which only that part is used, and its
// `model` is the arm width it was painted on. Keying paint by source means
// swapping a part hides its paint and swapping back restores it. Parts with no
// source skin use the key ''.
//
// The functions below return a new project, or the same one if nothing changed.

export const EMPTY_PROJECT = {
  skins: [null, null, null, null],
  selectedParts: {},
  armModel: null,
  paint: {},
};

// The skin a part comes from, or '' if it has none
export const getSource = ({ skins, selectedParts }, part) =>
  skins[selectedParts[part]] ?? '';

export const isEmpty = ({ skins }) => skins.every((skin) => skin === null);

// Puts a skin (or null) in a slot. The old skin's paint goes with it, unless
// the same skin is also in another slot.
const replaceSkin = (project, index, skin) => {
  const skins = project.skins.map((old, i) => (i === index ? skin : old));
  const paint = { ...project.paint };
  const oldSkin = project.skins[index];
  if (oldSkin && !skins.includes(oldSkin)) delete paint[oldSkin];
  return { ...project, skins, paint };
};

// The new skin fills parts that have none, keeping the choices already made.
export const setSkin = (project, index, skin) => {
  if (project.skins[index] === skin) return project;
  return {
    ...replaceSkin(project, index, skin),
    selectedParts: Object.fromEntries(
      skinParts.map((part) => [part, project.selectedParts[part] ?? index])
    ),
  };
};

// Deleting the last skin resets everything.
export const deleteSkin = (project, index) => {
  if (project.skins[index] === null) return project;
  const next = replaceSkin(project, index, null);
  if (isEmpty(next)) return EMPTY_PROJECT;
  return {
    ...next,
    selectedParts: Object.fromEntries(
      Object.entries(project.selectedParts).map(([part, slot]) => [
        part,
        slot === index ? null : slot,
      ])
    ),
  };
};

export const selectPart = (project, part, index) =>
  project.selectedParts[part] === index
    ? project
    : {
        ...project,
        selectedParts: { ...project.selectedParts, [part]: index },
      };

export const setArmModel = (project, armModel) =>
  project.armModel === armModel ? project : { ...project, armModel };

// Replaces everything with the example skins, already mixed.
export const loadExample = () => ({
  ...EMPTY_PROJECT,
  skins: exampleSkins,
  selectedParts: exampleParts,
});

// Records an edited skin. `parts` are the ones the edit covers: those in
// `changedParts` are painted, and the rest match their source, so any paint
// they had is dropped.
export const commitPaint = (
  project,
  { url, model, changedParts, parts = skinParts }
) => {
  const paint = { ...project.paint };
  let isChanged = false;
  for (const part of parts) {
    const source = getSource(project, part);
    const { [part]: old, ...others } = paint[source] ?? {};
    if (changedParts.includes(part)) {
      if (old?.url === url && old.model === model) continue;
      paint[source] = { ...others, [part]: { url, model } };
    } else {
      if (!old) continue;
      if (Object.keys(others).length > 0) paint[source] = others;
      else delete paint[source];
    }
    isChanged = true;
  }
  return isChanged ? { ...project, paint } : project;
};

// Every image a project needs: its skins and its painted parts.
export const getImageUrls = ({ skins, paint }) => [
  ...skins.filter(Boolean),
  ...Object.values(paint).flatMap((parts) =>
    Object.values(parts).map(({ url }) => url)
  ),
];

// A restored project without the images that could not be read.
export const dropImages = (project, badUrls) => {
  const isGood = ({ url }) => !badUrls.has(url);
  const paint = Object.fromEntries(
    Object.entries(project.paint)
      .map(([source, parts]) => [
        source,
        Object.fromEntries(
          Object.entries(parts).filter(([, saved]) => isGood(saved))
        ),
      ])
      .filter(([, parts]) => Object.keys(parts).length > 0)
  );
  return project.skins.reduce(
    (result, skin, index) =>
      badUrls.has(skin) ? deleteSkin(result, index) : result,
    { ...project, paint }
  );
};
