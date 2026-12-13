import { MODELS } from '../constants/skinFaces';
import { skinParts } from '../constants/skinParts';

// Persists work in localStorage so a refresh loses nothing. Two records:
// - session: the chosen skins, part selection, arm model, and saved paint
// - draft: unsaved strokes from an open editor, tied to the merge they're on
const SESSION_KEY = 'skin-anvil:session:v1';
const DRAFT_KEY = 'skin-anvil:draft:v1';

const isObject = (value) =>
  typeof value === 'object' && value !== null && !Array.isArray(value);
const isImageUrl = (value) =>
  typeof value === 'string' && value.startsWith('data:');

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};

const remove = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage is unavailable, so there is nothing to remove
  }
};

const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    // Full or blocked. Drop the old record rather than restore stale work.
    console.warn('Could not autosave:', error);
    remove(key);
  }
};

const EMPTY_SESSION = {
  skins: [null, null, null, null],
  selectedParts: {},
  paint: {},
  armModel: null,
};

// Older sessions stored painted parts as plain URLs, without the arm model
const readPaintedParts = (parts) =>
  Object.fromEntries(
    Object.entries(parts)
      .map(([part, saved]) => [
        part,
        isObject(saved) ? saved : { url: saved, model: null },
      ])
      .filter(([, { url }]) => isImageUrl(url))
  );

export const loadSession = () => {
  const saved = read(SESSION_KEY);
  if (
    !isObject(saved) ||
    !Array.isArray(saved.skins) ||
    saved.skins.length !== EMPTY_SESSION.skins.length ||
    !isObject(saved.selectedParts) ||
    !isObject(saved.paint)
  ) {
    return EMPTY_SESSION;
  }
  return {
    skins: saved.skins.map((skin) => (isImageUrl(skin) ? skin : null)),
    selectedParts: Object.fromEntries(
      Object.entries(saved.selectedParts).filter(([part]) =>
        skinParts.includes(part)
      )
    ),
    paint: Object.fromEntries(
      Object.entries(saved.paint)
        .filter(([, parts]) => isObject(parts))
        .map(([source, parts]) => [source, readPaintedParts(parts)])
    ),
    armModel: Object.values(MODELS).includes(saved.armModel)
      ? saved.armModel
      : null,
  };
};

// Paint on skins that are no longer loaded is left out.
export const saveSession = ({ skins, selectedParts, paint, armModel }) => {
  if (skins.every((skin) => skin === null)) {
    remove(SESSION_KEY);
    return;
  }
  const reachable = Object.entries(paint).filter(
    ([source]) => source === '' || skins.includes(source)
  );
  write(SESSION_KEY, {
    skins,
    selectedParts,
    paint: Object.fromEntries(reachable),
    armModel,
  });
};

export const loadDraft = () => {
  const draft = read(DRAFT_KEY);
  return isObject(draft) &&
    isImageUrl(draft.originalUrl) &&
    isImageUrl(draft.dataUrl)
    ? draft
    : null;
};
export const saveDraft = (draft) => write(DRAFT_KEY, draft);
export const clearDraft = () => remove(DRAFT_KEY);
